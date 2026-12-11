import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getAiPortalConfig } from '@/lib/ai/portal-config-store';
import { runTavilyCldfAkSkill } from '@/lib/ai/skills/tavily-cldf-ak';

export const dynamic = 'force-dynamic';

const ChatInputSchema = z.object({
  message: z.string().trim().min(2, 'Digite uma pergunta válida.').max(700, 'Mensagem muito longa.').optional(),
  query: z.string().trim().min(2, 'Digite uma pergunta válida.').max(700, 'Mensagem muito longa.').optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1000)
      })
    )
    .max(6)
    .optional()
});

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function interpolateTemplate(template, whatsappUrl) {
  return String(template || '').replace(/\{\{\s*whatsapp_url\s*\}\}/gi, whatsappUrl);
}

const HOSTILITY_REGEX =
  /\b(ladrao|ladrão|corrupto|corrupta|vagabundo|vagabunda|inutil|inútil|mentiroso|mentirosa|pilantra|safado|safada|vergonha|palhacada|palhaçada|lixo|porcaria|idiota|imbecil|burro|ridiculo|ridículo|odeio|nao faz nada|não faz nada|so rouba|só rouba|pessimo deputado|péssimo deputado|horrivel|horrível|bosta|merda|fdp|vtnc|arrombado|otario|otário)\b/i;

const JOB_OR_DONATION_REGEX =
  /\b(me arruma um emprego|arrumar um emprego|preciso de emprego|preciso de um emprego|vaga de emprego pra mim|vaga no gabinete|cargo no gabinete|enviar meu curriculo|mandar meu curriculo|meu curriculo|cesta basica|cesta básica|doacao de|doação de|me ajuda com dinheiro|preciso de dinheiro|faz um pix|me manda um pix|ajuda financeira|pagar minha conta|pagar aluguel)\b/i;

const OFF_TOPIC_REGEX =
  /\b(receita de|bolo de|lasanha|pudim|campeonato brasileiro|flamengo|corinthians|palmeiras|real madrid|champions league|horoscopo|horóscopo|signo de|mega-sena|lotofacil|lotofácil|conte uma piada|namoro|filme da netflix|serie da netflix|previsao do tempo em|codigo python|código python|javascript|bitcoin|criptomoeda)\b/i;

const GREETING_ONLY_REGEX = /^(oi+|ola+|olá+|bom dia|boa tarde|boa noite|tudo bem\??|e ai|e aí|hello|hi)[!.\s?]*$/i;

function matchesWhatsappKeywords(normalizedMessage, keywords) {
  if (!Array.isArray(keywords) || keywords.length === 0) return false;
  return keywords.some((kw) => {
    const clean = normalizeText(kw);
    return clean.length >= 2 && normalizedMessage.includes(clean);
  });
}

async function callGemini({ systemPrompt, userPrompt, temperature }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
    const endpoints = apiKey.startsWith('AQ.')
      ? [
          (m) => `https://aiplatform.googleapis.com/v1/publishers/google/models/${m}:generateContent?key=${apiKey}`,
          (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`
        ]
      : [
          (m) => `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${apiKey}`
        ];

    for (const buildUrl of endpoints) {
      for (const model of models) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 14000);

          const res = await fetch(buildUrl(model), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: systemPrompt }]
              },
              contents: [
                {
                  role: 'user',
                  parts: [{ text: userPrompt }]
                }
              ],
              generationConfig: {
                temperature,
                maxOutputTokens: 1200,
                ...(model.includes('2.5') ? { thinkingConfig: { thinkingBudget: 0 } } : {})
              }
            }),
            signal: controller.signal
          });

          clearTimeout(timeout);

          if (!res.ok) continue;
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text && text.trim().length > 20) {
            return { text: text.trim(), model };
          }
        } catch {
          // Tenta o próximo modelo da cadeia
        }
      }
    }
  }

  // Fallback resiliente via Groq (se configurado no .env e o Gemini estiver indisponível/sem API habilitada)
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    const groqModels = [
      { id: 'openai/gpt-oss-120b', reasoningEffort: 'low' },
      { id: 'qwen/qwen3.8-27b' },
      { id: 'openai/gpt-oss-20b', reasoningEffort: 'low' }
    ];
    for (const gm of groqModels) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 14000);

        const bodyPayload = {
          model: gm.id,
          temperature,
          max_tokens: 1800,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        };
        if (gm.reasoningEffort) {
          bodyPayload.reasoning_effort = gm.reasoningEffort;
        }

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqKey}`
          },
          body: JSON.stringify(bodyPayload),
          signal: controller.signal
        });

        clearTimeout(timeout);

        if (res.ok) {
          const data = await res.json();
          const text = data?.choices?.[0]?.message?.content;
          if (text && text.trim().length > 20) {
            return { text: text.trim(), model: `groq:${gm.id}` };
          }
        }
      } catch {
        // Tenta próximo modelo Groq
      }
    }
  }

  return null;
}

/**
 * POST /api/portal/chat
 * Motor público do Chat de IA do Portal do Cidadão.
 * Isolamento LGPD estrito: nunca consulta tabelas privadas do CRM.
 */
export async function POST(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`portal_ai_chat:${ip}`, 25, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Muitas mensagens em sequência. Aguarde alguns segundos e tente novamente.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const parsed = ChatInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Digite uma pergunta válida.' },
        { status: 400 }
      );
    }

    const userMessage = (parsed.data.message || parsed.data.query || '').trim();
    if (!userMessage) {
      return NextResponse.json({ error: 'Digite uma pergunta válida.' }, { status: 400 });
    }

    const record = await getAiPortalConfig();
    const { config } = record;
    const whatsappUrl = config.routing_and_guardrails.whatsapp_url;

    // 0) Chat temporariamente desativado no Admin
    if (!record.active) {
      return NextResponse.json({
        success: true,
        mode: 'disabled',
        answer: `Nosso assistente de IA está em manutenção rápida no momento. Você pode falar diretamente com a equipe do mandato de André Kubitschek pelo WhatsApp oficial: ${whatsappUrl}`,
        sources: [],
        whatsappUrl,
        showWhatsappCta: true
      });
    }

    const normalized = normalizeText(userMessage);

    // 1) Guardrail: Críticas, ataques ou hostilidade (calma, educação e respeito)
    if (HOSTILITY_REGEX.test(normalized)) {
      return NextResponse.json({
        success: true,
        mode: 'guardrail_hostility',
        answer: interpolateTemplate(config.routing_and_guardrails.hostility_response, whatsappUrl),
        sources: [],
        whatsappUrl,
        showWhatsappCta: true
      });
    }

    // 2) Guardrail: Pedido de emprego individual, doação ou cesta básica
    if (JOB_OR_DONATION_REGEX.test(normalized)) {
      return NextResponse.json({
        success: true,
        mode: 'guardrail_job_donation',
        answer: interpolateTemplate(config.routing_and_guardrails.job_or_donation_response, whatsappUrl),
        sources: [],
        whatsappUrl,
        showWhatsappCta: true
      });
    }

    // 3) Guardrail: Pedido para falar com o deputado / equipe / WhatsApp
    if (matchesWhatsappKeywords(normalized, config.routing_and_guardrails.whatsapp_handoff_keywords)) {
      return NextResponse.json({
        success: true,
        mode: 'guardrail_whatsapp_handoff',
        answer: interpolateTemplate(config.routing_and_guardrails.contact_deputy_response, whatsappUrl),
        sources: [],
        whatsappUrl,
        showWhatsappCta: true
      });
    }

    // 4) Guardrail determinístico rápido: assuntos claramente fora do escopo
    const mentionsContext = /\b(andre|kubitschek|cldf|df|distrito federal|brasilia|gdf|mandato|emenda|deputado|ra\b|ceilandia|taguatinga|samambaia|gama|guara|planaltina|sobradinho|aguas claras)\b/i.test(
      normalized
    );
    if (OFF_TOPIC_REGEX.test(normalized) && !mentionsContext) {
      return NextResponse.json({
        success: true,
        mode: 'guardrail_out_of_scope',
        outOfScope: true,
        answer: config.agent_config.out_of_scope_response,
        sources: [],
        whatsappUrl,
        showWhatsappCta: false
      });
    }

    // 5) Skill Tavily Anti-Cruzamento (tavily_cldf_ak_only)
    const tavilyConfig = config.skills.tavily_cldf_ak_only;
    let tavilyResult = null;
    const shouldSearchTavily = tavilyConfig.enabled !== false && !GREETING_ONLY_REGEX.test(normalized);

    if (shouldSearchTavily) {
      tavilyResult = await runTavilyCldfAkSkill(userMessage, tavilyConfig);

      // REGRA ANTI-ALUCINAÇÃO: se for consulta específica de projeto/emenda/votação
      // e o filtro anti-cruzamento retornar 0 resultados válidos, NUNCA inventar!
      if (tavilyResult.noVerifiedRecord) {
        return NextResponse.json({
          success: true,
          mode: 'no_verified_record',
          answer:
            `Consultei agora os registros públicos oficiais da CLDF e do DF, mas não localizei um documento específico verificado com autoria confirmada de André Kubitschek sobre esse ponto exato.\n\nPara não te passar nenhuma informação imprecisa, prefiro que a nossa equipe legislativa confirme os detalhes atualizados direto com você pelo WhatsApp oficial do gabinete.`,
          sources: [],
          whatsappUrl,
          showWhatsappCta: true
        });
      }
    }

    // 6) Montagem do System Prompt ancorado (Base Fixa + Resultado Filtrado do Tavily)
    const fixedKnowledge = `=== BASE DE CONHECIMENTO FIXA (FATOS OFICIAIS — NUNCA ERRAR) ===
RESUMO OFICIAL DO MANDATO:
${config.knowledge_base_fixed.ak_summary}

FATOS QUE VOCÊ NUNCA PODE ERRAR:
${config.knowledge_base_fixed.never_get_wrong_facts}

PAPEL DA CLDF VS. GDF:
${config.knowledge_base_fixed.cldf_explanation}

WHATSAPP OFICIAL DO GABINETE:
${whatsappUrl}`;

    const fullSystemPrompt = `${config.agent_config.system_prompt}

${fixedKnowledge}

${tavilyResult?.contextBlock ? tavilyResult.contextBlock : '=== BUSCA OFICIAL ===\nNenhum resultado adicional retornado para esta consulta. Responda apenas com base nos fatos fixos acima, sem inventar números de projetos ou emendas.'}

INSTRUÇÃO ADICIONAL DE ROTEAMENTO:
- Se a pergunta for claramente fora do escopo (outro assunto sem relação com André Kubitschek, CLDF ou DF, ou foco exclusivo em outro deputado distrital), responda iniciando exatamente com a tag [FORA_DO_ESCOPO].
- Não repita URLs cruas longas no meio do parágrafo se forem muitas; você pode mencioná-las de forma limpa ao final, pois o portal também exibirá os links oficiais clicáveis logo abaixo da resposta.`;

    const historyText =
      Array.isArray(parsed.data.history) && parsed.data.history.length > 0
        ? `Histórico recente da conversa:\n${parsed.data.history
            .map((h) => `${h.role === 'user' ? 'Cidadão' : 'Assistente'}: ${h.content}`)
            .join('\n')}\n\n`
        : '';

    const userPrompt = `${historyText}Pergunta atual do cidadão: ${userMessage}`;

    const gemini = await callGemini({
      systemPrompt: fullSystemPrompt,
      userPrompt,
      temperature: config.agent_config.temperature
    });

    const sources = (tavilyResult?.passed || [])
      .filter((item) => item.url)
      .slice(0, 5)
      .map((item) => ({
        title: item.title,
        url: item.url
      }));

    if (gemini?.text) {
      if (gemini.text.includes('[FORA_DO_ESCOPO]')) {
        return NextResponse.json({
          success: true,
          mode: 'guardrail_out_of_scope',
          outOfScope: true,
          answer: config.agent_config.out_of_scope_response,
          sources: [],
          whatsappUrl,
          showWhatsappCta: false
        });
      }

      return NextResponse.json({
        success: true,
        mode: sources.length > 0 ? 'grounded_tavily' : 'grounded_fixed',
        answer: gemini.text,
        sources,
        whatsappUrl,
        showWhatsappCta: gemini.text.includes('wa.me')
      });
    }

    // Fallback seguro baseado estritamente na base fixa (caso Gemini falhe)
    return NextResponse.json({
      success: true,
      mode: 'fallback_fixed',
      answer: `${config.knowledge_base_fixed.ak_summary}\n\n${config.knowledge_base_fixed.cldf_explanation}\n\nSe quiser aprofundar alguma demanda da sua cidade, fale direto com a equipe pelo WhatsApp oficial.`,
      sources,
      whatsappUrl,
      showWhatsappCta: true
    });
  } catch (error) {
    console.error('[POST /api/portal/chat] erro:', error);
    return NextResponse.json(
      { error: 'Não foi possível processar sua pergunta agora. Tente novamente em instantes.' },
      { status: 500 }
    );
  }
}
