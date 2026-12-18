import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getUserKeyFromSession } from '@/lib/agenda-service';
import { buildGoogleAuthUrl, getGoogleOAuthConfig } from '@/lib/google-calendar-push';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('mode');
  const cfg = getGoogleOAuthConfig(request.url);

  if (!cfg.configured) {
    if (mode === 'json') {
      return NextResponse.json(
        {
          success: false,
          configured: false,
          redirectUri: cfg.redirectUri,
          setupHint:
            'Configure GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET nas variáveis de ambiente do Coolify (ou .env local).',
        },
        { status: 200 }
      );
    }
    return NextResponse.redirect(
      new URL('/painel?page=agenda_wa&google_agenda=missing_env', request.url)
    );
  }

  const userKey = getUserKeyFromSession(session);
  const authUrl = buildGoogleAuthUrl({
    userKey,
    email: session.email || userKey,
    requestUrl: request.url,
  });

  if (mode === 'json') {
    return NextResponse.json({ success: true, configured: true, authUrl });
  }

  return NextResponse.redirect(authUrl);
}
