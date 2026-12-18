import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { DF_WORDPRESS_ENDPOINTS } from '@/lib/df-sources';
import { getDfRadarData } from '@/lib/df-radar/radar-engine';

export const dynamic = 'force-dynamic';

function decodeHtml(str = '') {
  return String(str)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeStr(s = '') {
  return String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatRelativeTime(isoDate) {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return 'recente';
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 2) return 'agora mesmo';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  return diffDays === 1 ? 'há 1 dia' : `há ${diffDays} dias`;
}

async function fetchGoogleNewsForRa(raName) {
  const query = `"${raName}" ("Distrito Federal" OR Brasília OR DF OR GDF)`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GabineteAKLiveRadar/2.0)' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const xml = await res.text();
    const matches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const items = [];

    for (const block of matches.slice(0, 12)) {
      const titleRaw = (block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '';
      const linkRaw = (block.match(/<link>([\s\S]*?)<\/link>/) || [])[1] || '';
      const pubRaw = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '';
      const sourceRaw = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || 'Portal DF';
      const mediaThumb =
        (block.match(/<media:content[^>]+url=["']([^"']+)["']/i) || [])[1] ||
        (block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) || [])[1] ||
        (block.match(/<enclosure[^>]+url=["']([^"']+)["']/i) || [])[1] ||
        (block.match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1] ||
        null;

      const title = decodeHtml(titleRaw).replace(/\s+-\s+[^-]+$/, '').trim();
      const sourceUrl = decodeHtml(linkRaw);
      if (!title || !sourceUrl) continue;

      const publishedAt = pubRaw ? new Date(pubRaw).toISOString() : new Date().toISOString();
      items.push({
        id: `gn-${Buffer.from(sourceUrl).toString('base64').slice(0, 14)}`,
        title,
        sourceName: decodeHtml(sourceRaw) || 'Portal DF',
        sourceUrl,
        thumbnailUrl: mediaThumb && mediaThumb.startsWith('http') ? mediaThumb : null,
        publishedAt,
        relativeTime: formatRelativeTime(publishedAt),
        mediaType: 'NEWS'
      });
    }
    return items;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function fetchWordPressForRa(endpoint, raName) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3200);
  try {
    const searchTerm = raName.split('/')[0].trim();
    const url = `${endpoint.baseUrl}/wp-json/wp/v2/posts?per_page=5&search=${encodeURIComponent(searchTerm)}&_embed=wp:featuredmedia`;
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GabineteAKLiveRadar/2.0)' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const rows = await res.json();
    if (!Array.isArray(rows)) return [];
    return rows
      .map((r) => {
        const media = r?._embedded?.['wp:featuredmedia']?.[0];
        const thumb =
          media?.media_details?.sizes?.large?.source_url ||
          media?.media_details?.sizes?.medium_large?.source_url ||
          media?.source_url ||
          null;
        const publishedAt = r?.date ? new Date(r.date).toISOString() : new Date().toISOString();
        return {
          id: `wp-${endpoint.source}-${r.id}`,
          title: decodeHtml(r?.title?.rendered || ''),
          sourceName: endpoint.source,
          sourceUrl: r?.link || endpoint.baseUrl,
          thumbnailUrl: thumb && String(thumb).startsWith('http') ? thumb : null,
          publishedAt,
          relativeTime: formatRelativeTime(publishedAt),
          mediaType: 'NEWS'
        };
      })
      .filter((item) => item.title);
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function tryFetchOgImage(url) {
  if (!url || !url.startsWith('http') || url.includes('news.google.com')) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; GabineteAKLiveRadar/2.0)' },
      signal: controller.signal
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 28000);
    const og =
      (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) || [])[1] ||
      (html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) || [])[1] ||
      (html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) || [])[1] ||
      null;
    return og && og.startsWith('http') ? og : null;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function GET(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const ra = String(searchParams.get('ra') || '').trim();
    if (!ra) {
      return NextResponse.json({ error: 'Parâmetro ra é obrigatório.' }, { status: 400 });
    }

    const normRa = normalizeStr(ra);
    const raFirstToken = normRa.split('/')[0].trim();

    // Busca em paralelo: Google News da RA + Portais WordPress DF + Cache Radar existente
    const wpEndpoints = (DF_WORDPRESS_ENDPOINTS || []).slice(0, 4);
    const [gnItems, radarData, ...wpResults] = await Promise.all([
      fetchGoogleNewsForRa(ra),
      getDfRadarData(false).catch(() => null),
      ...wpEndpoints.map((ep) => fetchWordPressForRa(ep, ra))
    ]);

    const merged = [];
    const seen = new Set();

    const pushItem = (item) => {
      if (!item?.title || !item?.sourceUrl) return;
      const key = normalizeStr(item.title).slice(0, 60);
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(item);
    };

    // 1. WordPress (geralmente já vêm com thumbnail HD)
    for (const list of wpResults) {
      for (const item of list) pushItem(item);
    }

    // 2. Google News em tempo real
    for (const item of gnItems) pushItem(item);

    // 3. Notícias e Vídeos do Radar DF que correspondam à RA
    if (radarData) {
      for (const n of radarData.news || []) {
        const hay = normalizeStr(`${n.ra || ''} ${n.title || ''}`);
        if (hay.includes(raFirstToken)) {
          pushItem({
            id: n.id || `rn-${Math.random().toString(36).slice(2, 8)}`,
            title: n.title,
            sourceName: n.sourceName || 'Portal DF',
            sourceUrl: n.sourceUrl,
            thumbnailUrl: n.imageUrl || null,
            publishedAt: n.publishedAt || new Date().toISOString(),
            relativeTime: formatRelativeTime(n.publishedAt || new Date().toISOString()),
            mediaType: 'NEWS'
          });
        }
      }
      for (const v of radarData.videos || []) {
        const hay = normalizeStr(`${v.ra || ''} ${v.title || ''}`);
        if (hay.includes(raFirstToken)) {
          pushItem({
            id: v.id || `rv-${Math.random().toString(36).slice(2, 8)}`,
            title: v.title,
            sourceName: v.sourceName || v.platform || 'Vídeo DF',
            sourceUrl: v.sourceUrl,
            thumbnailUrl: v.thumbnailUrl || null,
            publishedAt: v.publishedAt || new Date().toISOString(),
            relativeTime: formatRelativeTime(v.publishedAt || new Date().toISOString()),
            mediaType: 'VIDEO'
          });
        }
      }
    }

    // Adiciona um card de vídeo de busca ao vivo do YouTube para a RA se não houver vídeo específico
    const hasVideo = merged.some((m) => m.mediaType === 'VIDEO');
    if (!hasVideo) {
      const nowIso = new Date().toISOString();
      merged.push({
        id: `yt-live-${raFirstToken}`,
        title: `Vídeos e coberturas recentes em ${ra} — Distrito Federal`,
        sourceName: 'YouTube • Cobertura DF',
        sourceUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ra} DF noticias hoje`)}&sp=EgIIAg%253D%253D`,
        thumbnailUrl: null,
        publishedAt: nowIso,
        relativeTime: 'tempo real',
        mediaType: 'VIDEO'
      });
    }

    // Tenta enriquecer até 4 links diretos sem thumbnail com og:image rapidamente
    const needsThumb = merged.filter((m) => !m.thumbnailUrl && !m.sourceUrl.includes('news.google.com') && !m.sourceUrl.includes('youtube.com/results')).slice(0, 4);
    await Promise.all(
      needsThumb.map(async (item) => {
        const img = await tryFetchOgImage(item.sourceUrl);
        if (img) item.thumbnailUrl = img;
      })
    );

    merged.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

    return NextResponse.json(
      {
        success: true,
        ra,
        fetchedAt: new Date().toISOString(),
        items: merged.slice(0, 14)
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate'
        }
      }
    );
  } catch (err) {
    console.error('[GET /api/df-radar/ra-live] erro:', err);
    return NextResponse.json({ error: 'Erro ao buscar notícias em tempo real da RA.' }, { status: 500 });
  }
}
