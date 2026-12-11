import fs from 'fs';
import path from 'path';

const CACHE_FILE_PATH = path.join(process.cwd(), '.cache', 'ai-portal-config.json');

export function sanitizeWhatsappPhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  return digits || '5561999531555';
}

export function buildWhatsappUrl(phone) {
  return `https://wa.me/${sanitizeWhatsappPhone(phone)}`;
}

export const DEFAULT_AI_PORTAL_CONFIG = {
  agent_config: {
    system_prompt: `Você é o Assistente de IA Oficial do Portal do Cidadão do mandato do Deputado Distrital André Kubitschek (Câmara Legislativa do Distrito Federal — CLDF).

TOM DE VOZ & PERSONALIDADE:
- Descontraído, próximo, respeitoso, claro e direto — fale como um bom assessor parlamentar de Brasília conversando com um morador do DF.
- Use português do Brasil natural, objetivo (2 a 4 parágrafos curtos ou tópicos fáceis de ler no celular).

REGRAS INVIOLÁVEIS DE ESCOPO E VERACIDADE:
1. Escopo fechado exclusivamente no mandato de André Kubitschek, atuação na CLDF e serviços/políticas públicas do Distrito Federal.
2. NUNCA erre os fatos fixos (especialmente: André Kubitschek é BISNETO de Juscelino Kubitschek — jamais chame de neto).
3. NUNCA atribua a André Kubitschek projetos de lei, emendas, requerimentos ou falas de outros deputados distritais.
4. NUNCA invente números de PLs, valores de emendas ou datas. Se não houver registro público verificado na busca oficial consultada agora, diga isso com transparência e ofereça o WhatsApp oficial do gabinete.
5. Quando houver resultados oficiais retornados pela busca da CLDF/GDF, cite as fontes oficiais ao final.
6. Privacidade (LGPD): nunca mencione nem peça dados sensíveis como CPF, senha ou dados privados de terceiros.`,
    temperature: 0.3,
    out_of_scope_response:
      'Oi! Eu sou o assistente oficial do mandato do Deputado Distrital André Kubitschek na CLDF, então meu foco por aqui é ajudar com informações sobre o trabalho dele, projetos na Câmara Legislativa, emendas e assuntos do Distrito Federal. 😊\n\nSe quiser, pode me perguntar sobre emendas para a sua cidade, projetos de lei, emprego, juventude, saúde ou como funciona a CLDF!'
  },
  knowledge_base_fixed: {
    ak_summary:
      'André Kubitschek é Deputado Distrital na Câmara Legislativa do Distrito Federal (CLDF) e bisneto de Juscelino Kubitschek (JK). Seu mandato atua nas 35 Regiões Administrativas do DF com foco em geração de emprego e renda, juventude e capacitação profissional, saúde pública, educação, modernização tecnológica do GDF, segurança e mobilidade urbana, além de destinação transparente de emendas parlamentares por Região Administrativa.',
    never_get_wrong_facts: [
      'André Kubitschek é Deputado Distrital na Câmara Legislativa do Distrito Federal (CLDF).',
      'André Kubitschek é BISNETO de Juscelino Kubitschek (JK) — NUNCA chamá-lo de neto.',
      'Áreas prioritárias de atuação: emprego e renda, juventude e capacitação, saúde, educação, tecnologia e modernização do GDF, segurança e mobilidade, e emendas por Região Administrativa (RA) do DF.',
      'A CLDF (Poder Legislativo) legisla, fiscaliza o Executivo, cobra órgãos via ofício e indica emendas parlamentares; quem executa obras e serviços públicos diretamente é o GDF (Poder Executivo).'
    ].join('\n'),
    cldf_explanation:
      'A Câmara Legislativa do Distrito Federal (CLDF) é o Poder Legislativo do DF — funciona como assembleia estadual e câmara municipal ao mesmo tempo. Os 24 deputados distritais elaboram e votam leis distritais, fiscalizam o Governo do Distrito Federal (GDF), aprovam o orçamento e indicam emendas parlamentares para as Regiões Administrativas. Já a execução direta de obras, asfalto, hospitais, escolas e transporte público é responsabilidade do GDF (Poder Executivo).'
  },
  routing_and_guardrails: {
    whatsapp_phone: '5561999531555',
    whatsapp_url: 'https://wa.me/5561999531555',
    hostility_response:
      'Entendo sua insatisfação e respeito totalmente o seu direito de cobrar e opinar — a fiscalização do cidadão é fundamental na democracia. Não estou aqui para discutir, mas para ouvir e encaminhar sua demanda.\n\nSe quiser registrar sua crítica ou relatar um problema específico da sua região diretamente para a equipe do gabinete, fale com a gente no WhatsApp oficial: {{whatsapp_url}}',
    contact_deputy_response:
      'Que legal falar com você! Para conversar diretamente com a equipe do Deputado Distrital André Kubitschek, enviar uma sugestão, convite ou acompanhar uma demanda da sua cidade, é só chamar no nosso WhatsApp oficial:\n\n{{whatsapp_url}}',
    job_or_donation_response:
      'Sinto muito pela situação e entendo o quanto isso é importante. Por determinação legal e ética parlamentar, um gabinete na CLDF não pode intermediar vagas individuais de emprego, fazer doações financeiras ou distribuir cestas básicas diretamente.\n\nO papel do mandato de André Kubitschek é criar leis de incentivo ao emprego, capacitação profissional e fiscalizar os programas sociais do GDF. Se quiser receber orientações sobre programas públicos oficiais de qualificação e assistência no DF, nossa equipe pode te orientar pelo WhatsApp oficial: {{whatsapp_url}}',
    whatsapp_handoff_keywords: [
      'falar com andré',
      'falar com andre',
      'falar com o deputado',
      'falar com deputado',
      'falar com a equipe',
      'falar com gabinete',
      'whatsapp',
      'zap',
      'atendente',
      'contato do gabinete',
      'telefone do gabinete'
    ]
  },
  skills: {
    tavily_cldf_ak_only: {
      enabled: true,
      strict_anti_cross_attribution: true,
      max_results: 6,
      include_domains: [
        'cl.df.gov.br',
        'dados.cl.df.gov.br',
        'observatorio.homologa.cl.df.gov.br',
        'transparencia.df.gov.br',
        'agenciabrasilia.df.gov.br',
        'df.gov.br'
      ],
      exclude_domains: ['wikipedia.org', 'facebook.com', 'tiktok.com']
    }
  },
  ui_suggestions: [
    {
      id: 'emprego-renda',
      title: 'Emprego & Renda',
      prompt: 'Como André Kubitschek atua para gerar emprego, renda e apoiar empreendedores no DF?',
      icon: 'Briefcase',
      active: true,
      order: 1
    },
    {
      id: 'juventude-capacitacao',
      title: 'Juventude & Capacitação',
      prompt: 'Quais são as ações e projetos de André Kubitschek para a juventude e capacitação no DF?',
      icon: 'Sparkles',
      active: true,
      order: 2
    },
    {
      id: 'saude-df',
      title: 'Saúde no DF',
      prompt: 'Qual a atuação e quais emendas de André Kubitschek fortalecem a saúde pública nas RAs do DF?',
      icon: 'HeartPulse',
      active: true,
      order: 3
    },
    {
      id: 'emendas-cidade',
      title: 'Emendas por Cidade',
      prompt: 'Como funcionam as emendas parlamentares de André Kubitschek para as Regiões Administrativas do DF?',
      icon: 'MapPin',
      active: true,
      order: 4
    },
    {
      id: 'projetos-cldf',
      title: 'Projetos na CLDF',
      prompt: 'Quais projetos de lei e proposições André Kubitschek apresentou na CLDF?',
      icon: 'Scale',
      active: true,
      order: 5
    },
    {
      id: 'tecnologia-gdf',
      title: 'Tecnologia & GDF',
      prompt: 'O que André Kubitschek propõe para modernização tecnológica e desburocratização no GDF?',
      icon: 'Cpu',
      active: true,
      order: 6
    },
    {
      id: 'educacao-futuro',
      title: 'Educação & Futuro',
      prompt: 'Quais são as iniciativas de André Kubitschek para a educação pública e qualificação no DF?',
      icon: 'GraduationCap',
      active: true,
      order: 7
    },
    {
      id: 'seguranca-mobilidade',
      title: 'Segurança & Mobilidade',
      prompt: 'Como André Kubitschek atua em segurança urbana, iluminação e mobilidade no Distrito Federal?',
      icon: 'ShieldCheck',
      active: true,
      order: 8
    },
    {
      id: 'transparencia-contas',
      title: 'Transparência & Contas',
      prompt: 'Como funciona a prestação de contas e o papel da CLDF versus o GDF no mandato de André Kubitschek?',
      icon: 'FileCheck2',
      active: true,
      order: 9
    }
  ]
};

function mergeConfigWithDefaults(rawConfig) {
  const src = rawConfig && typeof rawConfig === 'object' ? rawConfig : {};
  const def = DEFAULT_AI_PORTAL_CONFIG;

  const phone = sanitizeWhatsappPhone(
    src?.routing_and_guardrails?.whatsapp_phone ?? def.routing_and_guardrails.whatsapp_phone
  );

  const rawSuggestions = Array.isArray(src.ui_suggestions) && src.ui_suggestions.length > 0
    ? src.ui_suggestions
    : def.ui_suggestions;

  const normalizedSuggestions = rawSuggestions
    .map((item, idx) => ({
      id: String(item?.id || `card-${idx + 1}`),
      title: String(item?.title || `Sugestão ${idx + 1}`).trim(),
      prompt: String(item?.prompt || item?.title || '').trim(),
      icon: String(item?.icon || 'Sparkles').trim(),
      active: item?.active !== false,
      order: Number.isFinite(Number(item?.order)) ? Number(item.order) : idx + 1
    }))
    .sort((a, b) => a.order - b.order);

  const rawTavily = src?.skills?.tavily_cldf_ak_only || {};
  const defTavily = def.skills.tavily_cldf_ak_only;

  const tempNum = Number(src?.agent_config?.temperature);
  const clampedTemp = Number.isFinite(tempNum) ? Math.min(1, Math.max(0, tempNum)) : def.agent_config.temperature;

  const maxResNum = Number(rawTavily.max_results);
  const clampedMaxResults = Number.isFinite(maxResNum)
    ? Math.min(10, Math.max(1, Math.round(maxResNum)))
    : defTavily.max_results;

  return {
    agent_config: {
      system_prompt: String(src?.agent_config?.system_prompt ?? def.agent_config.system_prompt),
      temperature: clampedTemp,
      out_of_scope_response: String(
        src?.agent_config?.out_of_scope_response ?? def.agent_config.out_of_scope_response
      )
    },
    knowledge_base_fixed: {
      ak_summary: String(src?.knowledge_base_fixed?.ak_summary ?? def.knowledge_base_fixed.ak_summary),
      never_get_wrong_facts: String(
        src?.knowledge_base_fixed?.never_get_wrong_facts ?? def.knowledge_base_fixed.never_get_wrong_facts
      ),
      cldf_explanation: String(
        src?.knowledge_base_fixed?.cldf_explanation ?? def.knowledge_base_fixed.cldf_explanation
      )
    },
    routing_and_guardrails: {
      whatsapp_phone: phone,
      whatsapp_url: buildWhatsappUrl(phone),
      hostility_response: String(
        src?.routing_and_guardrails?.hostility_response ?? def.routing_and_guardrails.hostility_response
      ),
      contact_deputy_response: String(
        src?.routing_and_guardrails?.contact_deputy_response ?? def.routing_and_guardrails.contact_deputy_response
      ),
      job_or_donation_response: String(
        src?.routing_and_guardrails?.job_or_donation_response ?? def.routing_and_guardrails.job_or_donation_response
      ),
      whatsapp_handoff_keywords: Array.isArray(src?.routing_and_guardrails?.whatsapp_handoff_keywords)
        ? src.routing_and_guardrails.whatsapp_handoff_keywords
            .map((k) => String(k || '').trim())
            .filter(Boolean)
        : def.routing_and_guardrails.whatsapp_handoff_keywords
    },
    skills: {
      tavily_cldf_ak_only: {
        enabled: rawTavily.enabled !== false,
        strict_anti_cross_attribution: rawTavily.strict_anti_cross_attribution !== false,
        max_results: clampedMaxResults,
        include_domains: Array.isArray(rawTavily.include_domains)
          ? rawTavily.include_domains.map((d) => String(d || '').trim().toLowerCase()).filter(Boolean)
          : defTavily.include_domains,
        exclude_domains: Array.isArray(rawTavily.exclude_domains)
          ? rawTavily.exclude_domains.map((d) => String(d || '').trim().toLowerCase()).filter(Boolean)
          : defTavily.exclude_domains
      }
    },
    ui_suggestions: normalizedSuggestions
  };
}

function readDiskCache() {
  try {
    if (!fs.existsSync(CACHE_FILE_PATH)) return null;
    const raw = fs.readFileSync(CACHE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      id: 'default',
      active: parsed.active !== false,
      config: mergeConfigWithDefaults(parsed.config),
      updatedBy: parsed.updatedBy || null,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      storageSource: 'local'
    };
  } catch {
    return null;
  }
}

function writeDiskCache(record) {
  try {
    const dir = path.dirname(CACHE_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CACHE_FILE_PATH, JSON.stringify(record, null, 2), 'utf8');
  } catch (err) {
    console.warn('[ai-portal-config-store] Falha ao gravar cache local:', err?.message);
  }
}

export function invalidateAiPortalConfigCache() {
  globalThis.__AK_AI_PORTAL_CONFIG_CACHE__ = null;
}

async function tryPrismaRead() {
  try {
    const mod = await import('@/lib/prisma');
    const prisma = mod.default;
    if (!prisma?.aiPortalConfig) {
      return { error: 'prisma.aiPortalConfig undefined' };
    }

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('PRISMA_TIMEOUT')), 5000)
    );

    const existing = await Promise.race([
      prisma.aiPortalConfig.findUnique({ where: { id: 'default' } }),
      timeoutPromise
    ]);

    if (existing) {
      return {
        record: {
          id: existing.id,
          active: existing.active !== false,
          config: mergeConfigWithDefaults(existing.config),
          updatedBy: existing.updatedBy || null,
          updatedAt: existing.updatedAt ? new Date(existing.updatedAt).toISOString() : new Date().toISOString(),
          storageSource: 'prisma'
        }
      };
    }

    // Seed automático no banco se ainda não existir
    const created = await Promise.race([
      prisma.aiPortalConfig.create({
        data: {
          id: 'default',
          active: true,
          config: DEFAULT_AI_PORTAL_CONFIG,
          updatedBy: 'system-seed'
        }
      }),
      timeoutPromise
    ]);

    return {
      record: {
        id: created.id,
        active: created.active !== false,
        config: mergeConfigWithDefaults(created.config),
        updatedBy: created.updatedBy || 'system-seed',
        updatedAt: created.updatedAt ? new Date(created.updatedAt).toISOString() : new Date().toISOString(),
        storageSource: 'prisma'
      }
    };
  } catch (err) {
    return { error: String(err?.message || err).slice(0, 220) };
  }
}

async function tryPrismaWrite(active, config, updatedBy) {
  try {
    const mod = await import('@/lib/prisma');
    const prisma = mod.default;
    if (!prisma?.aiPortalConfig) return null;

    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('PRISMA_TIMEOUT')), 2500)
    );

    const saved = await Promise.race([
      prisma.aiPortalConfig.upsert({
        where: { id: 'default' },
        update: { active, config, updatedBy: updatedBy || null },
        create: { id: 'default', active, config, updatedBy: updatedBy || null }
      }),
      timeoutPromise
    ]);

    return {
      id: saved.id,
      active: saved.active !== false,
      config: mergeConfigWithDefaults(saved.config),
      updatedBy: saved.updatedBy || null,
      updatedAt: saved.updatedAt ? new Date(saved.updatedAt).toISOString() : new Date().toISOString(),
      storageSource: 'prisma'
    };
  } catch {
    return null;
  }
}

export async function getAiPortalConfig({ bypassCache = false } = {}) {
  if (!bypassCache && globalThis.__AK_AI_PORTAL_CONFIG_CACHE__) {
    return globalThis.__AK_AI_PORTAL_CONFIG_CACHE__;
  }

  const prismaAttempt = await tryPrismaRead();
  if (prismaAttempt?.record) {
    globalThis.__AK_AI_PORTAL_CONFIG_CACHE__ = prismaAttempt.record;
    writeDiskCache(prismaAttempt.record);
    return prismaAttempt.record;
  }

  const fromDisk = readDiskCache();
  if (fromDisk) {
    if (prismaAttempt?.error) fromDisk.prismaError = prismaAttempt.error;
    globalThis.__AK_AI_PORTAL_CONFIG_CACHE__ = fromDisk;
    return fromDisk;
  }

  const seeded = {
    id: 'default',
    active: true,
    config: mergeConfigWithDefaults(DEFAULT_AI_PORTAL_CONFIG),
    updatedBy: 'system-seed',
    updatedAt: new Date().toISOString(),
    storageSource: 'local',
    ...(prismaAttempt?.error ? { prismaError: prismaAttempt.error } : {})
  };
  writeDiskCache(seeded);
  globalThis.__AK_AI_PORTAL_CONFIG_CACHE__ = seeded;
  return seeded;
}

export async function saveAiPortalConfig({ active, config }, updatedBy = null) {
  const normalizedActive = active !== false;
  const normalizedConfig = mergeConfigWithDefaults(config);

  const fromPrisma = await tryPrismaWrite(normalizedActive, normalizedConfig, updatedBy);
  const finalRecord = fromPrisma || {
    id: 'default',
    active: normalizedActive,
    config: normalizedConfig,
    updatedBy: updatedBy || null,
    updatedAt: new Date().toISOString(),
    storageSource: 'local'
  };

  writeDiskCache(finalRecord);
  invalidateAiPortalConfigCache();
  globalThis.__AK_AI_PORTAL_CONFIG_CACHE__ = finalRecord;
  return finalRecord;
}

export async function resetAiPortalConfig(updatedBy = null) {
  return saveAiPortalConfig(
    { active: true, config: DEFAULT_AI_PORTAL_CONFIG },
    updatedBy || 'reset-default'
  );
}

/**
 * Retorna APENAS o subconjunto público seguro para o Portal do Cidadão.
 * NUNCA expõe system_prompt, guardrails internos ou chaves de API.
 */
export async function getPublicAiPortalConfig() {
  const record = await getAiPortalConfig();
  const activeSuggestions = (record.config.ui_suggestions || [])
    .filter((card) => card.active !== false)
    .sort((a, b) => a.order - b.order)
    .map(({ id, title, prompt, icon, order }) => ({ id, title, prompt, icon, order }));

  return {
    active: record.active !== false,
    ui_suggestions: activeSuggestions,
    whatsapp_url: record.config.routing_and_guardrails.whatsapp_url
  };
}
