import {
  listAutomationFlows,
  getActiveFlowSession,
  upsertFlowSession,
  updateDemandAndAppendTimeline
} from '@/lib/demands-store';
import {
  interpolateTemplate,
  sendWhatsAppText,
  sendWhatsAppAudioPTT,
  normalizeWhatsAppPhone
} from '@/lib/whatsapp-service';
import { resolvePublicMediaUrl } from '@/lib/activepieces-service';

function matchesTrigger(flow, incomingText = '') {
  if (!flow?.isActive) return false;
  const text = String(incomingText || '').trim().toLowerCase();
  const val = String(flow.triggerValue || '').trim().toLowerCase();
  if (flow.triggerType === 'FIRST_MESSAGE') return text.length > 0;
  if (!val) return false;
  return text.includes(val);
}

/**
 * Executa um grafo de fluxo (estilo n8n) a partir de um nó inicial até finalizar ou pausar em Aguardar Resposta.
 */
export async function executeFlowGraph({
  flow,
  startNodeId = null,
  phone,
  demand = null,
  incomingText = '',
  incomingMediaUrl = null,
  profileName = '',
  dryRun = false,
  planOnly = false
}) {
  const nodes = Array.isArray(flow?.nodesJson) ? flow.nodesJson : [];
  const edges = Array.isArray(flow?.edgesJson) ? flow.edgesJson : [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  const trace = [];
  const actions = [];
  const vars = {
    nome: demand?.citizenName || profileName || 'cidadão(ã)',
    protocolo: demand?.protocol || 'AK-2026-0000',
    ra: demand?.ra || 'Distrito Federal',
    tema: demand?.category || 'Demanda Cidadã',
    oficio: demand?.officialDocRef || ''
  };

  let current = startNodeId ? nodeMap.get(startNodeId) : nodes.find((n) => n.type === 'trigger');
  let guard = 0;

  while (current && guard < 20) {
    guard += 1;
    const data = current.data || {};
    let nextEdge = null;

    if (current.type === 'trigger') {
      trace.push({
        nodeId: current.id,
        type: 'trigger',
        label: data.label || 'Gatilho',
        detail: `Acionado por "${data.triggerValue || flow.triggerValue}"`
      });
      nextEdge = edges.find((e) => e.source === current.id);
    } else if (current.type === 'audio') {
      const delaySec = Number(data.delaySeconds || 0);
      const absoluteAudioUrl = resolvePublicMediaUrl(data.audioUrl);
      if (planOnly) {
        if (delaySec > 0) {
          actions.push({ type: 'delay', seconds: delaySec });
        }
        if (absoluteAudioUrl) {
          actions.push({
            type: 'send_audio',
            phone: normalizeWhatsAppPhone(phone),
            audioUrl: absoluteAudioUrl,
            ptt: true,
            label: data.label || 'Áudio do André (PTT)'
          });
        }
        trace.push({
          nodeId: current.id,
          type: 'audio',
          label: data.label || 'Áudio do André (PTT)',
          detail: absoluteAudioUrl
            ? `Ação agendada para Activepieces: Áudio PTT (delay ${delaySec}s)`
            : `Slot de áudio sem arquivo anexado ainda (ignorado no Activepieces)`
        });
      } else {
        const res = await sendWhatsAppAudioPTT({
          phone,
          audioUrl: data.audioUrl,
          delaySeconds: delaySec,
          dryRun
        });
        trace.push({
          nodeId: current.id,
          type: 'audio',
          label: data.label || 'Áudio do André (PTT)',
          detail: data.audioUrl
            ? `Áudio PTT enviado (delay ${delaySec}s) — status: ${res.status}`
            : `Slot de áudio sem arquivo anexado ainda (delay ${delaySec}s) — status: ${res.status}`,
          result: res
        });
      }
      nextEdge = edges.find((e) => e.source === current.id);
    } else if (current.type === 'message') {
      const rendered = interpolateTemplate(data.text || '', vars);
      const buttons = Array.isArray(data.buttons) ? data.buttons : [];
      if (planOnly) {
        if (rendered) {
          actions.push({
            type: 'send_text',
            phone: normalizeWhatsAppPhone(phone),
            text: rendered,
            buttons,
            label: data.label || 'Enviar Mensagem'
          });
        }
        trace.push({
          nodeId: current.id,
          type: 'message',
          label: data.label || 'Enviar Mensagem',
          detail: rendered,
          buttons
        });
      } else {
        const res = await sendWhatsAppText({
          phone,
          text: rendered,
          buttons,
          dryRun
        });
        trace.push({
          nodeId: current.id,
          type: 'message',
          label: data.label || 'Enviar Mensagem',
          detail: rendered,
          buttons,
          result: res
        });
      }
      nextEdge = edges.find((e) => e.source === current.id);
    } else if (current.type === 'wait_input') {
      const afterWaitEdge = edges.find((e) => e.source === current.id);
      if (!dryRun && phone) {
        await upsertFlowSession({
          cabinetId: flow.cabinetId || 'cab_01',
          flowId: flow.id,
          whatsappPhone: normalizeWhatsAppPhone(phone),
          demandId: demand?.id || null,
          currentNodeId: afterWaitEdge?.target || '',
          awaitingField: data.saveField || 'citizenName',
          variablesJson: vars,
          status: 'WAITING_INPUT'
        });
        trace.push({
          nodeId: current.id,
          type: 'wait_input',
          label: data.label || 'Aguardar Resposta',
          detail: `Fluxo pausado aguardando resposta do cidadão para salvar em "${data.saveField || 'citizenName'}"`
        });
        break;
      } else {
        trace.push({
          nodeId: current.id,
          type: 'wait_input',
          label: data.label || 'Aguardar Resposta',
          detail: `[Simulação] Pausaria aguardando campo "${data.saveField || 'citizenName'}" e continuaria após resposta`
        });
        nextEdge = afterWaitEdge;
      }
    } else if (current.type === 'condition') {
      const hasReply = Boolean(incomingText || incomingMediaUrl || dryRun);
      const branch = hasReply ? 'true' : 'false';
      trace.push({
        nodeId: current.id,
        type: 'condition',
        label: data.label || 'Condição (SE / SENÃO)',
        detail: `Avaliado ramo "${branch === 'true' ? 'SIM (Verdadeiro)' : 'NÃO (Falso)'}"`
      });
      nextEdge =
        edges.find((e) => e.source === current.id && e.sourceHandle === branch) ||
        edges.find((e) => e.source === current.id);
    } else if (current.type === 'crm_action') {
      const tags = Array.isArray(data.tags) ? data.tags : [];
      if (!dryRun && demand?.id) {
        await updateDemandAndAppendTimeline(
          demand.id,
          {
            tags,
            ...(data.newStatus ? { status: data.newStatus } : {}),
            ...(data.handoffQueue ? { assignedTo: data.handoffQueue } : {})
          },
          {
            message: `Fluxo "${flow.name}" aplicou tags [${tags.join(', ')}] e encaminhou para ${data.handoffQueue || 'Equipe'}.`,
            mode: 'SYSTEM_WEBHOOK',
            whatsappStatus: 'SENT',
            authorName: 'Automação WhatsApp'
          }
        );
      }
      trace.push({
        nodeId: current.id,
        type: 'crm_action',
        label: data.label || 'Ação CRM',
        detail: `Tags: [${tags.join(', ')}] | Status: ${data.newStatus || 'mantido'} | Fila: ${data.handoffQueue || 'Equipe'}`
      });
      nextEdge = edges.find((e) => e.source === current.id);
    }

    current = nextEdge ? nodeMap.get(nextEdge.target) : null;
  }

  return {
    flowId: flow.id,
    flowName: flow.name,
    stepsExecuted: trace.length,
    actions,
    trace
  };
}

/**
 * Processa mensagem recebida no Webhook do WhatsApp:
 * 1) Retoma FlowSession pausada em WAITING_INPUT (salvando nome/foto/complemento na demanda); ou
 * 2) Encontra fluxo ativo compatível com o gatilho (ex.: #AK-2026) e executa.
 */
export async function handleIncomingFlowMessage({ phone, text, profileName, mediaUrl, demand, planOnly = false }) {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  if (!cleanPhone) return null;

  const flows = await listAutomationFlows();
  const activeSession = await getActiveFlowSession(cleanPhone);

  if (activeSession && activeSession.currentNodeId) {
    const flow = flows.find((f) => f.id === activeSession.flowId && f.isActive);
    if (flow) {
      // Salva o dado coletado na demanda vinculada
      const targetDemandId = activeSession.demandId || demand?.id;
      if (targetDemandId) {
        const patch = {};
        const emailMatch = String(text || '').match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        if (emailMatch) {
          patch.citizenEmail = emailMatch[0].toLowerCase();
        }
        if (activeSession.awaitingField === 'citizenName' && text) {
          patch.citizenName = text.slice(0, 120);
        } else if (activeSession.awaitingField === 'citizenEmail' && emailMatch) {
          patch.citizenEmail = emailMatch[0].toLowerCase();
        } else if (activeSession.awaitingField === 'photoUrl' && mediaUrl) {
          patch.photoUrl = mediaUrl;
        } else if (text && !emailMatch) {
          patch.description = `${demand?.description || ''}\n[Complemento WhatsApp]: ${text}`.trim();
        }
        if (mediaUrl && !patch.photoUrl) patch.photoUrl = mediaUrl;

        await updateDemandAndAppendTimeline(targetDemandId, patch, {
          message: `Cidadão respondeu no WhatsApp (${activeSession.awaitingField}): "${text || 'Foto anexada'}".`,
          mode: 'SYSTEM_WEBHOOK',
          whatsappStatus: 'SENT',
          authorName: profileName || 'Cidadão (WhatsApp)'
        });
      }

      await upsertFlowSession({ ...activeSession, status: 'COMPLETED' });
      return executeFlowGraph({
        flow,
        startNodeId: activeSession.currentNodeId,
        phone: cleanPhone,
        demand,
        incomingText: text,
        incomingMediaUrl: mediaUrl,
        profileName,
        dryRun: false,
        planOnly
      });
    }
  }

  const matchedFlow = flows.find((f) => matchesTrigger(f, text));
  if (!matchedFlow) return null;

  return executeFlowGraph({
    flow: matchedFlow,
    phone: cleanPhone,
    demand,
    incomingText: text,
    incomingMediaUrl: mediaUrl,
    profileName,
    dryRun: false,
    planOnly
  });
}
