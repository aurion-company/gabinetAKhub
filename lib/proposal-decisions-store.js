import fs from 'fs';
import path from 'path';
import { readAgendaEvents, writeAgendaEvents } from '@/lib/agenda-ak-store';

const CACHE_DIR = path.join(process.cwd(), '.cache');
const DECISIONS_FILE = path.join(CACHE_DIR, 'proposal-decisions.json');
const NOTIFICATIONS_FILE = path.join(CACHE_DIR, 'team-notifications.json');

export const DECISION_STATUS_META = {
  PENDENTE: {
    label: 'Aguardando Despacho',
    shortLabel: 'Pendente',
    bg: '#F1F5F9',
    color: '#475569',
    border: '#CBD5E1'
  },
  APROVADO: {
    label: 'Aprovado pelo Deputado',
    shortLabel: 'Aprovado',
    bg: '#ECFDF5',
    color: '#047857',
    border: '#6EE7B7'
  },
  REPROVADO: {
    label: 'Reprovado',
    shortLabel: 'Reprovado',
    bg: '#FEF2F2',
    color: '#B91C1C',
    border: '#FECACA'
  },
  PENSAR_EM_EQUIPE: {
    label: 'Pensar em Equipe',
    shortLabel: 'Em Deliberação Conjunta',
    bg: '#FEF9C3',
    color: '#713F12',
    border: '#FACC15'
  },
  REUNIAO_AGENDADA: {
    label: 'Reunião Agendada',
    shortLabel: 'Reunião Agendada',
    bg: '#EFF6FF',
    color: '#0052CC',
    border: '#93C5FD'
  }
};

export const TEAM_PARTICIPANTS_PRESETS = [
  { id: 'fabiana', name: 'Fabiana', role: 'Chefia de Gabinete', code: 'FB' },
  { id: 'juridico', name: 'Jurídico CLDF', role: 'Assessoria Jurídica', code: 'JR' },
  { id: 'assessor_setorial', name: 'Assessor Setorial', role: 'Políticas Públicas & RAs', code: 'AS' },
  { id: 'comunicacao', name: 'Comunicação AK', role: 'Imprensa & Digital', code: 'CM' },
  { id: 'articulacao', name: 'Articulação Política', role: 'Lideranças & GDF', code: 'AP' }
];

export const DEFAULT_PROPOSALS = [
  {
    id: 'ap-oficio-142',
    proposalId: 'ap-oficio-142',
    proposalType: 'Ofício GDF',
    proposalCode: 'OF nº 142/2026',
    title: 'Ofício nº 142/2026 — Ampliação de iluminação LED em Ceilândia Norte (QNN 14)',
    ra: 'Ceilândia',
    sector: 'Infraestrutura & Obras',
    authorName: 'Assessoria Territorial — Gabinete AK',
    date: '2026-12-15',
    urgent: true,
    targetModule: 'demandas',
    summary:
      'Solicita à CEB IPes e à Secretaria de Obras a substituição imediata de 84 luminárias de vapor de sódio por LED de alta eficiência nas quadras QNN 14 e QNN 16, atendendo abaixo-assinado de moradores e comerciantes.',
    fullText:
      'Excelentíssimo Senhor Secretário,\n\nEncaminhamos demanda prioritária levantada em visita técnica e registrada pelos moradores da QNN 14 e entorno comercial de Ceilândia Norte. Os pontos mapeados apresentam recorrência de baixa luminosidade no período noturno, afetando o deslocamento de trabalhadores e estudantes até o metrô.\n\nSolicitamos a inclusão do trecho no cronograma emergencial do programa Luz que Protege, com envio de previsão de execução em até 15 dias úteis.',
    impactNote: 'Impacto direto em cerca de 6.400 moradores e 42 comércios locais na QNN 14/16.',
    attachmentUrl: null,
    decisionStatus: 'PENDENTE',
    deputyComment: '',
    meetingEventId: null,
    meetingDate: null,
    meetingFormat: null,
    meetingParticipants: [],
    decidedBy: null,
    decidedAt: null
  },
  {
    id: 'ap-emenda-058',
    proposalId: 'ap-emenda-058',
    proposalType: 'Emenda',
    proposalCode: 'EM nº 058/2026',
    title: 'Indicação de Emenda — Reforma da UBS e Praça Esportiva em Taguatinga Norte',
    ra: 'Taguatinga',
    sector: 'Saúde & Orçamento',
    authorName: 'Núcleo de Emendas — Gabinete AK',
    date: '2026-12-14',
    urgent: false,
    targetModule: 'legislativo',
    summary:
      'Alocação de R$ 450.000,00 via emenda parlamentar individual para revitalização da recepção e consultórios da UBS 04 e reforma da quadra poliesportiva anexa em Taguatinga Norte.',
    fullText:
      'Minuta de Indicação Orçamentária — LOA 2026/2027:\n\n1. Objeto: Reforma estrutural, climatização da sala de espera e aquisição de equipamentos básicos para a UBS 04, além de revitalização da iluminação e piso da praça esportiva.\n2. Órgão Executor: Secretaria de Estado de Saúde (SES-DF) em parceria com a Administração Regional de Taguatinga.\n3. Justificativa: A unidade atende média de 420 pacientes/dia e não recebe reforma estrutural há mais de 6 anos.',
    impactNote: 'Valor estimado: R$ 450 mil • Beneficia mais de 18 mil usuários cadastrados na região.',
    attachmentUrl: null,
    decisionStatus: 'PENDENTE',
    deputyComment: '',
    meetingEventId: null,
    meetingDate: null,
    meetingFormat: null,
    meetingParticipants: [],
    decidedBy: null,
    decidedAt: null
  },
  {
    id: 'ap-pl-042',
    proposalId: 'ap-pl-042',
    proposalType: 'Projeto de Lei',
    proposalCode: 'PL nº 042/2026',
    title: 'PL nº 042/2026 — Programa de Capacitação Tech e Primeiro Emprego para Jovens do DF',
    ra: 'Plano Piloto',
    sector: 'Jurídico & Legislativo',
    authorName: 'Consultoria Jurídica — Gabinete AK',
    date: '2026-12-13',
    urgent: false,
    targetModule: 'legislativo',
    summary:
      'Institui parceria entre o GDF, escolas técnicas e empresas de tecnologia de Brasília para ofertar bolsas de formação em IA, programação e estágio remunerado para jovens de 16 a 24 anos.',
    fullText:
      'Art. 1º Fica instituído no âmbito do Distrito Federal o Programa DF Tech Jovem, destinado à qualificação profissional em tecnologia da informação, inteligência artificial e economia digital.\n\nArt. 2º O programa priorizará estudantes da rede pública de ensino residentes nas Regiões Administrativas com maior índice de desemprego juvenil.\n\nArt. 3º As empresas parceiras que contratarem egressos do programa terão selo de reconhecimento institucional e pontuação adicional em editais de inovação da FAPDF.',
    impactNote: 'Parecer jurídico preliminar favorável quanto à constitucionalidade e iniciativa parlamentar.',
    attachmentUrl: null,
    decisionStatus: 'PENDENTE',
    deputyComment: '',
    meetingEventId: null,
    meetingDate: null,
    meetingFormat: null,
    meetingParticipants: [],
    decidedBy: null,
    decidedAt: null
  },
  {
    id: 'ap-req-089',
    proposalId: 'ap-req-089',
    proposalType: 'Requerimento CLDF',
    proposalCode: 'REQ nº 089/2026',
    title: 'Requerimento de Audiência Pública sobre Mobilidade e Linhas Expressas na EPTG',
    ra: 'Águas Claras',
    sector: 'Mobilidade & Articulação',
    authorName: 'Chefia de Gabinete — Fabiana',
    date: '2026-12-15',
    urgent: false,
    targetModule: 'legislativo',
    summary:
      'Convoca SEMOB, DER-DF, Metrô-DF e associações de moradores de Águas Claras, Taguatinga e Vicente Pires para debater ampliação da frota em horário de pico e integração tarifária.',
    fullText:
      'Requeremos, nos termos do Regimento Interno da Câmara Legislativa do Distrito Federal, a realização de Audiência Pública no Plenário da CLDF para debater soluções imediatas de fluidez na EPTG, ampliação de linhas expressas e segurança nas paradas de ônibus de Águas Claras, Vicente Pires e Taguatinga.',
    impactNote: 'Pauta de alta repercussão nas redes sociais e portais do DF nas últimas 48 horas.',
    attachmentUrl: null,
    decisionStatus: 'PENDENTE',
    deputyComment: '',
    meetingEventId: null,
    meetingDate: null,
    meetingFormat: null,
    meetingParticipants: [],
    decidedBy: null,
    decidedAt: null
  }
];

function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath, data) {
  try {
    ensureCacheDir();
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.warn('[proposal-decisions-store] falha ao gravar cache:', err?.message);
  }
}

export async function readProposalsWithDecisions() {
  const localMap = readJsonSafe(DECISIONS_FILE, {});

  // Tenta mesclar com registros do Prisma se disponível
  try {
    const prismaModule = await import('@/lib/prisma');
    const prisma = prismaModule.default;
    if (prisma?.proposalDecisionLog) {
      const dbRows = await prisma.proposalDecisionLog.findMany({
        orderBy: { updatedAt: 'desc' }
      });
      for (const row of dbRows) {
        localMap[row.proposalId] = {
          ...(localMap[row.proposalId] || {}),
          ...row,
          meetingDate: row.meetingDate ? row.meetingDate.toISOString() : null,
          decidedAt: row.decidedAt ? row.decidedAt.toISOString() : null
        };
      }
    }
  } catch {
    // Fallback local silencioso
  }

  // Mescla propostas padrão com o estado salvo (e inclui eventuais propostas extras salvas)
  const merged = DEFAULT_PROPOSALS.map((base) => {
    const saved = localMap[base.proposalId];
    return saved ? { ...base, ...saved, id: base.id, proposalId: base.proposalId } : base;
  });

  const knownIds = new Set(DEFAULT_PROPOSALS.map((p) => p.proposalId));
  for (const [key, val] of Object.entries(localMap)) {
    if (!knownIds.has(key) && val && val.title) {
      merged.unshift({ ...val, id: val.proposalId || key, proposalId: val.proposalId || key });
    }
  }

  return merged;
}

export async function readTeamNotifications() {
  const localList = readJsonSafe(NOTIFICATIONS_FILE, []);
  try {
    const prismaModule = await import('@/lib/prisma');
    const prisma = prismaModule.default;
    if (prisma?.teamNotification) {
      const rows = await prisma.teamNotification.findMany({
        orderBy: { createdAt: 'desc' },
        take: 30
      });
      if (rows.length > 0) {
        return rows.map((r) => ({
          ...r,
          createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt
        }));
      }
    }
  } catch {
    // Fallback local
  }
  return Array.isArray(localList) ? localList : [];
}

export async function createTeamNotification(notif) {
  const entry = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: notif.title || 'Despacho do Deputado',
    message: notif.message || '',
    category: notif.category || 'DECISION',
    statusBadge: notif.statusBadge || null,
    targetModule: notif.targetModule || 'demandas',
    proposalId: notif.proposalId || null,
    read: false,
    createdBy: notif.createdBy || 'Deputado André Kubitschek',
    createdAt: new Date().toISOString()
  };

  const current = readJsonSafe(NOTIFICATIONS_FILE, []);
  const next = [entry, ...(Array.isArray(current) ? current : [])].slice(0, 40);
  writeJsonSafe(NOTIFICATIONS_FILE, next);

  try {
    const prismaModule = await import('@/lib/prisma');
    const prisma = prismaModule.default;
    if (prisma?.teamNotification) {
      await prisma.teamNotification.create({
        data: {
          title: entry.title,
          message: entry.message,
          category: entry.category,
          statusBadge: entry.statusBadge,
          targetModule: entry.targetModule,
          proposalId: entry.proposalId,
          read: false,
          createdBy: entry.createdBy
        }
      });
    }
  } catch {
    // Fallback local já salvo
  }

  return entry;
}

export async function markNotificationsRead(id = null) {
  const current = readJsonSafe(NOTIFICATIONS_FILE, []);
  const next = (Array.isArray(current) ? current : []).map((n) =>
    !id || n.id === id ? { ...n, read: true } : n
  );
  writeJsonSafe(NOTIFICATIONS_FILE, next);

  try {
    const prismaModule = await import('@/lib/prisma');
    const prisma = prismaModule.default;
    if (prisma?.teamNotification) {
      if (id) {
        await prisma.teamNotification.updateMany({ where: { id }, data: { read: true } });
      } else {
        await prisma.teamNotification.updateMany({ where: { read: false }, data: { read: true } });
      }
    }
  } catch {
    // Fallback local
  }
  return next;
}

export async function saveProposalDecision({
  proposalId,
  proposalMeta = {},
  decisionStatus,
  deputyComment = '',
  meeting = null,
  decidedBy = 'André Kubitschek'
}) {
  const all = await readProposalsWithDecisions();
  const existing = all.find((p) => p.proposalId === proposalId || p.id === proposalId) || {
    id: proposalId,
    proposalId,
    proposalType: proposalMeta.proposalType || 'Pauta',
    proposalCode: proposalMeta.proposalCode || '',
    title: proposalMeta.title || 'Proposta sem título',
    ra: proposalMeta.ra || 'Distrito Federal',
    sector: proposalMeta.sector || 'Gabinete',
    authorName: proposalMeta.authorName || 'Equipe AK',
    summary: proposalMeta.summary || '',
    fullText: proposalMeta.fullText || '',
    impactNote: proposalMeta.impactNote || '',
    targetModule: proposalMeta.targetModule || 'demandas'
  };

  let createdMeetingEvent = null;
  let meetingDateIso = existing.meetingDate || null;
  let meetingFormat = existing.meetingFormat || null;
  let meetingParticipants = existing.meetingParticipants || [];

  // Se o deputado escolheu "Marcar Reunião sobre esta Pauta", cria o evento direto na Agenda do AK
  if (decisionStatus === 'REUNIAO_AGENDADA' && meeting?.date) {
    const timeStr = meeting.time || '10:00';
    const startDt = new Date(`${meeting.date}T${timeStr}:00`);
    const validStart = Number.isNaN(startDt.getTime()) ? new Date() : startDt;
    const endDt = new Date(validStart.getTime() + 60 * 60 * 1000);
    meetingDateIso = validStart.toISOString();
    meetingFormat = meeting.format === 'ONLINE' ? 'ONLINE' : 'PRESENCIAL';
    meetingParticipants = Array.isArray(meeting.participants) && meeting.participants.length > 0
      ? meeting.participants
      : ['Fabiana', 'Jurídico CLDF'];

    const eventId = `ak-meet-${Date.now()}`;
    const formatLabel = meetingFormat === 'ONLINE' ? 'Online (Videoconferência)' : 'Presencial — Gabinete CLDF';
    const newEvent = {
      id: eventId,
      title: `Reunião de Pauta: ${existing.proposalCode ? `${existing.proposalCode} — ` : ''}${existing.title}`.slice(0, 120),
      status: 'REUNIAO',
      commission: existing.sector || 'Gabinete AK',
      location: formatLabel,
      description: [
        `Pauta vinculada: ${existing.title}`,
        existing.ra ? `RA: ${existing.ra}` : null,
        `Participantes: ${meetingParticipants.join(', ')}`,
        deputyComment ? `Orientação do Deputado: ${deputyComment}` : null
      ]
        .filter(Boolean)
        .join('\n'),
      startDate: validStart.toISOString(),
      endDate: endDt.toISOString(),
      hostName: decidedBy,
      hostPhone: '',
      participants: ['AK', ...meetingParticipants],
      linkedProposalId: proposalId,
      notificationsLog: [],
      createdBy: decidedBy,
      updatedAt: new Date().toISOString()
    };

    const currentEvents = readAgendaEvents();
    writeAgendaEvents([...currentEvents, newEvent]);
    createdMeetingEvent = newEvent;
  }

  const nowIso = new Date().toISOString();
  const updatedRecord = {
    ...existing,
    decisionStatus,
    deputyComment: String(deputyComment || '').trim(),
    meetingEventId: createdMeetingEvent?.id || existing.meetingEventId || null,
    meetingDate: meetingDateIso,
    meetingFormat,
    meetingParticipants,
    decidedBy,
    decidedAt: nowIso,
    updatedAt: nowIso
  };

  // Salva no cache local
  const localMap = readJsonSafe(DECISIONS_FILE, {});
  localMap[proposalId] = updatedRecord;
  writeJsonSafe(DECISIONS_FILE, localMap);

  // Salva no Prisma (se disponível)
  try {
    const prismaModule = await import('@/lib/prisma');
    const prisma = prismaModule.default;
    if (prisma?.proposalDecisionLog) {
      await prisma.proposalDecisionLog.upsert({
        where: { proposalId },
        update: {
          decisionStatus,
          deputyComment: updatedRecord.deputyComment,
          meetingEventId: updatedRecord.meetingEventId,
          meetingDate: updatedRecord.meetingDate ? new Date(updatedRecord.meetingDate) : null,
          meetingFormat: updatedRecord.meetingFormat,
          meetingParticipants: updatedRecord.meetingParticipants,
          decidedBy,
          decidedAt: new Date(nowIso)
        },
        create: {
          proposalId,
          proposalType: updatedRecord.proposalType,
          proposalCode: updatedRecord.proposalCode || null,
          title: updatedRecord.title,
          ra: updatedRecord.ra || null,
          sector: updatedRecord.sector || null,
          authorName: updatedRecord.authorName || null,
          summary: updatedRecord.summary || null,
          fullText: updatedRecord.fullText || null,
          impactNote: updatedRecord.impactNote || null,
          attachmentUrl: updatedRecord.attachmentUrl || null,
          decisionStatus,
          deputyComment: updatedRecord.deputyComment,
          meetingEventId: updatedRecord.meetingEventId,
          meetingDate: updatedRecord.meetingDate ? new Date(updatedRecord.meetingDate) : null,
          meetingFormat: updatedRecord.meetingFormat,
          meetingParticipants: updatedRecord.meetingParticipants,
          decidedBy,
          decidedAt: new Date(nowIso)
        }
      });
    }
  } catch {
    // Fallback local já persistido
  }

  // Dispara notificação interna para o sino/feed da equipe
  const meta = DECISION_STATUS_META[decisionStatus] || DECISION_STATUS_META.PENDENTE;
  const meetingInfo =
    decisionStatus === 'REUNIAO_AGENDADA' && meetingDateIso
      ? ` Reunião marcada para ${new Date(meetingDateIso).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        })} (${meetingFormat === 'ONLINE' ? 'Online' : 'Presencial'}) com ${meetingParticipants.join(', ')}.`
      : '';

  const notification = await createTeamNotification({
    title: `${meta.label}: ${existing.proposalCode || existing.proposalType}`,
    message: `${existing.title}.${meetingInfo}${updatedRecord.deputyComment ? ` Obs.: "${updatedRecord.deputyComment}"` : ''}`,
    category: decisionStatus === 'REUNIAO_AGENDADA' ? 'MEETING' : 'DECISION',
    statusBadge: decisionStatus,
    targetModule: decisionStatus === 'REUNIAO_AGENDADA' ? 'agenda_wa' : existing.targetModule || 'demandas',
    proposalId,
    createdBy: decidedBy
  });

  return {
    proposal: updatedRecord,
    meetingEvent: createdMeetingEvent,
    notification
  };
}

