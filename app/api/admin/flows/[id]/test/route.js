import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import { listAutomationFlows } from '@/lib/demands-store';
import { executeFlowGraph } from '@/lib/flow-engine';

export async function POST(request, { params }) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }
  if (!requireRole(session, ['MASTER'])) {
    return NextResponse.json(
      { error: 'Acesso restrito ao perfil Admin Master.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const flows = await listAutomationFlows(session.cabinetId || 'cab_01');
    const savedFlow = flows.find((f) => f.id === params?.id);

    const flowToRun =
      body?.nodesJson && Array.isArray(body.nodesJson)
        ? {
            ...(savedFlow || { id: params?.id || 'draft', name: body?.name || 'Fluxo em edição' }),
            nodesJson: body.nodesJson,
            edgesJson: Array.isArray(body.edgesJson) ? body.edgesJson : []
          }
        : savedFlow;

    if (!flowToRun) {
      return NextResponse.json({ error: 'Fluxo não encontrado.' }, { status: 404 });
    }

    const result = await executeFlowGraph({
      flow: flowToRun,
      phone: body?.phone || '5561999990000',
      profileName: body?.profileName || 'Maria Silva (Simulação)',
      incomingText:
        body?.incomingText ||
        'Olá André! Acabei de registrar a demanda #AK-2026-0482 (Ceilândia - Infraestrutura & Asfalto): Iluminação queimada na parada da QNM 18.',
      demand: {
        id: 'sim_demand',
        protocol: body?.protocol || 'AK-2026-0482',
        ra: body?.ra || 'Ceilândia',
        category: body?.category || 'Infraestrutura & Asfalto',
        citizenName: body?.profileName || 'Maria Silva'
      },
      dryRun: true
    });

    return NextResponse.json({
      success: true,
      dryRun: true,
      flowId: flowToRun.id,
      flowName: flowToRun.name,
      trace: result.trace
    });
  } catch (err) {
    console.error('[POST /api/admin/flows/:id/test] erro:', err);
    return NextResponse.json({ error: 'Erro ao simular fluxo.' }, { status: 500 });
  }
}
