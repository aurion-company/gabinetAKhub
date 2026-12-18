import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { readPlenaryConfig, writePlenaryConfig } from '@/lib/plenary/mirror-client';

export const dynamic = 'force-dynamic';

function isMaster(session) {
  const r = String(session?.role || '').toUpperCase();
  return ['MASTER', 'MASTER_ADMIN', 'ADMIN_MASTER'].includes(r);
}

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const config = readPlenaryConfig();
  const master = isMaster(session);
  return NextResponse.json({
    success: true,
    isMaster: master,
    config: master ? config : { ...config, authToken: config.authToken ? '••••••••' : '' }
  });
}

export async function PUT(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  if (!isMaster(session)) {
    return NextResponse.json(
      { error: 'Apenas o Admin Master pode alterar a configuração de espelhamento do Plenário.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const saved = writePlenaryConfig(
      {
        enabled: Boolean(body.enabled),
        mirrorUrl: String(body.mirrorUrl || ''),
        pollingIntervalSec: Number(body.pollingIntervalSec || 15),
        authHeaderName: String(body.authHeaderName || ''),
        authToken: String(body.authToken || ''),
        lastStatus: body.enabled && body.mirrorUrl ? 'CONFIGURED' : 'AWAITING_URL'
      },
      session.email || session.userId || 'MASTER'
    );
    return NextResponse.json({ success: true, config: saved });
  } catch (err) {
    console.error('[PUT /api/admin/plenary-config] erro:', err);
    return NextResponse.json({ error: 'Erro ao salvar configuração do Plenário.' }, { status: 500 });
  }
}
