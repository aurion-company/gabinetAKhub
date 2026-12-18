import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { fetchLivePlenarySnapshot } from '@/lib/plenary/mirror-client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const data = await fetchLivePlenarySnapshot();
    return NextResponse.json({ success: true, ...data });
  } catch (err) {
    console.error('[GET /api/plenary/live] erro:', err);
    return NextResponse.json({ error: 'Erro ao consultar espelhamento do plenário.' }, { status: 500 });
  }
}
