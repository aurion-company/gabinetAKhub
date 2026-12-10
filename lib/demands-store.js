import { promises as fs } from 'fs';
import path from 'path';
import { getPublicStore } from '@/lib/mandato-vivo-data';
import { normalizeDemandStatus, normalizeWhatsAppPhone } from '@/lib/whatsapp-service';

const CACHE_DIR = path.join(process.cwd(), '.cache');
const STORE_FILE = path.join(CACHE_DIR, 'demands-flows-store.json');

export function buildDefaultPassiveFlow(cabinetId = 'cab_01') {
  const now = new Date().toISOString();
  return {
    id: 'flow_ak_demanda_portal_default',
    cabinetId,
    name: 'Fluxo Passivo — Demanda Portal (#AK-2026)',
    description:
      'Recebe mensagens iniciadas pelo botão do Portal do Cidadão contendo #AK-2026, envia áudio do André (PTT), coleta nome/foto e realiza transbordo para a equipe.',
    isActive: true,
    triggerType: 'CONTAINS_PREFIX',
    triggerValue: '#AK-2026',
    nodesJson: [
      {
        id: 'node_trigger_1',
        type: 'trigger',
        position: { x: 60, y: 180 },
        data: {
          label: 'Gatilho WhatsApp',
          triggerType: 'CONTAINS_PREFIX',
          triggerValue: '#AK-2026',
          description: 'Dispara quando a mensagem contém o protocolo do portal'
        }
      },
      {
        id: 'node_audio_2',
        type: 'audio',
        position: { x: 340, y: 180 },
        data: {
          label: 'Áudio do André (PTT)',
          audioUrl: '',
          audioName: 'Slot pronto para upload (.mp3, .ogg, .wav)',
          delaySeconds: 4,
          simulateRecording: true
        }
      },
      {
        id: 'node_msg_3',
        type: 'message',
        position: { x: 650, y: 180 },
        data: {
          label: 'Pedir Nome / E-mail / Foto',
          text: 'Olá {{nome}}! Recebi sua demanda #{{protocolo}} sobre {{tema}} em {{ra}}. Para agilizarmos o ofício junto ao GDF e enviarmos cópia do protocolo por e-mail, pode nos informar seu *e-mail* e, se tiver, enviar uma foto do local?',
          buttons: ['Informar meu e-mail', 'Enviar foto agora']
        }
      },
      {
        id: 'node_wait_4',
        type: 'wait_input',
        position: { x: 960, y: 180 },
        data: {
          label: 'Aguardar E-mail / Foto',
          saveField: 'citizenEmail',
          timeoutMinutes: 60,
          promptHint: 'Salva o e-mail (e foto/complemento) automaticamente na ficha da demanda no CRM'
        }
      },
      {
        id: 'node_cond_5',
        type: 'condition',
        position: { x: 1250, y: 180 },
        data: {
          label: 'Respondeu no prazo?',
          conditionType: 'HAS_REPLY',
          expectedValue: ''
        }
      },
      {
        id: 'node_msg_6',
        type: 'message',
        position: { x: 1550, y: 110 },
        data: {
          label: 'Confirmação + LGPD',
          text: 'Perfeito, {{nome}}! Sua demanda #{{protocolo}} está vinculada ao seu WhatsApp. Assim que protocolarmos o ofício no GDF, avisaremos você por aqui. (Tratamento institucional conforme LGPD — Lei 13.709/2018).',
          buttons: []
        }
      },
      {
        id: 'node_crm_7',
        type: 'crm_action',
        position: { x: 1860, y: 110 },
        data: {
          label: 'CRM: Tags + Transbordo',
          tags: ['Demanda Portal', 'Base Quente - Demanda'],
          newStatus: 'EM_ANALISE',
          handoffQueue: 'Equipe Demandas / Call Center'
        }
      }
    ],
    edgesJson: [
      { id: 'e1-2', source: 'node_trigger_1', target: 'node_audio_2', animated: true },
      { id: 'e2-3', source: 'node_audio_2', target: 'node_msg_3', animated: true },
      { id: 'e3-4', source: 'node_msg_3', target: 'node_wait_4', animated: true },
      { id: 'e4-5', source: 'node_wait_4', target: 'node_cond_5', animated: true },
      { id: 'e5-6', source: 'node_cond_5', sourceHandle: 'true', target: 'node_msg_6', label: 'Sim', animated: true },
      { id: 'e6-7', source: 'node_msg_6', target: 'node_crm_7', animated: true }
    ],
    createdAt: now,
    updatedAt: now
  };
}

const DEFAULT_TAGS_CATALOG = [
  { name: 'Demanda Portal', color: '#06B6D4' },
  { name: 'WhatsApp Vinculado', color: '#10B981' },
  { name: 'Urgente', color: '#EF4444' },
  { name: 'Ofício GDF', color: '#8B5CF6' },
  { name: 'Base Quente - Demanda', color: '#F59E0B' },
  { name: 'Aguardando Retorno', color: '#64748B' }
];

function buildDefaultStore() {
  return {
    demands: [],
    flows: [buildDefaultPassiveFlow('cab_01')],
    sessions: [],
    tagsCatalog: DEFAULT_TAGS_CATALOG,
    whatsappSettings: {
      targetPhone: process.env.OFFICIAL_ANDRE_WHATSAPP || '5561999531555',
      candidateName: 'André Kubitschek',
      updatedAt: new Date().toISOString()
    }
  };
}

async function readLocalStore() {
  try {
    const raw = await fs.readFile(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.flows) || parsed.flows.length === 0) {
      parsed.flows = [buildDefaultPassiveFlow('cab_01')];
    }
    if (!Array.isArray(parsed.demands)) parsed.demands = [];
    if (!Array.isArray(parsed.sessions)) parsed.sessions = [];
    return parsed;
  } catch {
    const fresh = buildDefaultStore();
    await writeLocalStore(fresh);
    return fresh;
  }
}

async function writeLocalStore(data) {
  try {
    await fs.mkdir(CACHE_DIR, { recursive: true });
    await fs.writeFile(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.warn('[DemandsStore] Falha ao persistir cache local:', err?.message);
  }
}

async function getPrismaSafe() {
  try {
    const mod = await import('@/lib/prisma');
    return mod.default || null;
  } catch {
    return null;
  }
}

async function ensureCabinetExists(prisma, cabinetId = 'cab_01') {
  let cab = await prisma.cabinet.findUnique({ where: { id: cabinetId } }).catch(() => null);
  if (!cab) {
    cab = await prisma.cabinet.findFirst().catch(() => null);
  }
  if (!cab) {
    cab = await prisma.cabinet.create({
      data: {
        id: cabinetId,
        name: 'Gabinete André Kubitschek',
        candidateName: 'André Kubitschek',
        state: 'DF',
        city: 'Brasília',
        plan: 'ENTERPRISE'
      }
    });
  }
  return cab;
}

export function syncDemandToPublicProtocolStore(demand) {
  if (!demand?.protocol) return;
  const pubStore = getPublicStore();
  const status = normalizeDemandStatus(demand.status);
  const createdStr = new Date(demand.createdAt || Date.now()).toLocaleDateString('pt-BR');
  const order = ['RECEBIDA', 'EM_ANALISE', 'OFICIO_GDF', 'EM_EXECUCAO', 'CONCLUIDA'];
  const currentIdx = order.indexOf(status);

  pubStore.demands.set(demand.protocol, {
    protocol: demand.protocol,
    title: demand.title,
    category: demand.category,
    ra: demand.ra,
    status,
    officialDocRef: demand.officialDocRef || null,
    publicSteps: [
      { step: 'Demanda recebida com consentimento LGPD no Portal do Cidadão', done: true, date: createdStr },
      { step: 'Em análise técnica pela assessoria do Gabinete AK', done: currentIdx >= 1, date: currentIdx >= 1 ? 'Concluído' : 'Prazo: até 48h' },
      {
        step: `Ofício protocolado junto ao órgão executor do GDF${demand.officialDocRef ? ` (${demand.officialDocRef})` : ''}`,
        done: currentIdx >= 2,
        date: currentIdx >= 2 ? 'Protocolado' : 'Aguardando etapa anterior'
      },
      { step: 'Em execução pelo órgão responsável do GDF', done: currentIdx >= 3, date: currentIdx >= 3 ? 'Em andamento' : 'Aguardando GDF' },
      { step: 'Devolutiva oficial e conclusão da demanda', done: currentIdx >= 4, date: currentIdx >= 4 ? 'Concluída' : 'Aguardando conclusão' }
    ],
    createdAt: demand.createdAt,
    updatedAt: demand.updatedAt || demand.createdAt
  });
}

export async function generateUniqueProtocol() {
  const year = new Date().getFullYear();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `AK-${year}-${num}`;
}

export async function createDemandRecord({
  cabinetId = 'cab_01',
  ra,
  category,
  title,
  description,
  photoUrl = null,
  source = 'PORTAL_CIDADAO',
  priority = 'MEDIA',
  status = 'RECEBIDA',
  citizenName = null,
  citizenEmail = null,
  whatsappPhone = null,
  consentIp = null,
  assignedTo = null,
  tags = []
}) {
  const protocol = await generateUniqueProtocol();
  const nowIso = new Date().toISOString();
  const cleanTitle = title || `${category} — ${String(description || '').slice(0, 80)}`;
  const cleanStatus = normalizeDemandStatus(status);
  const cleanPhone = whatsappPhone ? normalizeWhatsAppPhone(whatsappPhone) : null;
  const initialUpdate = {
    id: `upd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    previousStatus: null,
    newStatus: cleanStatus,
    message:
      source === 'PORTAL_CIDADAO'
        ? 'Demanda registrada pelo cidadão no Portal Público (consentimento LGPD registrado).'
        : 'Demanda registrada manualmente pela equipe no CRM.',
    mode: 'SYSTEM_WEBHOOK',
    officialDocRef: null,
    whatsappStatus: 'NO_WHATSAPP',
    whatsappMessageId: null,
    authorName: source === 'PORTAL_CIDADAO' ? 'Portal do Cidadão' : 'Equipe Gabinete',
    createdAt: nowIso
  };

  let createdRecord = {
    id: `dem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    cabinetId,
    protocol,
    title: cleanTitle,
    description,
    category,
    ra,
    source,
    photoUrl,
    citizenName,
    citizenEmail,
    whatsappPhone: cleanPhone,
    whatsappLinkedAt: cleanPhone ? nowIso : null,
    officialDocRef: null,
    tags: Array.isArray(tags) && tags.length ? tags : source === 'PORTAL_CIDADAO' ? ['Demanda Portal'] : [],
    status: cleanStatus,
    priority,
    assignedTo,
    consentAt: nowIso,
    consentIp,
    createdAt: nowIso,
    updatedAt: nowIso,
    updates: [initialUpdate]
  };

  const prisma = await getPrismaSafe();
  if (prisma?.demand) {
    try {
      const cab = await ensureCabinetExists(prisma, cabinetId);
      const dbRow = await prisma.demand.create({
        data: {
          cabinetId: cab.id,
          protocol,
          title: cleanTitle,
          description,
          category,
          ra,
          source,
          photoUrl,
          citizenName,
          whatsappPhone: cleanPhone,
          whatsappLinkedAt: cleanPhone ? new Date(nowIso) : null,
          tags: createdRecord.tags,
          status: cleanStatus,
          priority,
          assignedTo,
          consentAt: new Date(nowIso),
          consentIp,
          updates: {
            create: {
              newStatus: cleanStatus,
              message: initialUpdate.message,
              mode: initialUpdate.mode,
              whatsappStatus: 'NO_WHATSAPP',
              authorName: initialUpdate.authorName
            }
          }
        },
        include: { updates: { orderBy: { createdAt: 'desc' } } }
      });
      createdRecord = {
        ...dbRow,
        createdAt: dbRow.createdAt.toISOString(),
        updatedAt: dbRow.updatedAt.toISOString(),
        whatsappLinkedAt: dbRow.whatsappLinkedAt?.toISOString() || null,
        consentAt: dbRow.consentAt?.toISOString() || null,
        updates: (dbRow.updates || []).map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))
      };
    } catch {}
  }

  // Persiste também no store local (.cache) para acesso imediato no dev local
  const local = await readLocalStore();
  local.demands = [createdRecord, ...local.demands.filter((d) => d.protocol !== protocol)];
  await writeLocalStore(local);
  syncDemandToPublicProtocolStore(createdRecord);

  return createdRecord;
}

export async function listDemands({ cabinetId = null, status = null, ra = null, search = null } = {}) {
  let rows = [];
  const prisma = await getPrismaSafe();
  if (prisma?.demand) {
    try {
      const where = {};
      if (cabinetId) where.cabinetId = cabinetId;
      if (status && status !== 'TODAS') where.status = normalizeDemandStatus(status);
      const dbRows = await prisma.demand.findMany({
        where,
        include: { updates: { orderBy: { createdAt: 'desc' } } },
        orderBy: { createdAt: 'desc' },
        take: 200
      });
      if (dbRows.length > 0) {
        rows = dbRows.map((d) => ({
          ...d,
          status: normalizeDemandStatus(d.status),
          createdAt: d.createdAt.toISOString(),
          updatedAt: d.updatedAt.toISOString(),
          whatsappLinkedAt: d.whatsappLinkedAt?.toISOString() || null,
          consentAt: d.consentAt?.toISOString() || null,
          updates: (d.updates || []).map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))
        }));
      }
    } catch {}
  }

  if (rows.length === 0) {
    const local = await readLocalStore();
    rows = local.demands.map((d) => ({ ...d, status: normalizeDemandStatus(d.status) }));
  }

  if (status && status !== 'TODAS') {
    const target = normalizeDemandStatus(status);
    rows = rows.filter((d) => normalizeDemandStatus(d.status) === target);
  }
  if (ra && ra !== 'TODAS') {
    rows = rows.filter((d) => String(d.ra || '').toLowerCase() === ra.toLowerCase());
  }
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter((d) =>
      `${d.protocol} ${d.title} ${d.description} ${d.citizenName || ''} ${d.whatsappPhone || ''} ${d.ra || ''} ${d.category || ''}`
        .toLowerCase()
        .includes(q)
    );
  }

  return rows.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function findDemandByIdOrProtocol(idOrProtocol) {
  if (!idOrProtocol) return null;
  const prisma = await getPrismaSafe();
  if (prisma?.demand) {
    try {
      const row = await prisma.demand.findFirst({
        where: { OR: [{ id: idOrProtocol }, { protocol: idOrProtocol.toUpperCase() }] },
        include: { updates: { orderBy: { createdAt: 'desc' } } }
      });
      if (row) {
        return {
          ...row,
          status: normalizeDemandStatus(row.status),
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
          whatsappLinkedAt: row.whatsappLinkedAt?.toISOString() || null,
          consentAt: row.consentAt?.toISOString() || null,
          updates: (row.updates || []).map((u) => ({ ...u, createdAt: u.createdAt.toISOString() }))
        };
      }
    } catch {}
  }

  const local = await readLocalStore();
  return (
    local.demands.find(
      (d) => d.id === idOrProtocol || String(d.protocol).toUpperCase() === String(idOrProtocol).toUpperCase()
    ) || null
  );
}

export async function updateDemandAndAppendTimeline(idOrProtocol, patch = {}, timelineEntry = null) {
  const existing = await findDemandByIdOrProtocol(idOrProtocol);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const nextStatus = patch.status ? normalizeDemandStatus(patch.status) : existing.status;
  const mergedTags = Array.isArray(patch.replaceTags)
    ? Array.from(new Set(patch.replaceTags.map((t) => String(t).trim()).filter(Boolean)))
    : Array.isArray(patch.tags)
    ? Array.from(new Set([...(existing.tags || []), ...patch.tags]))
    : existing.tags || [];

  const updateObj = timelineEntry
    ? {
        id: `upd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        demandId: existing.id,
        previousStatus: existing.status,
        newStatus: nextStatus,
        message: timelineEntry.message || `Status atualizado para ${nextStatus}`,
        mode: timelineEntry.mode || 'AUTO_1_CLICK',
        officialDocRef: patch.officialDocRef ?? timelineEntry.officialDocRef ?? null,
        whatsappStatus: timelineEntry.whatsappStatus || 'NO_WHATSAPP',
        whatsappMessageId: timelineEntry.whatsappMessageId || null,
        authorUserId: timelineEntry.authorUserId || null,
        authorName: timelineEntry.authorName || 'Equipe Gabinete',
        createdAt: nowIso
      }
    : null;

  const updated = {
    ...existing,
    ...patch,
    status: nextStatus,
    tags: mergedTags,
    updatedAt: nowIso,
    updates: updateObj ? [updateObj, ...(existing.updates || [])] : existing.updates || []
  };

  const prisma = await getPrismaSafe();
  if (prisma?.demand) {
    try {
      await prisma.demand.update({
        where: { id: existing.id },
        data: {
          status: updated.status,
          citizenName: updated.citizenName,
          whatsappPhone: updated.whatsappPhone,
          whatsappLinkedAt: updated.whatsappLinkedAt ? new Date(updated.whatsappLinkedAt) : null,
          photoUrl: updated.photoUrl,
          description: updated.description,
          officialDocRef: updated.officialDocRef,
          assignedTo: updated.assignedTo,
          tags: updated.tags,
          ...(updateObj
            ? {
                updates: {
                  create: {
                    previousStatus: updateObj.previousStatus,
                    newStatus: updateObj.newStatus,
                    message: updateObj.message,
                    mode: updateObj.mode,
                    officialDocRef: updateObj.officialDocRef,
                    whatsappStatus: updateObj.whatsappStatus,
                    whatsappMessageId: updateObj.whatsappMessageId,
                    authorUserId: updateObj.authorUserId,
                    authorName: updateObj.authorName
                  }
                }
              }
            : {})
        }
      });
    } catch {}
  }

  const local = await readLocalStore();
  const idx = local.demands.findIndex((d) => d.id === existing.id || d.protocol === existing.protocol);
  if (idx >= 0) {
    local.demands[idx] = updated;
  } else {
    local.demands.unshift(updated);
  }
  await writeLocalStore(local);
  syncDemandToPublicProtocolStore(updated);

  return { demand: updated, update: updateObj };
}

// =======================================================
// AUTOMATION FLOWS & SESSIONS (CONSTRUTOR ESTILO n8n)
// =======================================================

export async function listAutomationFlows(cabinetId = 'cab_01') {
  const prisma = await getPrismaSafe();
  if (prisma?.automationFlow) {
    try {
      const dbFlows = await prisma.automationFlow.findMany({
        orderBy: { createdAt: 'asc' }
      });
      if (dbFlows.length > 0) {
        return dbFlows.map((f) => ({
          ...f,
          createdAt: f.createdAt.toISOString(),
          updatedAt: f.updatedAt.toISOString()
        }));
      }
      // Seed inicial no PostgreSQL
      const cab = await ensureCabinetExists(prisma, cabinetId);
      const seed = buildDefaultPassiveFlow(cab.id);
      const created = await prisma.automationFlow.create({
        data: {
          id: seed.id,
          cabinetId: cab.id,
          name: seed.name,
          description: seed.description,
          isActive: seed.isActive,
          triggerType: seed.triggerType,
          triggerValue: seed.triggerValue,
          nodesJson: seed.nodesJson,
          edgesJson: seed.edgesJson
        }
      });
      return [{ ...created, createdAt: created.createdAt.toISOString(), updatedAt: created.updatedAt.toISOString() }];
    } catch {}
  }

  const local = await readLocalStore();
  return local.flows;
}

export async function saveAutomationFlow(flowInput, cabinetId = 'cab_01') {
  const nowIso = new Date().toISOString();
  const id = flowInput.id || `flow_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const triggerNode = (flowInput.nodesJson || []).find((n) => n.type === 'trigger');

  const record = {
    id,
    cabinetId,
    name: flowInput.name || 'Novo Fluxo WhatsApp',
    description: flowInput.description || '',
    isActive: flowInput.isActive !== undefined ? Boolean(flowInput.isActive) : true,
    triggerType: triggerNode?.data?.triggerType || flowInput.triggerType || 'CONTAINS_PREFIX',
    triggerValue: triggerNode?.data?.triggerValue ?? flowInput.triggerValue ?? '#AK-2026',
    nodesJson: Array.isArray(flowInput.nodesJson) ? flowInput.nodesJson : [],
    edgesJson: Array.isArray(flowInput.edgesJson) ? flowInput.edgesJson : [],
    createdAt: flowInput.createdAt || nowIso,
    updatedAt: nowIso
  };

  const prisma = await getPrismaSafe();
  if (prisma?.automationFlow) {
    try {
      const cab = await ensureCabinetExists(prisma, cabinetId);
      await prisma.automationFlow.upsert({
        where: { id },
        update: {
          name: record.name,
          description: record.description,
          isActive: record.isActive,
          triggerType: record.triggerType,
          triggerValue: record.triggerValue,
          nodesJson: record.nodesJson,
          edgesJson: record.edgesJson
        },
        create: {
          id,
          cabinetId: cab.id,
          name: record.name,
          description: record.description,
          isActive: record.isActive,
          triggerType: record.triggerType,
          triggerValue: record.triggerValue,
          nodesJson: record.nodesJson,
          edgesJson: record.edgesJson
        }
      });
    } catch {}
  }

  const local = await readLocalStore();
  const idx = local.flows.findIndex((f) => f.id === id);
  if (idx >= 0) local.flows[idx] = record;
  else local.flows.push(record);
  await writeLocalStore(local);

  return record;
}

export async function deleteAutomationFlow(id) {
  const prisma = await getPrismaSafe();
  if (prisma?.automationFlow) {
    try {
      await prisma.automationFlow.delete({ where: { id } });
    } catch {}
  }

  const local = await readLocalStore();
  local.flows = local.flows.filter((f) => f.id !== id);
  await writeLocalStore(local);
  return true;
}

export async function getActiveFlowSession(whatsappPhone) {
  const cleanPhone = normalizeWhatsAppPhone(whatsappPhone);
  if (!cleanPhone) return null;

  const local = await readLocalStore();
  return (
    local.sessions.find(
      (s) => s.whatsappPhone === cleanPhone && s.status === 'WAITING_INPUT'
    ) || null
  );
}

export async function upsertFlowSession(sessionData) {
  const local = await readLocalStore();
  const nowIso = new Date().toISOString();
  const record = {
    id: sessionData.id || `sess_${Date.now()}`,
    ...sessionData,
    updatedAt: nowIso
  };
  const idx = local.sessions.findIndex((s) => s.id === record.id);
  if (idx >= 0) local.sessions[idx] = record;
  else local.sessions.unshift(record);
  local.sessions = local.sessions.slice(0, 100);
  await writeLocalStore(local);
  return record;
}

export async function getWhatsAppSettings() {
  const local = await readLocalStore();
  const fallbackPhone = normalizeWhatsAppPhone(process.env.OFFICIAL_ANDRE_WHATSAPP || '5561999531555');
  const current = local.whatsappSettings || {};
  return {
    targetPhone: normalizeWhatsAppPhone(current.targetPhone) || fallbackPhone,
    candidateName: current.candidateName || 'André Kubitschek',
    updatedAt: current.updatedAt || null
  };
}

export async function saveWhatsAppSettings({ targetPhone, candidateName }) {
  const cleanPhone = normalizeWhatsAppPhone(targetPhone);
  if (!cleanPhone || cleanPhone.length < 10) {
    throw new Error('Informe um número de WhatsApp válido com DDD (ex: 5561999998888).');
  }
  const local = await readLocalStore();
  local.whatsappSettings = {
    targetPhone: cleanPhone,
    candidateName: String(candidateName || local.whatsappSettings?.candidateName || 'André Kubitschek').trim(),
    updatedAt: new Date().toISOString()
  };
  await writeLocalStore(local);
  return local.whatsappSettings;
}

export async function deleteDemandRecord(idOrProtocol) {
  const existing = await findDemandByIdOrProtocol(idOrProtocol);
  if (!existing) return false;

  const prisma = await getPrismaSafe();
  if (prisma?.demand) {
    try {
      await prisma.demand.delete({ where: { id: existing.id } });
    } catch {}
  }

  const local = await readLocalStore();
  local.demands = local.demands.filter(
    (d) => d.id !== existing.id && String(d.protocol).toUpperCase() !== String(existing.protocol).toUpperCase()
  );
  await writeLocalStore(local);

  try {
    const pubStore = getPublicStore();
    pubStore.demands.delete(existing.protocol);
  } catch {}

  return true;
}

export async function listDemandTags() {
  const local = await readLocalStore();
  const catalog = Array.isArray(local.tagsCatalog) && local.tagsCatalog.length > 0
    ? local.tagsCatalog
    : DEFAULT_TAGS_CATALOG;
  const counts = {};
  for (const d of local.demands || []) {
    for (const t of d.tags || []) {
      counts[t] = (counts[t] || 0) + 1;
    }
  }
  const merged = [...catalog];
  for (const tagName of Object.keys(counts)) {
    if (!merged.some((item) => item.name.toLowerCase() === tagName.toLowerCase())) {
      merged.push({ name: tagName, color: '#3B82F6' });
    }
  }
  return merged.map((t) => ({ ...t, count: counts[t.name] || 0 }));
}

export async function createDemandTag({ name, color = '#3B82F6' }) {
  const cleanName = String(name || '').trim();
  if (cleanName.length < 2) throw new Error('Nome da tag deve ter ao menos 2 caracteres.');
  const local = await readLocalStore();
  if (!Array.isArray(local.tagsCatalog) || local.tagsCatalog.length === 0) {
    local.tagsCatalog = [...DEFAULT_TAGS_CATALOG];
  }
  const exists = local.tagsCatalog.find((t) => t.name.toLowerCase() === cleanName.toLowerCase());
  if (exists) {
    exists.color = color || exists.color;
  } else {
    local.tagsCatalog.push({ name: cleanName, color: color || '#3B82F6' });
  }
  await writeLocalStore(local);
  return listDemandTags();
}

export async function deleteDemandTag(name) {
  const cleanName = String(name || '').trim();
  const local = await readLocalStore();
  if (!Array.isArray(local.tagsCatalog)) local.tagsCatalog = [...DEFAULT_TAGS_CATALOG];
  local.tagsCatalog = local.tagsCatalog.filter((t) => t.name.toLowerCase() !== cleanName.toLowerCase());
  await writeLocalStore(local);
  return listDemandTags();
}

export async function listCabinetAttendants(cabinetId = 'cab_01', sessionUser = null) {
  const prisma = await getPrismaSafe();
  let users = [];
  if (prisma?.user) {
    try {
      const dbUsers = await prisma.user.findMany({
        where: cabinetId ? { cabinetId } : undefined,
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: 'asc' },
        take: 50
      });
      if (dbUsers.length > 0) {
        users = dbUsers.map((u) => ({
          id: u.id,
          name: u.name || u.email,
          email: u.email,
          role: u.role
        }));
      }
    } catch {}
  }

  if (users.length === 0) {
    users = [
      { id: 'usr_master', name: 'Aurion Master (Admin Master)', email: 'aurioncompany@gmail.com', role: 'MASTER' },
      { id: 'usr_andre', name: 'André Kubitschek (Admin Geral)', email: 'andre@gabinetak.df.gov.br', role: 'POLITICO' },
      { id: 'usr_leticia', name: 'Letícia — Assessoria de Demandas', email: 'leticia@gabinetak.df.gov.br', role: 'ASSESSOR' },
      { id: 'usr_ana', name: 'Ana — Comunicação & WhatsApp', email: 'ana@gabinetak.df.gov.br', role: 'ASSESSOR' },
      { id: 'usr_joao', name: 'João — Atendimento / Call Center', email: 'joao@gabinetak.df.gov.br', role: 'OPERADOR' }
    ];
  }

  if (sessionUser?.email && !users.some((u) => u.email === sessionUser.email)) {
    users.unshift({
      id: sessionUser.userId || 'usr_current',
      name: sessionUser.name || sessionUser.email,
      email: sessionUser.email,
      role: sessionUser.role || 'ASSESSOR'
    });
  }

  return users;
}
