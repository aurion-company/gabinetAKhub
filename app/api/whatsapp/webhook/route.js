import { secretMatches } from '@/lib/server-secrets';
import { NextResponse } from 'next/server';
import {
  findDemandByIdOrProtocol,
  updateDemandAndAppendTimeline
} from '@/lib/demands-store';
import { handleIncomingFlowMessage } from '@/lib/flow-engine';
import { normalizeWhatsAppPhone } from '@/lib/whatsapp-service';

/**
 * Extrai mensagem recebida nos formatos:
 * - Meta WhatsApp Cloud API (entry[].changes[].value.messages[])
 * - Evolution API (event: messages.upsert / data.key.remoteJid)
 * - Payload direto de teste ({ phone, profileName, text, mediaUrl })
 */
function parseIncomingWebhook(body) {
  // 1. Meta Cloud API
  if (body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0]) {
    const value = body.entry[0].changes[0].value;
    const msg = value.messages[0];
    const contact = value.contacts?.[0];
    const text =
      msg?.text?.body ||
      msg?.button?.text ||
      msg?.interactive?.button_reply?.title ||
      msg?.interactive?.list_reply?.title ||
      msg?.image?.caption ||
      '';
    const mediaUrl = msg?.image?.id ? `meta-media://${msg.image.id}` : null;
    return {
      provider: 'META_CLOUD',
      phone: normalizeWhatsAppPhone(msg.from),
      profileName: contact?.profile?.name || '',
      text,
      mediaUrl
    };
  }

  // 2. Evolution API
  if (body?.data?.key?.remoteJid) {
    const data = body.data;
    if (data.key?.fromMe) return null;
    const rawJid = String(data.key.remoteJid || '');
    const phone = normalizeWhatsAppPhone(rawJid.replace(/@s\.whatsapp\.net|@c\.us/gi, ''));
    const m = data.message || {};
    const text =
      m.conversation ||
      m.extendedTextMessage?.text ||
      m.buttonsResponseMessage?.selectedDisplayText ||
      m.listResponseMessage?.title ||
      m.imageMessage?.caption ||
      '';
    const mediaUrl = m.imageMessage?.url || null;
    return {
      provider: 'EVOLUTION_API',
      phone,
      profileName: data.pushName || '',
      text,
      mediaUrl
    };
  }

  // 3. Payload direto (testes locais / integração customizada)
  if (body?.phone || body?.from) {
    return {
      provider: 'DIRECT_WEBHOOK',
      phone: normalizeWhatsAppPhone(body.phone || body.from),
      profileName: body.profileName || body.name || '',
      text: body.text || body.message || '',
      mediaUrl: body.mediaUrl || null
    };
  }

  return null;
}

function extractProtocolCode(text = '') {
  const match = String(text || '').match(/#?(AK-\d{4}-\d{4})/i);
  return match ? match[1].toUpperCase() : null;
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (mode === 'subscribe' && secretMatches(token, expectedToken)) {
    return new NextResponse(challenge || 'OK', { status: 200 });
  }

  return NextResponse.json({
    ok: true,
    service: 'GabinetAK WhatsApp Passive Webhook',
    supportedProviders: ['META_CLOUD', 'EVOLUTION_API', 'DIRECT_WEBHOOK']
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = parseIncomingWebhook(body);

    if (!parsed || !parsed.phone) {
      return NextResponse.json({ ok: true, ignored: true, reason: 'Evento sem mensagem de entrada do cidadão.' });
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
            message: `Cidadão vinculou WhatsApp (${parsed.phone}) enviando protocolo #${protocol}${parsed.profileName ? ` — perfil: ${parsed.profileName}` : ''}.`,
            mode: 'SYSTEM_WEBHOOK',
            whatsappStatus: 'SENT',
            authorName: 'Webhook WhatsApp'
          }
        );
        linkedDemand = updatedRes?.demand || existing;
      }
    }

    // Executa o motor de fluxos passivos (ou retoma sessão pausada em Aguardar Resposta)
    const flowResult = await handleIncomingFlowMessage({
      phone: parsed.phone,
      profileName: parsed.profileName,
      text: parsed.text,
      mediaUrl: parsed.mediaUrl,
      demand: linkedDemand
    });

    return NextResponse.json({
      ok: true,
      provider: parsed.provider,
      phone: parsed.phone,
      protocolDetected: protocol,
      demandLinked: Boolean(linkedDemand),
      demandId: linkedDemand?.id || null,
      flowExecution: flowResult
    });
  } catch (error) {
    console.error('[POST /api/whatsapp/webhook] erro:', error);
    return NextResponse.json(
      { ok: false, error: 'Erro ao processar webhook do WhatsApp.' },
      { status: 500 }
    );
  }
}
