import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getUserKeyFromSession } from '@/lib/agenda-service';
import { getPublicGoogleStatus, pushFutureEventsForUser } from '@/lib/google-calendar-push';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const userKey = getUserKeyFromSession(session);
    const status = await getPublicGoogleStatus(userKey, request.url);
    return NextResponse.json({ success: true, ...status });
  } catch (err) {
    console.error('[GET /api/agenda/google/status]', err);
    return NextResponse.json({ error: 'Erro ao consultar status do Google Agenda.' }, { status: 500 });
  }
}

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const userKey = getUserKeyFromSession(session);
    const result = await pushFutureEventsForUser(userKey);
    const status = await getPublicGoogleStatus(userKey, request.url);
    if (result.error) {
      return NextResponse.json({ success: false, error: result.error, ...status }, { status: 400 });
    }
    return NextResponse.json({ success: true, ...result, ...status });
  } catch (err) {
    console.error('[POST /api/agenda/google/status]', err);
    return NextResponse.json({ error: 'Erro ao reenviar eventos para o Google.' }, { status: 500 });
  }
}
