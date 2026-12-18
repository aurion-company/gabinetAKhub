import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { normalizeWhatsAppPhone, sendWhatsAppText } from '@/lib/whatsapp-service';
import {
  buildRecurringPlenaryForPeriod,
  formatAgendaWhatsAppText,
  listAgendaEvents,
  listCalendars,
} from '@/lib/agenda-service';

export const dynamic = 'force-dynamic';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toKey(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatBr(dateKey) {
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

function computeRange(range, dateStr) {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')
    ? new Date(`${dateStr}T12:00:00-03:00`)
    : new Date();

  if (range === 'day') {
    const k = toKey(base);
    return {
      startKey: k,
      endKey: k,
      label: `Dia ${formatBr(k)}`,
    };
  }

  if (range === 'month') {
    const first = new Date(base.getFullYear(), base.getMonth(), 1, 12);
    const last = new Date(base.getFullYear(), base.getMonth() + 1, 0, 12);
    const monthLabel = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric',
    }).format(first);
    return {
      startKey: toKey(first),
      endKey: toKey(last),
      label: monthLabel.charAt(0).toUpperCase() + monthLabel.slice(1),
    };
  }

  // week (Seg .. Dom)
  const day = base.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(base);
  mon.setDate(base.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  const startKey = toKey(mon);
  const endKey = toKey(sun);
  return {
    startKey,
    endKey,
    label: `Semana ${formatBr(startKey)} a ${formatBr(endKey)}`,
  };
}

export async function GET(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const calendarId = searchParams.get('calendarId') || 'all';
    const rangeParam = (searchParams.get('range') || 'week').toLowerCase();
    const range = ['day', 'week', 'month'].includes(rangeParam) ? rangeParam : 'week';
    const dateParam = searchParams.get('date') || toKey(new Date());

    const { startKey, endKey, label } = computeRange(range, dateParam);
    const startIso = new Date(`${startKey}T00:00:00-03:00`).toISOString();
    const endIso = new Date(`${endKey}T23:59:59.999-03:00`).toISOString();

    const [calendars, dbEvents] = await Promise.all([
      listCalendars(),
      listAgendaEvents({
        calendarId: calendarId !== 'all' ? calendarId : undefined,
        startDate: startIso,
        endDate: endIso,
      }),
    ]);

    const includePlenary = calendarId === 'all' || calendarId === 'cal-plenario';
    const recurring = includePlenary
      ? buildRecurringPlenaryForPeriod(startKey, endKey, dbEvents)
      : [];

    const events = [...dbEvents, ...recurring].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    );

    const selectedCal = calendars.find((c) => c.id === calendarId);
    const calendarLabel = selectedCal ? selectedCal.name : 'Todas as agendas';
    const whatsappText = formatAgendaWhatsAppText({
      periodLabel: label,
      calendarLabel,
      events,
    });

    return NextResponse.json({
      success: true,
      range,
      periodLabel: label,
      startDate: startKey,
      endDate: endKey,
      calendarId,
      calendarLabel,
      events,
      whatsappText,
      whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(whatsappText)}`,
    });
  } catch (err) {
    console.error('[GET /api/agenda/export]', err);
    return NextResponse.json({ error: 'Erro ao exportar agenda.' }, { status: 500 });
  }
}

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const text = String(body?.text || '').trim();
    const rawPhones = Array.isArray(body?.phones) ? body.phones : [];
    const phones = Array.from(
      new Set(rawPhones.map((p) => normalizeWhatsAppPhone(p)).filter((p) => Boolean(p && p.length >= 12)))
    );

    if (!text || phones.length === 0) {
      return NextResponse.json({ error: 'Selecione destinatários e texto válido.' }, { status: 400 });
    }

    const deliveries = [];
    for (const phone of phones) {
      const res = await sendWhatsAppText({ phone, text });
      deliveries.push({
        phone,
        status: res?.status || 'SIMULATED',
        whatsappUrl: `https://wa.me/${phone}?text=${encodeURIComponent(text)}`,
      });
    }

    const sentDirectCount = deliveries.filter((d) => d.status === 'SENT').length;
    return NextResponse.json({
      success: true,
      sentDirect: sentDirectCount > 0,
      sentDirectCount,
      deliveries,
    });
  } catch (err) {
    console.error('[POST /api/agenda/export]', err);
    return NextResponse.json({ error: 'Erro ao enviar agenda via WhatsApp.' }, { status: 500 });
  }
}
