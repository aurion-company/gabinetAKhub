import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  getAgendaAccess,
  getPublicReceptionSummary,
  readReceptionConfig,
  writeReceptionConfig
} from '@/lib/agenda-ak-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const access = getAgendaAccess(session);
  const fullConfig = readReceptionConfig();

  if (access.isMaster) {
    return NextResponse.json({ success: true, isMaster: true, config: fullConfig });
  }

  return NextResponse.json({
    success: true,
    isMaster: false,
    config: getPublicReceptionSummary(fullConfig)
  });
}

export async function PUT(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const access = getAgendaAccess(session);
  if (!access.isMaster) {
    return NextResponse.json(
      { error: 'Apenas o Admin Master pode configurar a integração do número da Recepção.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const saved = writeReceptionConfig(body, session.email || session.userId || 'MASTER');
    return NextResponse.json({ success: true, config: saved });
  } catch (err) {
    console.error('[PUT /api/agenda-ak/reception-config] erro:', err);
    return NextResponse.json({ error: 'Erro ao salvar configuração da recepção.' }, { status: 500 });
  }
}
