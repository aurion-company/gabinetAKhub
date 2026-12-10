import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import {
  listDemandTags,
  createDemandTag,
  deleteDemandTag,
  listCabinetAttendants
} from '@/lib/demands-store';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const [tags, attendants] = await Promise.all([
    listDemandTags(),
    listCabinetAttendants(session.cabinetId || 'cab_01', session)
  ]);

  return NextResponse.json({
    success: true,
    tags,
    attendants,
    currentUser: {
      userId: session.userId,
      email: session.email,
      role: session.role,
      canDelete: requireRole(session, ['MASTER', 'POLITICO'])
    }
  });
}

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const tags = await createDemandTag({ name: body?.name, color: body?.color });
    return NextResponse.json({ success: true, tags }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err?.message || 'Erro ao criar tag.' }, { status: 400 });
  }
}

export async function DELETE(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const name = searchParams.get('name');
  if (!name) {
    return NextResponse.json({ error: 'Nome da tag é obrigatório.' }, { status: 400 });
  }

  const tags = await deleteDemandTag(name);
  return NextResponse.json({ success: true, tags });
}
