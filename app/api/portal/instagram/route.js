import { NextResponse } from 'next/server';
import {
  extractInstagramPost,
  discoverPublicInstagramUrls,
  parseInstagramPostUrl
} from '@/lib/instagram/extract-post';
import {
  getFeaturedInstagramUrls,
  readCachedInstagramPosts,
  readDiskCacheFast,
  saveCachedInstagramPosts
} from '@/lib/instagram/instagram-store';

export const dynamic = 'force-dynamic';

const PROFILE_USERNAME = 'andrekubitschek';
const PROFILE_URL = `https://www.instagram.com/${PROFILE_USERNAME}/`;
const MAX_POSTS = 20;
const STALE_AFTER_MS = 2 * 60 * 1000; // Revalida em segundo plano a cada 2 minutos

let refreshInFlight = null;

const IG_B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/**
 * Decodifica o shortcode do Instagram para o Media ID numérico (BigInt).
 * Os bits superiores do Media ID do Instagram são um timestamp crescente,
 * garantindo ordenação cronológica exata (mais recente primeiro) mesmo sem publishedAt.
 */
function shortcodeToMediaId(shortcode) {
  let id = 0n;
  for (const ch of String(shortcode || '')) {
    const idx = IG_B64_ALPHABET.indexOf(ch);
    if (idx >= 0) id = (id << 6n) + BigInt(idx);
  }
  return id;
}

function toProxyUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  if (rawUrl.startsWith('/api/portal/instagram/media')) return rawUrl;
  if (!/^https?:\/\//i.test(rawUrl)) return rawUrl;
  return `/api/portal/instagram/media?url=${encodeURIComponent(rawUrl)}`;
}

function formatClientItem(item) {
  const isVideo = item.mediaType === 'VIDEO';
  const proxiedThumb = toProxyUrl(item.thumbnailUrl);
  const proxiedVideo = isVideo ? toProxyUrl(item.videoUrl) : null;
  return {
    id: item.id || item.shortcode,
    shortcode: item.shortcode,
    mediaType: item.mediaType || 'IMAGE',
    caption: item.caption || '',
    permalink: item.permalink || `https://www.instagram.com/p/${item.shortcode}/`,
    thumbnailUrl: proxiedThumb,
    videoUrl: proxiedVideo,
    useOfficialIframeFallback: Boolean(item.useOfficialIframeFallback || (isVideo && !proxiedVideo)),
    embedUrl: `https://www.instagram.com/${isVideo ? 'reel' : 'p'}/${item.shortcode}/embed/`,
    publishedAt: item.publishedAt || null,
    likesCount: typeof item.likesCount === 'number' ? item.likesCount : null
  };
}

/**
 * 1) Instagram Graph API (se INSTAGRAM_ACCESS_TOKEN estiver configurado no .env)
 */
async function fetchFromGraphApi() {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
    const url = `https://graph.instagram.com/me/media?fields=${fields}&limit=${MAX_POSTS}&access_token=${encodeURIComponent(token)}`;
    const res = await fetch(url, { cache: 'no-store', signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return null;
    const json = await res.json();
    const list = Array.isArray(json?.data) ? json.data : [];
    if (list.length === 0) return null;

    return list.map((m) => {
      const parsed = parseInstagramPostUrl(m.permalink || '');
      const shortcode = parsed?.shortcode || String(m.id);
      const mediaType =
        m.media_type === 'VIDEO' || m.media_type === 'CAROUSEL_ALBUM' ? m.media_type : 'IMAGE';
      const isVideo = mediaType === 'VIDEO';
      return {
        id: String(m.id),
        shortcode,
        mediaType,
        caption: String(m.caption || '').trim(),
        permalink: m.permalink || `https://www.instagram.com/p/${shortcode}/`,
        thumbnailUrl: isVideo ? m.thumbnail_url || null : m.media_url || m.thumbnail_url || null,
        videoUrl: isVideo ? m.media_url || null : null,
        useOfficialIframeFallback: isVideo && !m.media_url,
        publishedAt: m.timestamp || null,
        source: 'graph_api'
      };
    });
  } catch {
    return null;
  }
}

/**
 * 2) Feed Bridge / JSON (se INSTAGRAM_FEED_URL estiver no .env — ex: Behold.so / RSS JSON)
 */
async function fetchFromFeedBridge() {
  const feedUrl = process.env.INSTAGRAM_FEED_URL;
  if (!feedUrl) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(feedUrl, { cache: 'no-store', signal: controller.signal });
    clearTimeout(timer);

    if (!res.ok) return null;
    const json = await res.json();
    const rawList = Array.isArray(json)
      ? json
      : Array.isArray(json?.posts)
      ? json.posts
      : Array.isArray(json?.items)
      ? json.items
      : Array.isArray(json?.data)
      ? json.data
      : [];

    if (rawList.length === 0) return null;

    return rawList.slice(0, MAX_POSTS).map((entry, idx) => {
      const permalink = entry.permalink || entry.url || entry.link || PROFILE_URL;
      const parsed = parseInstagramPostUrl(permalink);
      const shortcode = parsed?.shortcode || String(entry.id || `feed-${idx}`);
      const rawType = String(entry.mediaType || entry.media_type || '').toUpperCase();
      const isVideo = rawType === 'VIDEO' || Boolean(entry.videoUrl || entry.video_url);
      const mediaType = isVideo
        ? 'VIDEO'
        : rawType === 'CAROUSEL_ALBUM'
        ? 'CAROUSEL_ALBUM'
        : 'IMAGE';
      const videoUrl = isVideo ? entry.videoUrl || entry.video_url || entry.mediaUrl || entry.media_url || null : null;
      const thumbnailUrl =
        entry.thumbnailUrl ||
        entry.thumbnail_url ||
        entry.sizes?.large?.mediaUrl ||
        entry.mediaUrl ||
        entry.media_url ||
        entry.image ||
        null;

      return {
        id: String(entry.id || shortcode),
        shortcode,
        mediaType,
        caption: String(entry.caption || entry.prunedCaption || entry.title || '').trim(),
        permalink,
        thumbnailUrl,
        videoUrl,
        useOfficialIframeFallback: isVideo && !videoUrl,
        publishedAt: entry.timestamp || entry.date_published || entry.publishedAt || null,
        source: 'feed_bridge'
      };
    });
  } catch {
    return null;
  }
}

/**
 * 3) Descoberta pública + Links fixados no banco (InstagramFeaturedPost) via extract-post.ts
 */
async function fetchFromPublicAndFeatured() {
  const [featuredUrls, discovered, previousCache] = await Promise.all([
    getFeaturedInstagramUrls(),
    discoverPublicInstagramUrls(PROFILE_USERNAME, MAX_POSTS),
    readCachedInstagramPosts()
  ]);

  const byShortcode = new Map();

  // Mescla URLs já conhecidas no cache + fixadas + recém-descobertas para completar até 20 Reels
  const cachedUrls = (previousCache?.items || [])
    .filter((i) => i?.mediaType === 'VIDEO' && i?.permalink)
    .map((i) => i.permalink);
  const urlsToExtract = new Set([...featuredUrls, ...(discovered.urlsToExtract || []), ...cachedUrls]);

  // Adiciona itens já extraídos diretamente do web_profile_info
  for (const directItem of discovered.itemsDirect || []) {
    if (directItem?.shortcode) {
      byShortcode.set(directItem.shortcode, directItem);
    }
  }

  // Enriquecimento em paralelo via extract-post.ts para URLs ainda não presentes (ou fixadas)
  const pendingUrls = Array.from(urlsToExtract).filter((u) => {
    const p = parseInstagramPostUrl(u);
    return p && (!byShortcode.has(p.shortcode) || featuredUrls.includes(u));
  });

  if (pendingUrls.length > 0) {
    const extracted = await Promise.all(
      pendingUrls.slice(0, MAX_POSTS + 8).map((u) => {
        const isFeatured = featuredUrls.includes(u);
        return extractInstagramPost(u, isFeatured ? undefined : PROFILE_USERNAME).catch(() => null);
      })
    );
    for (const item of extracted) {
      if (item?.shortcode) {
        byShortcode.set(item.shortcode, item);
      }
    }
  }

  const allMerged = Array.from(byShortcode.values());
  if (allMerged.length === 0) return null;

  // Mantém TODOS os itens descobertos (os do topo do perfil + Reels recentes) ordenados estritamente do mais recente para o mais antigo
  const merged = allMerged;

  // Ordena estritamente dos mais recentes para os mais antigos (publishedAt + Media ID cronológico do shortcode)
  const featuredShortcodes = new Set(
    featuredUrls.map((u) => parseInstagramPostUrl(u)?.shortcode).filter(Boolean)
  );
  merged.sort((a, b) => {
    const aPinned = featuredShortcodes.has(a.shortcode) ? 1 : 0;
    const bPinned = featuredShortcodes.has(b.shortcode) ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;

    const tA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
    const tB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
    if (tA !== tB) return tB - tA;

    const idA = shortcodeToMediaId(a.shortcode);
    const idB = shortcodeToMediaId(b.shortcode);
    if (idB > idA) return 1;
    if (idB < idA) return -1;
    return 0;
  });

  return merged.slice(0, MAX_POSTS);
}

async function fetchFreshInstagramBatch() {
  let items = null;
  let source = 'none';

  // Prioridade 1: Instagram Graph API
  items = await fetchFromGraphApi();
  if (items && items.length > 0) {
    source = 'graph_api';
  }

  // Prioridade 2: Feed Bridge / JSON
  if (!items || items.length === 0) {
    items = await fetchFromFeedBridge();
    if (items && items.length > 0) {
      source = 'feed_bridge';
    }
  }

  // Prioridade 3: Descoberta pública + Links fixados no banco
  if (!items || items.length === 0) {
    items = await fetchFromPublicAndFeatured();
    if (items && items.length > 0) {
      source = 'public_extractor';
    }
  }

  if (items && items.length > 0) {
    // Salva em memória/disco imediatamente e sincroniza PostgreSQL sem travar resposta
    saveCachedInstagramPosts(items, source).catch(() => {});
    return { items, source, updatedAt: new Date().toISOString() };
  }

  return null;
}

function triggerBackgroundRefresh() {
  if (refreshInFlight) return;
  refreshInFlight = fetchFreshInstagramBatch()
    .catch(() => null)
    .finally(() => {
      refreshInFlight = null;
    });
}

export async function GET(request) {
  try {
    const forceRefresh = new URL(request.url).searchParams.get('refresh') === '1';

    // CAMINHO ULTRA-RÁPIDO (SWR): retorna imediatamente do cache em memória/disco (< 15ms)
    // e dispara atualização em segundo plano se o cache tiver mais de 2 minutos
    const fastCache = readDiskCacheFast();
    if (!forceRefresh && fastCache && fastCache.items.length > 0) {
      const ageMs = Date.now() - new Date(fastCache.updatedAt || 0).getTime();
      if (Number.isNaN(ageMs) || ageMs > STALE_AFTER_MS) {
        triggerBackgroundRefresh();
      }
      return NextResponse.json(
        {
          ok: true,
          username: PROFILE_USERNAME,
          profileUrl: PROFILE_URL,
          source: fastCache.source || 'fast_cache',
          updatedAt: fastCache.updatedAt,
          items: fastCache.items.map(formatClientItem)
        },
        {
          headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=300' }
        }
      );
    }

    // Cold start (sem cache em disco/memória) ou refresh forçado
    const fresh = await fetchFreshInstagramBatch();
    if (fresh && fresh.items.length > 0) {
      return NextResponse.json(
        {
          ok: true,
          username: PROFILE_USERNAME,
          profileUrl: PROFILE_URL,
          source: fresh.source,
          updatedAt: fresh.updatedAt,
          items: fresh.items.map(formatClientItem)
        },
        {
          headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=300' }
        }
      );
    }

    // Prioridade 4: Fallback do cache (PostgreSQL / disco) contra rate-limit da Meta
    const cached = await readCachedInstagramPosts();
    if (cached && cached.items.length > 0) {
      return NextResponse.json(
        {
          ok: true,
          username: PROFILE_USERNAME,
          profileUrl: PROFILE_URL,
          source: cached.source || 'cache_fallback',
          updatedAt: cached.updatedAt,
          items: cached.items.map(formatClientItem)
        },
        {
          headers: { 'Cache-Control': 'public, max-age=30, stale-while-revalidate=300' }
        }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        username: PROFILE_USERNAME,
        profileUrl: PROFILE_URL,
        source: 'empty',
        updatedAt: new Date().toISOString(),
        items: []
      },
      {
        headers: { 'Cache-Control': 'no-store, max-age=0' }
      }
    );
  } catch (error) {
    console.error('[GET /api/portal/instagram] erro:', error);
    const cached = readDiskCacheFast() || (await readCachedInstagramPosts().catch(() => null));
    return NextResponse.json(
      {
        ok: true,
        username: PROFILE_USERNAME,
        profileUrl: PROFILE_URL,
        source: cached?.items?.length ? 'cache_error_fallback' : 'error',
        updatedAt: cached?.updatedAt || new Date().toISOString(),
        items: (cached?.items || []).map(formatClientItem)
      },
      {
        headers: { 'Cache-Control': 'no-store, max-age=0' }
      }
    );
  }
}
