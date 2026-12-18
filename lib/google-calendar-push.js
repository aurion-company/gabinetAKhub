/**
 * Integração Google Calendar — ESTRITAMENTE UNIDIRECIONAL (SISTEMA -> GOOGLE)
 *
 * GARANTIAS DE SEGURANÇA E LGPD:
 * 1. Escopo mínimo de privilégio: `openid email https://www.googleapis.com/auth/calendar.app.created`.
 *    A própria API do Google BLOQUEIA leitura ou alteração da agenda pessoal principal do usuário.
 * 2. NENHUMA função de leitura/importação (`events.list`, `calendarList.list`, `events.watch`) existe neste módulo.
 * 3. Tokens OAuth (access_token / refresh_token) são armazenados criptografados com AES-256-GCM.
 */

import crypto from 'crypto';
import { encryptData, decryptData } from '@/lib/security';
import {
  deleteGoogleEventLinks,
  deleteGoogleIntegration,
  getGoogleEventLink,
  getGoogleEventLinks,
  getGoogleIntegration,
  listActiveGoogleIntegrations,
  listAgendaEvents,
  saveGoogleIntegration,
  upsertGoogleEventLink,
} from '@/lib/agenda-service';

export const GOOGLE_CALENDAR_SCOPE = 'openid email https://www.googleapis.com/auth/calendar.app.created';
export const TARGET_CALENDAR_SUMMARY = 'Agenda do Mandato — André AK';

const STATE_SECRET = process.env.JWT_SECRET || 'gabinetak_hub_jwt_secret_2026';

export function getGoogleOAuthConfig(requestUrl) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  let publicBase = (process.env.PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
  if (!publicBase && requestUrl) {
    try {
      const u = new URL(requestUrl);
      publicBase = `${u.protocol}//${u.host}`;
    } catch {}
  }
  const redirectUri =
    (process.env.GOOGLE_REDIRECT_URI || '').trim() ||
    `${publicBase || 'http://localhost:3007'}/api/agenda/google/callback`;

  return {
    clientId,
    clientSecret,
    redirectUri,
    configured: Boolean(clientId && clientSecret),
  };
}

export function signOAuthState(payload) {
  const encoded = Buffer.from(
    JSON.stringify({
      ...payload,
      exp: Date.now() + 10 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', STATE_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyOAuthState(stateToken) {
  if (!stateToken || typeof stateToken !== 'string' || !stateToken.includes('.')) return null;
  const [encoded, sig] = stateToken.split('.');
  const expected = crypto.createHmac('sha256', STATE_SECRET).update(encoded).digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!decoded?.userKey || Date.now() > Number(decoded.exp || 0)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function buildGoogleAuthUrl({ userKey, email, requestUrl }) {
  const cfg = getGoogleOAuthConfig(requestUrl);
  if (!cfg.configured) return null;

  const state = signOAuthState({ userKey, email: email || userKey });
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    response_type: 'code',
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'false',
    scope: GOOGLE_CALENDAR_SCOPE,
    state,
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function exchangeCodeForTokens({ code, requestUrl }) {
  const cfg = getGoogleOAuthConfig(requestUrl);
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: cfg.redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Falha ao trocar código OAuth com o Google.');
  }
  return data;
}

export async function fetchGoogleAccountEmail(accessToken, idToken = null) {
  try {
    const res = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.email) return json.email;
    }
  } catch {}

  if (idToken && typeof idToken === 'string') {
    try {
      const payload = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8'));
      if (payload?.email) return payload.email;
    } catch {}
  }
  return null;
}

/**
 * Cria uma agenda secundária dedicada pelo próprio app (escopo calendar.app.created).
 * Nunca toca na agenda pessoal principal (`primary`) do usuário.
 */
export async function createDedicatedAppCalendar(accessToken) {
  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: TARGET_CALENDAR_SUMMARY,
      description:
        'Sincronização unidirecional oficial do Gabinete do Deputado André Kubitschek (Sistema -> Google). Nenhum evento pessoal é lido ou importado.',
      timeZone: 'America/Sao_Paulo',
    }),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.id) {
    throw new Error(data?.error?.message || `Falha ao criar agenda dedicada no Google (HTTP ${res.status}).`);
  }
  return { id: data.id, summary: data.summary || TARGET_CALENDAR_SUMMARY };
}

async function getValidAccessToken(integration) {
  let accessToken = decryptData(integration.accessTokenEnc);
  const expiresAtMs = integration.tokenExpiresAt ? new Date(integration.tokenExpiresAt).getTime() : 0;
  const needsRefresh = !expiresAtMs || Date.now() >= expiresAtMs - 60_000;

  if (!needsRefresh && accessToken && accessToken !== '[DADO PROTEGIDO/MILITAR]') {
    return accessToken;
  }

  const refreshToken = integration.refreshTokenEnc ? decryptData(integration.refreshTokenEnc) : null;
  if (!refreshToken || refreshToken === '[DADO PROTEGIDO/MILITAR]') {
    return accessToken;
  }

  const cfg = getGoogleOAuthConfig();
  if (!cfg.configured) return accessToken;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(10000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Token Google expirado. Reconecte a conta.');
  }

  accessToken = data.access_token;
  await saveGoogleIntegration(integration.userId, {
    accessTokenEnc: encryptData(accessToken),
    tokenExpiresAt: new Date(Date.now() + (Number(data.expires_in) || 3500) * 1000),
    lastPushError: null,
  });

  return accessToken;
}

function buildGoogleEventBody(ev) {
  const details = [];
  if (ev.calendarName) details.push(`Agenda: ${ev.calendarName}`);
  if (ev.status) details.push(`Classificação: ${ev.status}`);
  if (ev.commission) details.push(`Comissão: ${ev.commission}`);
  if (ev.hostName) details.push(`Responsável no local: ${ev.hostName}`);
  if (ev.hostPhone) details.push(`Contato: ${ev.hostPhone}`);
  if (ev.description) details.push(`\n${ev.description}`);
  details.push('\n— Sincronizado unidirecionalmente via Gabinete AK (Sistema → Google)');

  return {
    summary: ev.title || 'Compromisso — Gabinete AK',
    location: ev.location || 'Brasília — DF',
    description: details.join('\n'),
    start: {
      dateTime: new Date(ev.startDate || ev.startAt).toISOString(),
      timeZone: 'America/Sao_Paulo',
    },
    end: {
      dateTime: new Date(ev.endDate || ev.endAt).toISOString(),
      timeZone: 'America/Sao_Paulo',
    },
  };
}

async function upsertEventForIntegration(integration, event) {
  try {
    const accessToken = await getValidAccessToken(integration);
    if (!accessToken || accessToken === '[DADO PROTEGIDO/MILITAR]') {
      return { ok: false, error: 'Token inválido' };
    }

    let targetCalendarId = integration.targetCalendarId;
    if (!targetCalendarId) {
      const createdCal = await createDedicatedAppCalendar(accessToken);
      targetCalendarId = createdCal.id;
      await saveGoogleIntegration(integration.userId, { targetCalendarId });
    }

    const body = buildGoogleEventBody(event);
    const existingLink = await getGoogleEventLink(integration.id, event.id);
    const baseUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      targetCalendarId
    )}/events`;

    let res;
    if (existingLink?.googleEventId) {
      res = await fetch(`${baseUrl}/${encodeURIComponent(existingLink.googleEventId)}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 404) {
        res = await fetch(baseUrl, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(10000),
        });
      }
    } else {
      res = await fetch(baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000),
      });
    }

    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.id) {
      const msg = json?.error?.message || `HTTP ${res.status}`;
      await saveGoogleIntegration(integration.userId, { lastPushError: msg });
      return { ok: false, error: msg };
    }

    await upsertGoogleEventLink({
      integrationId: integration.id,
      eventId: event.id,
      googleEventId: json.id,
    });
    await saveGoogleIntegration(integration.userId, {
      lastPushAt: new Date().toISOString(),
      lastPushError: null,
    });
    return { ok: true, googleEventId: json.id };
  } catch (err) {
    const msg = String(err?.message || err);
    await saveGoogleIntegration(integration.userId, { lastPushError: msg }).catch(() => {});
    return { ok: false, error: msg };
  }
}

/**
 * Push unidirecional (CREATE/UPDATE) para todas as contas Google conectadas ao Gabinete AK.
 * Nunca interrompe ou falha a operação principal da agenda no PostgreSQL.
 */
export async function pushUpsertEventToGoogle(event) {
  if (!event || !event.id || event.isRecurringPlenary) {
    return { pushed: 0, errors: [] };
  }
  const integrations = await listActiveGoogleIntegrations();
  if (!integrations || integrations.length === 0) {
    return { pushed: 0, errors: [] };
  }

  let pushed = 0;
  const errors = [];
  for (const integration of integrations) {
    const result = await upsertEventForIntegration(integration, event);
    if (result.ok) pushed += 1;
    else errors.push({ userId: integration.userId, error: result.error });
  }
  return { pushed, errors };
}

/**
 * Push unidirecional (DELETE) de um ou mais eventos previamente enviados ao Google.
 */
export async function pushDeleteEventsFromGoogle(eventIds) {
  const ids = Array.isArray(eventIds) ? eventIds.filter(Boolean) : [eventIds].filter(Boolean);
  if (ids.length === 0) return { deleted: 0 };

  const links = await getGoogleEventLinks(ids);
  if (links.length === 0) return { deleted: 0 };

  let deleted = 0;
  for (const link of links) {
    const integration = link.integration;
    if (!integration?.targetCalendarId || !link.googleEventId) continue;
    try {
      const accessToken = await getValidAccessToken(integration);
      if (!accessToken || accessToken === '[DADO PROTEGIDO/MILITAR]') continue;
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        integration.targetCalendarId
      )}/events/${encodeURIComponent(link.googleEventId)}`;
      const res = await fetch(url, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok || res.status === 404 || res.status === 410) {
        deleted += 1;
      }
    } catch {}
  }

  await deleteGoogleEventLinks(ids);
  return { deleted };
}

export async function pushFutureEventsForUser(userKey) {
  const integration = await getGoogleIntegration(userKey);
  if (!integration) return { pushedCount: 0, error: 'Conta Google não conectada.' };

  const nowIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const events = await listAgendaEvents({ startDate: nowIso });
  let pushedCount = 0;
  for (const ev of events) {
    const r = await upsertEventForIntegration(integration, ev);
    if (r.ok) pushedCount += 1;
  }
  return { pushedCount, total: events.length };
}

export async function getPublicGoogleStatus(userKey, requestUrl) {
  const cfg = getGoogleOAuthConfig(requestUrl);
  const integration = await getGoogleIntegration(userKey);

  return {
    configuredEnv: cfg.configured,
    redirectUri: cfg.redirectUri,
    connected: Boolean(integration && integration.isEnabled !== false),
    googleEmail: integration?.googleEmail || null,
    calendarSummary: integration?.calendarSummary || TARGET_CALENDAR_SUMMARY,
    lastPushAt: integration?.lastPushAt ? new Date(integration.lastPushAt).toISOString() : null,
    lastPushError: integration?.lastPushError || null,
    mode: 'PUSH_ONLY_SYSTEM_TO_GOOGLE',
  };
}

export async function disconnectGoogleForUser(userKey) {
  const integration = await getGoogleIntegration(userKey);
  if (integration) {
    const tokenToRevoke =
      (integration.refreshTokenEnc ? decryptData(integration.refreshTokenEnc) : null) ||
      (integration.accessTokenEnc ? decryptData(integration.accessTokenEnc) : null);

    if (tokenToRevoke && tokenToRevoke !== '[DADO PROTEGIDO/MILITAR]') {
      await fetch(
        `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(tokenToRevoke)}`,
        { method: 'POST', signal: AbortSignal.timeout(8000) }
      ).catch(() => {});
    }
    await deleteGoogleIntegration(userKey);
  }
  return { disconnected: true };
}

export function encryptToken(token) {
  return token ? encryptData(token) : null;
}
