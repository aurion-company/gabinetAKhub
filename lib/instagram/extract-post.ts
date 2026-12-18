import type { InstagramGalleryItem } from './instagram-store';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export interface ParsedInstagramUrl {
  shortcode: string;
  isReel: boolean;
  canonicalUrl: string;
}

export function parseInstagramPostUrl(rawUrl: string): ParsedInstagramUrl | null {
  const input = String(rawUrl || '').trim();
  if (!input) return null;

  const urlMatch = input.match(
    /instagram\.com\/(?:[^/]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]{5,25})/i
  );
  if (urlMatch) {
    const kind = urlMatch[1].toLowerCase();
    const shortcode = urlMatch[2];
    const isReel = kind === 'reel' || kind === 'reels' || kind === 'tv';
    return {
      shortcode,
      isReel,
      canonicalUrl: `https://www.instagram.com/${isReel ? 'reel' : 'p'}/${shortcode}/`
    };
  }

  if (/^[A-Za-z0-9_-]{8,16}$/.test(input)) {
    return {
      shortcode: input,
      isReel: false,
      canonicalUrl: `https://www.instagram.com/p/${input}/`
    };
  }

  return null;
}

function unescapeJsonUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let cleaned = String(raw)
    .replace(/\\\\u0026|\\u0026/gi, '&')
    .replace(/\\\\u002F|\\u002F/gi, '/')
    .replace(/\\\\\//g, '/')
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&')
    .replace(/\\+$/g, '')
    .trim();
  if (!/^https?:\/\//i.test(cleaned)) return null;
  return cleaned;
}

function extractEscapedJsonField(html: string, fieldName: string): string | null {
  // 1) Formato double-escaped dentro de "contextJSON":"...\"video_url\":\"...\"..."
  const escapedRe = new RegExp(`\\\\"${fieldName}\\\\"\\s*:\\s*\\\\"(.*?)\\\\"`, 'i');
  const m1 = html.match(escapedRe);
  if (m1?.[1]) return m1[1];

  // 2) Formato JSON normal "video_url":"..."
  const plainRe = new RegExp(`"${fieldName}"\\s*:\\s*"([^"]+)"`, 'i');
  const m2 = html.match(plainRe);
  if (m2?.[1]) return m2[1];

  return null;
}

function decodeHtmlEntities(str: string): string {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function cleanCaptionText(raw: string): string {
  let text = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/^andrekubitschek\s*/i, '')
    .replace(/View all [\d,.]+ comments[\s\S]*$/i, '')
    .replace(/Ver todos os [\d,.]+ comentários[\s\S]*$/i, '')
    .replace(/Ver mais no Instagram[\s\S]*$/i, '')
    .replace(/View more on Instagram[\s\S]*$/i, '')
    .trim();

  // Se vier apenas o resumo automático de likes em inglês sem legenda, limpa
  if (/^[\d,.]+\s+likes?,\s*[\d,.]+\s+comments?\s*-\s*[A-Za-z0-9._]+\s+on\s+[^:]+$/i.test(text)) {
    return '';
  }

  // Se vier no formato '280 likes, 36 comments - andrekubitschek on ...: "LEGENDA"'
  const ogQuoted = text.match(/^[\d,.]+\s+likes?,\s*[\d,.]+\s+comments?\s*-[^:]+:\s*"([\s\S]+?)"\s*\.?$/i);
  if (ogQuoted?.[1]) {
    text = ogQuoted[1].trim();
  }

  return text;
}

function extractMetaContent(html: string, property: string): string | null {
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${property}["']`,
    'i'
  );
  const m = html.match(re1) || html.match(re2);
  return m?.[1] ? unescapeJsonUrl(m[1]) || decodeHtmlEntities(m[1]) : null;
}

/**
 * Extrai thumbnail HD, video_url (.mp4), legenda, data e tipo de um post/reel do Instagram
 * a partir de https://www.instagram.com/p/{shortcode}/embed/captioned/
 */
export async function extractInstagramPost(
  rawUrl: string,
  expectedUsername?: string
): Promise<InstagramGalleryItem | null> {
  const parsed = parseInstagramPostUrl(rawUrl);
  if (!parsed) return null;

  const { shortcode, isReel, canonicalUrl } = parsed;
  const embedUrl = `https://www.instagram.com/p/${shortcode}/embed/captioned/`;

  let html = '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);

    const res = await fetch(embedUrl, {
      headers: {
        'User-Agent': 'curl/8.4.0',
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7'
      },
      cache: 'no-store',
      signal: controller.signal
    });

    clearTimeout(timer);
    if (res.ok) {
      html = await res.text();
    }
  } catch {
    html = '';
  }

  let thumbnailUrl: string | null = null;
  let videoUrl: string | null = null;
  let caption = '';
  let publishedAt: string | null = null;
  let ownerUsername = '';
  let likesCount: number | null = null;
  let mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM' = isReel ? 'VIDEO' : 'IMAGE';

  if (html) {
    // 1) Extrai do JSON embutido no embed (suporta contextJSON double-escaped e JSON normal)
    const rawVideo = extractEscapedJsonField(html, 'video_url');
    if (rawVideo) {
      videoUrl = unescapeJsonUrl(rawVideo);
    }

    const rawDisplay = extractEscapedJsonField(html, 'display_url');
    if (rawDisplay) {
      thumbnailUrl = unescapeJsonUrl(rawDisplay);
    }

    const rawOwner =
      extractEscapedJsonField(html, 'username') ||
      html.match(/instagram\.com\/(?:stories\/)?([A-Za-z0-9._]+)\/\?utm_source=ig_embed/i)?.[1] ||
      '';
    if (rawOwner) {
      ownerUsername = rawOwner.trim().toLowerCase();
    }

    const isVideoFlag = /\\?"is_video\\?"\s*:\s*true/i.test(html);
    const typenameRaw = extractEscapedJsonField(html, '__typename');
    if (typenameRaw === 'GraphVideo' || isVideoFlag || videoUrl || isReel) {
      mediaType = 'VIDEO';
    } else if (typenameRaw === 'GraphSidecar') {
      mediaType = 'CAROUSEL_ALBUM';
    }

    const tsMatch = html.match(/\\?"taken_at_timestamp\\?"\s*:\s*(\d{9,12})/);
    if (tsMatch?.[1]) {
      const d = new Date(Number(tsMatch[1]) * 1000);
      if (!Number.isNaN(d.getTime())) publishedAt = d.toISOString();
    }

    const likesJsonMatch = html.match(/\\?"edge_liked_by\\?"\s*:\s*\{\s*\\?"count\\?"\s*:\s*(\d+)/);
    if (likesJsonMatch?.[1]) {
      likesCount = Number(likesJsonMatch[1]);
    }

    // 2) Fallbacks HTML / OpenGraph dentro do embed
    if (!thumbnailUrl) {
      const imgMatch =
        html.match(/<img[^>]+class="[^"]*EmbeddedMediaImage[^"]*"[^>]+src="([^"]+)"/i) ||
        html.match(/<img[^>]+src="([^"]+)"[^>]+class="[^"]*EmbeddedMediaImage[^"]*"/i);
      if (imgMatch?.[1]) {
        thumbnailUrl = unescapeJsonUrl(imgMatch[1]);
      }
    }

    if (!thumbnailUrl) {
      thumbnailUrl = extractMetaContent(html, 'og:image');
    }

    if (!videoUrl) {
      videoUrl =
        extractMetaContent(html, 'og:video:secure_url') ||
        extractMetaContent(html, 'og:video');
      if (videoUrl) mediaType = 'VIDEO';
    }

    if (!caption) {
      // Extrai legenda completa do JSON embutido (suporta double-escaped e normal)
      const capJsonEscaped = html.match(
        /\\"edge_media_to_caption\\":\{\\"edges\\":\[\{\\"node\\":\{\\"text\\":\\"(.*?)\\"\}\}/
      );
      if (capJsonEscaped?.[1]) {
        try {
          caption = JSON.parse(`"${capJsonEscaped[1].replace(/\\\\/g, '\\')}"`);
        } catch {
          caption = capJsonEscaped[1].replace(/\\n/g, '\n');
        }
      }
    }

    if (!caption) {
      const capHtmlMatch = html.match(/<div class="Caption"[^>]*>([\s\S]*?)<\/div>/i);
      if (capHtmlMatch?.[1]) {
        const htmlWithBreaks = capHtmlMatch[1]
          .replace(/<a[^>]+class="[^"]*CaptionUsername[^"]*"[^>]*>[\s\S]*?<\/a>/gi, '')
          .replace(/<div[^>]+class="[^"]*CaptionComments[^"]*"[^>]*>[\s\S]*$/gi, '')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, ' ');
        caption = decodeHtmlEntities(htmlWithBreaks)
          .replace(/[ \t]+\n/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      }
    }

    if (!publishedAt) {
      const timeAttrMatch = html.match(/<time[^>]+datetime="([^"]+)"/i);
      if (timeAttrMatch?.[1]) {
        const d = new Date(timeAttrMatch[1]);
        if (!Number.isNaN(d.getTime())) publishedAt = d.toISOString();
      }
    }
  }

  // 3) Fallback OpenGraph na URL principal caso falte thumb, legenda ou dono
  if (!thumbnailUrl || !caption || !ownerUsername) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const resOg = await fetch(`https://www.instagram.com/p/${shortcode}/`, {
        headers: {
          'User-Agent': 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
          Accept: 'text/html'
        },
        cache: 'no-store',
        signal: controller.signal
      });
      clearTimeout(timer);
      if (resOg.ok) {
        const ogHtml = await resOg.text();
        if (!thumbnailUrl) thumbnailUrl = extractMetaContent(ogHtml, 'og:image');
        const ogDesc = extractMetaContent(ogHtml, 'og:description');
        if (ogDesc) {
          if (likesCount === null) {
            const likesOg = ogDesc.match(/^([\d,.]+)\s+likes?/i);
            if (likesOg?.[1]) {
              const parsedNum = Number(likesOg[1].replace(/[.,]/g, ''));
              if (Number.isFinite(parsedNum) && parsedNum > 0) likesCount = parsedNum;
            }
          }
          if (!ownerUsername) {
            const ownerFromOg = ogDesc.match(/-\s*([A-Za-z0-9._]+)\s+on\s+/i);
            if (ownerFromOg?.[1]) ownerUsername = ownerFromOg[1].trim().toLowerCase();
          }
          if (!caption) {
            const quoted = ogDesc.match(/:\s*"([\s\S]+)"\s*\.?$/);
            caption = (quoted?.[1] || ogDesc).trim();
          }
        }
      }
    } catch {
      // Ignora fallback OG se indisponível
    }
  }

  // Trava estrita: garante que nunca exibiremos post de outro perfil!
  if (expectedUsername && ownerUsername && ownerUsername !== expectedUsername.toLowerCase()) {
    return null;
  }
  if (expectedUsername && !ownerUsername) {
    return null;
  }

  // Fallback para flag de iframe oficial quando for vídeo/reel sem .mp4 bruto exposto
  const useOfficialIframeFallback = mediaType === 'VIDEO' && !videoUrl;

  // Se nem thumb nem vídeo nem iframe fallback foram obtidos, ainda retornamos se for reel conhecido
  if (!thumbnailUrl && !videoUrl && !useOfficialIframeFallback) {
    return null;
  }

  return {
    id: shortcode,
    shortcode,
    mediaType,
    caption: cleanCaptionText(caption),
    permalink: mediaType === 'VIDEO' ? `https://www.instagram.com/reel/${shortcode}/` : canonicalUrl,
    thumbnailUrl,
    videoUrl,
    useOfficialIframeFallback,
    publishedAt,
    likesCount,
    source: 'embed_extractor'
  };
}

/**
 * Descobre shortcodes públicos recentes (foco em Reels) do perfil @andrekubitschek
 */
export async function discoverPublicInstagramUrls(
  username = 'andrekubitschek',
  limit = 20
): Promise<{ itemsDirect: InstagramGalleryItem[]; urlsToExtract: string[] }> {
  const itemsDirect: InstagramGalleryItem[] = [];
  const urlsFound = new Set<string>();
  const profileTopShortcodes: string[] = [];

  // 0) FONTE PRIMÁRIA EM TEMPO REAL: Profile Embed oficial do Instagram
  // Retorna exatamente os posts/Reels mais recentes do topo do perfil @andrekubitschek da esquerda para a direita!
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const resEmbed = await fetch(`https://www.instagram.com/${encodeURIComponent(username)}/embed/`, {
      headers: {
        'User-Agent': 'curl/8.4.0',
        Accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.7'
      },
      cache: 'no-store',
      signal: controller.signal
    });
    clearTimeout(timer);

    if (resEmbed.ok) {
      const embedHtml = await resEmbed.text();
      const ctxMatch = embedHtml.match(/"contextJSON":"((?:\\.|[^"\\])*)"/);
      if (ctxMatch?.[1]) {
        try {
          const unescaped = JSON.parse(`"${ctxMatch[1]}"`);
          const parsed = JSON.parse(unescaped);
          const mediaList = Array.isArray(parsed?.context?.graphql_media)
            ? parsed.context.graphql_media
            : Array.isArray(parsed?.context?.media)
            ? parsed.context.media
            : [];

          for (const m of mediaList) {
            const node = m?.shortcode_media || m;
            const sc = node?.shortcode;
            if (!sc) continue;
            const isVid = Boolean(node?.is_video || node?.__typename === 'GraphVideo');
            profileTopShortcodes.push(sc);
            urlsFound.add(`https://www.instagram.com/${isVid ? 'reel' : 'p'}/${sc}/`);
          }
        } catch {
          // Segue para fallback regex
        }
      }
    }
  } catch {
    // Segue para próximos métodos
  }

  // 1) Tenta endpoint web_profile_info (traz display_url + video_url + shortcode direto)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);

    const res = await fetch(
      `https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
      {
        headers: {
          'User-Agent': BROWSER_UA,
          'x-ig-app-id': '936619743392459',
          Accept: 'application/json',
          'Accept-Language': 'pt-BR,pt;q=0.9'
        },
        cache: 'no-store',
        signal: controller.signal
      }
    );
    clearTimeout(timer);

    if (res.ok) {
      const json = await res.json();
      const edges = json?.data?.user?.edge_owner_to_timeline_media?.edges;
      if (Array.isArray(edges) && edges.length > 0) {
        for (const edge of edges.slice(0, limit)) {
          const node = edge?.node;
          if (!node?.shortcode) continue;
          const isVideo = Boolean(node.is_video || node.__typename === 'GraphVideo');
          const isCarousel = node.__typename === 'GraphSidecar';
          const videoUrl = unescapeJsonUrl(node.video_url);
          const thumbnailUrl = unescapeJsonUrl(node.display_url || node.thumbnail_src);
          const caption = node?.edge_media_to_caption?.edges?.[0]?.node?.text || '';
          const publishedAt = node.taken_at_timestamp
            ? new Date(Number(node.taken_at_timestamp) * 1000).toISOString()
            : null;

          itemsDirect.push({
            id: node.shortcode,
            shortcode: node.shortcode,
            mediaType: isVideo ? 'VIDEO' : isCarousel ? 'CAROUSEL_ALBUM' : 'IMAGE',
            caption: cleanCaptionText(String(caption)),
            permalink: `https://www.instagram.com/${isVideo ? 'reel' : 'p'}/${node.shortcode}/`,
            thumbnailUrl,
            videoUrl,
            useOfficialIframeFallback: isVideo && !videoUrl,
            publishedAt,
            source: 'web_profile_info'
          });
        }
      }
    }
  } catch {
    // Segue para próximo método
  }

  if (itemsDirect.length >= 3) {
    return { itemsDirect, urlsToExtract: [] };
  }

  // 2) Tenta extrair shortcodes do HTML público do perfil
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml'
      },
      cache: 'no-store',
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const html = await res.text();
      const matches = html.matchAll(/\/(p|reel)\/([A-Za-z0-9_-]{8,16})\//g);
      for (const m of matches) {
        urlsFound.add(`https://www.instagram.com/${m[1]}/${m[2]}/`);
        if (urlsFound.size >= limit) break;
      }
    }
  } catch {
    // Segue para fallback Tavily
  }

  // 3) Fallback inteligente via Tavily (foco nos Reels mais recentes primeiro + amplo)
  if (urlsFound.size < limit && process.env.TAVILY_API_KEY) {
    const queryConfigs: Array<{ query: string; time_range?: string }> = [
      { query: `"andrekubitschek" site:instagram.com/andrekubitschek/reel`, time_range: 'month' },
      { query: `"andrekubitschek" site:instagram.com/andrekubitschek`, time_range: 'month' },
      { query: `"andrekubitschek" site:instagram.com/andrekubitschek/reel` },
      { query: `"andrekubitschek" "deputado distrital" OR "vencemos" OR "pardais" OR "pets" site:instagram.com/andrekubitschek` },
      { query: `"andrekubitschek" "Brasília" OR "CLDF" OR "DF" site:instagram.com/andrekubitschek/reel` },
      { query: `"andrekubitschek" site:instagram.com/reel` }
    ];
    await Promise.all(
      queryConfigs.map(async (cfg) => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 7500);
          const payload: Record<string, any> = {
            api_key: process.env.TAVILY_API_KEY,
            query: cfg.query,
            search_depth: 'basic',
            max_results: 15,
            include_domains: ['instagram.com']
          };
          if (cfg.time_range) payload.time_range = cfg.time_range;

          const res = await fetch('https://api.tavily.com/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal
          });
          clearTimeout(timer);

          if (res.ok) {
            const data = await res.json();
            const results = Array.isArray(data?.results) ? data.results : [];
            for (const r of results) {
              const rawU = String(r?.url || '');
              const titleAndContent = `${r?.title || ''} ${r?.content || ''}`.toLowerCase();
              if (
                rawU.toLowerCase().includes(`/${username.toLowerCase()}/`) ||
                titleAndContent.includes(username.toLowerCase()) ||
                titleAndContent.includes('kubitschek')
              ) {
                const parsed = parseInstagramPostUrl(rawU);
                if (parsed) {
                  urlsFound.add(parsed.canonicalUrl);
                }
              }
              if (urlsFound.size >= limit + 12) break;
            }
          }
        } catch {
          // Ignora se Tavily indisponível
        }
      })
    );
  }

  return {
    itemsDirect,
    urlsToExtract: Array.from(urlsFound).slice(0, limit + 12)
  };
}
