import { NextResponse } from 'next/server';
import {
  createDedicatedAppCalendar,
  encryptToken,
  exchangeCodeForTokens,
  fetchGoogleAccountEmail,
  GOOGLE_CALENDAR_SCOPE,
  pushFutureEventsForUser,
  verifyOAuthState,
} from '@/lib/google-calendar-push';
import { saveGoogleIntegration } from '@/lib/agenda-service';

export const dynamic = 'force-dynamic';

function renderPopupResultHtml({ success, message, email }) {
  const safeMsg = String(message || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const payload = JSON.stringify({
    type: 'AK_GOOGLE_CALENDAR_CONNECTED',
    success: Boolean(success),
    message: message || '',
    email: email || null,
  });

  return new NextResponse(
    `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Integração Google Agenda — Gabinete AK</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0A224E; color: #fff; display:flex; align-items:center; justify-content:center; min-height:100vh; margin:0; padding:24px; text-align:center; }
    .card { background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); border-radius: 24px; padding: 28px 24px; max-width: 400px; }
    h1 { font-size: 1.2rem; margin: 0 0 10px; }
    p { font-size: 0.9rem; opacity: 0.88; line-height: 1.45; margin: 0 0 18px; }
    a { display:inline-block; background:#FFD600; color:#0A224E; font-weight:700; text-decoration:none; padding:10px 20px; border-radius:999px; font-size:0.85rem; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${success ? 'Google Agenda Conectado!' : 'Não foi possível concluir a conexão'}</h1>
    <p>${safeMsg}</p>
    <a href="/painel?page=agenda_wa&google_agenda=${success ? 'connected' : 'error'}">Voltar para a Agenda</a>
  </div>
  <script>
    (function() {
      var data = ${payload};
      if (window.opener && !window.opener.closed) {
        try { window.opener.postMessage(data, window.location.origin); } catch (e) {}
        setTimeout(function() { window.close(); }, 1100);
      } else {
        setTimeout(function() {
          window.location.href = '/painel?page=agenda_wa&google_agenda=' + (data.success ? 'connected' : 'error');
        }, 1600);
      }
    })();
  </script>
</body>
</html>`,
    { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const errorParam = searchParams.get('error');
  const code = searchParams.get('code');
  const state = searchParams.get('state');

  if (errorParam) {
    return renderPopupResultHtml({
      success: false,
      message: 'Autorização cancelada ou recusada no Google.',
    });
  }

  const verifiedState = verifyOAuthState(state);
  if (!verifiedState || !code) {
    return renderPopupResultHtml({
      success: false,
      message: 'Sessão de autorização expirada ou inválida. Tente conectar novamente.',
    });
  }

  try {
    const tokens = await exchangeCodeForTokens({ code, requestUrl: request.url });
    const googleEmail = await fetchGoogleAccountEmail(tokens.access_token, tokens.id_token);

    // Cria uma agenda secundária dedicada pelo próprio app (escopo calendar.app.created)
    const createdCal = await createDedicatedAppCalendar(tokens.access_token);

    await saveGoogleIntegration(verifiedState.userKey, {
      googleEmail: googleEmail || verifiedState.email || null,
      targetCalendarId: createdCal.id,
      calendarSummary: createdCal.summary,
      accessTokenEnc: encryptToken(tokens.access_token),
      refreshTokenEnc: tokens.refresh_token ? encryptToken(tokens.refresh_token) : undefined,
      tokenExpiresAt: new Date(Date.now() + (Number(tokens.expires_in) || 3500) * 1000),
      oauthScope: tokens.scope || GOOGLE_CALENDAR_SCOPE,
      isEnabled: true,
      lastPushError: null,
    });

    // Sincronização inicial unidirecional (Sistema -> Google) dos compromissos futuros
    const initialPush = await pushFutureEventsForUser(verifiedState.userKey).catch(() => ({
      pushedCount: 0,
    }));

    return renderPopupResultHtml({
      success: true,
      email: googleEmail,
      message: `Agenda "${createdCal.summary}" criada no seu Google (${googleEmail || 'conta vinculada'}). ${initialPush.pushedCount || 0} compromisso(s) futuro(s) enviado(s). Nenhum evento pessoal foi lido.`,
    });
  } catch (err) {
    console.error('[GET /api/agenda/google/callback]', err);
    return renderPopupResultHtml({
      success: false,
      message: err?.message || 'Erro inesperado ao integrar com o Google Agenda.',
    });
  }
}
