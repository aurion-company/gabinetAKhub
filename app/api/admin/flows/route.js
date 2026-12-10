import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import { listAutomationFlows, saveAutomationFlow } from '@/lib/demands-store';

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

export async function GET() {
  const { session, error } = assertMaster();
  if (error) return error;

  try {
    const flows = await listAutomationFlows(session.cabinetId || 'cab_01');
    return NextResponse.json({ success: true, flows });
  } catch (err) {
    console.error('[GET /api/admin/flows] erro:', err);
    return NextResponse.json({ error: 'Erro ao listar fluxos.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { session, error } = assertMaster();
  if (error) return error;

  try {
    const body = await request.json();
    const defaultNodes = [
      {
        id: 'node_trigger_1',
        type: 'trigger',
        position: { x: 80, y: 180 },
        data: {
          label: 'Gatilho WhatsApp',
          triggerType: body?.triggerType || 'CONTAINS_PREFIX',
          triggerValue: body?.triggerValue || '#AK-2026',
          description: 'Dispara quando a mensagem corresponde à regra'
        }
      },
      {
        id: 'node_msg_2',
        type: 'message',
        position: { x: 400, y: 180 },
        data: {
          label: 'Mensagem Inicial',
          text: 'Olá {{nome}}! Recebemos sua mensagem sobre o protocolo #{{protocolo}}.',
          buttons: []
        }
      }
    ];
    const defaultEdges = [
      { id: 'e1-2', source: 'node_trigger_1', target: 'node_msg_2', animated: true }
    ];

    const created = await saveAutomationFlow(
      {
        name: body?.name || 'Novo Fluxo WhatsApp',
        description: body?.description || '',
        isActive: body?.isActive !== undefined ? Boolean(body.isActive) : false,
        triggerType: body?.triggerType || 'CONTAINS_PREFIX',
        triggerValue: body?.triggerValue || '#AK-2026',
        nodesJson: Array.isArray(body?.nodesJson) && body.nodesJson.length ? body.nodesJson : defaultNodes,
        edgesJson: Array.isArray(body?.edgesJson) ? body.edgesJson : defaultEdges
      },
      session.cabinetId || 'cab_01'
    );

    return NextResponse.json({ success: true, flow: created }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/admin/flows] erro:', err);
    return NextResponse.json({ error: 'Erro ao criar fluxo.' }, { status: 500 });
  }
}
