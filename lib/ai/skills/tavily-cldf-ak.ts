export interface TavilyCldfAkConfig {
  enabled?: boolean;
  strict_anti_cross_attribution?: boolean;
  max_results?: number;
  include_domains?: string[];
  exclude_domains?: string[];
}

export interface TavilyFilteredItem {
  title: string;
  url: string;
  content: string;
  snippet: string;
  score?: number;
  matchedEntity: boolean;
  reason?: string;
}

export interface TavilyCldfAkResult {
  queryBuilt: string;
  isParliamentaryQuery: boolean;
  strictMode: boolean;
  totalRaw: number;
  passed: TavilyFilteredItem[];
  discarded: TavilyFilteredItem[];
  noVerifiedRecord: boolean;
  contextBlock: string;
  error?: string;
}

function normalizeText(value: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Identifica se a pergunta trata de atuação parlamentar específica
 * (PLs, emendas, requerimentos, obras, votações, projetos, autoria).
 */
export function isParliamentaryActionQuery(question: string): boolean {
  const n = normalizeText(question);
  return /\b(pl\b|pls\b|projeto|projetos|lei|leis|emenda|emendas|requerimento|requerimentos|indicacao|indicacoes|votacao|votacoes|votou|obra|obras|autoria|coautoria|proposicao|proposicoes|comissao|comissoes|audiencia|cpi|oficio|oficios|verba|recurso|recursos)\b/i.test(
    n
  );
}

/**
 * Constrói a query ancorada obrigatoriamente na entidade "André Kubitschek" + contexto CLDF/DF.
 */
export function buildAnchoredTavilyQuery(userTopic: string): string {
  const cleanedTopic = String(userTopic || '')
    .replace(/["<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 220);

  return `"André Kubitschek" (CLDF OR "Câmara Legislativa" OR DF) ${cleanedTopic}`.trim();
}

/**
 * Skill isolada: tavily_cldf_ak_only
 * Executa busca avançada na Tavily API restrita aos domínios oficiais do DF/CLDF
 * e aplica trava anti-cruzamento no backend antes de enviar qualquer dado ao LLM.
 */
export async function runTavilyCldfAkSkill(
  userQuestion: string,
  skillConfig?: TavilyCldfAkConfig
): Promise<TavilyCldfAkResult> {
  const strictMode = skillConfig?.strict_anti_cross_attribution !== false;
  const maxResults = Math.min(10, Math.max(1, Number(skillConfig?.max_results) || 6));
  const includeDomains =
    Array.isArray(skillConfig?.include_domains) && skillConfig.include_domains.length > 0
      ? skillConfig.include_domains
      : [
          'cl.df.gov.br',
          'dados.cl.df.gov.br',
          'observatorio.homologa.cl.df.gov.br',
          'transparencia.df.gov.br',
          'agenciabrasilia.df.gov.br',
          'df.gov.br'
        ];
  const excludeDomains = Array.isArray(skillConfig?.exclude_domains)
    ? skillConfig.exclude_domains
    : ['wikipedia.org', 'facebook.com', 'tiktok.com'];

  const queryBuilt = buildAnchoredTavilyQuery(userQuestion);
  const parliamentary = isParliamentaryActionQuery(userQuestion);

  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) {
    return {
      queryBuilt,
      isParliamentaryQuery: parliamentary,
      strictMode,
      totalRaw: 0,
      passed: [],
      discarded: [],
      noVerifiedRecord: strictMode && parliamentary,
      contextBlock: '',
      error: 'TAVILY_API_KEY não configurada no ambiente.'
    };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 14000);

    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        api_key: apiKey,
        query: queryBuilt,
        search_depth: 'advanced',
        max_results: maxResults,
        include_raw_content: true,
        include_domains: includeDomains,
        exclude_domains: excludeDomains
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      return {
        queryBuilt,
        isParliamentaryQuery: parliamentary,
        strictMode,
        totalRaw: 0,
        passed: [],
        discarded: [],
        noVerifiedRecord: strictMode && parliamentary,
        contextBlock: '',
        error: `Tavily HTTP ${response.status}: ${errBody.slice(0, 180)}`
      };
    }

    const data = await response.json();
    const rawResults: Array<any> = Array.isArray(data?.results) ? data.results : [];

    const passed: TavilyFilteredItem[] = [];
    const discarded: TavilyFilteredItem[] = [];

    for (const item of rawResults) {
      const title = String(item?.title || 'Registro Oficial CLDF/DF').trim();
      const url = String(item?.url || '').trim();
      const content = String(item?.content || '').trim();
      const rawContent = String(item?.raw_content || '').trim();
      const combinedNormalized = normalizeText(`${title} ${content} ${rawContent}`);

      const hasExplicitAk = combinedNormalized.includes('andre kubitschek');
      const snippet = (content || rawContent).replace(/\s+/g, ' ').trim().slice(0, 900);

      const entry: TavilyFilteredItem = {
        title,
        url,
        content: content.slice(0, 1200),
        snippet,
        score: typeof item?.score === 'number' ? item.score : undefined,
        matchedEntity: hasExplicitAk
      };

      // Filtro anti-cruzamento obrigatório no backend quando modo estrito está ativo
      if (strictMode && !hasExplicitAk) {
        discarded.push({
          ...entry,
          reason: 'Descartado pelo filtro anti-cruzamento: não contém menção explícita a "André Kubitschek".'
        });
      } else {
        passed.push({
          ...entry,
          reason: hasExplicitAk
            ? 'Aprovado: menção explícita a "André Kubitschek" em domínio oficial.'
            : 'Aprovado em modo flexível (estrito desativado).'
        });
      }
    }

    const noVerifiedRecord = strictMode && parliamentary && passed.length === 0;

    let contextBlock = '';
    if (passed.length > 0) {
      const formattedItems = passed
        .map(
          (r, i) =>
            `[FONTE ${i + 1}] ${r.title}\nURL: ${r.url}\nTrecho oficial: ${r.snippet}`
        )
        .join('\n\n');

      contextBlock = `=== RESULTADOS OFICIAIS FILTRADOS (SKILL tavily_cldf_ak_only) ===
REGRA ANTI-CRUZAMENTO OBRIGATÓRIA:
- Se alguma matéria da CLDF abaixo citar múltiplos parlamentares, extraia EXCLUSIVAMENTE fatos, projetos, emendas ou falas de autoria/coautoria de ANDRÉ KUBITSCHEK.
- NUNCA atribua a André Kubitschek projetos de lei, requerimentos ou ações de outros deputados distritais mencionados na mesma página.
- Cite sempre as URLs oficiais relevantes ao final da resposta.

${formattedItems}`;
    }

    return {
      queryBuilt,
      isParliamentaryQuery: parliamentary,
      strictMode,
      totalRaw: rawResults.length,
      passed,
      discarded,
      noVerifiedRecord,
      contextBlock
    };
  } catch (err: any) {
    return {
      queryBuilt,
      isParliamentaryQuery: parliamentary,
      strictMode,
      totalRaw: 0,
      passed: [],
      discarded: [],
      noVerifiedRecord: strictMode && parliamentary,
      contextBlock: '',
      error: err?.name === 'AbortError' ? 'Tempo limite excedido ao consultar a Tavily API.' : String(err?.message || err)
    };
  }
}
