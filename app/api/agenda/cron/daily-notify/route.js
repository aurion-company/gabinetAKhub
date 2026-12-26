import { secretMatches } from '@/lib/server-secrets';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { verifyActivepiecesSecret } from '@/lib/activepieces-service';
import { readReceptionConfig } from '@/lib/agenda-ak-store';
import { normalizeWhatsAppPhone, sendWhatsAppText } from '@/lib/whatsapp-service';
import {
  buildRecurringPlenaryForPeriod,
  formatAgendaWhatsAppText,
  getCalendarSettings,
  getUserKeyFromSession,
  listAgendaEvents,
  listAllEnabledDailySettings,
  listCalendars,
  markDailyNotified,
} from '@/lib/agenda-service';

export const dynamic = 'force-dynamic';

function getBrtNowParts() {
  const now = new Date();
  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    hour12: false,
  }).format(now);
  const hour = Number.parseInt(hourStr, 10) % 24;
  return { dateKey, hour };
}

function formatBr(dateKey) {
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

async function dispatchWhatsAppWithFallback(phone, text) {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  if (!cleanPhone) return { phone, status: 'INVALID_PHONE' };

  const primary = await sendWhatsAppText({ phone: cleanPhone, text });
  if (primary?.status === 'SENT') {
    return { phone: cleanPhone, status: 'SENT', provider: primary.provider };
  }

  // Se o provedor global não estiver configurado, tenta o canal da Recepção configurado pelo Master Admin
  const recCfg = readReceptionConfig();
  if (recCfg?.provider === 'EVOLUTION_API' && recCfg.apiUrl && recCfg.instanceName) {
    try {
      const endpoint = `${recCfg.apiUrl.replace(/\/$/, '')}/message/sendText/${encodeURIComponent(
        recCfg.instanceName
      )}`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(recCfg.apiKey ? { apikey: recCfg.apiKey } : {}),
        },
        body: JSON.stringify({ number: cleanPhone, text }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        return { phone: cleanPhone, status: 'SENT', provider: 'reception_evolution' };
      }
    } catch {}
  } else if (recCfg?.provider === 'WEBHOOK' && recCfg.apiUrl) {
    try {
      const res = await fetch(recCfg.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(recCfg.apiKey ? { Authorization: `Bearer ${recCfg.apiKey}` } : {}),
        },
        body: JSON.stringify({
          source: 'agenda_daily_notify',
          toPhone: cleanPhone,
          message: text,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        return { phone: cleanPhone, status: 'SENT', provider: 'reception_webhook' };
      }
    } catch {}
  }

  return {
    phone: cleanPhone,
    status: primary?.status || 'SIMULATED',
    provider: primary?.provider || 'simulated',
    whatsappUrl: `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`,
  };
}

async function buildDailyMessage(todayKey, selectedCalendarIds = []) {
  const startIso = new Date(`${todayKey}T00:00:00-03:00`).toISOString();
  const endIso = new Date(`${todayKey}T23:59:59.999-03:00`).toISOString();

  const [calendars, dbEvents] = await Promise.all([
    listCalendars(),
    listAgendaEvents({ startDate: startIso, endDate: endIso }),
  ]);

  const filterIds = Array.isArray(selectedCalendarIds) ? selectedCalendarIds.filter(Boolean) : [];
  const allowAll = filterIds.length === 0;
  const includePlenary = allowAll || filterIds.includes('cal-plenario');
  const recurring = includePlenary
    ? buildRecurringPlenaryForPeriod(todayKey, todayKey, dbEvents)
    : [];

  const events = [...dbEvents, ...recurring]
    .filter((ev) => allowAll || filterIds.includes(ev.calendarId))
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

  const calendarLabel = allowAll
    ? 'Todas as agendas'
    : calendars
        .filter((c) => filterIds.includes(c.id))
        .map((c) => c.name)
        .join(', ');

  return {
    eventsCount: events.length,
    text: formatAgendaWhatsAppText({
      periodLabel: `Agenda do Dia — ${formatBr(todayKey)}`,
      calendarLabel,
      events,
    }),
  };
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const expectedSecret = process.env.CRON_SECRET;
    const authHeader = request.headers.get('authorization') || '';
    const cronHeader = request.headers.get('x-cron-secret') || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    const isCronAuthorized =
      secretMatches(bearerToken, expectedSecret) ||
      secretMatches(cronHeader, expectedSecret) ||
      verifyActivepiecesSecret(request);

    const session = getSession();
    const isTestRequest = Boolean(body?.testOnly && session);

    if (!isCronAuthorized && !isTestRequest) {
      return NextResponse.json(
        { error: 'Não autorizado. Forneça CRON_SECRET válido ou sessão autenticada em modo teste.' },
        { status: 401 }
      );
    }

    const { dateKey, hour } = getBrtNowParts();

    if (isTestRequest) {
      const userKey = getUserKeyFromSession(session);
      const saved = await getCalendarSettings(userKey);
      const phones = Array.isArray(body?.notifyPhones) && body.notifyPhones.length > 0
        ? body.notifyPhones
        : saved.notifyPhones || [];
      const calendarIds = Array.isArray(body?.notifyCalendarIds)
        ? body.notifyCalendarIds
        : saved.notifyCalendarIds || [];

      if (phones.length === 0) {
        return NextResponse.json(
          { error: 'Adicione ao menos um telefone de WhatsApp para enviar o teste.' },
          { status: 400 }
        );
      }

      const { text, eventsCount } = await buildDailyMessage(dateKey, calendarIds);
      const deliveries = [];
      for (const phone of phones) {
        deliveries.push(await dispatchWhatsAppWithFallback(phone, text));
      }

      return NextResponse.json({
        success: true,
        testOnly: true,
        date: dateKey,
        eventsCount,
        previewText: text,
        deliveries,
      });
    }

    const force = Boolean(body?.force);
    const targets = await listAllEnabledDailySettings(hour, dateKey, force);
    const results = [];

    for (const cfg of targets) {
      const phones = Array.isArray(cfg.notifyPhones) ? cfg.notifyPhones : [];
      if (phones.length === 0) continue;

      const { text, eventsCount } = await buildDailyMessage(dateKey, cfg.notifyCalendarIds || []);
      const deliveries = [];
      for (const phone of phones) {
        deliveries.push(await dispatchWhatsAppWithFallback(phone, text));
      }

      await markDailyNotified(cfg.userId, dateKey);
      results.push({
        userId: cfg.userId,
        eventsCount,
        deliveries,
      });
    }

    return NextResponse.json({
      success: true,
      date: dateKey,
      hourBrt: hour,
      processedUsers: results.length,
      results,
    });
  } catch (err) {
    console.error('[POST /api/agenda/cron/daily-notify]', err);
    return NextResponse.json({ error: 'Erro ao executar notificação diária da agenda.' }, { status: 500 });
  }
}
