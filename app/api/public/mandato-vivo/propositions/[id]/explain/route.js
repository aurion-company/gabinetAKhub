import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getPublicStore, INITIAL_PROPOSITIONS_CLDF } from '@/lib/mandato-vivo-data';

const IdParamSchema = z.string().trim().min(2).max(64);

export async function POST(request, { params }) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`mv_explain:${ip}`, 20, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Aguarde alguns segundos antes de gerar novo resumo.' }, { status: 429 });
    }

    const parsedId = IdParamSchema.safeParse(params?.id || '');
    if (!parsedId.success) {
      return NextResponse.json({ error: 'Proposição inválida.' }, { status: 400 });
    }

    const propId = parsedId.data;
    const proposition = INITIAL_PROPOSITIONS_CLDF.find((p) => p.id === propId);
    if (!proposition) {
      return NextResponse.json({ error: 'Proposição não encontrada.' }, { status: 404 });
    }

    // 1. Verificar cache no PostgreSQL
    try {
      const prismaModule = await import('@/lib/prisma');
      const prisma = prismaModule.default;
      if (prisma?.propositionSummaryCache) {
        const cached = await prisma.propositionSummaryCache.findUnique({
          where: { propositionId: propId }
        });
        if (cached?.summary30s) {
          return NextResponse.json({
            success: true,
            cached: true,
            summary30s: cached.summary30s,
            source: 'Cache Oficial PostgreSQL • Dados Abertos CLDF'
          });
        }
      }
    } catch (e) {}

    // 2. Verificar cache em memória
    const store = getPublicStore();
    if (store.propositionSummaries.has(propId)) {
      return NextResponse.json({
        success: true,
        cached: true,
        summary30s: store.propositionSummaries.get(propId),
        source: 'Dados Abertos CLDF • Gemini AI'
      });
    }

    // 3. Gerar explicação cidadã em 30s via Gemini API
    let generatedSummary = null;
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      const prompt = `Explique em linguagem simples, cidadã e direta (leitura de 30 segundos, máximo de 3 frases curtas, sem juridiquês) o que muda na prática na vida do morador do Distrito Federal com este projeto da CLDF de André Kubitschek:
Código: ${proposition.code}
Título: ${proposition.title}
Ementa oficial: ${proposition.ementa}
Tramitação atual: ${proposition.statusLabel} (${proposition.commission})`;

      const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-3.5-flash'];
      for (const model of models) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.3, maxOutputTokens: 1024 }
              })
            }
          );
          const data = await res.json();
          const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (res.ok && txt && txt.trim().length > 80) {
            generatedSummary = txt.trim();
            break;
          }
        } catch (e) {}
      }
    }

    const finalSummary = generatedSummary || proposition.cachedSummary30s;
    store.propositionSummaries.set(propId, finalSummary);

    // Salvar no cache do PostgreSQL quando disponível
    try {
      const prismaModule = await import('@/lib/prisma');
      const prisma = prismaModule.default;
      if (prisma?.propositionSummaryCache) {
        await prisma.propositionSummaryCache.upsert({
          where: { propositionId: propId },
          update: { summary30s: finalSummary },
          create: {
            propositionId: propId,
            code: proposition.code,
            summary30s: finalSummary
          }
        });
      }
    } catch (e) {}

    return NextResponse.json({
      success: true,
      cached: false,
      summary30s: finalSummary,
      source: 'API Dados Abertos CLDF • Tradução Cidadã Gemini AI'
    });
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao explicar proposição.' }, { status: 500 });
  }
}
