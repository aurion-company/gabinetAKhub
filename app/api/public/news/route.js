import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getNewsWithAutoCycle } from '@/lib/news-sync';
import { readPortalCms } from '@/lib/portal-cms-store';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`public_news:${ip}`, 45, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Limite de requisições excedido.' }, { status: 429 });
    }

    const [result, cms] = await Promise.all([
      getNewsWithAutoCycle({ forceRefresh: false }),
      readPortalCms().catch(() => ({ manualNews: [] }))
    ]);

    const manualArticles = (Array.isArray(cms?.manualNews) ? cms.manualNews : []).map((n) => ({
      id: n.id,
      title: n.title,
      summary: n.summary,
      source: n.source || 'Assessoria André Kubitschek',
      url: n.url || '/portal/mandato-vivo',
      imageUrl: n.imageUrl || null,
      imageCandidates: n.imageUrl ? [n.imageUrl] : [],
      publishedAt: n.publishedAt || new Date().toISOString(),
      isManual: true,
      isRelevant: true
    }));

    const combined = [...manualArticles, ...(result.articles || [])].slice(0, 50);

    return NextResponse.json({
      success: true,
      mode: 'zero-cron-auto-2h',
      syncIntervalHours: 2,
      timezone: 'America/Sao_Paulo',
      scheduleLabel: result.scheduleLabel,
      lastSyncedAt: result.lastSyncedAt,
      nextSyncAt: result.nextSyncAt,
      syncing: result.syncing,
      articles: combined
    });
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao carregar notícias do DF.' }, { status: 500 });
  }
}
