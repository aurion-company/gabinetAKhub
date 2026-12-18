import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  readProposalsWithDecisions,
  saveProposalDecision
} from '@/lib/proposal-decisions-store';

export const dynamic = 'force-dynamic';

const VALID_DECISIONS = new Set([
  'PENDENTE',
  'APROVADO',
  'REPROVADO',
  'PENSAR_EM_EQUIPE',
  'REUNIAO_AGENDADA'
]);

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const proposals = await readProposalsWithDecisions();
    return NextResponse.json({
      success: true,
      proposals,
      pendingCount: proposals.filter((p) => !p.decisionStatus || p.decisionStatus === 'PENDENTE').length
    });
  } catch (err) {
    console.error('[GET /api/cockpit/decisions] erro:', err);
    return NextResponse.json({ error: 'Erro ao carregar pautas e decisões.' }, { status: 500 });
  }
}

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const proposalId = String(body.proposalId || '').trim();
    const decisionStatus = String(body.decisionStatus || '').toUpperCase().trim();

    if (!proposalId) {
      return NextResponse.json({ error: 'Identificador da pauta é obrigatório.' }, { status: 400 });
    }
    if (!VALID_DECISIONS.has(decisionStatus)) {
      return NextResponse.json({ error: 'Status de decisão inválido.' }, { status: 400 });
    }

    if (decisionStatus === 'REUNIAO_AGENDADA' && !body.meeting?.date) {
      return NextResponse.json(
        { error: 'Informe a data e horário para agendar a reunião.' },
        { status: 400 }
      );
    }

    const result = await saveProposalDecision({
      proposalId,
      proposalMeta: body.proposalMeta || {},
      decisionStatus,
      deputyComment: body.deputyComment || '',
      meeting: body.meeting || null,
      decidedBy: session.name || 'Deputado André Kubitschek'
    });

    return NextResponse.json({
      success: true,
      ...result
    });
  } catch (err) {
    console.error('[POST /api/cockpit/decisions] erro:', err);
    return NextResponse.json({ error: 'Erro ao registrar decisão do deputado.' }, { status: 500 });
  }
}
