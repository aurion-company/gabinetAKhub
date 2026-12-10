import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { DF_REGIOES_ADMINISTRATIVAS } from '@/lib/mandato-vivo-data';
import { readPortalCms } from '@/lib/portal-cms-store';

export const dynamic = 'force-dynamic';

const QuerySchema = z.object({
  ra: z.string().trim().max(80).optional(),
  scope: z.enum(['AK', 'CLDF', 'ALL']).optional()
});

function isStalledOver60Days(amendment) {
  if (amendment.stalledNotice) return true;
  if (amendment.status === 'PAID') return false;
  const lastDateStr =
    amendment.liquidatedAt ||
    amendment.committedAt ||
    amendment.approvedAt ||
    amendment.presentedAt;
  if (!lastDateStr) return false;
  const diffDays = (Date.now() - new Date(lastDateStr).getTime()) / (1000 * 60 * 60 * 24);
  return diffDays > 60;
}

export async function GET(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`mv_amendments:${ip}`, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Limite de consultas atingido.' }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const rawRa = searchParams.get('ra') || undefined;
    const rawScope = (searchParams.get('scope') || 'ALL').toUpperCase();
    const parsed = QuerySchema.safeParse({
      ra: rawRa,
      scope: ['AK', 'CLDF', 'ALL'].includes(rawScope) ? rawScope : 'ALL'
    });
    if (!parsed.success) {
      return NextResponse.json({ error: 'Filtro inválido.' }, { status: 400 });
    }

    const cms = await readPortalCms();
    let list = Array.isArray(cms.amendments) ? cms.amendments : [];

    if (parsed.data.scope && parsed.data.scope !== 'ALL') {
      list = list.filter((a) => (a.scope || 'AK') === parsed.data.scope);
    }

    if (parsed.data.ra && parsed.data.ra !== 'Todas') {
      const target = parsed.data.ra.toLowerCase();
      list = list.filter((a) => String(a.ra || '').toLowerCase() === target);
    }

    const enriched = list.map((a) => ({
      ...a,
      amount: Number(a.amount || 0),
      scope: a.scope || 'AK',
      author: a.author || 'André Kubitschek',
      isStalled: isStalledOver60Days(a),
      stalledLabel: a.stalledNotice || (isStalledOver60Days(a) ? 'Aguardando retorno do órgão executor (> 60 dias)' : null)
    }));

    return NextResponse.json({
      success: true,
      total: enriched.length,
      totalAmount: enriched.reduce((sum, item) => sum + Number(item.amount || 0), 0),
      ras: DF_REGIOES_ADMINISTRATIVAS,
      amendments: enriched
    });
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao consultar emendas.' }, { status: 500 });
  }
}
