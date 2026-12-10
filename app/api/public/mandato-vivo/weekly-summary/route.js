import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { WEEKLY_SUMMARY_DATA } from '@/lib/mandato-vivo-data';

export async function GET(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`mv_weekly:${ip}`, 45, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Limite de consultas atingido.' }, { status: 429 });
    }

    const shareText = [
      `📊 *Resumo da Semana — André Kubitschek (Mandato Vivo DF)*`,
      `📅 ${WEEKLY_SUMMARY_DATA.weekLabel}`,
      '',
      ...WEEKLY_SUMMARY_DATA.highlights,
      '',
      `🔎 Fiscalize emendas, projetos na CLDF e vote nas prioridades da sua RA no Portal do Cidadão!`
    ].join('\n');

    return NextResponse.json({
      success: true,
      summary: WEEKLY_SUMMARY_DATA,
      whatsappShareUrl: `https://wa.me/?text=${encodeURIComponent(shareText)}`
    });
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao carregar resumo semanal.' }, { status: 500 });
  }
}
