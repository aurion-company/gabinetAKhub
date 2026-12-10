/**
 * Serviço Unificado de WhatsApp — GabinetAK HUB
 * Suporta Evolution API e WhatsApp Cloud API Oficial (Meta), com modo simulado seguro para testes locais.
 */

export const OFFICIAL_ANDRE_WHATSAPP = process.env.NEXT_PUBLIC_ANDRE_WHATSAPP || '5561999531555';

export const DEMAND_STATUS_META = {
  RECEBIDA: { label: 'Recebida', color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.16)' },
  EM_ANALISE: { label: 'Em Análise', color: '#F59E0B', bg: 'rgba(245, 158, 11, 0.16)' },
  OFICIO_GDF: { label: 'Ofício Protocolado no GDF', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.18)' },
  EM_EXECUCAO: { label: 'Em Execução', color: '#06B6D4', bg: 'rgba(6, 182, 212, 0.18)' },
  CONCLUIDA: { label: 'Concluída', color: '#10B981', bg: 'rgba(16, 185, 129, 0.18)' },
  ARQUIVADA: { label: 'Arquivada', color: '#94A3B8', bg: 'rgba(148, 163, 184, 0.16)' }
};

export const DEFAULT_STATUS_TEMPLATES = {
  RECEBIDA:
    'Olá {{nome}}! Confirmamos o recebimento da sua demanda #{{protocolo}} ({{ra}} — {{tema}}). Nossa equipe já registrou seu pedido no Gabinete do Deputado André Kubitschek.',
  EM_ANALISE:
    'Olá {{nome}}! Atualização da sua demanda #{{protocolo}} ({{ra}}): nossa assessoria técnica iniciou a análise do seu relato para preparar o encaminhamento oficial junto ao GDF.',
  OFICIO_GDF:
    'Olá {{nome}}! Atualização da sua demanda #{{protocolo}} ({{ra}}): o Gabinete do André Kubitschek acabou de protocolar o ofício oficial junto ao GDF{{oficio}}. Seguimos acompanhando e te avisamos por aqui!',
  EM_EXECUCAO:
    'Olá {{nome}}! Boa notícia sobre a demanda #{{protocolo}} ({{ra}}): o órgão responsável do GDF confirmou que o serviço entrou em fase de execução. Continuamos fiscalizando até a conclusão!',
  CONCLUIDA:
    'Olá {{nome}}! Sua demanda #{{protocolo}} ({{ra}}) foi marcada como CONCLUÍDA. Obrigado por participar do Mandato Vivo do André Kubitschek! Se precisar de algo mais, é só chamar por aqui.',
  ARQUIVADA:
    'Olá {{nome}}! Informamos que a demanda #{{protocolo}} ({{ra}}) foi arquivada no histórico do gabinete. Caso deseje reabrir ou enviar novas informações, basta responder esta mensagem.'
};

export function normalizeDemandStatus(status = 'RECEBIDA') {
  const s = String(status).toUpperCase().trim();
  if (s === 'ABERTO') return 'RECEBIDA';
  if (s === 'EM_ANDAMENTO') return 'EM_ANALISE';
  if (s === 'CONCLUIDO') return 'CONCLUIDA';
  if (s === 'CANCELADO') return 'ARQUIVADA';
  return DEMAND_STATUS_META[s] ? s : 'RECEBIDA';
}

export function normalizeWhatsAppPhone(raw = '') {
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function formatWhatsAppDisplay(phone = '') {
  const d = String(phone).replace(/\D/g, '');
  if (d.length === 13 && d.startsWith('55')) {
    return `+55 (${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
  }
  if (d.length === 12 && d.startsWith('55')) {
    return `+55 (${d.slice(2, 4)}) ${d.slice(4, 8)}-${d.slice(8)}`;
  }
  return phone || '';
}

export function interpolateTemplate(template = '', vars = {}) {
  const oficioText = vars.oficio ? ` (${vars.oficio})` : '';
  return String(template)
    .replace(/\{\{\s*nome\s*\}\}/gi, vars.nome || 'cidadão(ã)')
    .replace(/\{\{\s*protocolo\s*\}\}/gi, vars.protocolo || '')
    .replace(/\{\{\s*ra\s*\}\}/gi, vars.ra || 'Distrito Federal')
    .replace(/\{\{\s*tema\s*\}\}/gi, vars.tema || 'Demanda Cidadã')
    .replace(/\{\{\s*oficio\s*\}\}/gi, oficioText);
}

export function buildPublicWhatsAppUrl({ protocol, ra, category, description, phone = null }) {
  const targetPhone = normalizeWhatsAppPhone(phone) || OFFICIAL_ANDRE_WHATSAPP;
  const shortDesc = String(description || '').trim().replace(/\s+/g, ' ').slice(0, 140);
  const message = `Olá André! Acabei de registrar a demanda #${protocol} (${ra} - ${category}): ${shortDesc}`;
  return {
    message,
    url: `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`
  };
}

function resolveProviderConfig() {
  const provider = (process.env.WHATSAPP_PROVIDER || '').toLowerCase().trim();
  const evoUrl = (process.env.EVOLUTION_API_URL || '').replace(/\/+$/, '');
  const evoKey = process.env.EVOLUTION_API_KEY || '';
  const evoInstance = process.env.EVOLUTION_INSTANCE || '';

  const metaPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  const metaToken = process.env.WHATSAPP_API_TOKEN || process.env.WHATSAPP_ACCESS_TOKEN || '';

  if ((provider === 'evolution' || (!provider && evoUrl)) && evoUrl && evoKey && evoInstance) {
    return { type: 'evolution', evoUrl, evoKey, evoInstance };
  }
  if ((provider === 'meta' || (!provider && metaPhoneId)) && metaPhoneId && metaToken) {
    return { type: 'meta', metaPhoneId, metaToken };
  }
  return { type: 'simulated' };
}

/**
 * Envia mensagem de texto (ou botões interativos) via Evolution API / Meta Cloud API.
 */
export async function sendWhatsAppText({ phone, text, buttons = [], dryRun = false }) {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  if (!cleanPhone) {
    return { status: 'NO_WHATSAPP', provider: 'none', messageId: null, error: 'Telefone não vinculado.' };
  }

  const cfg = resolveProviderConfig();
  if (dryRun || cfg.type === 'simulated') {
    return {
      status: 'SIMULATED',
      provider: dryRun ? 'simulator' : 'simulated',
      messageId: `sim_txt_${Date.now()}`,
      to: cleanPhone,
      preview: text
    };
  }

  try {
    if (cfg.type === 'evolution') {
      const formattedText =
        Array.isArray(buttons) && buttons.length > 0
          ? `${text}\n\n${buttons.map((b, i) => `${i + 1}. ${b}`).join('\n')}`
          : text;

      const res = await fetch(`${cfg.evoUrl}/message/sendText/${cfg.evoInstance}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.evoKey
        },
        body: JSON.stringify({
          number: cleanPhone,
          text: formattedText,
          delay: 1200
        }),
        signal: AbortSignal.timeout(10000)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { status: 'FAILED', provider: 'evolution', messageId: null, error: data?.message || `HTTP ${res.status}` };
      }
      return {
        status: 'SENT',
        provider: 'evolution',
        messageId: data?.key?.id || `evo_${Date.now()}`,
        to: cleanPhone
      };
    }

    // Meta Cloud API Oficial
    const hasButtons = Array.isArray(buttons) && buttons.length > 0;
    const payload = hasButtons
      ? {
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: text.slice(0, 1024) },
            action: {
              buttons: buttons.slice(0, 3).map((label, idx) => ({
                type: 'reply',
                reply: { id: `btn_${idx + 1}`, title: String(label).slice(0, 20) }
              }))
            }
          }
        }
      : {
          messaging_product: 'whatsapp',
          to: cleanPhone,
          type: 'text',
          text: { body: text }
        };

    const res = await fetch(`https://graph.facebook.com/v20.0/${cfg.metaPhoneId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.metaToken}`
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { status: 'FAILED', provider: 'meta', messageId: null, error: data?.error?.message || `HTTP ${res.status}` };
    }
    return {
      status: 'SENT',
      provider: 'meta',
      messageId: data?.messages?.[0]?.id || `meta_${Date.now()}`,
      to: cleanPhone
    };
  } catch (err) {
    return { status: 'FAILED', provider: cfg.type, messageId: null, error: err?.message || 'Erro de rede WhatsApp' };
  }
}

/**
 * Envia Áudio como Voice Note nativo (PTT) no WhatsApp com simulação opcional de "gravando áudio".
 */
export async function sendWhatsAppAudioPTT({ phone, audioUrl, delaySeconds = 4, dryRun = false }) {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  if (!cleanPhone) {
    return { status: 'NO_WHATSAPP', provider: 'none', messageId: null };
  }
  if (!audioUrl) {
    return { status: 'SIMULATED', provider: 'no-audio-uploaded', messageId: `sim_aud_empty_${Date.now()}` };
  }

  const publicBase = (process.env.PUBLIC_APP_URL || 'https://ak.app.br').replace(/\/+$/, '');
  const fullAudioUrl = audioUrl.startsWith('http') ? audioUrl : `${publicBase}${audioUrl.startsWith('/') ? '' : '/'}${audioUrl}`;

  const cfg = resolveProviderConfig();
  if (dryRun || cfg.type === 'simulated') {
    return {
      status: 'SIMULATED',
      provider: dryRun ? 'simulator' : 'simulated',
      messageId: `sim_ptt_${Date.now()}`,
      to: cleanPhone,
      audioUrl: fullAudioUrl,
      delaySeconds
    };
  }

  try {
    if (cfg.type === 'evolution') {
      const res = await fetch(`${cfg.evoUrl}/message/sendWhatsAppAudio/${cfg.evoInstance}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.evoKey
        },
        body: JSON.stringify({
          number: cleanPhone,
          audio: fullAudioUrl,
          delay: Math.max(0, Number(delaySeconds) || 0) * 1000,
          encoding: true
        }),
        signal: AbortSignal.timeout(15000)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return { status: 'FAILED', provider: 'evolution', messageId: null, error: data?.message || `HTTP ${res.status}` };
      }
      return {
        status: 'SENT',
        provider: 'evolution',
        messageId: data?.key?.id || `evo_ptt_${Date.now()}`,
        to: cleanPhone
      };
    }

    // Meta Cloud API Oficial (áudio com voice: true)
    const res = await fetch(`https://graph.facebook.com/v20.0/${cfg.metaPhoneId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.metaToken}`
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'audio',
        audio: { link: fullAudioUrl, voice: true }
      }),
      signal: AbortSignal.timeout(15000)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { status: 'FAILED', provider: 'meta', messageId: null, error: data?.error?.message || `HTTP ${res.status}` };
    }
    return {
      status: 'SENT',
      provider: 'meta',
      messageId: data?.messages?.[0]?.id || `meta_ptt_${Date.now()}`,
      to: cleanPhone
    };
  } catch (err) {
    return { status: 'FAILED', provider: cfg.type, messageId: null, error: err?.message || 'Erro de envio PTT' };
  }
}
