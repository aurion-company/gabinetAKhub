import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  DEFAULT_RA_PRIORITIES,
  readRaPriorityConfig,
  writeRaPriorityConfig
} from '@/lib/territorial-priority-store';

export const dynamic = 'force-dynamic';

function isMasterRole(session) {
  const r = String(session?.role || '').toUpperCase();
  return ['MASTER', 'MASTER_ADMIN', 'ADMIN_MASTER'].includes(r);
}

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  const items = readRaPriorityConfig();
  return NextResponse.json({
    success: true,
    canEdit: isMasterRole(session),
    items
  });
}

export async function PUT(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  if (!isMasterRole(session)) {
    return NextResponse.json(
      { error: 'Apenas o Admin Master pode editar a priorização territorial das RAs.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    if (body?.resetDefault) {
      const restored = writeRaPriorityConfig(DEFAULT_RA_PRIORITIES);
      return NextResponse.json({ success: true, items: restored });
    }
    if (!Array.isArray(body?.items)) {
      return NextResponse.json({ error: 'Lista de RAs inválida.' }, { status: 400 });
    }
    const saved = writeRaPriorityConfig(body.items);
    return NextResponse.json({ success: true, items: saved });
  } catch (err) {
    console.error('[PUT /api/admin/ra-priority] erro:', err);
    return NextResponse.json({ error: 'Erro ao salvar prioridades territoriais.' }, { status: 500 });
  }
}
