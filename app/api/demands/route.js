import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import {
  listDemands,
  createDemandRecord,
  updateDemandAndAppendTimeline,
  deleteDemandRecord
} from '@/lib/demands-store';

export async function GET(request) {
  try {
    const session = getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || null;
    const ra = searchParams.get('ra') || null;
    const search = searchParams.get('search') || null;

    const demands = await listDemands({
      cabinetId: null,
      status,
      ra,
      search
    });

    return NextResponse.json(demands);
  } catch (error) {
    console.error('[GET /api/demands] erro:', error);
    return NextResponse.json({ error: 'Erro ao buscar demandas.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const created = await createDemandRecord({
      cabinetId: session.cabinetId || 'cab_01',
      ra: body.ra || 'Brasília / Plano Piloto',
      category: body.category || 'Infraestrutura & Asfalto',
      title: body.title || (body.description || 'Nova Demanda').slice(0, 90),
      description: body.description || body.title || '',
      source: 'CRM_INTERNO',
      status: body.status || 'RECEBIDA',
      priority: body.priority || 'MEDIA',
      citizenName: body.citizenName || null,
      whatsappPhone: body.whatsappPhone || null,
      assignedTo: body.assignedTo || session.email || 'Equipe Gabinete',
      tags: Array.isArray(body.tags) ? body.tags : ['CRM Interno']
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('[POST /api/demands] erro:', error);
    return NextResponse.json({ error: 'Falha ao criar demanda.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const session = getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
    }

    const body = await request.json();
    const { id, status, assignedTo, officialDocRef, priority } = body;
    if (!id) {
      return NextResponse.json({ error: 'ID da demanda é obrigatório.' }, { status: 400 });
    }

    const res = await updateDemandAndAppendTimeline(
      id,
      {
        ...(status ? { status } : {}),
        ...(assignedTo !== undefined ? { assignedTo } : {}),
        ...(officialDocRef !== undefined ? { officialDocRef } : {}),
        ...(priority ? { priority } : {})
      },
      status
        ? {
            message: `Status alterado manualmente para ${status}.`,
            mode: 'MANUAL',
            officialDocRef: officialDocRef || null,
            whatsappStatus: 'NO_WHATSAPP',
            authorUserId: session.userId,
            authorName: session.email || 'Equipe Gabinete'
          }
        : null
    );

    if (!res) {
      return NextResponse.json({ error: 'Demanda não encontrada.' }, { status: 404 });
    }

    return NextResponse.json(res.demand);
  } catch (error) {
    console.error('[PATCH /api/demands] erro:', error);
    return NextResponse.json({ error: 'Falha ao atualizar demanda.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const session = getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }
    if (!requireRole(session, ['MASTER', 'POLITICO'])) {
      return NextResponse.json(
        { error: 'Apenas o Admin Geral ou Admin Master pode excluir demandas.' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID da demanda é obrigatório.' }, { status: 400 });
    }

    const deleted = await deleteDemandRecord(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Demanda não encontrada.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, deletedId: id });
  } catch (error) {
    console.error('[DELETE /api/demands] erro:', error);
    return NextResponse.json({ error: 'Falha ao excluir demanda.' }, { status: 500 });
  }
}
