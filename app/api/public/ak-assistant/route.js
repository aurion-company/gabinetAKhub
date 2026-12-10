import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import {
  INITIAL_AMENDMENTS,
  INITIAL_PROPOSITIONS_CLDF,
  WEEKLY_SUMMARY_DATA
} from '@/lib/mandato-vivo-data';
import { searchTavily } from '@/lib/ai-services';
import { DF_SEARCH_DOMAINS } from '@/lib/df-sources';
import { getPublicStore } from '@/lib/mandato-vivo-data';

const AssistantInputSchema = z.object({
  query: z.string().trim().min(2, 'Digite uma pergunta válida.').max(600, 'Pergunta muito longa.')
});

// Filtro rápido determinístico para perguntas claramente fora do escopo (culinária, futebol, loteria, horóscopo etc.)
const OFF_TOPIC_REGEX = /\b(receita de|bolo de|lasanha|pudim|campeonato brasileiro|flamengo|corinthians|palmeiras|real madrid|champions league|horóscopo|signo de|mega-sena|lotofácil|piada|namoro|filme da netflix|previsão do tempo em nova york)\b/i;

function buildPublicRAGContext() {
  const amendmentsText = INITIAL_AMENDMENTS.map(
    (a) => `- Emenda ${a.code} (${a.ra}): ${a.title} | Valor: R$ ${Number(a.amount).toLocaleString('pt-BR')} | Órgão: ${a.agency} | Status: ${a.status}${a.stalledNotice ? ` | Cobrança: ${a.stalledNotice}` : ''}`
  ).join('\n');

  const billsText = INITIAL_PROPOSITIONS_CLDF.map(
    (p) => `- ${p.code}: ${p.title} (${p.statusLabel} - ${p.commission}). Resumo: ${p.cachedSummary30s}`
  ).join('\n');

  return `
=== BIOGRAFIA E ATUAÇÃO DE ANDRÉ KUBITSCHEK (DF / CLDF) ===
- Atuação focada no Distrito Federal (35 Regiões Administrativas), geração de emprego e renda, capacitação profissional da juventude (experiência de destaque na Secretaria da Juventude do DF - SEJUV), modernização tecnológica dos serviços públicos do GDF, saúde transparente e infraestrutura comunitária.
- Gestão austera e transparente: economia acumulada de 42% da cota parlamentar em 2026, prestação de contas aberta no Portal da Transparência e acompanhamento etapa por etapa das emendas parlamentares.

=== PROJETOS NA CLDF EM TRAMITAÇÃO / APROVADOS ===
${billsText}

=== EMENDAS PÚBLICAS POR REGIÃO ADMINISTRATIVA DO DF ===
${amendmentsText}

=== RESUMO SEMANAL DO MANDATO ===
${WEEKLY_SUMMARY_DATA.highlights.join('\n')}
`.trim();
}

function buildLocalFallbackAnswer(query) {
  const q = query.toLowerCase();
  if (q.includes('juventude') || q.includes('sejuv') || q.includes('capacita')) {
    return {
      answer: 'Na pauta de Juventude e Capacitação, André Kubitschek consolidou programas de qualificação tecnológica, empreendedorismo jovem e acesso ao primeiro emprego nas Regiões Administrativas (como o Polo Juventude Tech em Taguatinga com R$ 850 mil destinados e o PL 1.104/2026 — Programa Jovem Tech DF).\n\nFonte: Portal da Transparência DF / API CLDF / Acervo Mandato André Kubitschek',
      source: 'Portal da Transparência DF / API CLDF / Mandato André Kubitschek'
    };
  }
  if (q.includes('saúde') || q.includes('saude') || q.includes('upa') || q.includes('ubs')) {
    return {
      answer: 'Para a Saúde Pública do DF, o mandato destinou R$ 1,25 milhão para modernização e equipamentos pediátricos na UBS/UPA de Ceilândia (emenda já paga), R$ 460 mil para mutirão oftalmológico no Guará/Estrutural e aprovou na CLDF o PL 872/2026, que exige transparência em tempo real nas filas de exames e estoque de medicamentos da SES-DF.\n\nFonte: Portal da Transparência DF / SIAFI / API CLDF',
      source: 'Portal da Transparência DF / SIAFI / API CLDF'
    };
  }
  if (q.includes('emprego') || q.includes('renda') || q.includes('mei')) {
    return {
      answer: 'Para gerar emprego e renda no DF, André Kubitschek lidera duas frentes principais na CLDF:\n• PL 1.104/2026 (Jovem Tech DF): incentivos para empresas contratarem jovens de 16 a 24 anos oriundos da escola pública.\n• PL 1.420/2026 (GDF Digital Simplificado): emissão de licença digital em até 24h para MEIs nas 35 RAs, além da emenda de R$ 620 mil para o Centro de Capacitação Empreendedora no Sol Nascente/Pôr do Sol.\n\nFonte: API CLDF / Portal da Transparência DF / Mandato André Kubitschek',
      source: 'API CLDF / Portal da Transparência DF / Mandato André Kubitschek'
    };
  }
  if (q.includes('cota') || q.includes('transparência') || q.includes('contas')) {
    return {
      answer: 'O mandato mantém economia acumulada de 42% na cota parlamentar em 2026, abrindo mão de despesas supérfluas e publicando todas as emendas em 5 etapas verificáveis (Apresentada, Aprovada, Empenhada, Liquidada e Paga) na aba Mandato Vivo.\n\nFonte: Portal da Transparência da CLDF / Portal da Transparência DF',
      source: 'Portal da Transparência da CLDF / Portal da Transparência DF'
    };
  }
  return {
    answer: 'O mandato de André Kubitschek atua nas 35 Regiões Administrativas do DF com foco em Emprego & Juventude (PL 1.104/2026), Saúde Transparente (PL 872/2026 e R$ 1,71 mi em emendas para Ceilândia e Guará), Educação (Gama e Taguatinga) e fiscalização rigorosa de iluminação LED e infraestrutura junto à NOVACAP e CEB IPes.\n\nVocê pode explorar os valores por cidade e votar nas enquetes na aba "Mandato Vivo".\n\nFonte: Portal da Transparência DF / API CLDF / Mandato André Kubitschek',
    source: 'Portal da Transparência DF / API CLDF / Mandato André Kubitschek'
  };
}

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`ak_assistant:${ip}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Muitas consultas em sequência. Aguarde alguns segundos e tente novamente.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = AssistantInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Entrada inválida.' },
        { status: 400 }
      );
    }

    const { query } = parsed.data;

    // Guardrail Determinístico Imediato para temas fora de escopo
    if (OFF_TOPIC_REGEX.test(query) && !/df|brasília|kubitschek|andré|cldf|mandato/i.test(query)) {
      return NextResponse.json({
        success: true,
        outOfScope: true,
        answer:
          'Sou o Assistente Público exclusivo do mandato de André Kubitschek no Distrito Federal. Por diretriz institucional, respondo apenas perguntas sobre a atuação, projetos de lei, emendas parlamentares de André Kubitschek e dados públicos do DF/CLDF.\n\nExperimente perguntar sobre emendas na sua Região Administrativa, projetos para a juventude ou ações na Saúde do DF!',
        source: 'Diretriz de Governança IA • Mandato André Kubitschek (DF)'
      });
    }

    let dbContext = '';
    try {
      const prismaModule = await import('@/lib/prisma');
      const prisma = prismaModule.default;
      if (prisma?.amendment) {
        const dbAmendments = await prisma.amendment.findMany({ where: { isPublic: true }, take: 15 });
        if (dbAmendments.length > 0) {
          dbContext = '\n=== EMENDAS NO POSTGRESQL ===\n' + dbAmendments.map(
            (a) => `- ${a.code} (${a.ra}): ${a.title} - R$ ${a.amount} (${a.status})`
          ).join('\n');
        }
      }
    } catch (e) {
      // Usa RAG estruturado em memória caso o host interno Coolify não esteja acessível localmente
    }

    let webSnippet = '';
    if (process.env.TAVILY_API_KEY && /notícia|recente|hoje|gdf|cldf|brasília|dodf|lei|projeto/i.test(query)) {
      try {
        const tavily = await searchTavily(`André Kubitschek Distrito Federal CLDF ${query}`, 3, {
          includeDomains: DF_SEARCH_DOMAINS
        });
        if (tavily?.results?.length) {
          webSnippet =
            '\n=== CONTEXTO PÚBLICO RECENTE (CANAIS CLDF & IMPRENSA DF) ===\n' +
            tavily.results.map((r) => `- ${r.title} (${r.url}): ${r.content}`).join('\n');
        }
      } catch (e) {}
    }

    const store = getPublicStore();
    const recentNewsSnippet =
      Array.isArray(store.newsCache) && store.newsCache.length > 0
        ? '\n=== ÚLTIMAS MATÉRIAS CURADAS NO PORTAL ===\n' +
          store.newsCache
            .slice(0, 5)
            .map((n) => `- [${n.source}] ${n.title}: ${n.summary}`)
            .join('\n')
        : '';

    const systemInstruction = `Você é a Inteligência Artificial Pública Oficial do Portal do Cidadão de André Kubitschek (Distrito Federal — CLDF).

REGRA DE ESCOPO ESTRITO (GUARDRAIL INVIOLÁVEL):
1. Você SOMENTE responde perguntas relacionadas a:
   - André Kubitschek (biografia, trabalho na Secretaria da Juventude/SEJUV, propostas, projetos de lei na CLDF, emendas parlamentares, requerimentos, fiscalização e prestação de contas);
   - Dados públicos, serviços públicos e Regiões Administrativas do Governo do Distrito Federal (GDF) e da Câmara Legislativa do DF (CLDF).
2. Se o usuário perguntar QUALQUER assunto fora desse escopo (ex: receitas culinárias, futebol, fofocas, programação genérica, outros estados/países sem relação com o DF), recuse educadamente em 2 frases e convide o cidadão a perguntar sobre projetos do André Kubitschek, emendas nas 35 RAs ou dados públicos do DF. Inicie a resposta com "[FORA_DO_ESCOPO]" caso recuse.
3. NUNCA invente números privados e NUNCA exponha dados pessoais de cidadãos (LGPD).
4. Responda de forma clara, minimalista, objetiva (máximo 2 a 3 parágrafos curtos ou tópicos diretos) em português do Brasil.
5. SEMPRE encerre citando explicitamente a fonte oficial (ex: "Fonte: Portal da Transparência DF / API CLDF / Mandato André Kubitschek").

BASE DE CONHECIMENTO OFICIAL (RAG PÚBLICO — FONTES: cl.df.gov.br, dados.cl.df.gov.br, dcl, sinj.df.gov.br, dodf.df.gov.br, agenciabrasilia.df.gov.br, metropoles.com, correiobraziliense.com.br, gpsbrasilia.com.br):
${buildPublicRAGContext()}${dbContext}${recentNewsSnippet}${webSnippet}`;

    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey) {
      const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash', 'gemini-3.5-flash', 'gemini-flash-latest'];
      for (const model of models) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [{ text: `${systemInstruction}\n\nPergunta do cidadão: ${query}` }]
                  }
                ],
                generationConfig: {
                  temperature: 0.35,
                  maxOutputTokens: 1500,
                  ...(model.includes('2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {})
                }
              })
            }
          );

          const data = await res.json();
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (res.ok && rawText && rawText.trim().length > 60) {
            const isOutOfScope = rawText.includes('[FORA_DO_ESCOPO]');
            const cleanedText = rawText.replace('[FORA_DO_ESCOPO]', '').trim();
            return NextResponse.json({
              success: true,
              outOfScope: isOutOfScope,
              answer: cleanedText,
              source: 'Portal da Transparência DF / API CLDF / Mandato André Kubitschek'
            });
          }
        } catch (e) {}
      }
    }

    // Fallback determinístico baseado nos dados públicos do mandato
    const fallback = buildLocalFallbackAnswer(query);
    return NextResponse.json({
      success: true,
      outOfScope: false,
      answer: fallback.answer,
      source: fallback.source
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Erro ao processar consulta pública.' },
      { status: 500 }
    );
  }
}
