import { NextResponse } from 'next/server';
import {
  findDemandByIdOrProtocol,
  updateDemandAndAppendTimeline,
  listAutomationFlows
} from '@/lib/demands-store';
import { handleIncomingFlowMessage } from '@/lib/flow-engine';
import { normalizeWhatsAppPhone } from '@/lib/whatsapp-service';
import { verifyActivepiecesSecret } from '@/lib/activepieces-service';

export const dynamic = 'force-dynamic';

function extractProtocolCode(text = '') {
  const match = String(text || '').match(/#?(AK-\d{4}-\d{4})/i);
  return match ? match[1].toUpperCase() : null;
}

/**
 * Aceita payload direto do Activepieces ({ phone, profileName, text, mediaUrl }),
 * payload Meta Cloud API ou Evolution API.
 */
function parseMotorPayload(body) {
  // 1. Meta Cloud API
  if (body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]) {
    const value = body.entry[0].changes[0].value;
    const msg = value.messages[0];
    const contact = value.contacts?.[0];
    return {
      provider: 'META_CLOUD',
      phone: normalizeWhatsAppPhone(msg.from),
      profileName: contact?.profile?.name || '',
      text:
        msg?.text?.body ||
        msg?.button?.text ||
        msg?.interactive?.button_reply?.title ||
        msg?.interactive?.list_reply?.title ||
        msg?.image?.caption ||
        '',
      mediaUrl: msg?.image?.id ? `meta-media://${msg.image.id}` : null
    };
  }

  // 2. Evolution API
  if (body?.data?.key?.remoteJid) {
    const data = body.data;
    if (data.key?.fromMe) return null;
    const rawJid = String(data.key.remoteJid || '');
    const m = data.message || {};
    return {
      provider: 'EVOLUTION_API',
      phone: normalizeWhatsAppPhone(rawJid.replace(/@s\.whatsapp\.net|@c\.us/gi, '')),
      profileName: data.pushName || '',
      text:
        m.conversation ||
        m.extendedTextMessage?.text ||
        m.buttonsResponseMessage?.selectedDisplayText ||
        m.listResponseMessage?.title ||
        m.imageMessage?.caption ||
        '',
      mediaUrl: m.imageMessage?.url || null
    };
  }

  // 3. Payload direto do Activepieces
  const rawPhone = body?.phone || body?.from || body?.whatsapp || body?.sender;
  if (rawPhone) {
    return {
      provider: 'ACTIVEPIECES',
      phone: normalizeWhatsAppPhone(rawPhone),
      profileName: body?.profileName || body?.name || body?.pushName || '',
      text: body?.text || body?.message || body?.body || '',
      mediaUrl: body?.mediaUrl || body?.imageUrl || null
    };
  }

  return null;
}

/**
 * GET /api/activepieces/motor
 * Health check + lista de fluxos ativos cadastrados no Construtor de Fluxos (ak.app.br).
 */
export async function GET(request) {
  if (!verifyActivepiecesSecret(request)) {
    return NextResponse.json({ error: 'Segredo Activepieces inválido.' }, { status: 401 });
  }

  const flows = await listAutomationFlows();
  return NextResponse.json({
    ok: true,
    service: 'GabinetAK Fluxo Mestre Dinâmico (Activepieces Motor)',
    activeFlowsCount: flows.filter((f) => f.isActive).length,
    flows: flows.map((f) => ({
      id: f.id,
      name: f.name,
      triggerType: f.triggerType,
      triggerValue: f.triggerValue,
      isActive: f.isActive
    }))
  });
}

/**
 * POST /api/activepieces/motor
 * Único endpoint chamado pelo Fluxo Mestre fixo no Activepieces.
 * 1. Vincula protocolo #AK-2026-XXXX (se houver) à demanda no PostgreSQL.
 * 2. Consulta todos os fluxos ativos do Construtor de Fluxos (ak.app.br) ou retoma sessão pausada.
 * 3. Executa ações de CRM/Tags/Sessão e retorna o array ordenado `actions[]`
 *    (delay, send_audio, send_text) para o Activepieces executar dinamicamente no WhatsApp.
 */
export async function POST(request) {
  if (!verifyActivepiecesSecret(request)) {
    return NextResponse.json({ error: 'Segredo Activepieces inválido.' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = parseMotorPayload(body);

    if (!parsed || !parsed.phone) {
      return NextResponse.json({
        ok: true,
        matched: false,
        ignored: true,
        reason: 'Payload sem número de telefone válido.',
        actions: []
      });
    }

    const protocol = extractProtocolCode(parsed.text);
    let linkedDemand = null;

    if (protocol) {
      const existing = await findDemandByIdOrProtocol(protocol);
      if (existing) {
        const updatedRes = await updateDemandAndAppendTimeline(
          existing.id,
          {
            whatsappPhone: parsed.phone,
            whatsappLinkedAt: new Date().toISOString(),
            ...(parsed.profileName && !existing.citizenName ? { citizenName: parsed.profileName } : {}),
            ...(parsed.mediaUrl && !existing.photoUrl ? { photoUrl: parsed.mediaUrl } : {}),
            tags: ['Demanda Portal', 'WhatsApp Vinculado']
          },
          {
            message: `Cidadão vinculou WhatsApp (${parsed.phone}) via Activepieces enviando protocolo #${protocol}${parsed.profileName ? ` — perfil: ${parsed.profileName}` : ''}.`,
            mode: 'SYSTEM_WEBHOOK',
            whatsappStatus: 'SENT',
            authorName: 'Motor Activepieces'
          }
        );
        linkedDemand = updatedRes?.demand || existing;
      }
    }

    // planOnly: true -> atualiza CRM/sessão e devolve `actions[]` ordenadas para o Activepieces disparar
    const executeDirectly = body?.executeDirectly === true;
    const flowResult = await handleIncomingFlowMessage({
      phone: parsed.phone,
      profileName: parsed.profileName,
      text: parsed.text,
      mediaUrl: parsed.mediaUrl,
      demand: linkedDemand,
      planOnly: !executeDirectly
    });

    if (!flowResult) {
      return NextResponse.json({
        ok: true,
        matched: false,
        provider: parsed.provider,
        phone: parsed.phone,
        protocolDetected: protocol,
        demandLinked: Boolean(linkedDemand),
        demandId: linkedDemand?.id || null,
        actions: []
      });
    }

    return NextResponse.json({
      ok: true,
      matched: true,
      provider: parsed.provider,
      phone: parsed.phone,
      protocolDetected: protocol,
      demandLinked: Boolean(linkedDemand),
      demandId: linkedDemand?.id || null,
      flowId: flowResult.flowId,
      flowName: flowResult.flowName,
      stepsExecuted: flowResult.stepsExecuted,
      actions: flowResult.actions || [],
      trace: flowResult.trace || []
    });
  } catch (error) {
    console.error('[POST /api/activepieces/motor] erro:', error);
    return NextResponse.json(
      { ok: false, error: 'Erro ao processar Fluxo Mestre Dinâmico.' },
      { status: 500 }
    );
  }
}
