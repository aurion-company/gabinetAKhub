import fs from 'fs';
import path from 'path';

export interface InstagramGalleryItem {
  id: string;
  shortcode: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  caption: string;
  permalink: string;
  thumbnailUrl: string | null;
  videoUrl: string | null;
  useOfficialIframeFallback: boolean;
  publishedAt: string | null;
  likesCount?: number | null;
  source?: string;
}

const CACHE_FILE_PATH = path.join(process.cwd(), '.cache', 'instagram-cache.json');

interface DiskCacheShape {
  updatedAt: string;
  source: string;
  items: InstagramGalleryItem[];
}

let memoryCache: DiskCacheShape | null = null;

export function readDiskCacheFast(): DiskCacheShape | null {
  if (memoryCache && Array.isArray(memoryCache.items) && memoryCache.items.length > 0) {
    return memoryCache;
  }
  const disk = readDiskCache();
  if (disk && Array.isArray(disk.items) && disk.items.length > 0) {
    memoryCache = disk;
    return disk;
  }
  return null;
}

function readDiskCache(): DiskCacheShape | null {
  try {
    if (!fs.existsSync(CACHE_FILE_PATH)) return null;
    const raw = fs.readFileSync(CACHE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return null;
    return parsed as DiskCacheShape;
  } catch {
    return null;
  }
}

function writeDiskCache(payload: DiskCacheShape): void {
  memoryCache = payload;
  try {
    const dir = path.dirname(CACHE_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CACHE_FILE_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch {
    // Ignora falha de escrita em disco efêmero
  }
}

export async function getFeaturedInstagramUrls(): Promise<string[]> {
  try {
    const mod = await import('@/lib/prisma');
    const prisma = (mod as any).default;
    if (!prisma?.instagramFeaturedPost) return [];

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('PRISMA_TIMEOUT')), 2500)
    );
    const rows = (await Promise.race([
      prisma.instagramFeaturedPost.findMany({
        where: { active: true },
        orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
        take: 25
      }),
      timeout
    ])) as Array<{ url: string }>;

    return rows.map((r) => r.url).filter(Boolean);
  } catch {
    return [];
  }
}

export async function readCachedInstagramPosts(): Promise<DiskCacheShape | null> {
  try {
    const mod = await import('@/lib/prisma');
    const prisma = (mod as any).default;
    if (prisma?.instagramPostCache) {
      const timeout = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('PRISMA_TIMEOUT')), 2500)
      );
      const rows = (await Promise.race([
        prisma.instagramPostCache.findMany({
          orderBy: [{ sortOrder: 'asc' }, { publishedAt: 'desc' }],
          take: 25
        }),
        timeout
      ])) as Array<any>;

      if (rows.length > 0) {
        const items: InstagramGalleryItem[] = rows.map((r) => ({
          id: r.id || r.shortcode,
          shortcode: r.shortcode,
          mediaType:
            r.mediaType === 'VIDEO' || r.mediaType === 'CAROUSEL_ALBUM' ? r.mediaType : 'IMAGE',
          caption: r.caption || '',
          permalink: r.permalink,
          thumbnailUrl: r.thumbnailUrl || null,
          videoUrl: r.videoUrl || null,
          useOfficialIframeFallback: Boolean(r.useOfficialIframeFallback),
          publishedAt: r.publishedAt ? new Date(r.publishedAt).toISOString() : null,
          source: 'prisma_cache'
        }));
        const latest = rows[0]?.fetchedAt
          ? new Date(rows[0].fetchedAt).toISOString()
          : new Date().toISOString();
        return { updatedAt: latest, source: 'prisma_cache', items };
      }
    }
  } catch {
    // Fallback para cache local em disco
  }

  return readDiskCache();
}

export async function saveCachedInstagramPosts(
  items: InstagramGalleryItem[],
  source: string
): Promise<void> {
  if (!Array.isArray(items) || items.length === 0) return;

  const nowIso = new Date().toISOString();
  writeDiskCache({ updatedAt: nowIso, source, items });

  try {
    const mod = await import('@/lib/prisma');
    const prisma = (mod as any).default;
    if (!prisma?.instagramPostCache) return;

    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('PRISMA_TIMEOUT')), 3500)
    );

    const ops = items.slice(0, 25).map((item, idx) =>
      prisma.instagramPostCache.upsert({
        where: { shortcode: item.shortcode },
        update: {
          mediaType: item.mediaType,
          caption: item.caption || '',
          permalink: item.permalink,
          thumbnailUrl: item.thumbnailUrl,
          videoUrl: item.videoUrl,
          useOfficialIframeFallback: Boolean(item.useOfficialIframeFallback),
          publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
          sortOrder: idx,
          fetchedAt: new Date()
        },
        create: {
          shortcode: item.shortcode,
          mediaType: item.mediaType,
          caption: item.caption || '',
          permalink: item.permalink,
          thumbnailUrl: item.thumbnailUrl,
          videoUrl: item.videoUrl,
          useOfficialIframeFallback: Boolean(item.useOfficialIframeFallback),
          publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
          sortOrder: idx,
          fetchedAt: new Date()
        }
      })
    );

    await Promise.race([Promise.all(ops), timeout]);
  } catch {
    // Cache em disco já salvo
  }
}
