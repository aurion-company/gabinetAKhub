import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getAgendaAccess, getPublicReceptionSummary } from '@/lib/agenda-ak-store';
import {
  createAgendaEvent,
  deleteAgendaEvent,
  getCalendarSettings,
  getUserKeyFromSession,
  listAgendaEvents,
  listCalendars,
  updateAgendaEvent,
} from '@/lib/agenda-service';
import {
  getPublicGoogleStatus,
  pushDeleteEventsFromGoogle,
  pushUpsertEventToGoogle,
} from '@/lib/google-calendar-push';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const access = getAgendaAccess(session);
  const userKey = getUserKeyFromSession(session);
  const { searchParams } = new URL(request.url);
  const calendarId = searchParams.get('calendarId') || undefined;

  const [events, calendars, settings, googleStatus] = await Promise.all([
    listAgendaEvents({ calendarId }),
    listCalendars(),
    getCalendarSettings(userKey),
    getPublicGoogleStatus(userKey, request.url),
  ]);

  const receptionSummary = getPublicReceptionSummary();

  return NextResponse.json({
    success: true,
    events,
    calendars,
    settings,
    googleStatus,
    canEdit: access.canEdit,
    isMaster: access.isMaster,
    role: access.role,
    receptionSummary,
  });
}

const MAX_RECURRENCE_OCCURRENCES = 120;

function expandRecurrenceDates(baseStartIso, baseEndIso, recurrence) {
  const startBase = new Date(baseStartIso);
  const endBase = new Date(baseEndIso);
  const durationMs = Math.max(15 * 60 * 1000, endBase.getTime() - startBase.getTime());

  if (!recurrence?.enabled) {
    return [{ startAt: startBase, endAt: new Date(startBase.getTime() + durationMs) }];
  }

  const type = String(recurrence.type || 'DIAS_SEQUENCIA').toUpperCase();
  const endMode = String(recurrence.endMode || 'UNTIL_DATE').toUpperCase();
  const maxCount = Math.min(
    MAX_RECURRENCE_OCCURRENCES,
    Math.max(1, Number(recurrence.count) || 10)
  );
  const untilLimit =
    endMode === 'UNTIL_DATE' && /^\d{4}-\d{2}-\d{2}$/.test(String(recurrence.endDate || ''))
      ? new Date(`${recurrence.endDate}T23:59:59-03:00`)
      : null;

  const weekdays =
    Array.isArray(recurrence.weekdays) && recurrence.weekdays.length > 0
      ? recurrence.weekdays.map((d) => Number(d))
      : [startBase.getDay()];

  const occurrences = [];
  const pushOcc = (dt) => {
    occurrences.push({
      startAt: new Date(dt),
      endAt: new Date(dt.getTime() + durationMs),
    });
  };

  const shouldContinue = (candidate) => {
    if (occurrences.length >= MAX_RECURRENCE_OCCURRENCES) return false;
    if (endMode === 'COUNT') return occurrences.length < maxCount;
    if (untilLimit) return candidate.getTime() <= untilLimit.getTime();
    return occurrences.length < maxCount;
  };

  if (type === 'MENSAL') {
    let step = 0;
    while (step < MAX_RECURRENCE_OCCURRENCES) {
      const candidate = new Date(startBase);
      candidate.setMonth(startBase.getMonth() + step);
      if (!shouldContinue(candidate)) break;
      pushOcc(candidate);
      step += 1;
    }
  } else if (type === 'ANUAL') {
    let step = 0;
    while (step < Math.min(10, MAX_RECURRENCE_OCCURRENCES)) {
      const candidate = new Date(startBase);
      candidate.setFullYear(startBase.getFullYear() + step);
      if (!shouldContinue(candidate)) break;
      pushOcc(candidate);
      step += 1;
    }
  } else {
    // DIAS_SEQUENCIA | DIAS_UTEIS | SEMANAL
    const cursor = new Date(startBase);
    let safetyDays = 0;
    while (safetyDays < 730) {
      if (untilLimit && endMode === 'UNTIL_DATE' && cursor.getTime() > untilLimit.getTime()) break;
      if (occurrences.length >= (endMode === 'COUNT' ? maxCount : MAX_RECURRENCE_OCCURRENCES)) break;

      const dow = cursor.getDay();
      const matches =
        type === 'DIAS_SEQUENCIA' ||
        (type === 'DIAS_UTEIS' && dow >= 1 && dow <= 5) ||
        (type === 'SEMANAL' && weekdays.includes(dow));

      if (matches) {
        pushOcc(cursor);
      }
      cursor.setDate(cursor.getDate() + 1);
      safetyDays += 1;
    }
  }

  return occurrences.length > 0
    ? occurrences
    : [{ startAt: startBase, endAt: new Date(startBase.getTime() + durationMs) }];
}

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const access = getAgendaAccess(session);
  if (!access.canEdit) {
    return NextResponse.json(
      { error: 'Sem permissão para editar a Agenda do AK. Acesso somente leitura.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'Título do compromisso é obrigatório.' }, { status: 400 });
    }

    const baseStart = body.startDate || body.startAt || new Date().toISOString();
    const baseEnd = body.endDate || body.endAt || baseStart;
    const slots = expandRecurrenceDates(baseStart, baseEnd, body.recurrence);

    const createdEvents = [];
    for (let i = 0; i < slots.length; i += 1) {
      const slot = slots[i];
      const ev = await createAgendaEvent(
        {
          ...body,
          id: slots.length === 1 ? body.id : undefined,
          startDate: slot.startAt.toISOString(),
          endDate: slot.endAt.toISOString(),
        },
        session
      );
      const googlePush = await pushUpsertEventToGoogle(ev).catch(() => ({ pushed: 0 }));
      createdEvents.push({
        ...ev,
        googleSynced: Boolean(googlePush.pushed > 0 || ev.googleSynced),
      });
    }

    return NextResponse.json(
      {
        success: true,
        event: createdEvents[0],
        events: createdEvents,
        createdCount: createdEvents.length,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[POST /api/agenda-ak] erro:', err);
    return NextResponse.json({ error: 'Erro ao criar compromisso.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const access = getAgendaAccess(session);
  if (!access.canEdit) {
    return NextResponse.json(
      { error: 'Sem permissão para editar a Agenda do AK. Acesso somente leitura.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'ID do compromisso é obrigatório.' }, { status: 400 });
    }

    const updatedEvent = await updateAgendaEvent(id, body, session);
    const googlePush = await pushUpsertEventToGoogle(updatedEvent).catch(() => ({ pushed: 0 }));

    return NextResponse.json({
      success: true,
      event: {
        ...updatedEvent,
        googleSynced: Boolean(googlePush.pushed > 0 || updatedEvent.googleSynced),
      },
      googlePush,
    });
  } catch (err) {
    console.error('[PUT /api/agenda-ak] erro:', err);
    return NextResponse.json({ error: 'Erro ao atualizar compromisso.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const access = getAgendaAccess(session);
  if (!access.canEdit) {
    return NextResponse.json(
      { error: 'Sem permissão para excluir compromissos da Agenda do AK.' },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID não informado.' }, { status: 400 });
    }

    await pushDeleteEventsFromGoogle([id]).catch(() => {});
    await deleteAgendaEvent(id);

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    console.error('[DELETE /api/agenda-ak] erro:', err);
    return NextResponse.json({ error: 'Erro ao excluir compromisso.' }, { status: 500 });
  }
}
