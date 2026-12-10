import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import {
  getAiPortalConfig,
  saveAiPortalConfig,
  resetAiPortalConfig
} from '@/lib/ai/portal-config-store';

export const dynamic = 'force-dynamic';

const ALLOWED_ROLES = ['MASTER', 'POLITICO'];

function checkAdminAccess() {
  const session = getSession();
  if (!session) {
    return { error: NextResponse.json({ error: 'Não autorizado. Faça login.' }, { status: 401 }) };
  }
  if (!requireRole(session, ALLOWED_ROLES)) {
    return {
      error: NextResponse.json(
        { error: 'Acesso restrito a Admin Master e Chefe de Gabinete.' },
        { status: 403 }
      )
    };
  }
  return { session };
}

export async function GET() {
  const { error } = checkAdminAccess();
  if (error) return error;

  try {
    const record = await getAiPortalConfig({ bypassCache: true });
    return NextResponse.json({ success: true, data: record });
  } catch (err) {
    console.error('[GET /api/admin/ai-portal-config] erro:', err);
    return NextResponse.json({ error: 'Erro ao carregar configuração do Chat IA.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const { session, error } = checkAdminAccess();
  if (error) return error;

  try {
    const body = await request.json().catch(() => ({}));
    const actor = session.email || session.userId || 'admin';

    if (body?.action === 'reset') {
      const resetRecord = await resetAiPortalConfig(actor);
      return NextResponse.json({ success: true, data: resetRecord, reset: true });
    }

    if (!body?.config || typeof body.config !== 'object') {
      return NextResponse.json({ error: 'Objeto config inválido.' }, { status: 400 });
    }

    const saved = await saveAiPortalConfig(
      {
        active: body.active !== false,
        config: body.config
      },
      actor
    );

    return NextResponse.json({ success: true, data: saved });
  } catch (err) {
    console.error('[PUT /api/admin/ai-portal-config] erro:', err);
    return NextResponse.json({ error: 'Erro ao salvar configuração do Chat IA.' }, { status: 500 });
  }
}
