import { secretMatches } from '@/lib/server-secrets';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { runNewsSyncCycle } from '@/lib/news-sync';

export async function POST(request) {
  try {
    const expectedSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get('authorization') || '';
    const cronHeader = request.headers.get('x-cron-secret') || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    // Gatilho opcional manual ou via painel interno (a atualização de 2h já roda automaticamente sem Cron)
    const session = getSession();
    const isAuthorizedCron = secretMatches(bearerToken, expectedSecret) || secretMatches(cronHeader, expectedSecret);
    const isAuthorizedAdmin = session && ['MASTER', 'POLITICO', 'ASSESSOR'].includes(session.role);

    if (!isAuthorizedCron && !isAuthorizedAdmin) {
      return NextResponse.json(
        { error: 'Não autorizado. Forneça CRON_SECRET válido ou sessão administrativa.' },
        { status: 401 }
      );
    }

    const summary = await runNewsSyncCycle({ force: true, trigger: 'manual-api' });
    return NextResponse.json(summary);
  } catch (error) {
    return NextResponse.json({ error: 'Falha ao executar sincronização de notícias.' }, { status: 500 });
  }
}
