import { promises as fs } from 'fs';
import path from 'path';
import {
  INITIAL_AMENDMENTS,
  INITIAL_PROPOSITIONS_CLDF,
  WEEKLY_SUMMARY_DATA
} from '@/lib/mandato-vivo-data';

const CACHE_DIR = path.join(process.cwd(), '.cache');
const CMS_FILE = path.join(CACHE_DIR, 'portal-cms-store.json');

export function buildDefaultAKAmendments() {
  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'amd_ak_demo_01',
      code: 'EM-AK-2026/001',
      scope: 'AK',
      author: 'André Kubitschek',
      isDemo: true,
      ra: 'Ceilândia',
      title: 'Iluminação LED e revitalização de paradas de ônibus na QNM 18',
      description: 'Emenda parlamentar demonstrativa em fase inicial de apresentação para modernização de pontos de ônibus e iluminação pública em LED.',
      agency: 'CEB IPes / Secretaria de Obras do DF',
      amount: 650000,
      status: 'PRESENTED',
      presentedAt: daysAgo(12),
      sourceUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
    },
    {
      id: 'amd_ak_demo_02',
      code: 'EM-AK-2026/002',
      scope: 'AK',
      author: 'André Kubitschek',
      isDemo: true,
      ra: 'Planaltina',
      title: 'Polo de capacitação tecnológica e laboratório digital para jovens',
      description: 'Emenda demonstrativa já aprovada na LOA para instalação de computadores, conectividade e oficinas de primeiro emprego em Planaltina.',
      agency: 'Secretaria de Ciência, Tecnologia e Inovação (SECTI-DF)',
      amount: 820000,
      status: 'APPROVED',
      presentedAt: daysAgo(45),
      approvedAt: daysAgo(18),
      sourceUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
    },
    {
      id: 'amd_ak_demo_03',
      code: 'EM-AK-2026/003',
      scope: 'AK',
      author: 'André Kubitschek',
      isDemo: true,
      ra: 'Taguatinga',
      title: 'Recapeamento asfáltico e drenagem pluvial no acesso à UPA',
      description: 'Emenda demonstrativa com recurso empenhado no orçamento do GDF para recuperação de vias de alto fluxo e drenagem urbana.',
      agency: 'NOVACAP / Administração Regional de Taguatinga',
      amount: 1150000,
      status: 'COMMITTED',
      presentedAt: daysAgo(90),
      approvedAt: daysAgo(62),
      committedAt: daysAgo(24),
      sourceUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
    },
    {
      id: 'amd_ak_demo_04',
      code: 'EM-AK-2026/004',
      scope: 'AK',
      author: 'André Kubitschek',
      isDemo: true,
      ra: 'Samambaia',
      title: 'Reforma de praça comunitária com academia ao ar livre e parque infantil',
      description: 'Emenda demonstrativa com obra entregue e despesa liquidada junto ao órgão executor, aguardando apenas liberação bancária final.',
      agency: 'NOVACAP / Administração Regional de Samambaia',
      amount: 540000,
      status: 'LIQUIDATED',
      presentedAt: daysAgo(140),
      approvedAt: daysAgo(110),
      committedAt: daysAgo(75),
      liquidatedAt: daysAgo(9),
      sourceUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
    },
    {
      id: 'amd_ak_demo_05',
      code: 'EM-AK-2026/005',
      scope: 'AK',
      author: 'André Kubitschek',
      isDemo: true,
      ra: 'Gama',
      title: 'Modernização de equipamentos e climatização na UBS do Gama',
      description: 'Emenda demonstrativa concluída com 100% do ciclo orçamentário pago e equipamentos entregues à população.',
      agency: 'Secretaria de Estado de Saúde do DF (SES-DF)',
      amount: 980000,
      status: 'PAID',
      presentedAt: daysAgo(180),
      approvedAt: daysAgo(150),
      committedAt: daysAgo(115),
      liquidatedAt: daysAgo(40),
      paidAt: daysAgo(10),
      sourceUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
    }
  ];
}

function buildDefaultCmsData() {
  const cldfBase = (INITIAL_AMENDMENTS || []).map((item, idx) => ({
    ...item,
    id: item.id || `amd_cldf_${idx + 1}`,
    scope: 'CLDF',
    author: item.author || 'CLDF / Bancada DF',
    isDemo: false
  }));

  return {
    amendments: [...buildDefaultAKAmendments(), ...cldfBase],
    propositions: (INITIAL_PROPOSITIONS_CLDF || []).map((p) => ({ ...p })),
    manualNews: [],
    textsAndMedia: {
      heroLine1: 'ANDRÉ',
      heroLine2: 'KUBITSCHEK',
      heroRole: 'DEPUTADO DISTRITAL',
      heroButtonText: 'Role para perguntar ao AK ↓',
      heroPortraitUrl: '/assets/ak/andre-sorrindo-cutout.png',
      geminiTitle: 'O que você quer saber sobre o mandato ou sua cidade hoje?',
      mandatoVivoBadge: 'MANDATO VIVO • TRANSPARÊNCIA EM TEMPO REAL',
      mandatoVivoTitle: 'Mandato Vivo no Distrito Federal',
      mandatoVivoSubtitle:
        'Acompanhe as emendas do André Kubitschek no mapa das 35 RAs, projetos na CLDF explicados pela IA e prestação de contas aberta.',
      mandatoVivoTribunaUrl: '/assets/ak/ak-tribuna.png',
      cldfPortalUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
    },
    weeklySummary: { ...WEEKLY_SUMMARY_DATA },
    updatedAt: new Date().toISOString()
  };
}

export async function readPortalCms() {
  try {
    const raw = await fs.readFile(CMS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    const defaults = buildDefaultCmsData();
    return {
      amendments: Array.isArray(parsed.amendments) ? parsed.amendments : defaults.amendments,
      propositions: Array.isArray(parsed.propositions) ? parsed.propositions : defaults.propositions,
      manualNews: Array.isArray(parsed.manualNews) ? parsed.manualNews : [],
      textsAndMedia: { ...defaults.textsAndMedia, ...(parsed.textsAndMedia || {}) },
      weeklySummary: { ...defaults.weeklySummary, ...(parsed.weeklySummary || {}) },
      updatedAt: parsed.updatedAt || defaults.updatedAt
    };
  } catch {
    const fresh = buildDefaultCmsData();
    await writePortalCms(fresh);
    return fresh;
  }
}

export async function writePortalCms(patch = {}) {
  const current = await (async () => {
    try {
      const raw = await fs.readFile(CMS_FILE, 'utf8');
      return JSON.parse(raw);
    } catch {
      return buildDefaultCmsData();
    }
  })();

  const next = {
    ...current,
    ...(Array.isArray(patch.amendments) ? { amendments: patch.amendments } : {}),
    ...(Array.isArray(patch.propositions) ? { propositions: patch.propositions } : {}),
    ...(Array.isArray(patch.manualNews) ? { manualNews: patch.manualNews } : {}),
    ...(patch.textsAndMedia ? { textsAndMedia: { ...(current.textsAndMedia || {}), ...patch.textsAndMedia } } : {}),
    ...(patch.weeklySummary ? { weeklySummary: { ...(current.weeklySummary || {}), ...patch.weeklySummary } } : {}),
    updatedAt: new Date().toISOString()
  };

  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(CMS_FILE, JSON.stringify(next, null, 2), 'utf8');
  return next;
}
