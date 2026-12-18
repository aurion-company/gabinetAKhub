import fs from 'fs';
import path from 'path';

const CONFIG_PATH = path.join(process.cwd(), '.cache', 'plenary-mirror-config.json');
const SNAPSHOT_PATH = path.join(process.cwd(), '.cache', 'plenary-snapshot.json');

export interface PlenaryConfig {
  id: string;
  enabled: boolean;
  mirrorUrl: string;
  pollingIntervalSec: number;
  authHeaderName: string;
  authToken: string;
  lastSyncedAt: string | null;
  lastStatus: string;
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface PlenaryBill {
  code: string;
  title: string;
  phase: string;
  phaseTimeSec: number;
  author: string;
  status: string;
}

export interface PlenaryNominalVote {
  deputy: string;
  party: string;
  vote: 'SIM' | 'NAO' | 'ABSTENCAO' | 'AUSENTE' | string;
  billCode: string;
  billTitle?: string;
  votedAt: string;
}

export interface PlenarySnapshot {
  sourceMode: 'LIVE' | 'AWAITING_URL' | 'ERROR_FALLBACK';
  isDemoStructure: boolean;
  statusMessage: string;
  sessionCode: string;
  sessionTitle: string;
  currentPhase: string;
  phaseRemainingSec: number;
  quorumPresent: number;
  quorumTotal: number;
  ataSummary: string;
  ataUrl: string | null;
  billsOnAgenda: PlenaryBill[];
  nominalVotes: PlenaryNominalVote[];
  akVotingHistory: Array<{
    billCode: string;
    billTitle: string;
    votedAt: string;
    vote: string;
  }>;
  syncedAt: string;
}

const DEFAULT_CONFIG: PlenaryConfig = {
  id: 'default',
  enabled: false,
  mirrorUrl: '',
  pollingIntervalSec: 15,
  authHeaderName: '',
  authToken: '',
  lastSyncedAt: null,
  lastStatus: 'AWAITING_URL',
  updatedBy: null,
  updatedAt: null
};

export function readPlenaryConfig(): PlenaryConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_CONFIG, ...parsed };
      }
    }
  } catch {}
  return { ...DEFAULT_CONFIG };
}

export function writePlenaryConfig(patch: Partial<PlenaryConfig>, updatedBy?: string): PlenaryConfig {
  const current = readPlenaryConfig();
  const next: PlenaryConfig = {
    ...current,
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : current.enabled,
    mirrorUrl: typeof patch.mirrorUrl === 'string' ? patch.mirrorUrl.trim() : current.mirrorUrl,
    pollingIntervalSec: Math.max(
      5,
      Math.min(300, Number(patch.pollingIntervalSec ?? current.pollingIntervalSec) || 15)
    ),
    authHeaderName:
      typeof patch.authHeaderName === 'string' ? patch.authHeaderName.trim() : current.authHeaderName,
    authToken: typeof patch.authToken === 'string' ? patch.authToken.trim() : current.authToken,
    lastSyncedAt: patch.lastSyncedAt !== undefined ? patch.lastSyncedAt : current.lastSyncedAt,
    lastStatus: patch.lastStatus || current.lastStatus,
    updatedBy: updatedBy || current.updatedBy,
    updatedAt: new Date().toISOString()
  };

  try {
    const dir = path.dirname(CONFIG_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), 'utf8');
  } catch (err: any) {
    console.warn('[plenary-mirror] erro ao salvar config:', err?.message);
  }
  return next;
}

export function buildAwaitingSnapshot(): PlenarySnapshot {
  return {
    sourceMode: 'AWAITING_URL',
    isDemoStructure: true,
    statusMessage:
      'Aguardando link oficial de espelhamento da CLDF. Assim que a URL for inserida em Administração > Plenário ao Vivo, os dados reais substituirão automaticamente esta estrutura.',
    sessionCode: 'CLDF — Aguardando Conexão',
    sessionTitle: 'Sessão Ordinária — Plenário da Câmara Legislativa do DF (Estrutura Pronta)',
    currentPhase: 'Aguardando Link Oficial (Ordem do Dia / Votação)',
    phaseRemainingSec: 0,
    quorumPresent: 0,
    quorumTotal: 24,
    ataSummary:
      'A ata eletrônica da sessão será espelhada automaticamente aqui assim que o endpoint oficial da CLDF for ativado.',
    ataUrl: null,
    billsOnAgenda: [
      {
        code: 'PL (Estrutura)',
        title: 'Projetos em pauta aparecerão em tempo real com cronômetro de fase',
        phase: 'Aguardando Espelhamento',
        phaseTimeSec: 0,
        author: 'CLDF',
        status: 'Aguardando conexão'
      }
    ],
    nominalVotes: [],
    akVotingHistory: [],
    syncedAt: new Date().toISOString()
  };
}

function isAndreKubitschekName(name = ''): boolean {
  const norm = String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return norm.includes('andre kubitschek') || norm.includes('kubitschek');
}

export function normalizePlenaryPayload(raw: any): PlenarySnapshot {
  const data = raw?.data || raw?.session || raw || {};

  const rawBills =
    Array.isArray(data.billsOnAgenda)
      ? data.billsOnAgenda
      : Array.isArray(data.projetos)
      ? data.projetos
      : Array.isArray(data.pauta)
      ? data.pauta
      : Array.isArray(data.bills)
      ? data.bills
      : [];

  const billsOnAgenda: PlenaryBill[] = rawBills.map((b: any, idx: number) => ({
    code: String(b.code || b.numero || b.sigla || `PL-${idx + 1}`),
    title: String(b.title || b.ementa || b.descricao || 'Proposição Legislativa'),
    phase: String(b.phase || b.fase || data.currentPhase || 'Discussão'),
    phaseTimeSec: Number(b.phaseTimeSec ?? b.tempoFaseSeg ?? b.remainingSec ?? 0) || 0,
    author: String(b.author || b.autor || 'CLDF'),
    status: String(b.status || b.situacao || 'Em pauta')
  }));

  const rawVotes =
    Array.isArray(data.nominalVotes)
      ? data.nominalVotes
      : Array.isArray(data.votosNominais)
      ? data.votosNominais
      : Array.isArray(data.votos)
      ? data.votos
      : Array.isArray(data.votes)
      ? data.votes
      : [];

  const nominalVotes: PlenaryNominalVote[] = rawVotes.map((v: any) => ({
    deputy: String(v.deputy || v.deputado || v.parlamentar || v.nome || 'Parlamentar'),
    party: String(v.party || v.partido || 'DF'),
    vote: String(v.vote || v.voto || 'SIM').toUpperCase(),
    billCode: String(v.billCode || v.projeto || v.pl || billsOnAgenda[0]?.code || 'Sessão'),
    billTitle: String(v.billTitle || v.ementa || ''),
    votedAt: String(v.votedAt || v.data || v.timestamp || new Date().toISOString())
  }));

  const akFromVotes = nominalVotes
    .filter((v) => isAndreKubitschekName(v.deputy))
    .map((v) => ({
      billCode: v.billCode,
      billTitle:
        v.billTitle ||
        billsOnAgenda.find((b) => b.code === v.billCode)?.title ||
        'Proposição votada em Plenário',
      votedAt: v.votedAt,
      vote: v.vote
    }));

  const rawAkHistory = Array.isArray(data.akVotingHistory) ? data.akVotingHistory : [];
  const akVotingHistory =
    rawAkHistory.length > 0
      ? rawAkHistory.map((h: any) => ({
          billCode: String(h.billCode || h.pl || 'PL'),
          billTitle: String(h.billTitle || h.ementa || ''),
          votedAt: String(h.votedAt || h.data || new Date().toISOString()),
          vote: String(h.vote || h.voto || 'SIM').toUpperCase()
        }))
      : akFromVotes;

  return {
    sourceMode: 'LIVE',
    isDemoStructure: false,
    statusMessage: 'Conectado ao espelhamento ao vivo da CLDF.',
    sessionCode: String(data.sessionCode || data.codigoSessao || data.id || 'CLDF-LIVE'),
    sessionTitle: String(data.sessionTitle || data.titulo || data.nomeSessao || 'Sessão Ordinária — CLDF'),
    currentPhase: String(data.currentPhase || data.faseAtual || data.phase || 'Ordem do Dia'),
    phaseRemainingSec: Number(data.phaseRemainingSec ?? data.tempoRestanteSeg ?? data.timerSec ?? 0) || 0,
    quorumPresent: Number(data.quorumPresent ?? data.presentes ?? data.presenca ?? 0) || 0,
    quorumTotal: Number(data.quorumTotal ?? data.totalDeputados ?? 24) || 24,
    ataSummary: String(data.ataSummary || data.ata?.resumo || data.ata || 'Ata em elaboração pela Mesa Diretora.'),
    ataUrl: data.ataUrl || data.ata?.url || null,
    billsOnAgenda,
    nominalVotes,
    akVotingHistory,
    syncedAt: new Date().toISOString()
  };
}

async function fetchUrlWithRetry(url: string, headerName: string, token: string): Promise<{ ok: boolean; status: number; json: any; error?: string }> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'GabineteAK-PlenaryMirror/1.0'
  };
  if (headerName && token) {
    headers[headerName] = token;
  } else if (token) {
    headers.Authorization = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  }

  let lastError = 'Falha ao conectar ao endpoint.';
  let lastStatus = 0;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(url, { headers, cache: 'no-store', signal: controller.signal });
      clearTimeout(timer);
      lastStatus = res.status;
      if (res.ok) {
        const json = await res.json();
        return { ok: true, status: res.status, json };
      }
      lastError = `Endpoint retornou HTTP ${res.status}.`;
    } catch (err: any) {
      clearTimeout(timer);
      lastError = err?.name === 'AbortError' ? 'Timeout (8s) ao consultar URL de espelhamento.' : err?.message || lastError;
    }
  }
  return { ok: false, status: lastStatus, json: null, error: lastError };
}

function saveSnapshotCache(snapshot: PlenarySnapshot) {
  try {
    const dir = path.dirname(SNAPSHOT_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2), 'utf8');
  } catch {}
}

function readSnapshotCache(): PlenarySnapshot | null {
  try {
    if (fs.existsSync(SNAPSHOT_PATH)) {
      return JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'));
    }
  } catch {}
  return null;
}

export async function fetchLivePlenarySnapshot(): Promise<{ config: Omit<PlenaryConfig, 'authToken'>; snapshot: PlenarySnapshot }> {
  const config = readPlenaryConfig();
  const safeConfig = { ...config, authToken: '' };

  if (!config.enabled || !config.mirrorUrl) {
    return { config: safeConfig, snapshot: buildAwaitingSnapshot() };
  }

  const cached = readSnapshotCache();
  if (cached && cached.sourceMode === 'LIVE') {
    const ageSec = (Date.now() - new Date(cached.syncedAt).getTime()) / 1000;
    if (ageSec < Math.max(5, config.pollingIntervalSec)) {
      return { config: safeConfig, snapshot: cached };
    }
  }

  const result = await fetchUrlWithRetry(config.mirrorUrl, config.authHeaderName, config.authToken);
  if (result.ok && result.json) {
    const normalized = normalizePlenaryPayload(result.json);
    saveSnapshotCache(normalized);
    writePlenaryConfig({ lastSyncedAt: normalized.syncedAt, lastStatus: 'CONNECTED' });
    return { config: { ...safeConfig, lastSyncedAt: normalized.syncedAt, lastStatus: 'CONNECTED' }, snapshot: normalized };
  }

  writePlenaryConfig({ lastStatus: 'ERROR' });
  if (cached && cached.sourceMode === 'LIVE') {
    return {
      config: { ...safeConfig, lastStatus: 'ERROR' },
      snapshot: {
        ...cached,
        sourceMode: 'ERROR_FALLBACK',
        statusMessage: `Último espelhamento em cache (${result.error || 'instabilidade temporária'}).`
      }
    };
  }

  return {
    config: { ...safeConfig, lastStatus: 'ERROR' },
    snapshot: {
      ...buildAwaitingSnapshot(),
      sourceMode: 'ERROR_FALLBACK',
      statusMessage: result.error || 'Não foi possível conectar à URL de espelhamento configurada.'
    }
  };
}

export async function testPlenaryMirrorUrl(input: { mirrorUrl: string; authHeaderName?: string; authToken?: string }) {
  const url = String(input.mirrorUrl || '').trim();
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, httpStatus: 0, latencyMs: 0, error: 'Informe uma URL HTTP/HTTPS válida.', normalizedPreview: null, rawSample: null };
  }

  const t0 = Date.now();
  const result = await fetchUrlWithRetry(url, input.authHeaderName || '', input.authToken || '');
  const latencyMs = Date.now() - t0;

  if (!result.ok) {
    return { ok: false, httpStatus: result.status, latencyMs, error: result.error, normalizedPreview: null, rawSample: null };
  }

  return {
    ok: true,
    httpStatus: result.status,
    latencyMs,
    error: null,
    normalizedPreview: normalizePlenaryPayload(result.json),
    rawSample: result.json
  };
}
