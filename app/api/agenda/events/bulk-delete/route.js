import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { getAgendaAccess } from '@/lib/agenda-ak-store';
import { bulkDeleteAgendaEvents, previewBulkDeleteEvents } from '@/lib/agenda-service';
import { pushDeleteEventsFromGoogle } from '@/lib/google-calendar-push';

export const dynamic = 'force-dynamic';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const bulkDeleteSchema = z.object({
  startDate: z.string().regex(dateRegex, 'Data inicial inválida'),
  endDate: z.string().regex(dateRegex, 'Data final inválida'),
  calendarId: z.string().optional(),
  confirm: z.literal(true),
});

export async function GET(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  const access = getAgendaAccess(session);
  if (!access.canEdit) {
    return NextResponse.json({ error: 'Sem permissão para excluir compromissos.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate') || '';
    const endDate = searchParams.get('endDate') || '';
    const calendarId = searchParams.get('calendarId') || 'all';

    if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
      return NextResponse.json({ error: 'Informe startDate e endDate no formato YYYY-MM-DD.' }, { status: 400 });
    }
    if (startDate > endDate) {
      return NextResponse.json({ error: 'A data inicial deve ser anterior ou igual à data final.' }, { status: 400 });
    }

    const preview = await previewBulkDeleteEvents({ startDate, endDate, calendarId });
    return NextResponse.json({ success: true, ...preview });
  } catch (err) {
    console.error('[GET /api/agenda/events/bulk-delete]', err);
    return NextResponse.json({ error: 'Erro ao consultar prévia de exclusão.' }, { status: 500 });
  }
}

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  const access = getAgendaAccess(session);
  if (!access.canEdit) {
    return NextResponse.json(
      { error: 'Sem permissão para excluir compromissos da Agenda.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = bulkDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Confirmação e período válido são obrigatórios.', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.startDate > parsed.data.endDate) {
      return NextResponse.json(
        { error: 'A data inicial não pode ser maior que a data final.' },
        { status: 400 }
      );
    }

    // Remove primeiro os vínculos correspondentes no Google Agenda (push unidirecional)
    const preview = await previewBulkDeleteEvents({
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      calendarId: parsed.data.calendarId || 'all',
    });

    if (preview.ids.length > 0) {
      await pushDeleteEventsFromGoogle(preview.ids).catch(() => {});
    }

    const result = await bulkDeleteAgendaEvents({
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      calendarId: parsed.data.calendarId || 'all',
    });

    return NextResponse.json({
      success: true,
      deletedCount: result.deletedCount,
    });
  } catch (err) {
    console.error('[POST /api/agenda/events/bulk-delete]', err);
    return NextResponse.json({ error: 'Erro ao excluir eventos do período.' }, { status: 500 });
  }
}
