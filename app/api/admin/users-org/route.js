import { NextResponse } from 'next/server';
import { denyWithoutSession, getSession } from '@/lib/auth';
import { loadUsersOrg, saveUsersOrg } from '@/lib/users-org-db';
import { readUsersOrgStore } from '@/lib/users-org-store';
import { normalizeEmail } from '@/lib/staff-login';

export const dynamic = 'force-dynamic';

const masterEmails = (users) =>
  users
    .filter((u) => u?.role === 'MASTER')
    .map((u) => normalizeEmail(u.email))
    .sort()
    .join();

export async function GET() {
  const denied = denyWithoutSession();
  if (denied) return denied;

  const data = await loadUsersOrg().catch(() => readUsersOrgStore());
  return NextResponse.json({ success: true, data });
}

export async function PUT(request) {
  const denied = denyWithoutSession(['MASTER', 'POLITICO']);
  if (denied) return denied;

  try {
    const body = await request.json().catch(() => ({}));
    if (!Array.isArray(body?.users)) {
      return NextResponse.json({ error: 'Lista de usuários inválida.' }, { status: 400 });
    }

    const current = await loadUsersOrg();
    if (getSession().role !== 'MASTER' && masterEmails(body.users) !== masterEmails(current.users)) {
      return NextResponse.json({ error: 'Só o Admin Master pode alterar o perfil Master.' }, { status: 403 });
    }

    const saved = await saveUsersOrg(body.users);
    return NextResponse.json({ success: true, data: saved });
  } catch (err) {
    console.error('[PUT /api/admin/users-org] erro:', err);
    return NextResponse.json({ error: 'Erro ao salvar organograma.' }, { status: 500 });
  }
}
