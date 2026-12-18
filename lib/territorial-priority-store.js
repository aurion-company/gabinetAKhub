import fs from 'fs';
import path from 'path';

const STORE_PATH = path.join(process.cwd(), '.cache', 'ra-priority-config.json');

export const DEFAULT_RA_PRIORITIES = [
  // TIER 1 — Prioridade Máxima (Redutos Principais)
  {
    id: 'ra-ceilandia',
    raName: 'Ceilândia',
    tier: 1,
    tierLabel: 'Base Prioritária',
    historicalVotes: 3517,
    subLocations: [
      { name: 'Ceilândia Norte', votes: 1854 },
      { name: 'Ceilândia Sul', votes: 1663 }
    ],
    proportionalRank: '1º Reduto Eleitoral',
    weight: 100,
    active: true
  },
  {
    id: 'ra-taguatinga',
    raName: 'Taguatinga',
    tier: 1,
    tierLabel: 'Base Prioritária',
    historicalVotes: 2436,
    subLocations: [
      { name: 'Taguatinga Norte', votes: 1897 },
      { name: 'Taguatinga Sul', votes: 539 }
    ],
    proportionalRank: '2º Reduto Eleitoral',
    weight: 95,
    active: true
  },
  {
    id: 'ra-plano-piloto',
    raName: 'Plano Piloto',
    tier: 1,
    tierLabel: 'Base Prioritária',
    historicalVotes: 2229,
    subLocations: [
      { name: 'Asa Norte', votes: 1267 },
      { name: 'Asa Sul', votes: 962 }
    ],
    proportionalRank: '3º Reduto Eleitoral',
    weight: 92,
    active: true
  },
  {
    id: 'ra-samambaia',
    raName: 'Samambaia',
    tier: 1,
    tierLabel: 'Base Prioritária',
    historicalVotes: 1218,
    subLocations: [{ name: 'Samambaia Norte & Sul', votes: 1218 }],
    proportionalRank: '4º Reduto Eleitoral',
    weight: 88,
    active: true
  },
  {
    id: 'ra-guara',
    raName: 'Guará',
    tier: 1,
    tierLabel: 'Base Prioritária',
    historicalVotes: 1209,
    subLocations: [
      { name: 'Guará II', votes: 729 },
      { name: 'Guará I', votes: 480 }
    ],
    proportionalRank: '5º Reduto Eleitoral',
    weight: 86,
    active: true
  },
  {
    id: 'ra-planaltina',
    raName: 'Planaltina',
    tier: 1,
    tierLabel: 'Base Prioritária',
    historicalVotes: 1107,
    subLocations: [{ name: 'Planaltina', votes: 1107 }],
    proportionalRank: '6º Reduto Eleitoral',
    weight: 84,
    active: true
  },

  // TIER 2 — Prioridade Alta (Polos Estratégicos)
  {
    id: 'ra-recanto-das-emas',
    raName: 'Recanto das Emas',
    tier: 2,
    tierLabel: 'Polo Estratégico',
    historicalVotes: 927,
    subLocations: [{ name: 'Recanto das Emas', votes: 927 }],
    proportionalRank: '7º Polo Estratégico',
    weight: 74,
    active: true
  },
  {
    id: 'ra-lago-sul',
    raName: 'Lago Sul',
    tier: 2,
    tierLabel: 'Polo Estratégico',
    historicalVotes: 840,
    subLocations: [{ name: 'Lago Sul', votes: 840 }],
    proportionalRank: '9ª colocação proporcional',
    weight: 72,
    active: true
  },
  {
    id: 'ra-sobradinho',
    raName: 'Sobradinho',
    tier: 2,
    tierLabel: 'Polo Estratégico',
    historicalVotes: 798,
    subLocations: [{ name: 'Sobradinho I & II', votes: 798 }],
    proportionalRank: 'Polo Norte DF',
    weight: 70,
    active: true
  },
  {
    id: 'ra-santa-maria',
    raName: 'Santa Maria',
    tier: 2,
    tierLabel: 'Polo Estratégico',
    historicalVotes: 774,
    subLocations: [{ name: 'Santa Maria', votes: 774 }],
    proportionalRank: 'Polo Sul DF',
    weight: 68,
    active: true
  },
  {
    id: 'ra-estrutural',
    raName: 'SCIA / Cidade Estrutural',
    tier: 2,
    tierLabel: 'Polo Estratégico',
    historicalVotes: 658,
    subLocations: [{ name: 'Cidade Estrutural / SCIA', votes: 658 }],
    proportionalRank: '7ª colocação proporcional',
    weight: 66,
    active: true
  },
  {
    id: 'ra-aguas-claras',
    raName: 'Águas Claras',
    tier: 2,
    tierLabel: 'Polo Estratégico',
    historicalVotes: 487,
    subLocations: [{ name: 'Águas Claras / Taguatinga Sul', votes: 487 }],
    proportionalRank: 'Polo Metropolitano',
    weight: 62,
    active: true
  },

  // TIER 3 — Demais Regiões Administrativas do DF
  {
    id: 'ra-gama',
    raName: 'Gama',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 410,
    subLocations: [],
    proportionalRank: null,
    weight: 45,
    active: true
  },
  {
    id: 'ra-vicente-pires',
    raName: 'Vicente Pires',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 365,
    subLocations: [],
    proportionalRank: null,
    weight: 42,
    active: true
  },
  {
    id: 'ra-riacho-fundo',
    raName: 'Riacho Fundo',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 310,
    subLocations: [],
    proportionalRank: null,
    weight: 40,
    active: true
  },
  {
    id: 'ra-brazlandia',
    raName: 'Brazlândia',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 290,
    subLocations: [],
    proportionalRank: null,
    weight: 38,
    active: true
  },
  {
    id: 'ra-sao-sebastiao',
    raName: 'São Sebastião',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 275,
    subLocations: [],
    proportionalRank: null,
    weight: 36,
    active: true
  },
  {
    id: 'ra-paranoa',
    raName: 'Paranoá',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 240,
    subLocations: [],
    proportionalRank: null,
    weight: 34,
    active: true
  },
  {
    id: 'ra-sudoeste-octogonal',
    raName: 'Sudoeste / Octogonal',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 230,
    subLocations: [],
    proportionalRank: null,
    weight: 32,
    active: true
  },
  {
    id: 'ra-lago-norte',
    raName: 'Lago Norte',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 215,
    subLocations: [],
    proportionalRank: null,
    weight: 30,
    active: true
  },
  {
    id: 'ra-sol-nascente',
    raName: 'Sol Nascente / Pôr do Sol',
    tier: 3,
    tierLabel: 'Padrão',
    historicalVotes: 210,
    subLocations: [],
    proportionalRank: null,
    weight: 30,
    active: true
  }
];

function normalizeText(str = '') {
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function readRaPriorityConfig() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      if (Array.isArray(parsed?.items) && parsed.items.length > 0) {
        return parsed.items;
      }
    }
  } catch {}

  writeRaPriorityConfig(DEFAULT_RA_PRIORITIES);
  return DEFAULT_RA_PRIORITIES;
}

export function writeRaPriorityConfig(items) {
  const clean = (Array.isArray(items) ? items : DEFAULT_RA_PRIORITIES)
    .map((item, idx) => {
      const tier = Number(item.tier) === 1 ? 1 : Number(item.tier) === 2 ? 2 : 3;
      const tierLabel =
        item.tierLabel ||
        (tier === 1 ? 'Base Prioritária' : tier === 2 ? 'Polo Estratégico' : 'Padrão');
      return {
        id: item.id || `ra-${Date.now()}-${idx}`,
        raName: String(item.raName || '').trim(),
        tier,
        tierLabel,
        historicalVotes: Number(item.historicalVotes) || 0,
        subLocations: Array.isArray(item.subLocations) ? item.subLocations : [],
        proportionalRank: item.proportionalRank || null,
        weight: Number(item.weight) || (tier === 1 ? 90 : tier === 2 ? 65 : 35),
        active: item.active !== false
      };
    })
    .filter((i) => i.raName)
    .sort((a, b) => a.tier - b.tier || b.weight - a.weight || b.historicalVotes - a.historicalVotes);

  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      STORE_PATH,
      JSON.stringify({ updatedAt: new Date().toISOString(), items: clean }, null, 2),
      'utf8'
    );
  } catch (err) {
    console.warn('[ra-priority-store] erro ao salvar:', err?.message);
  }
  return clean;
}

const RA_KEYWORDS = [
  { ra: 'Ceilândia', terms: ['ceilandia', 'ceilândia', 'qnn', 'qnm', 'qno', 'p sul', 'p norte'] },
  { ra: 'Taguatinga', terms: ['taguatinga', 'taguacei', 'qna', 'qnb', 'qnc', 'pistao'] },
  { ra: 'Plano Piloto', terms: ['plano piloto', 'asa norte', 'asa sul', 'esplanada', 'eixao', 'w3', 'l2'] },
  { ra: 'Samambaia', terms: ['samambaia', 'qr 30', 'qr 40', 'qs 40'] },
  { ra: 'Guará', terms: ['guara', 'guará', 'qe 40', 'qe 30', 'lucio costa'] },
  { ra: 'Planaltina', terms: ['planaltina', 'arapoanga', 'vale do amanhecer'] },
  { ra: 'Recanto das Emas', terms: ['recanto das emas'] },
  { ra: 'Lago Sul', terms: ['lago sul', 'shis', 'qi 11', 'ponte jk'] },
  { ra: 'Sobradinho', terms: ['sobradinho', 'grande colorado'] },
  { ra: 'Santa Maria', terms: ['santa maria'] },
  { ra: 'SCIA / Cidade Estrutural', terms: ['estrutural', 'scia'] },
  { ra: 'Águas Claras', terms: ['aguas claras', 'águas claras', 'arniqueira'] },
  { ra: 'Gama', terms: ['gama'] },
  { ra: 'Vicente Pires', terms: ['vicente pires'] },
  { ra: 'Riacho Fundo', terms: ['riacho fundo'] },
  { ra: 'Brazlândia', terms: ['brazlandia', 'brazlândia'] },
  { ra: 'São Sebastião', terms: ['sao sebastiao', 'são sebastião'] },
  { ra: 'Paranoá', terms: ['paranoa', 'paranoá', 'itapoa', 'itapoã'] },
  { ra: 'Sol Nascente / Pôr do Sol', terms: ['sol nascente', 'por do sol', 'pôr do sol'] }
];

export function matchRaFromText(text = '') {
  const norm = normalizeText(text);
  for (const entry of RA_KEYWORDS) {
    if (entry.terms.some((t) => norm.includes(normalizeText(t)))) {
      return entry.ra;
    }
  }
  return 'Distrito Federal';
}

export function getRaPriorityMeta(raName, list = readRaPriorityConfig()) {
  const norm = normalizeText(raName);
  const found = list.find(
    (item) =>
      normalizeText(item.raName) === norm ||
      norm.includes(normalizeText(item.raName)) ||
      normalizeText(item.raName).includes(norm)
  );
  if (found) return found;
  return {
    id: 'ra-df-geral',
    raName: raName || 'Distrito Federal',
    tier: 3,
    tierLabel: 'DF Geral',
    historicalVotes: 0,
    subLocations: [],
    proportionalRank: null,
    weight: 20,
    active: true
  };
}
