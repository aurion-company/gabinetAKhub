import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { readUsersOrgStore, writeUsersOrgStore } from '@/lib/users-org-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const data = readUsersOrgStore();
  return NextResponse.json({ success: true, data });
}

export async function PUT(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    if (!Array.isArray(body?.users)) {
      return NextResponse.json({ error: 'Lista de usuários inválida.' }, { status: 400 });
    }
    const saved = writeUsersOrgStore({ users: body.users });
    return NextResponse.json({ success: true, data: saved });
  } catch (err) {
    console.error('[PUT /api/admin/users-org] erro:', err);
    return NextResponse.json({ error: 'Erro ao salvar organograma.' }, { status: 500 });
  }
}
