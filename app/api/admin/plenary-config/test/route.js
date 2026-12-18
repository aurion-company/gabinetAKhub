import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { testPlenaryMirrorUrl } from '@/lib/plenary/mirror-client';

export const dynamic = 'force-dynamic';

function isMaster(session) {
  const r = String(session?.role || '').toUpperCase();
  return ['MASTER', 'MASTER_ADMIN', 'ADMIN_MASTER'].includes(r);
}

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  if (!isMaster(session)) {
    return NextResponse.json({ error: 'Apenas o Admin Master pode testar a conexão.' }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const result = await testPlenaryMirrorUrl({
      mirrorUrl: body.mirrorUrl || '',
      authHeaderName: body.authHeaderName || '',
      authToken: body.authToken || ''
    });
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    console.error('[POST /api/admin/plenary-config/test] erro:', err);
    return NextResponse.json({ error: 'Falha ao testar conexão.' }, { status: 500 });
  }
}
