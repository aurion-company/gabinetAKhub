import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getDfRadarData } from '@/lib/df-radar/radar-engine';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const forceRefresh = searchParams.get('refresh') === '1';
    const raFilter = searchParams.get('ra') || 'ALL';
    const topicFilter = searchParams.get('topic') || 'ALL';

    const data = await getDfRadarData(forceRefresh);

    const filterList = (list) =>
      list.filter((item) => {
        const matchRa = raFilter === 'ALL' || item.ra === raFilter;
        const matchTopic = topicFilter === 'ALL' || item.topic === topicFilter;
        return matchRa && matchTopic;
      });

    return NextResponse.json({
      success: true,
      updatedAt: data.updatedAt,
      morningSummary3Lines: data.morningSummary3Lines,
      alerts: data.alerts,
      news: filterList(data.news || []),
      videos: filterList(data.videos || []),
      raPriorities: data.raPriorities || []
    });
  } catch (err) {
    console.error('[GET /api/df-radar] erro:', err);
    return NextResponse.json({ error: 'Erro ao carregar Radar DF & RAs.' }, { status: 500 });
  }
}
