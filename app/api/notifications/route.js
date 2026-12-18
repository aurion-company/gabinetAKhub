import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  markNotificationsRead,
  readTeamNotifications
} from '@/lib/proposal-decisions-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const notifications = await readTeamNotifications();
    const unreadCount = notifications.filter((n) => !n.read).length;
    return NextResponse.json({
      success: true,
      notifications,
      unreadCount
    });
  } catch (err) {
    console.error('[GET /api/notifications] erro:', err);
    return NextResponse.json({ error: 'Erro ao carregar notificações.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const updated = await markNotificationsRead(body.id || null);
    return NextResponse.json({
      success: true,
      notifications: updated,
      unreadCount: updated.filter((n) => !n.read).length
    });
  } catch (err) {
    console.error('[PATCH /api/notifications] erro:', err);
    return NextResponse.json({ error: 'Erro ao atualizar notificações.' }, { status: 500 });
  }
}
