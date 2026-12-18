import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getAgendaAccess } from '@/lib/agenda-ak-store';
import { createCalendar, listCalendars } from '@/lib/agenda-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const calendars = await listCalendars();
    return NextResponse.json({ success: true, calendars });
  } catch (err) {
    console.error('[GET /api/agenda/calendars]', err);
    return NextResponse.json({ error: 'Erro ao listar agendas.' }, { status: 500 });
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
      { error: 'Sem permissão para criar agendas internas.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const name = String(body?.name || '').trim();
    const color = String(body?.color || '#0052CC').trim();
    if (!name) {
      return NextResponse.json({ error: 'Informe o nome da agenda.' }, { status: 400 });
    }
    const calendar = await createCalendar({ name, color });
    return NextResponse.json({ success: true, calendar }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/agenda/calendars]', err);
    return NextResponse.json({ error: 'Erro ao criar agenda.' }, { status: 500 });
  }
}
