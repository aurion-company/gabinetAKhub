import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/auth';
import { normalizeWhatsAppPhone } from '@/lib/whatsapp-service';
import {
  getCalendarSettings,
  getUserKeyFromSession,
  listCalendars,
  saveCalendarSettings,
} from '@/lib/agenda-service';

export const dynamic = 'force-dynamic';

const settingsSchema = z.object({
  dailyNotifyEnabled: z.boolean(),
  notifyHour: z.number().int().min(0).max(23),
  notifyCalendarIds: z.array(z.string()).default([]),
  notifyPhones: z.array(z.string()).default([]),
  allowDragAndDrop: z.boolean().default(true),
});

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const userKey = getUserKeyFromSession(session);
    const [settings, calendars] = await Promise.all([
      getCalendarSettings(userKey),
      listCalendars(),
    ]);
    return NextResponse.json({ success: true, settings, calendars });
  } catch (err) {
    console.error('[GET /api/agenda/settings]', err);
    return NextResponse.json({ error: 'Erro ao carregar configurações da agenda.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = settingsSchema.safeParse({
      dailyNotifyEnabled: Boolean(body?.dailyNotifyEnabled),
      notifyHour: Number(body?.notifyHour ?? 7),
      notifyCalendarIds: Array.isArray(body?.notifyCalendarIds) ? body.notifyCalendarIds : [],
      notifyPhones: Array.isArray(body?.notifyPhones) ? body.notifyPhones : [],
      allowDragAndDrop: body?.allowDragAndDrop !== undefined ? Boolean(body.allowDragAndDrop) : true,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Dados inválidos nas configurações.', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const normalizedPhones = parsed.data.notifyPhones
      .map((p) => normalizeWhatsAppPhone(p))
      .filter((p) => Boolean(p && p.length >= 12));

    const userKey = getUserKeyFromSession(session);
    const settings = await saveCalendarSettings(userKey, {
      ...parsed.data,
      notifyPhones: Array.from(new Set(normalizedPhones)),
    });

    return NextResponse.json({ success: true, settings });
  } catch (err) {
    console.error('[PUT /api/agenda/settings]', err);
    return NextResponse.json({ error: 'Erro ao salvar configurações da agenda.' }, { status: 500 });
  }
}
