import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import {
  listAutomationFlows,
  saveAutomationFlow,
  deleteAutomationFlow
} from '@/lib/demands-store';

function assertMaster() {
  const session = getSession();
  if (!session) {
    return { error: NextResponse.json({ error: 'Não autenticado.' }, { status: 401 }) };
  }
  if (!requireRole(session, ['MASTER'])) {
    return {
      error: NextResponse.json(
        { error: 'Acesso restrito ao perfil Admin Master.' },
        { status: 403 }
      )
    };
  }
  return { session };
}

export async function GET(request, { params }) {
  const { session, error } = assertMaster();
  if (error) return error;

  const flows = await listAutomationFlows(session.cabinetId || 'cab_01');
  const flow = flows.find((f) => f.id === params?.id);
  if (!flow) {
    return NextResponse.json({ error: 'Fluxo não encontrado.' }, { status: 404 });
  }
  return NextResponse.json({ success: true, flow });
}

export async function PUT(request, { params }) {
  const { session, error } = assertMaster();
  if (error) return error;

  try {
    const body = await request.json();
    const saved = await saveAutomationFlow(
      {
        ...body,
        id: params?.id
      },
      session.cabinetId || 'cab_01'
    );
    return NextResponse.json({ success: true, flow: saved });
  } catch (err) {
    console.error('[PUT /api/admin/flows/:id] erro:', err);
    return NextResponse.json({ error: 'Erro ao salvar fluxo.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { error } = assertMaster();
  if (error) return error;

  try {
    await deleteAutomationFlow(params?.id);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[DELETE /api/admin/flows/:id] erro:', err);
    return NextResponse.json({ error: 'Erro ao excluir fluxo.' }, { status: 500 });
  }
}
