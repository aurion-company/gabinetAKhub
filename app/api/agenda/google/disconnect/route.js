import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getUserKeyFromSession } from '@/lib/agenda-service';
import { disconnectGoogleForUser, getPublicGoogleStatus } from '@/lib/google-calendar-push';

export const dynamic = 'force-dynamic';

export async function DELETE(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const userKey = getUserKeyFromSession(session);
    await disconnectGoogleForUser(userKey);
    const status = await getPublicGoogleStatus(userKey, request.url);
    return NextResponse.json({ success: true, ...status });
  } catch (err) {
    console.error('[DELETE /api/agenda/google/disconnect]', err);
    return NextResponse.json({ error: 'Erro ao desconectar Google Agenda.' }, { status: 500 });
  }
}
