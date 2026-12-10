import { NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { INITIAL_PROPOSITIONS_CLDF } from '@/lib/mandato-vivo-data';

export async function GET(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`mv_propositions:${ip}`, 45, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Limite de consultas atingido.' }, { status: 429 });
    }

    return NextResponse.json({
      success: true,
      source: 'API Dados Abertos CLDF (dados.cl.df.gov.br / PLE)',
      propositions: INITIAL_PROPOSITIONS_CLDF
    });
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao consultar proposições na CLDF.' }, { status: 500 });
  }
}
