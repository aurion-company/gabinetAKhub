import fs from 'fs';
import path from 'path';
import { readUsersOrgStore } from '@/lib/users-org-store';

const EVENTS_PATH = path.join(process.cwd(), '.cache', 'agenda-ak-events.json');
const RECEPTION_CONFIG_PATH = path.join(process.cwd(), '.cache', 'agenda-reception-config.json');

export const ALLOWED_EDITOR_ROLES = ['MASTER', 'DEPUTADO', 'POLITICO', 'RECEPCAO'];

const DEFAULT_RECEPTION_CONFIG = {
  receptionPhone: '5561999531555',
  receptionLabel: 'Recepção Gabinete AK (Bruna)',
  provider: 'WHATSAPP_LINK', // 'WHATSAPP_LINK' | 'EVOLUTION_API' | 'WEBHOOK'
  apiUrl: '',
  instanceName: 'recepcao_ak',
  apiKey: '',
  defaultTemplate:
    'Olá {{responsavel}}, aqui é da Recepção do Gabinete do Deputado Distrital André Kubitschek. Confirmamos a agenda "{{titulo}}" no dia {{data}} às {{horario}}, em {{local}}. Qualquer ajuste, estamos à disposição por este canal oficial.',
  updatedAt: null,
  updatedBy: null
};

function buildInitialEvents() {
  const now = new Date();
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  const diff = monday.getDay() === 0 ? -6 : 1 - monday.getDay();
  monday.setDate(monday.getDate() + diff);

  const makeIso = (dayOffset, hour, minute = 0) => {
    const d = new Date(monday);
    d.setDate(d.getDate() + dayOffset);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'ak-ev-1',
      title: 'Comissão de Economia, Orçamento e Finanças (CEOF)',
      status: 'COMISSAO',
      commission: 'CEOF — Economia, Orçamento e Finanças',
      location: 'Sala de Comissões — CLDF',
      description: 'Relatoria de emendas parlamentares e acompanhamento do orçamento do DF.',
      startDate: makeIso(2, 10, 0),
      endDate: makeIso(2, 12, 0),
      hostName: 'Secretaria da CEOF',
      hostPhone: '5561999531555',
      participants: ['AK', 'BR', 'FB'],
      notificationsLog: []
    },
    {
      id: 'ak-ev-2',
      title: 'Vistoria Urgente — Iluminação & Asfalto Ceilândia',
      status: 'URGENTE',
      commission: '',
      location: 'Ceilândia Sul — QNN 14',
      description: 'Vistoria emergencial com lideranças comunitárias e equipe técnica.',
      startDate: makeIso(0, 9, 0),
      endDate: makeIso(0, 11, 0),
      hostName: 'Carlos Liderança Ceilândia',
      hostPhone: '5561988881111',
      participants: ['AK', 'BR'],
      notificationsLog: []
    },
    {
      id: 'ak-ev-3',
      title: 'Audiência Pública Juventude & Primeiro Emprego',
      status: 'EVENTO',
      commission: '',
      location: 'Auditório Central — CLDF',
      description: 'Evento com entidades de qualificação profissional e representantes estudantis.',
      startDate: makeIso(1, 10, 0),
      endDate: makeIso(1, 12, 0),
      hostName: 'Coordenação de Eventos CLDF',
      hostPhone: '5561988882222',
      participants: ['AK', 'FB', 'BR'],
      notificationsLog: []
    },
    {
      id: 'ak-ev-4',
      title: 'Reunião Externa — Administração de Taguatinga',
      status: 'REUNIAO_EXTERNA',
      commission: '',
      location: 'Administração Regional de Taguatinga',
      description: 'Alinhamento de obras e emendas para praças e saúde em Taguatinga.',
      startDate: makeIso(3, 10, 0),
      endDate: makeIso(3, 12, 0),
      hostName: 'Chefe de Gabinete Regional',
      hostPhone: '5561988883333',
      participants: ['AK', 'BR'],
      notificationsLog: []
    },
    {
      id: 'ak-ev-5',
      title: 'Despacho Estratégico — Prioridades das RAs',
      status: 'IMPORTANTE',
      commission: '',
      location: 'Gabinete 14 — CLDF',
      description: 'Revisão semanal de ofícios, demandas prioritárias e agenda de visitas.',
      startDate: makeIso(4, 10, 0),
      endDate: makeIso(4, 12, 0),
      hostName: 'Fabiana — Chefia de Gabinete',
      hostPhone: '5561993001417',
      participants: ['AK', 'FB', 'BM'],
      notificationsLog: []
    }
  ];
}

export function readAgendaEvents() {
  try {
    if (fs.existsSync(EVENTS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(EVENTS_PATH, 'utf8'));
      if (Array.isArray(parsed?.events)) {
        return parsed.events;
      }
    }
  } catch {}

  const initial = buildInitialEvents();
  writeAgendaEvents(initial);
  return initial;
}

export function writeAgendaEvents(events) {
  const payload = {
    events: Array.isArray(events) ? events : [],
    updatedAt: new Date().toISOString()
  };
  try {
    const dir = path.dirname(EVENTS_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(EVENTS_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.warn('[agenda-ak-store] erro ao salvar eventos:', err?.message);
  }
  return payload.events;
}

export function readReceptionConfig() {
  try {
    if (fs.existsSync(RECEPTION_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(RECEPTION_CONFIG_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_RECEPTION_CONFIG, ...parsed };
      }
    }
  } catch {}
  return { ...DEFAULT_RECEPTION_CONFIG };
}

export function writeReceptionConfig(nextCfg, updatedBy = null) {
  const current = readReceptionConfig();
  const merged = {
    ...current,
    receptionPhone: String(nextCfg?.receptionPhone ?? current.receptionPhone).replace(/\D/g, ''),
    receptionLabel: String(nextCfg?.receptionLabel ?? current.receptionLabel).trim() || current.receptionLabel,
    provider: ['WHATSAPP_LINK', 'EVOLUTION_API', 'WEBHOOK'].includes(nextCfg?.provider)
      ? nextCfg.provider
      : current.provider,
    apiUrl: String(nextCfg?.apiUrl ?? current.apiUrl).trim(),
    instanceName: String(nextCfg?.instanceName ?? current.instanceName).trim(),
    apiKey: String(nextCfg?.apiKey ?? current.apiKey).trim(),
    defaultTemplate: String(nextCfg?.defaultTemplate ?? current.defaultTemplate).trim() || current.defaultTemplate,
    updatedAt: new Date().toISOString(),
    updatedBy
  };

  try {
    const dir = path.dirname(RECEPTION_CONFIG_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(RECEPTION_CONFIG_PATH, JSON.stringify(merged, null, 2), 'utf8');
  } catch (err) {
    console.warn('[agenda-ak-store] erro ao salvar config da recepção:', err?.message);
  }
  return merged;
}

export function getPublicReceptionSummary(config = readReceptionConfig()) {
  return {
    receptionPhone: config.receptionPhone || '',
    receptionLabel: config.receptionLabel || 'Recepção Gabinete AK (Bruna)',
    provider: config.provider || 'WHATSAPP_LINK',
    defaultTemplate: config.defaultTemplate || DEFAULT_RECEPTION_CONFIG.defaultTemplate,
    configured: Boolean(config.receptionPhone)
  };
}

export function getAgendaAccess(session) {
  if (!session) {
    return { canEdit: false, isMaster: false, role: null };
  }

  const role = String(session.role || '').toUpperCase();
  const isMaster = role === 'MASTER' || role === 'MASTER_ADMIN' || role === 'ADMIN_MASTER';

  if (isMaster) {
    return { canEdit: true, isMaster: true, role };
  }

  // Check explicit org-chart permission by email first so Master Admin overrides always apply
  try {
    const org = readUsersOrgStore();
    const email = String(session.email || '').toLowerCase().trim();
    const matched = (org?.users || []).find(
      (u) => String(u.email || '').toLowerCase().trim() === email
    );
    if (matched) {
      const explicitEdit = Boolean(
        matched.permissions?.agenda_ak?.editar || matched.permissions?.agenda_ak?.criar
      );
      return {
        canEdit: matched.ativo !== false && explicitEdit,
        isMaster: matched.role === 'MASTER',
        role: matched.role || role
      };
    }
  } catch {}

  return {
    canEdit: ALLOWED_EDITOR_ROLES.includes(role),
    isMaster: false,
    role
  };
}
