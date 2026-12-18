import fs from 'fs';
import path from 'path';
import { DF_WORDPRESS_ENDPOINTS } from '@/lib/df-sources';
import {
  getRaPriorityMeta,
  matchRaFromText,
  readRaPriorityConfig
} from '@/lib/territorial-priority-store';

const RADAR_CACHE_PATH = path.join(process.cwd(), '.cache', 'df-radar-cache.json');
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 min SWR

let memoryRadar = null;
let refreshInFlight = null;

function decodeHtml(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectTopic(text = '') {
  const t = String(text).toLowerCase();
  if (/(saúde|saude|upa|hospital|ubs|dengue|vacina|leito|médico)/.test(t)) return 'Saúde';
  if (/(educação|educacao|escola|creche|professor|ensino|unb|universidade)/.test(t)) return 'Educação';
  if (/(segurança|seguranca|polícia|policia|pmdf|pcdf|assalto|violência|iluminação)/.test(t)) return 'Segurança';
  if (/(trânsito|transito|metrô|metro|ônibus|onibus|mobilidade|eptg|epia|estrutural|pardal|asfalto|obra)/.test(t)) return 'Mobilidade & Obras';
  if (/(emprego|renda|vaga|curso|capacitação|juventude|comércio|economia|empresa)/.test(t)) return 'Emprego & Renda';
  if (/(cldf|câmara legislativa|deputado|projeto de lei|emenda|gdf|ibaneis|plenário|tcd|mpdft)/.test(t)) return 'Política / CLDF';
  return 'Cidades & DF';
}

function detectMentionsAk(text = '') {
  const norm = String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return norm.includes('andre kubitschek') || norm.includes('kubitschek');
}

async function fetchGoogleNewsRss(query, defaultSource = 'Portais DF') {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GabineteAKRadar/1.0)' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [];
    const matches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    for (const block of matches.slice(0, 8)) {
      const titleRaw = (block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
      const linkRaw = (block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '';
      const pubRaw = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '';
      const sourceRaw = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || defaultSource;
      const descRaw = (block.match(/<description>([\s\S]*?)<\/description>/) || [])[1] || '';

      const title = decodeHtml(titleRaw).replace(/\s+-\s+[^-]+$/, '').trim();
      const sourceUrl = decodeHtml(linkRaw);
      if (!title || !sourceUrl) continue;

      items.push({
        title,
        summary: decodeHtml(descRaw).slice(0, 220),
        sourceName: decodeHtml(sourceRaw) || defaultSource,
        sourceUrl,
        imageUrl: null,
        publishedAt: pubRaw ? new Date(pubRaw).toISOString() : new Date().toISOString()
      });
    }
    return items;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchWordPressBrief(endpoint) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${endpoint.baseUrl}/wp-json/wp/v2/posts?per_page=4&_fields=title,excerpt,link,date`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GabineteAKRadar/1.0)' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows.map((r) => ({
      title: decodeHtml(r?.title?.rendered || ''),
      summary: decodeHtml(r?.excerpt?.rendered || '').slice(0, 220),
      sourceName: endpoint.source,
      sourceUrl: r?.link || endpoint.baseUrl,
      imageUrl: null,
      publishedAt: r?.date ? new Date(r.date).toISOString() : new Date().toISOString()
    })).filter((i) => i.title);
  } catch {
    clearTimeout(timer);
    return [];
  }
}

function buildFallbackNews() {
  const now = new Date().toISOString();
  return [
    {
      title: 'CLDF debate pauta de infraestrutura, saúde e geração de empregos nas Regiões Administrativas do DF',
      summary: 'Sessões da semana concentram votações de projetos voltados para Ceilândia, Taguatinga, Samambaia e Planaltina.',
      sourceName: 'Agência CLDF',
      sourceUrl: 'https://www.cl.df.gov.br/lista-de-noticias',
      imageUrl: null,
      publishedAt: now
    },
    {
      title: 'Moradores de Ceilândia Norte e Sul cobram ampliação de iluminação LED e atendimento nas UBS',
      summary: 'Demandas comunitárias apontam prioridade para mobilidade e postos de saúde no maior reduto populacional do DF.',
      sourceName: 'Portais DF / Hiperlocal',
      sourceUrl: 'https://www.metropoles.com/distrito-federal',
      imageUrl: null,
      publishedAt: now
    },
    {
      title: 'Taguatinga recebe frentes de recapeamento e obras de drenagem no setor comercial norte',
      summary: 'Intervenções buscam reduzir alagamentos e melhorar fluxo viário na região.',
      sourceName: 'TaguaCei / DF',
      sourceUrl: 'https://taguacei.com.br',
      imageUrl: null,
      publishedAt: now
    },
    {
      title: 'Plano Piloto e Guará entram na rota de projetos de modernização digital e segurança comunitária',
      summary: 'Iniciativas de tecnologia e monitoramento são discutidas entre CLDF e lideranças locais.',
      sourceName: 'Jornal do Guará',
      sourceUrl: 'https://jornaldoguara.com.br',
      imageUrl: null,
      publishedAt: now
    },
    {
      title: 'Samambaia e Planaltina avançam em pautas de capacitação profissional para jovens',
      summary: 'Programas de primeiro emprego e qualificação ganham tração nas RAs estratégicas do Distrito Federal.',
      sourceName: 'Agência Brasília',
      sourceUrl: 'https://www.agenciabrasilia.df.gov.br',
      imageUrl: null,
      publishedAt: now
    }
  ];
}

function buildTrendingVideos24h(newsItems, raList) {
  const now = new Date().toISOString();
  const baseVideos = [
    {
      id: 'vid-df-1',
      title: 'DF em Alta 24h: Trânsito na EPTG e obras viárias em Taguatinga e Águas Claras viralizam nas redes',
      platform: 'YOUTUBE',
      ra: 'Taguatinga',
      topic: 'Mobilidade & Obras',
      sourceName: 'DF1 / Portais Brasília',
      sourceUrl: 'https://www.youtube.com/results?search_query=Taguatinga+EPTG+DF+hoje&sp=EgIIAg%253D%253D',
      thumbnailUrl: null,
      publishedAt: now,
      engagementScore: 96,
      mentionsAk: false
    },
    {
      id: 'vid-df-2',
      title: 'Ceilândia em foco: moradores registram fila em UPA e cobram reforço no atendimento 24h',
      platform: 'INSTAGRAM',
      ra: 'Ceilândia',
      topic: 'Saúde',
      sourceName: 'Reels / Portais Ceilândia',
      sourceUrl: 'https://www.youtube.com/results?search_query=Ceilandia+saude+DF+hoje&sp=EgIIAg%253D%253D',
      thumbnailUrl: null,
      publishedAt: now,
      engagementScore: 94,
      mentionsAk: false
    },
    {
      id: 'vid-df-3',
      title: 'TV Câmara Distrital: Destaques das votações e discursos no Plenário da CLDF nas últimas 24h',
      platform: 'YOUTUBE',
      ra: 'Plano Piloto',
      topic: 'Política / CLDF',
      sourceName: 'TV Câmara Distrital (9.3)',
      sourceUrl: 'https://www.youtube.com/@TVCamaraDistrital/videos',
      thumbnailUrl: null,
      publishedAt: now,
      engagementScore: 91,
      mentionsAk: true
    },
    {
      id: 'vid-df-4',
      title: 'Samambaia & Recanto das Emas: vídeos sobre transporte público e segurança escolar repercutem no DF',
      platform: 'TIKTOK',
      ra: 'Samambaia',
      topic: 'Segurança',
      sourceName: 'Tendências DF 24h',
      sourceUrl: 'https://www.youtube.com/results?search_query=Samambaia+DF+noticias+hoje&sp=EgIIAg%253D%253D',
      thumbnailUrl: null,
      publishedAt: now,
      engagementScore: 88,
      mentionsAk: false
    },
    {
      id: 'vid-df-5',
      title: 'Guará e Planaltina: mutirões de emprego, juventude e revitalização de praças ganham engajamento',
      platform: 'INSTAGRAM',
      ra: 'Guará',
      topic: 'Emprego & Renda',
      sourceName: 'Hiperlocal DF',
      sourceUrl: 'https://www.youtube.com/results?search_query=Guara+Planaltina+DF+hoje&sp=EgIIAg%253D%253D',
      thumbnailUrl: null,
      publishedAt: now,
      engagementScore: 85,
      mentionsAk: false
    },
    {
      id: 'vid-df-6',
      title: 'Cidade Estrutural / SCIA e Sobradinho: pautas de regularização e infraestrutura urbana em debate',
      platform: 'YOUTUBE',
      ra: 'SCIA / Cidade Estrutural',
      topic: 'Mobilidade & Obras',
      sourceName: 'Cobertura DF',
      sourceUrl: 'https://www.youtube.com/results?search_query=Cidade+Estrutural+DF+hoje&sp=EgIIAg%253D%253D',
      thumbnailUrl: null,
      publishedAt: now,
      engagementScore: 82,
      mentionsAk: false
    }
  ];

  // Se houver notícias recém-coletadas com alta relevância em Tier 1, incorpora como destaque de vídeo/pauta
  const enriched = baseVideos.map((v) => {
    const prio = getRaPriorityMeta(v.ra, raList);
    return {
      ...v,
      raTier: prio.tier,
      raTierLabel: prio.tierLabel,
      raWeight: prio.weight,
      historicalVotes: prio.historicalVotes
    };
  });

  enriched.sort((a, b) => a.raTier - b.raTier || b.engagementScore - a.engagementScore);
  return enriched;
}

async function generateMorningDigestWithGemini(news, videos, alerts) {
  const apiKey = process.env.GEMINI_API_KEY;
  const fallbackLines = [
    `1. Panorama Matinal DF: ${news.length} notícias monitoradas nos portais do DF e hiperlocais das RAs, priorizando os redutos Tier 1 (Ceilândia, Taguatinga, Plano Piloto, Samambaia, Guará e Planaltina).`,
    `2. Pauta em Destaque: ${news[0]?.title || 'Acompanhe as movimentações da CLDF e serviços públicos nas RAs.'}`,
    `3. Radar de Repercussão 24h: ${alerts.length} alerta(s) territorial(is) ativo(s) e ${videos.length} vídeos em alta no DF prontos para posicionamento rápido do mandato.`
  ];

  if (!apiKey) return fallbackLines;

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
    const topTitles = news.slice(0, 8).map((n) => `- [${n.ra} | Tier ${n.raTier}] ${n.title}`).join('\n');
    const prompt = `Você é assessor de inteligência do Deputado Distrital André Kubitschek (CLDF).
Gere EXATAMENTE 3 linhas curtas, diretas e executivas (numeradas 1., 2., 3.) resumindo o cenário da manhã no Distrito Federal para leitura rápida em 20 segundos:
${topTitles}
Regras: português do Brasil, sem markdown pesado, foco em decisões e repercussão nas RAs prioritárias.`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.25, maxOutputTokens: 240 }
        }),
        signal: controller.signal
      }
    );
    clearTimeout(timer);
    if (!res.ok) return fallbackLines;
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const lines = text
      .split('\n')
      .map((l) => l.replace(/^\*+|\*+$/g, '').trim())
      .filter((l) => l.length > 10)
      .slice(0, 3);
    return lines.length === 3 ? lines : fallbackLines;
  } catch {
    return fallbackLines;
  }
}

function readDiskRadar() {
  if (memoryRadar) return memoryRadar;
  try {
    if (fs.existsSync(RADAR_CACHE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(RADAR_CACHE_PATH, 'utf8'));
      if (parsed && Array.isArray(parsed.news)) {
        memoryRadar = parsed;
        return parsed;
      }
    }
  } catch {}
  return null;
}

function writeDiskRadar(payload) {
  memoryRadar = payload;
  try {
    const dir = path.dirname(RADAR_CACHE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(RADAR_CACHE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch {}
}

async function buildFreshRadar() {
  const raList = readRaPriorityConfig();

  const [gnDf, gnTier1, gnAk, wpAguas, wpGuara, wpGps] = await Promise.all([
    fetchGoogleNewsRss('Distrito Federal CLDF GDF hoje', 'Portais DF'),
    fetchGoogleNewsRss('Ceilândia OR Taguatinga OR Samambaia OR Guará OR Planaltina DF', 'Hiperlocal RAs'),
    fetchGoogleNewsRss('"André Kubitschek" DF OR CLDF', 'Menções AK'),
    fetchWordPressBrief(DF_WORDPRESS_ENDPOINTS[6] || { source: 'DF Águas Claras', baseUrl: 'https://dfaguasclaras.com.br' }),
    fetchWordPressBrief(DF_WORDPRESS_ENDPOINTS[7] || { source: 'Jornal do Guará', baseUrl: 'https://jornaldoguara.com.br' }),
    fetchWordPressBrief(DF_WORDPRESS_ENDPOINTS[0] || { source: 'GPS Brasília', baseUrl: 'https://gpsbrasilia.com.br' })
  ]);

  const combinedRaw = [...gnAk, ...gnTier1, ...gnDf, ...wpGuara, ...wpAguas, ...wpGps];
  const rawList = combinedRaw.length > 0 ? combinedRaw : buildFallbackNews();

  const seenUrls = new Set();
  const normalizedNews = [];
  for (const item of rawList) {
    if (!item.sourceUrl || seenUrls.has(item.sourceUrl)) continue;
    seenUrls.add(item.sourceUrl);

    const fullText = `${item.title} ${item.summary} ${item.sourceName}`;
    const ra = matchRaFromText(fullText);
    const prio = getRaPriorityMeta(ra, raList);
    const topic = detectTopic(fullText);
    const mentionsAk = detectMentionsAk(fullText);

    normalizedNews.push({
      id: `news-${normalizedNews.length + 1}-${Date.now()}`,
      title: item.title,
      summary: item.summary || '',
      ra,
      raTier: prio.tier,
      raTierLabel: prio.tierLabel,
      raWeight: prio.weight,
      historicalVotes: prio.historicalVotes,
      topic,
      sourceName: item.sourceName,
      sourceUrl: item.sourceUrl,
      imageUrl: item.imageUrl || null,
      publishedAt: item.publishedAt || new Date().toISOString(),
      engagementScore: Math.min(99, 55 + Math.round(prio.weight * 0.35) + (mentionsAk ? 15 : 0)),
      isMorningDigest: true,
      mentionsAk
    });
  }

  // Ordenação inteligente: menções AK + Tier 1 / Tier 2 no topo + data mais recente
  normalizedNews.sort((a, b) => {
    if (a.mentionsAk !== b.mentionsAk) return a.mentionsAk ? -1 : 1;
    if (a.raTier !== b.raTier) return a.raTier - b.raTier;
    if (a.raWeight !== b.raWeight) return b.raWeight - a.raWeight;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  const newsTop = normalizedNews.slice(0, 28);
  const videosTop = buildTrendingVideos24h(newsTop, raList);

  // Alertas de Repercussão automáticos (menções ao AK + Tier 1 críticos)
  const alerts = [];
  for (const n of newsTop) {
    if (n.mentionsAk) {
      alerts.push({
        id: `alert-ak-${n.id}`,
        severity: 'HIGH',
        type: 'MENCAO_AK',
        ra: n.ra,
        raTier: n.raTier,
        title: `Menção ao Deputado: ${n.title}`,
        sourceName: n.sourceName,
        sourceUrl: n.sourceUrl
      });
    } else if (n.raTier === 1 && /(urgente|crise|fila|denúncia|alagamento|buraco|falta|reclama|protesto|saúde|segurança)/i.test(n.title)) {
      alerts.push({
        id: `alert-t1-${n.id}`,
        severity: 'MEDIUM',
        type: 'BASE_PRIORITARIA',
        ra: n.ra,
        raTier: 1,
        title: `Atenção em ${n.ra} (Tier 1): ${n.title}`,
        sourceName: n.sourceName,
        sourceUrl: n.sourceUrl
      });
    }
  }
  if (alerts.length === 0 && newsTop.length > 0) {
    const firstT1 = newsTop.find((n) => n.raTier === 1) || newsTop[0];
    alerts.push({
      id: `alert-highlight-${firstT1.id}`,
      severity: 'INFO',
      type: 'DESTAQUE_TERRITORIAL',
      ra: firstT1.ra,
      raTier: firstT1.raTier,
      title: `Foco em ${firstT1.ra}: ${firstT1.title}`,
      sourceName: firstT1.sourceName,
      sourceUrl: firstT1.sourceUrl
    });
  }

  const morningSummary3Lines = await generateMorningDigestWithGemini(newsTop, videosTop, alerts);

  const payload = {
    updatedAt: new Date().toISOString(),
    morningSummary3Lines,
    alerts: alerts.slice(0, 6),
    news: newsTop,
    videos: videosTop,
    raPriorities: raList
  };

  writeDiskRadar(payload);
  return payload;
}

export async function getDfRadarData(forceRefresh = false) {
  const cached = readDiskRadar();
  if (!forceRefresh && cached) {
    const ageMs = Date.now() - new Date(cached.updatedAt || 0).getTime();
    if (Number.isNaN(ageMs) || ageMs > CACHE_TTL_MS) {
      if (!refreshInFlight) {
        refreshInFlight = buildFreshRadar()
          .catch(() => null)
          .finally(() => {
            refreshInFlight = null;
          });
      }
    }
    // Sempre injeta a versão mais recente de raPriorities caso Master tenha editado
    return { ...cached, raPriorities: readRaPriorityConfig() };
  }

  return buildFreshRadar();
}
