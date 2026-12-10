import { promises as fs } from 'fs';
import path from 'path';
import { revalidatePath } from 'next/cache';
import { fetchGNews, searchTavily } from '@/lib/ai-services';
import { getPublicStore, INITIAL_CANDIDATE_NEWS } from '@/lib/mandato-vivo-data';
import { DF_SEARCH_DOMAINS, DF_WORDPRESS_ENDPOINTS, identifyDfSource } from '@/lib/df-sources';

const DISK_CACHE_DIR = path.join(process.cwd(), '.cache');
const DISK_CACHE_FILE = path.join(DISK_CACHE_DIR, 'news-cache.json');

async function readDiskNewsCache() {
  try {
    const raw = await fs.readFile(DISK_CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.articles) && parsed.articles.length > 0) {
      return {
        articles: parsed.articles,
        lastSyncedAt: parsed.lastSyncedAt || null
      };
    }
  } catch {}
  return null;
}

async function writeDiskNewsCache(articles, lastSyncedAt) {
  try {
    await fs.mkdir(DISK_CACHE_DIR, { recursive: true });
    await fs.writeFile(
      DISK_CACHE_FILE,
      JSON.stringify({ lastSyncedAt, articles: articles.slice(0, MAX_NEWS_ARTICLES) }),
      'utf8'
    );
  } catch {}
}

export const SYNC_INTERVAL_MS = 2 * 60 * 60 * 1000; // Ciclo automático de 2h em 2h
const MIN_RETRY_COOLDOWN_MS = 5 * 60 * 1000; // Evita tempestade de chamadas em falhas consecutivas

const MAX_NEWS_ARTICLES = 50;

const BLOCKED_URL_PATTERNS = [
  '/documents/',
  '/assuntos/',
  '/categoria/',
  '/category/',
  '/editoria/',
  '/tag/',
  '/tags/',
  '/author/',
  '/autor/',
  '/colunistas/',
  '/conteudo-especial',
  '/tudo-sobre/',
  '/web/guest/agencia-cldf',
  '/lista-de-noticias',
  '/ultimas-noticias',
  '/busca',
  '/pesquisa',
  'facebook.com/sharer',
  'twitter.com/intent',
  'web.whatsapp.com/send',
  'linkedin.com/sharearticle',
  'mailto:',
  'instagram.com/',
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.svg',
  '.pdf'
];

const TRACKING_QUERY_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'oc',
  'mc_cid',
  'mc_eid',
  'redirect'
];

function getSyncState() {
  if (!globalThis.__akNewsSyncState) {
    globalThis.__akNewsSyncState = {
      lastAttemptAt: 0,
      lastSuccessAt: 0,
      inFlight: null,
      lastStats: null
    };
  }
  return globalThis.__akNewsSyncState;
}

function decodeHtmlEntities(str = '') {
  const unescaped = String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#8220;|&#8221;|&ldquo;|&rdquo;/gi, '"')
    .replace(/&#8211;|&#8212;|&ndash;|&mdash;/gi, '–')
    .replace(/&#39;|&#8217;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

  return unescaped
    .replace(/<[^>]+>/g, ' ')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTitleKey(title = '', url = '') {
  // Se URLs diferentes da CLDF (/w/slug vs /-/slug) compartilham o mesmo slug final, trata como mesma matéria
  try {
    if (url && url.includes('cl.df.gov.br')) {
      const slug = new URL(url).pathname.split('/').filter(Boolean).pop();
      if (slug && slug.length > 15) {
        return `cldf:${slug.toLowerCase()}`;
      }
    }
  } catch {}

  return String(title)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(?:plen[aá]rio|homenagem|cidad[aã]o honor[aá]rio|sess[aã]o solene|comiss[aã]o|urgente)\s+/i, '')
    .replace(/\s*[-–|]\s*(gps bras[ií]lia|cldf|correio braziliense|metr[óo]poles|g1|ag[êe]ncia cldf).*$/i, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .slice(0, 72);
}

/**
 * Filtro inteligente e normalização canônica de URLs para deduplicação real.
 * Remove tracking params, fragmentos e bloqueia arquivos estáticos/botões sociais.
 */
export function canonicalizeNewsUrl(rawUrl = '') {
  try {
    const trimmed = String(rawUrl).trim();
    if (!trimmed) return null;

    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;

    const lowerHref = parsed.href.toLowerCase();
    if (BLOCKED_URL_PATTERNS.some((pat) => lowerHref.includes(pat))) {
      return null;
    }

    parsed.protocol = 'https:';
    parsed.hash = '';
    for (const p of TRACKING_QUERY_PARAMS) {
      parsed.searchParams.delete(p);
    }
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (key.startsWith('_com_liferay_') || key.startsWith('p_p_')) {
        parsed.searchParams.delete(key);
      }
    }
    if (parsed.pathname.length > 1) {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Pontua e filtra candidatos:
 *  - Tier 3: Menção direta a "André Kubitschek" (prioridade máxima)
 *  - Tier 2: Matérias institucionais relevantes da CLDF (saúde, transparência, juventude, PLs, orçamento)
 *  - Tier 0: Descartado (páginas de índice, homônimos históricos ou pautas fora do mandato como cinema/maratona)
 */
export function scoreCandidateRelevance(candidate) {
  if (!candidate?.title || !candidate?.url) return 0;
  const canonical = canonicalizeNewsUrl(candidate.url);
  if (!canonical) return 0;

  // Bloqueia URLs rasas de seção/home sem slug de matéria (ex: /cidades-df, /distrito-federal)
  try {
    const pathname = new URL(canonical).pathname.replace(/\/+$/, '');
    if (!pathname || pathname === '/brasilia' || pathname === '/distrito-federal' || pathname === '/cidades-df') {
      return 0;
    }
  } catch {
    return 0;
  }

  const text = `${candidate.title} ${candidate.rawSnippet || ''}`;
  const mentionsAndre = /andr[eé]\s+kubitschek/i.test(text);

  const isOnlyHistoricalJK =
    /juscelino|sarah\s+kubitschek|maria\s+estela|hospital\s+juscelino|pr[eê]mio\s+jk/i.test(text) &&
    !mentionsAndre;
  if (isOnlyHistoricalJK) return 0;

  // Para notícias dos portais gerais/blogs sem menção nominal a André Kubitschek, exigir contexto claro da CLDF
  if (mentionsAndre) return 3;

  const isLegislativeOrPolicy =
    /(cldf|c[aâ]mara legislativa|distrital|projeto de lei|\bpl\b|emenda|or[çc]amento|transpar[êe]ncia|sa[úu]de|upa|juventude|capacita[çc][ãa]o|ig[eê]s|educa[çc][ãa]o)/i.test(
      text
    ) && !/(cinema|mostra bras[ií]lia|maratona|festival|carnaval|show|hor[óo]scopo|pr[eê]mio\s+jk|direito\s+e\s+justi[çc]a)/i.test(text);

  if (
    isLegislativeOrPolicy &&
    DF_SEARCH_DOMAINS.some((dom) => canonical.toLowerCase().includes(dom))
  ) {
    return 2;
  }

  return 0;
}

export function passesPreFilter(candidate) {
  return scoreCandidateRelevance(candidate) > 0;
}

function parseBrazilianDate(dateStr = '') {
  // Formatos: "11/11/2026 14:14" ou "03/12/2026 - 15h53"
  const m = String(dateStr).match(/(\d{2})\/(\d{2})\/(\d{4})(?:[^\d]+(\d{1,2})[:h](\d{2}))?/);
  if (!m) return null;
  const [, dd, mm, yyyy, hh = '09', min = '00'] = m;
  const iso = `${yyyy}-${mm}-${dd}T${hh.padStart(2, '0')}:${min.padStart(2, '0')}:00-03:00`;
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function parseGoogleNewsRSS(xmlText, defaultSource = 'Imprensa DF') {
  const items = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemRegex.exec(xmlText)) !== null) {
    const block = match[1];
    const rawTitle = decodeHtmlEntities(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '');
    const rawLink = (block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '').trim();
    const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '').trim();
    const sourceTag = decodeHtmlEntities(block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '');
    const description = decodeHtmlEntities(block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '');

    const url = canonicalizeNewsUrl(rawLink);
    if (!rawTitle || !url) continue;

    const cleanTitle =
      sourceTag && rawTitle.endsWith(` - ${sourceTag}`)
        ? rawTitle.slice(0, -(` - ${sourceTag}`).length).trim()
        : rawTitle;

    const titleLower = normalizeTitleKey(cleanTitle);
    const snippetClean =
      description && description.length > 20 && normalizeTitleKey(description) !== titleLower
        ? description
        : '';

    const mediaThumb =
      block.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i)?.[1] ||
      block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]+type=["']image/i)?.[1] ||
      null;

    items.push({
      title: cleanTitle,
      url,
      source: sourceTag || defaultSource,
      imageUrl: mediaThumb || null,
      publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
      rawSnippet: snippetClean || `Matéria publicada por ${sourceTag || defaultSource} sobre atuação legislativa no Distrito Federal.`
    });
  }

  return items;
}

/**
 * Conector Direto 1: Agência CLDF (busca oficial + últimas matérias da cl.df.gov.br).
 */
async function fetchAgenciaCldfConnector() {
  const results = [];
  const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; GabinetAKBot/1.0)' };

  const extractCldfLinks = (html) => {
    const anchorRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let m;
    while ((m = anchorRegex.exec(html)) !== null) {
      const rawHref = m[1].startsWith('http') ? m[1] : `https://www.cl.df.gov.br${m[1]}`;
      if (!/\/w\/|\/-\/|asset_publisher/i.test(rawHref)) continue;

      const url = canonicalizeNewsUrl(rawHref);
      if (!url) continue;

      const rawText = decodeHtmlEntities(m[2]);
      if (rawText.length < 18) continue;

      const dateMatch = rawText.match(/(\d{2}\/\d{2}\/\d{4}(?:\s*-?\s*\d{1,2}[:h]\d{2})?)/);
      const publishedAt =
        (dateMatch && parseBrazilianDate(dateMatch[1])) || new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString();

      let title = rawText;
      let snippet = rawText;
      if (dateMatch) {
        const idx = rawText.indexOf(dateMatch[0]);
        if (idx > 12) {
          title = rawText.slice(0, idx).trim();
          snippet = rawText.slice(idx + dateMatch[0].length).trim() || title;
        } else {
          title = rawText.replace(dateMatch[0], '').trim();
        }
      }

      if (title.length >= 16) {
        results.push({
          title: title.slice(0, 180),
          url,
          source: 'Agência CLDF',
          publishedAt,
          rawSnippet: snippet.slice(0, 320)
        });
      }
    }
  };

  await Promise.allSettled([
    (async () => {
      const res = await fetch('https://www.cl.df.gov.br/busca?q=%22Andr%C3%A9+Kubitschek%22', {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(9000)
      });
      if (res.ok) extractCldfLinks(await res.text());
    })(),
    (async () => {
      const res = await fetch('https://www.cl.df.gov.br/lista-de-noticias', {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(9000)
      });
      if (res.ok) extractCldfLinks(await res.text());
    })(),
    (async () => {
      const res = await fetch('https://www.cl.df.gov.br/web/guest/agencia-cldf', {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(9000)
      });
      if (res.ok) extractCldfLinks(await res.text());
    })()
  ]);

  return results;
}

/**
 * Conector Direto 2: Rede WordPress DF em Tempo Real
 * (GPS Brasília, Política-DF, Radar DF, Brasília Agora, Blog do Amarildo, Donny Silva, DF Águas Claras, Jornal do Guará).
 */
async function fetchDfWordPressConnector() {
  const results = [];
  const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; GabinetAKBot/1.0)' };
  const queries = [
    { term: 'Andr%C3%A9+Kubitschek', perPage: 10 },
    { term: 'CLDF', perPage: 6 }
  ];

  const requests = DF_WORDPRESS_ENDPOINTS.flatMap((wp) =>
    queries.map(async (q) => {
      const ep = `${wp.baseUrl}/wp-json/wp/v2/posts?search=${q.term}&per_page=${q.perPage}&_fields=id,date,link,title,excerpt,content,yoast_head_json,_links,_embedded&_embed=wp:featuredmedia`;
      const res = await fetch(ep, {
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(8500)
      });
      if (!res.ok) return;
      const posts = await res.json();
      if (!Array.isArray(posts)) return;

      for (const p of posts) {
        const url = canonicalizeNewsUrl(p?.link);
        const title = decodeHtmlEntities(p?.title?.rendered || '');
        const excerpt = decodeHtmlEntities(p?.excerpt?.rendered || '');
        if (!url || !title) continue;

        const featured = p?._embedded?.['wp:featuredmedia']?.[0];
        const yoastImg = p?.yoast_head_json?.og_image?.[0]?.url || null;
        const featuredCtx = `${featured?.alt_text || ''} ${featured?.caption?.rendered || ''} ${featured?.title?.rendered || ''} ${title}`;
        const rawPrimaryImg =
          featured?.media_details?.sizes?.medium_large?.source_url ||
          featured?.media_details?.sizes?.medium?.source_url ||
          featured?.source_url ||
          yoastImg ||
          null;
        const primaryImg =
          rawPrimaryImg && !isBlockedLulaThumbnail(rawPrimaryImg, featuredCtx) && isUsableThumbUrl(rawPrimaryImg)
            ? rawPrimaryImg
            : null;

        const bodyImgs = [...String(p?.content?.rendered || '').matchAll(/<(?:img|source)[^>]*>/gi)]
          .map((m) => {
            const tag = m[0];
            const src = tag.match(/(?:src|data-src)=["']([^"']+)["']/i)?.[1];
            if (!src || isBlockedLulaThumbnail(src, tag)) return null;
            return src;
          })
          .filter((u) => u && /^https?:\/\//i.test(u) && !/avatar|emoji|icon|logo|badge|1x1/i.test(u));

        const imageCandidates = Array.from(new Set([primaryImg, ...bodyImgs].filter(Boolean)));

        results.push({
          title,
          url,
          source: identifyDfSource(url, wp.source),
          imageUrl: primaryImg,
          imageCandidates,
          publishedAt: p?.date ? new Date(p.date).toISOString() : new Date().toISOString(),
          rawSnippet: excerpt || title
        });
      }
    })
  );

  await Promise.allSettled(requests);
  return results;
}

/**
 * Conector 3: Grandes Portais DF, Colunas de Bastidores, Hiperlocais e Canais Oficiais GDF/Justiça.
 */
async function fetchDfPressConnector() {
  const results = [];
  const rssFeeds = [
    {
      url: 'https://news.google.com/rss/search?q=%22Andr%C3%A9+Kubitschek%22+(CLDF+OR+Bras%C3%ADlia+OR+%22Distrito+Federal%22)&hl=pt-BR&gl=BR&ceid=BR:pt-419',
      source: 'Imprensa DF'
    },
    {
      url: 'https://news.google.com/rss/search?q=(site:cl.df.gov.br+OR+site:dados.cl.df.gov.br+OR+site:agenciabrasilia.df.gov.br+OR+site:dodf.df.gov.br+OR+site:tc.df.gov.br+OR+site:mpdft.mp.br+OR+site:tjdft.jus.br)+(%22Andr%C3%A9+Kubitschek%22+OR+%22C%C3%A2mara+Legislativa%22)&hl=pt-BR&gl=BR&ceid=BR:pt-419',
      source: 'Agência CLDF'
    },
    {
      url: 'https://news.google.com/rss/search?q=(site:metropoles.com+OR+site:correiobraziliense.com.br+OR+site:jornaldebrasilia.com.br+OR+site:g1.globo.com+OR+site:noticias.r7.com+OR+site:gpsbrasilia.com.br)+%22Andr%C3%A9+Kubitschek%22&hl=pt-BR&gl=BR&ceid=BR:pt-419',
      source: 'Imprensa DF'
    },
    {
      url: 'https://news.google.com/rss/search?q=(site:politicadf.com.br+OR+site:radardf.com.br+OR+site:brasiliaagora.com.br+OR+site:blogdoamarildo.com.br+OR+site:donnysilva.com.br+OR+site:congressoemfoco.uol.com.br+OR+site:poder360.com.br+OR+site:diariodopoder.com.br+OR+site:dfaguasclaras.com.br+OR+site:taguacei.com.br+OR+site:jornaldoguara.com.br)+%22Andr%C3%A9+Kubitschek%22&hl=pt-BR&gl=BR&ceid=BR:pt-419',
      source: 'Bastidores DF'
    },
    {
      url: 'https://news.google.com/rss/search?q=(site:metropoles.com+OR+site:correiobraziliense.com.br+OR+site:jornaldebrasilia.com.br+OR+site:g1.globo.com+OR+site:gpsbrasilia.com.br+OR+site:cl.df.gov.br)+(CLDF+OR+%22C%C3%A2mara+Legislativa%22)&hl=pt-BR&gl=BR&ceid=BR:pt-419',
      source: 'CLDF & Portais DF'
    }
  ];

  await Promise.allSettled([
    ...rssFeeds.map(async (feed) => {
      const res = await fetch(feed.url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        results.push(...parseGoogleNewsRSS(await res.text(), feed.source));
      }
    }),
    (async () => {
      const gnews = await fetchGNews('"André Kubitschek" Brasília', 5);
      if (!Array.isArray(gnews)) return;
      for (const g of gnews) {
        const url = canonicalizeNewsUrl(g.url);
        if (!url || !g.title) continue;
        results.push({
          title: g.title,
          url,
          source: identifyDfSource(url, g.source || 'Portal DF'),
          imageUrl: g.image || null,
          publishedAt: g.publishedAt || new Date().toISOString(),
          rawSnippet: g.description || g.title
        });
      }
    })(),
    (async () => {
      const tavily = await searchTavily('"André Kubitschek" CLDF Distrito Federal', 6, {
        includeDomains: DF_SEARCH_DOMAINS
      });
      if (!tavily?.results?.length) return;
      for (const t of tavily.results) {
        const url = canonicalizeNewsUrl(t.url);
        if (!url || !t.title) continue;
        results.push({
          title: t.title,
          url,
          source: identifyDfSource(url, 'Imprensa DF'),
          publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
          rawSnippet: t.content || t.title
        });
      }
    })()
  ]);

  return results;
}

/**
 * Decodifica links codificados do Google News RSS para a URL real do site de origem.
 */
async function resolveGoogleNewsUrl(gnUrl) {
  if (!gnUrl || !gnUrl.includes('news.google.com')) return gnUrl;
  try {
    const idPart = gnUrl.split('/articles/')[1]?.split('?')[0];
    if (idPart) {
      try {
        const buf = Buffer.from(idPart.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
        const str = buf.toString('latin1');
        const b64Match = str.match(/https?:\/\/[^\s\x00-\x1f"<>\\]+/);
        if (b64Match && !b64Match[0].includes('news.google.com')) {
          return canonicalizeNewsUrl(b64Match[0]) || gnUrl;
        }
      } catch {}
    }

    const pageRes = await fetch(gnUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      cache: 'no-store',
      signal: AbortSignal.timeout(4500)
    });
    if (!pageRes.ok) return gnUrl;
    const html = await pageRes.text();
    const articleId = html.match(/data-n-a-id=["']([^"']+)["']/)?.[1] || idPart;
    const ts = html.match(/data-n-a-ts=["']([^"']+)["']/)?.[1];
    const sg = html.match(/data-n-a-sg=["']([^"']+)["']/)?.[1];
    if (!articleId || !ts || !sg) return gnUrl;

    const payload = [
      'Fbv4je',
      `["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0],"${articleId}",${ts},"${sg}"]`
    ];
    const body = `f.req=${encodeURIComponent(JSON.stringify([[payload]]))}`;
    const apiRes = await fetch('https://news.google.com/_/DotsSplashUi/data/batchexecute', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      },
      body,
      signal: AbortSignal.timeout(4500)
    });
    if (!apiRes.ok) return gnUrl;
    const apiText = await apiRes.text();
    const urlMatch = apiText.match(/\\?"garturlres\\?",\\?"(https?:[^"\\]+)/);
    if (urlMatch?.[1]) {
      const decoded = urlMatch[1].replace(/\\u003d/gi, '=').replace(/\\u0026/gi, '&');
      return canonicalizeNewsUrl(decoded) || gnUrl;
    }
    return gnUrl;
  } catch {
    return gnUrl;
  }
}

async function resolveOriginUrlsBatch(items = []) {
  const BATCH_SIZE = 10;
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const slice = items.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(
      slice.map(async (item) => {
        if (!item?.url?.includes('news.google.com')) return;
        const originUrl = await resolveGoogleNewsUrl(item.url);
        if (originUrl && !originUrl.includes('news.google.com')) {
          item.url = originUrl;
          item.source = identifyDfSource(originUrl, item.source);
          item.isDirectUrl = true;
        }
      })
    );
  }
  return items;
}

/**
 * Normaliza chave visual de thumbnail para detectar duplicatas mesmo quando redimensionadas ou com query params diferentes.
 */
function normalizeImageKey(rawImg = '') {
  try {
    const cleaned = String(rawImg).replace(/&amp;/gi, '&').trim();
    if (!cleaned) return '';
    // Extrai URL subjacente caso seja proxy de resize (ex: /plain/https://...)
    const nested = cleaned.match(/\/plain\/(https?:\/\/.+)$/i)?.[1] || cleaned;
    const u = new URL(nested);
    const baseName = u.pathname
      .toLowerCase()
      .replace(/-\d+x\d+(?=\.[a-z0-9]+$)/i, '')
      .replace(/\/+$/, '');
    return `${u.hostname.toLowerCase()}${baseName}`;
  } catch {
    return String(rawImg).toLowerCase().split('?')[0];
  }
}

function normalizeMatchText(str = '') {
  let decoded = String(str);
  try {
    decoded = decodeURIComponent(decoded);
  } catch {}
  return decoded
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Filtro estrito: bloqueia qualquer thumbnail ou contexto visual com imagem de Luiz Inácio Lula da Silva.
 */
function isBlockedLulaThumbnail(imgUrl = '', contextText = '') {
  const haystack = `${normalizeMatchText(imgUrl)} ${normalizeMatchText(contextText)}`;
  return /(?:^|[^a-z])lula(?:[^a-z]|$)|luiz[\s_+-]*inacio|inacio[\s_+-]*(?:da[\s_+-]*)?silva/i.test(
    haystack
  );
}

function isUsableThumbUrl(raw = '') {
  const s = String(raw).trim();
  if (!s) return false;
  if (/^(data:|blob:|javascript:)/i.test(s)) return false;
  if (
    /favicon|sprite|spacer|1x1|pixel\.gif|emoji|gravatar|avatar|logo[-_]|[-_]logo|spot_img|mixtravel|portal-politicadf|adsense|doubleclick|whatsapp-icon|facebook-icon|\.svg(?:\?|$)/i.test(
      s
    )
  ) {
    return false;
  }
  if (isBlockedLulaThumbnail(s)) return false;
  return (
    /\.(jpe?g|png|webp|avif|gif)(?:\?|$)/i.test(s) ||
    /\/documents\/.+\.(?:jpe?g|png|webp|gif)/i.test(s) ||
    /\/media\/|\/uploads\/|\/arquivos\/|glbimg|metroimg|imagePreview=1|imageThumbnail=/i.test(s)
  );
}

/**
 * Lê até ~320KB do HTML da página original para capturar <head> (og:image, article:published_time)
 * e imagens reais do corpo da matéria caso haja duplicidade de thumbnail.
 */
async function readHtmlFast(url, timeoutMs = 4800) {
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml'
    },
    cache: 'no-store',
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!res.ok) return '';

  if (!res.body?.getReader) {
    return (await res.text()).slice(0, 320000);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: false });
  let html = '';
  try {
    while (html.length < 320000) {
      const { done, value } = await reader.read();
      if (done) break;
      html += decoder.decode(value, { stream: true });
    }
  } catch {} finally {
    try {
      await reader.cancel();
    } catch {}
  }
  return html;
}

/**
 * Extrai múltiplas candidatas de imagem (og:image, twitter:image, JSON-LD, <img> do artigo)
 * e refina a data real de publicação (article:published_time / datePublished) diretamente do link de origem.
 */
async function enrichArticleThumbnails(items = []) {
  const BATCH_SIZE = 6;
  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const slice = items.slice(i, i + BATCH_SIZE);
    await Promise.allSettled(
      slice.map(async (item) => {
        if (!item.url || item.url.includes('news.google.com')) return;
        const existingList = Array.isArray(item.imageCandidates) ? item.imageCandidates : [];
        if (item.imageUrl && existingList.length >= 2) return;

        try {
          let html = await readHtmlFast(item.url, 10000);
          if (!html) {
            html = await readHtmlFast(item.url, 10000);
          }
          if (!html) return;

          // Atualiza publishedAt caso a página tenha meta oficial mais precisa
          const pubMeta =
            html.match(/<meta[^>]+property=["']article:published_time["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
            html.match(/<meta[^>]+name=["'](?:pubdate|publishdate|DC\.date\.issued)["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
            html.match(/"datePublished"\s*:\s*"([^"]+)"/i)?.[1] ||
            null;
          if (pubMeta) {
            const parsedTs = Date.parse(pubMeta);
            if (!Number.isNaN(parsedTs) && parsedTs > Date.parse('2020-01-01')) {
              item.publishedAt = new Date(parsedTs).toISOString();
            }
          }

          const ogAlt =
            html.match(/<meta[^>]+(?:property|name)=["'](?:og:image:alt|twitter:image:alt)["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
            '';
          const blockPrimaryByTitleOrAlt = isBlockedLulaThumbnail('', `${ogAlt} ${item.title || ''}`);

          const rawImgs = [];
          const pushRaw = (u, imgContext = '') => {
            if (!u) return;
            const decoded = String(u).replace(/&amp;/gi, '&').trim();
            if (!isUsableThumbUrl(decoded)) return;
            if (isBlockedLulaThumbnail(decoded, imgContext)) return;
            try {
              const abs = decoded.startsWith('http') ? decoded : new URL(decoded, item.url).toString();
              if (!rawImgs.includes(abs)) rawImgs.push(abs);
            } catch {}
          };

          // 1. Meta tags OG / Twitter / image_src (descartadas se og:image:alt ou título indicar foto do Lula)
          if (!blockPrimaryByTitleOrAlt) {
            for (const pat of [
              /<meta[^>]+(?:property|name)=["'](?:og:image|og:image:secure_url)["'][^>]+content=["']([^"']+)["']/gi,
              /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|og:image:secure_url)["']/gi,
              /<meta[^>]+(?:property|name)=["'](?:twitter:image|twitter:image:src)["'][^>]+content=["']([^"']+)["']/gi,
              /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:twitter:image|twitter:image:src)["']/gi,
              /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/gi
            ]) {
              let m;
              while ((m = pat.exec(html)) !== null) pushRaw(m[1], ogAlt);
            }

            // 2. JSON-LD "image"
            const ldMatches = html.matchAll(/"image"\s*:\s*(?:\[\s*"([^"]+)"|"([^"]+)")/gi);
            for (const m of ldMatches) pushRaw(m[1] || m[2], ogAlt);
          }

          // 3. Imagens reais dentro do conteúdo do artigo (ignora logos de cabeçalho e anúncios spot_img)
          const articleStartIdx = html.search(/<article\b|<main\b|class=["'][^"']*(?:entry-content|post-content|td-post-content)/i);
          const bodyHtml = articleStartIdx > 0 ? html.slice(articleStartIdx) : html;
          const bodyMatches = bodyHtml.matchAll(/<(?:img|source)[^>]*>(?:\s*<figcaption[^>]*>[\s\S]{0,220}<\/figcaption>)?/gi);
          for (const m of bodyMatches) {
            const snippet = m[0];
            if (/\balt=["'](?:Logo|spot_img|Publicidade|Banner)[^"']*["']/i.test(snippet)) continue;
            const src = snippet.match(/(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i)?.[1];
            pushRaw(src, snippet);
            if (rawImgs.length >= 10) break;
          }

          const safeExisting = [item.imageUrl, ...existingList].filter(
            (u) => u && !isBlockedLulaThumbnail(u, blockPrimaryByTitleOrAlt ? item.title : '')
          );
          const combined = Array.from(new Set([...safeExisting, ...rawImgs].filter(Boolean)));
          item.imageCandidates = combined;
          item.imageUrl = combined[0] || null;
        } catch {}
      })
    );
  }

  return items;
}

/**
 * Ordena estritamente da mais recente para a mais antiga e alterna thumbnails duplicadas
 * usando outras imagens extraídas do respectivo link de origem.
 */
function sortByNewestAndDedupeThumbs(items = []) {
  const sorted = [...items].sort((a, b) => {
    const tb = new Date(b?.publishedAt || 0).getTime() || 0;
    const ta = new Date(a?.publishedAt || 0).getTime() || 0;
    if (tb !== ta) return tb - ta;
    return (b?.relevanceScore || 0) - (a?.relevanceScore || 0);
  });

  const usedImageKeys = new Set();

  for (const item of sorted) {
    const pool = Array.from(
      new Set([item.imageUrl, ...(Array.isArray(item.imageCandidates) ? item.imageCandidates : [])].filter(Boolean))
    ).filter((u) => !isBlockedLulaThumbnail(u, item.title));

    let chosen = null;
    for (const candidate of pool) {
      const key = normalizeImageKey(candidate);
      if (key && !usedImageKeys.has(key)) {
        chosen = candidate;
        usedImageKeys.add(key);
        break;
      }
    }

    // Se todas as candidatas desse portal já foram usadas em matérias anteriores, limpa para alternar sem duplicar
    item.imageUrl = chosen;
  }

  return sorted;
}

/**
 * Curadoria editorial por IA apenas para URLs inéditas (economiza tokens/cota).
 */
async function curateWithGemini(candidates) {
  if (!candidates.length) return [];

  const candidateByUrl = new Map(candidates.map((c) => [c.url, c]));

  const formatSingle = (c) => ({
    title: c.title,
    summary:
      c.rawSnippet && c.rawSnippet !== c.title && c.rawSnippet.length > 24
        ? c.rawSnippet.slice(0, 168)
        : `Cobertura de ${c.source} sobre a atuação parlamentar na CLDF e agenda no Distrito Federal.`,
    source: c.source || 'Imprensa DF',
    url: c.url,
    imageUrl: c.imageUrl || null,
    imageCandidates: Array.isArray(c.imageCandidates) ? c.imageCandidates : [],
    publishedAt: c.publishedAt || new Date().toISOString(),
    isRelevant: true
  });

  const fallbackCurate = () => candidates.slice(0, MAX_NEWS_ARTICLES).map(formatSingle);

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallbackCurate();

  // Envia os primeiros 16 para curadoria fina no Gemini e complementa até 50 com os demais pré-filtrados
  const headBatch = candidates.slice(0, 16);
  const tailBatch = candidates.slice(16, MAX_NEWS_ARTICLES).map(formatSingle);

  const prompt = `Você é o curador editorial oficial do Portal do Cidadão do Deputado Distrital André Kubitschek (CLDF / Distrito Federal).
Analise SOMENTE as matérias inéditas abaixo e aprove aquelas que tratam:
1) Diretamente do Deputado André Kubitschek em Brasília / CLDF; OU
2) De pautas relevantes da Câmara Legislativa do DF (Agência CLDF / GPS Brasília) alinhadas ao mandato no DF.
Descarte homônimos históricos (ex.: apenas Juscelino Kubitschek, Sarah Kubitschek) e duplicatas.
Para cada aprovada, gere um "summary" jornalístico curto e neutro de no máximo 165 caracteres.

Candidatos:
${JSON.stringify(headBatch.map(({ imageUrl, ...rest }) => rest))}

Retorne APENAS JSON array válido:
[{"title":"...","summary":"...","source":"...","url":"...","publishedAt":"...","isRelevant":true}]`;

  const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.2,
              maxOutputTokens: 4096,
              ...(model.includes('2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {})
            }
          }),
          signal: AbortSignal.timeout(12000)
        }
      );
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const jsonMatch = text.match(/\[[\s\S]*\]/);
      if (res.ok && jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed)) {
          const curatedHead = parsed
            .filter((item) => item?.isRelevant && item?.title && item?.url)
            .map((item) => {
              const cleanUrl = canonicalizeNewsUrl(item.url) || item.url;
              const orig = candidateByUrl.get(cleanUrl);
              return {
                ...item,
                url: cleanUrl,
                imageUrl: orig?.imageUrl || null,
                imageCandidates: Array.isArray(orig?.imageCandidates) ? orig.imageCandidates : [],
                publishedAt: orig?.publishedAt || item.publishedAt
              };
            });

          return [...curatedHead, ...tailBatch].slice(0, MAX_NEWS_ARTICLES);
        }
      }
    } catch {}
  }

  return fallbackCurate();
}

async function getKnownUrlsSet() {
  const known = new Set();
  const store = getPublicStore();
  for (const item of store.newsCache || []) {
    const c = canonicalizeNewsUrl(item.url);
    if (c) known.add(c);
  }

  try {
    const prismaModule = await import('@/lib/prisma');
    const prisma = prismaModule.default;
    if (prisma?.candidateNews) {
      const existing = await prisma.candidateNews.findMany({
        select: { url: true },
        orderBy: { fetchedAt: 'desc' },
        take: 150
      });
      for (const row of existing) {
        const c = canonicalizeNewsUrl(row.url);
        if (c) known.add(c);
      }
    }
  } catch {}

  return known;
}

/**
 * Executa o ciclo completo de coleta (Agência CLDF + GPS Brasília + Portais DF),
 * filtro inteligente de URLs inéditas, curadoria Gemini e persistência.
 */
export async function runNewsSyncCycle({ force = false, trigger = 'auto-2h' } = {}) {
  const state = getSyncState();
  if (state.inFlight) {
    return state.inFlight;
  }

  const now = Date.now();
  if (!force && now - state.lastAttemptAt < MIN_RETRY_COOLDOWN_MS) {
    return {
      skipped: true,
      reason: 'cooldown',
      syncedAt: state.lastSuccessAt ? new Date(state.lastSuccessAt).toISOString() : null
    };
  }

  state.lastAttemptAt = now;

  state.inFlight = (async () => {
    try {
      const [cldfRaw, wpRaw, dfPressRaw] = await Promise.all([
        fetchAgenciaCldfConnector(),
        fetchDfWordPressConnector(),
        fetchDfPressConnector()
      ]);

      const combined = [...cldfRaw, ...wpRaw, ...dfPressRaw];

      // 1. Filtro inteligente + deduplicação por URL canônica E título normalizado (prioriza link direto ao portal)
      const byUrlMap = new Map();
      for (const item of combined) {
        const cleanUrl = canonicalizeNewsUrl(item.url);
        if (!cleanUrl) continue;
        const normalizedItem = { ...item, url: cleanUrl };
        const relevanceScore = scoreCandidateRelevance(normalizedItem);
        if (relevanceScore <= 0) continue;

        const isDirectUrl = !cleanUrl.includes('news.google.com');
        const existing = byUrlMap.get(cleanUrl);
        const mergedCandidates = Array.from(
          new Set([
            ...(normalizedItem.imageCandidates || []),
            ...(existing?.imageCandidates || []),
            normalizedItem.imageUrl,
            existing?.imageUrl
          ].filter(Boolean))
        );

        if (!existing || relevanceScore > existing.relevanceScore) {
          byUrlMap.set(cleanUrl, {
            ...normalizedItem,
            imageUrl: normalizedItem.imageUrl || existing?.imageUrl || null,
            imageCandidates: mergedCandidates,
            relevanceScore,
            isDirectUrl
          });
        } else {
          existing.imageCandidates = mergedCandidates;
          if (!existing.imageUrl && normalizedItem.imageUrl) {
            existing.imageUrl = normalizedItem.imageUrl;
          }
        }
      }

      const byTitleMap = new Map();
      for (const item of byUrlMap.values()) {
        const tKey = normalizeTitleKey(item.title, item.url);
        if (!tKey) continue;
        const prev = byTitleMap.get(tKey);
        const mergedCandidates = Array.from(
          new Set([
            ...(item.imageCandidates || []),
            ...(prev?.imageCandidates || []),
            item.imageUrl,
            prev?.imageUrl
          ].filter(Boolean))
        );
        if (
          !prev ||
          (item.isDirectUrl && !prev.isDirectUrl) ||
          (item.isDirectUrl === prev.isDirectUrl && item.relevanceScore > prev.relevanceScore)
        ) {
          byTitleMap.set(tKey, {
            ...item,
            imageUrl: item.imageUrl || prev?.imageUrl || null,
            imageCandidates: mergedCandidates
          });
        } else {
          prev.imageCandidates = mergedCandidates;
          if (!prev.imageUrl && item.imageUrl) {
            prev.imageUrl = item.imageUrl;
          }
        }
      }

      const allUnique = Array.from(byTitleMap.values()).sort((a, b) => {
        const tb = new Date(b.publishedAt).getTime() || 0;
        const ta = new Date(a.publishedAt).getTime() || 0;
        if (tb !== ta) return tb - ta;
        if ((b.relevanceScore || 0) !== (a.relevanceScore || 0)) {
          return (b.relevanceScore || 0) - (a.relevanceScore || 0);
        }
        return Boolean(b.isDirectUrl) ? 1 : -1;
      });

      // Mantém pool equilibrado de até 50 matérias (priorizando ordem cronológica mais recente)
      const uniqueCandidates = allUnique.slice(0, MAX_NEWS_ARTICLES);

      // Resolve links Google News -> URL original do portal antes da checagem de URL inédita e thumbnail
      await resolveOriginUrlsBatch(uniqueCandidates);

      // Re-deduplica após resolver os links reais de origem e ordena do mais recente ao mais antigo
      const resolvedUnique = Array.from(
        new Map(uniqueCandidates.map((x) => [normalizeTitleKey(x.title, x.url) || x.url, x])).values()
      )
        .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
        .slice(0, MAX_NEWS_ARTICLES);

      // 2. Descarta URLs que já existem no PostgreSQL / cache (só aciona Gemini no que for inédito)
      const knownUrls = await getKnownUrlsSet();
      const unseenCandidates = force
        ? resolvedUnique.slice(0, MAX_NEWS_ARTICLES)
        : resolvedUnique.filter((c) => !knownUrls.has(c.url));

      const curatedRaw = await curateWithGemini(unseenCandidates);
      await enrichArticleThumbnails(curatedRaw);
      const curated = sortByNewestAndDedupeThumbs(curatedRaw);

      let savedCount = 0;
      const syncedIso = new Date().toISOString();

      try {
        const prismaModule = await import('@/lib/prisma');
        const prisma = prismaModule.default;
        if (prisma?.candidateNews && curated.length > 0) {
          for (const item of curated) {
            await prisma.candidateNews.upsert({
              where: { url: item.url },
              update: {
                title: item.title,
                summary: item.summary,
                source: item.source,
                imageUrl: item.imageUrl || null,
                isRelevant: true,
                fetchedAt: new Date(syncedIso)
              },
              create: {
                title: item.title,
                summary: item.summary,
                source: item.source,
                url: item.url,
                imageUrl: item.imageUrl || null,
                publishedAt: new Date(item.publishedAt || Date.now()),
                fetchedAt: new Date(syncedIso),
                isRelevant: true
              }
            });
            savedCount += 1;
          }
        }
      } catch {}

      const store = getPublicStore();
      if (curated.length > 0) {
        const previousValid = (force ? [] : store.newsCache || INITIAL_CANDIDATE_NEWS).filter(
          (m) => scoreCandidateRelevance(m) > 0 && !/&lt;|news\.google\.com/i.test(m.summary || '')
        );

        const merged = [
          ...curated.map((c, idx) => ({
            id: `sync_${Date.now()}_${idx}`,
            ...c,
            fetchedAt: syncedIso,
            relevanceScore: scoreCandidateRelevance(c)
          })),
          ...previousValid
        ];

        const deduped = sortByNewestAndDedupeThumbs(
          Array.from(
            new Map(merged.map((m) => [normalizeTitleKey(m.title, m.url) || canonicalizeNewsUrl(m.url) || m.url, m])).values()
          )
        ).slice(0, MAX_NEWS_ARTICLES);

        store.newsCache = deduped;
        await writeDiskNewsCache(deduped, syncedIso);
      }

      store.lastMorningSync = syncedIso;
      state.lastSuccessAt = Date.now();

      try {
        revalidatePath('/');
      } catch {}

      const summary = {
        success: true,
        trigger,
        intervalHours: 2,
        sourcesQueried: [
          'Agência CLDF',
          'Dados Abertos / Portal CLDF',
          'GPS Brasília',
          'Política-DF / Radar DF / Blogs DF',
          'Hiperlocais RAs',
          'Grandes Portais DF & Controle'
        ],
        rawFetched: combined.length,
        uniqueRelevantCandidates: uniqueCandidates.length,
        newUrlsFiltered: unseenCandidates.length,
        curatedPublished: curated.length,
        persistedToPostgres: savedCount,
        syncedAt: syncedIso,
        nextSyncAt: new Date(Date.now() + SYNC_INTERVAL_MS).toISOString()
      };

      state.lastStats = summary;
      return summary;
    } finally {
      state.inFlight = null;
    }
  })();

  return state.inFlight;
}

/**
 * Formata dinamicamente o horário real da última atualização no fuso de Brasília.
 */
export function formatBrasiliaUpdateLabel(isoDate) {
  if (!isoDate) return 'Sincronizando fontes do DF…';
  try {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return 'Atualizado recentemente';

    const tz = 'America/Sao_Paulo';
    const dayKey = (d) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

    const timeParts = new Intl.DateTimeFormat('pt-BR', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
    const [hh, mm] = timeParts.split(':');
    const hourStr = `${hh}h${mm}`;

    if (dayKey(date) === dayKey(new Date())) {
      return `Atualizado hoje às ${hourStr}`;
    }

    const shortDate = new Intl.DateTimeFormat('pt-BR', {
      timeZone: tz,
      day: '2-digit',
      month: '2-digit'
    }).format(date);

    return `Atualizado em ${shortDate} às ${hourStr}`;
  } catch {
    return 'Atualizado recentemente';
  }
}

/**
 * Lê notícias atuais (DB -> Cache, até 36 boxes) e, sem depender de Cron externo,
 * dispara atualização silenciosa em background sempre que passar >= 2 horas.
 */
export async function getNewsWithAutoCycle({ forceRefresh = false } = {}) {
  const state = getSyncState();
  let articles = [];
  let dbLastSync = null;

  try {
    const prismaModule = await import('@/lib/prisma');
    const prisma = prismaModule.default;
    if (prisma?.candidateNews) {
      const dbNews = await prisma.candidateNews.findMany({
        where: { isRelevant: true },
        orderBy: { publishedAt: 'desc' },
        take: MAX_NEWS_ARTICLES
      });
      if (dbNews.length > 0) {
        articles = dbNews;
        dbLastSync = dbNews.reduce((latest, row) => {
          const ts = row?.fetchedAt ? new Date(row.fetchedAt).getTime() : 0;
          return ts > latest ? ts : latest;
        }, 0);
      }
    }
  } catch {}

  const store = getPublicStore();
  let diskLastSync = 0;

  // Se não veio do PostgreSQL e a memória ainda tem apenas os placeholders iniciais (news_ak_*), carrega cache persistente do disco
  const memHasRealArticles =
    Array.isArray(store.newsCache) &&
    store.newsCache.length > 0 &&
    !String(store.newsCache[0]?.id || '').startsWith('news_ak_');

  if (articles.length === 0 && memHasRealArticles) {
    articles = store.newsCache.slice(0, MAX_NEWS_ARTICLES);
  } else if (articles.length === 0) {
    const disk = await readDiskNewsCache();
    if (disk?.articles?.length) {
      articles = disk.articles.slice(0, MAX_NEWS_ARTICLES);
      store.newsCache = articles;
      if (disk.lastSyncedAt) {
        store.lastMorningSync = disk.lastSyncedAt;
        diskLastSync = new Date(disk.lastSyncedAt).getTime() || 0;
      }
    } else {
      articles = (store.newsCache?.length ? store.newsCache : INITIAL_CANDIDATE_NEWS).slice(0, MAX_NEWS_ARTICLES);
    }
  }

  const lastSyncMs = Math.max(
    state.lastSuccessAt || 0,
    dbLastSync || 0,
    diskLastSync || 0,
    store.lastMorningSync ? new Date(store.lastMorningSync).getTime() : 0
  );

  const isStale = lastSyncMs === 0 || Date.now() - lastSyncMs >= SYNC_INTERVAL_MS;

  if (forceRefresh) {
    await runNewsSyncCycle({ force: true, trigger: 'manual-refresh' });
    articles = (store.newsCache?.length ? store.newsCache : articles).slice(0, MAX_NEWS_ARTICLES);
  } else {
    // Repara automaticamente thumbnails ausentes (ex.: timeout anterior da Agência CLDF)
    const missingThumbs = articles.filter((a) => !a.imageUrl && a.url && !a.url.includes('news.google.com'));
    if (missingThumbs.length > 0 && !state.inFlight) {
      await enrichArticleThumbnails(missingThumbs);
      articles = sortByNewestAndDedupeThumbs(articles);
      store.newsCache = articles;
      await writeDiskNewsCache({
        lastSyncedAt: store.lastMorningSync || new Date().toISOString(),
        articles
      });
    }
    if (isStale && !state.inFlight && Date.now() - state.lastAttemptAt >= MIN_RETRY_COOLDOWN_MS) {
      // Disparo não-bloqueante em background (Zero-Cron: auto-atualiza a cada 2h ao receber visitas)
      runNewsSyncCycle({ force: false, trigger: 'auto-2h-swr' }).catch(() => {});
    }
  }

  // Agenda leve em processo para containers Docker contínuos (sem depender de Cron externo)
  if (typeof globalThis !== 'undefined' && !globalThis.__akAutoSyncTimer) {
    globalThis.__akAutoSyncTimer = setInterval(() => {
      runNewsSyncCycle({ force: false, trigger: 'in-process-2h' }).catch(() => {});
    }, SYNC_INTERVAL_MS);
    if (typeof globalThis.__akAutoSyncTimer.unref === 'function') {
      globalThis.__akAutoSyncTimer.unref();
    }
  }

  const resolvedSyncMs = Math.max(
    state.lastSuccessAt || 0,
    dbLastSync || 0,
    diskLastSync || 0,
    store.lastMorningSync ? new Date(store.lastMorningSync).getTime() : 0
  );
  const lastSyncedAt = resolvedSyncMs ? new Date(resolvedSyncMs).toISOString() : new Date().toISOString();

  return {
    articles: sortByNewestAndDedupeThumbs(articles).slice(0, MAX_NEWS_ARTICLES),
    lastSyncedAt,
    nextSyncAt: new Date((resolvedSyncMs || Date.now()) + SYNC_INTERVAL_MS).toISOString(),
    syncing: Boolean(state.inFlight),
    scheduleLabel: formatBrasiliaUpdateLabel(lastSyncedAt)
  };
}
