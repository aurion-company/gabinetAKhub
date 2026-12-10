/**
 * Registro Oficial de Fontes Monitoradas — Ecossistema CLDF & Distrito Federal
 * Categorizado em 7 grupos: Canais Oficiais CLDF, Grandes Portais DF,
 * Bastidores/Blogs, TVs Locais, Rádios de Brasília, Hiperlocais (RAs) e Órgãos GDF/Justiça.
 */

export const DF_SOURCE_GROUPS = [
  {
    id: 'OFICIAL_CLDF',
    label: 'Canais Oficiais da CLDF',
    sources: [
      { id: 'cldf-portal', name: 'Portal Oficial CLDF', domain: 'cl.df.gov.br', url: 'https://www.cl.df.gov.br' },
      { id: 'agencia-cldf', name: 'Agência CLDF', domain: 'cl.df.gov.br', url: 'https://www.cl.df.gov.br/lista-de-noticias' },
      { id: 'dcl', name: 'Diário da Câmara (DCL)', domain: 'cl.df.gov.br', url: 'https://www.cl.df.gov.br/dcl' },
      { id: 'cldf-transparencia', name: 'Transparência CLDF', domain: 'cl.df.gov.br', url: 'https://www.cl.df.gov.br/web/portal-transparencia' },
      { id: 'cldf-dados', name: 'Dados Abertos CLDF (PLE)', domain: 'dados.cl.df.gov.br', url: 'https://dados.cl.df.gov.br' },
      { id: 'tv-camara-df', name: 'TV Câmara Distrital (9.3)', domain: 'youtube.com/@TVCamaraDistrital' },
      { id: 'radio-cldf', name: 'Rádio Legislativa CLDF', domain: 'cl.df.gov.br' }
    ]
  },
  {
    id: 'IMPRENSA_DF',
    label: 'Grandes Portais e Jornais do DF',
    sources: [
      { id: 'metropoles', name: 'Metrópoles', domain: 'metropoles.com', url: 'https://www.metropoles.com/distrito-federal' },
      { id: 'correio', name: 'Correio Braziliense', domain: 'correiobraziliense.com.br', url: 'https://www.correiobraziliense.com.br' },
      { id: 'jbr', name: 'Jornal de Brasília', domain: 'jornaldebrasilia.com.br', url: 'https://jornaldebrasilia.com.br' },
      { id: 'g1-df', name: 'G1 DF', domain: 'g1.globo.com', url: 'https://g1.globo.com/df/distrito-federal' },
      { id: 'r7-df', name: 'R7 DF', domain: 'noticias.r7.com', url: 'https://noticias.r7.com/brasilia' },
      { id: 'gps-brasilia', name: 'GPS Brasília', domain: 'gpsbrasilia.com.br', url: 'https://gpsbrasilia.com.br' }
    ]
  },
  {
    id: 'BASTIDORES_DF',
    label: 'Colunas, Blogs e Bastidores DF',
    sources: [
      { id: 'grande-angular', name: 'Grande Angular (Metrópoles)', domain: 'metropoles.com' },
      { id: 'cb-poder', name: 'Eixo Capital / CB.Poder', domain: 'correiobraziliense.com.br' },
      { id: 'politica-df', name: 'Política-DF', domain: 'politicadf.com.br', url: 'https://politicadf.com.br' },
      { id: 'radar-df', name: 'Radar DF', domain: 'radardf.com.br', url: 'https://radardf.com.br' },
      { id: 'brasilia-agora', name: 'Brasília Agora', domain: 'brasiliaagora.com.br', url: 'https://brasiliaagora.com.br' },
      { id: 'blog-amarildo', name: 'Blog do Amarildo', domain: 'blogdoamarildo.com.br', url: 'https://blogdoamarildo.com.br' },
      { id: 'donny-silva', name: 'Donny Silva', domain: 'donnysilva.com.br', url: 'https://donnysilva.com.br' },
      { id: 'diario-poder', name: 'Diário do Poder', domain: 'diariodopoder.com.br', url: 'https://diariodopoder.com.br' },
      { id: 'poder360', name: 'Poder360', domain: 'poder360.com.br', url: 'https://www.poder360.com.br' },
      { id: 'congresso-em-foco', name: 'Congresso em Foco', domain: 'congressoemfoco.uol.com.br', url: 'https://www.congressoemfoco.uol.com.br' }
    ]
  },
  {
    id: 'HIPERLOCAL_RA',
    label: 'Portais Hiperlocais (RAs)',
    sources: [
      { id: 'df-aguas-claras', name: 'DF Águas Claras', domain: 'dfaguasclaras.com.br', url: 'https://dfaguasclaras.com.br' },
      { id: 'taguacei', name: 'TaguaCei', domain: 'taguacei.com.br', url: 'https://taguacei.com.br' },
      { id: 'jornal-guara', name: 'Jornal do Guará', domain: 'jornaldoguara.com.br', url: 'https://jornaldoguara.com.br' }
    ]
  },
  {
    id: 'OFICIAL_GDF_JUSTICA',
    label: 'Canais Oficiais GDF & Controle',
    sources: [
      { id: 'agencia-brasilia', name: 'Agência Brasília', domain: 'agenciabrasilia.df.gov.br', url: 'https://www.agenciabrasilia.df.gov.br' },
      { id: 'dodf', name: 'Diário Oficial (DODF)', domain: 'dodf.df.gov.br', url: 'https://www.dodf.df.gov.br' },
      { id: 'sinj-df', name: 'SINJ-DF (Legislação)', domain: 'sinj.df.gov.br', url: 'https://www.sinj.df.gov.br' },
      { id: 'mpdft', name: 'MPDFT', domain: 'mpdft.mp.br', url: 'https://www.mpdft.mp.br' },
      { id: 'tcdf', name: 'TCDF', domain: 'tc.df.gov.br', url: 'https://www.tc.df.gov.br' },
      { id: 'tjdft', name: 'TJDFT', domain: 'tjdft.jus.br', url: 'https://www.tjdft.jus.br' }
    ]
  },
  {
    id: 'TV_RADIO_DF',
    label: 'TVs e Rádios de Brasília',
    sources: [
      { id: 'tv-globo-df', name: 'TV Globo Brasília (Bom Dia DF / DF1 / DF2)', domain: 'g1.globo.com' },
      { id: 'record-df', name: 'Record Brasília (DF no Ar / Balanço Geral)', domain: 'noticias.r7.com' },
      { id: 'sbt-df', name: 'SBT Brasília', domain: 'sbt.com.br' },
      { id: 'band-df', name: 'Band Brasília & BandNews 90.5 FM', domain: 'band.uol.com.br' },
      { id: 'tv-brasilia', name: 'TV Brasília (DF Alerta / CB.Poder)', domain: 'tvbrasilia.com.br' },
      { id: 'cbn-df', name: 'CBN Brasília (95.3 FM)', domain: 'cbn.globo.com' },
      { id: 'ebc-nacional', name: 'TV Brasil & Rádio Nacional EBC (96.1 FM)', domain: 'agenciabrasil.ebc.com.br' }
    ]
  }
];

/**
 * Endpoints WordPress REST v2 ativos e validados para busca direta em tempo real.
 */
export const DF_WORDPRESS_ENDPOINTS = [
  { source: 'GPS Brasília', baseUrl: 'https://gpsbrasilia.com.br' },
  { source: 'Política-DF', baseUrl: 'https://politicadf.com.br' },
  { source: 'Radar DF', baseUrl: 'https://radardf.com.br' },
  { source: 'Brasília Agora', baseUrl: 'https://brasiliaagora.com.br' },
  { source: 'Blog do Amarildo', baseUrl: 'https://blogdoamarildo.com.br' },
  { source: 'Donny Silva', baseUrl: 'https://donnysilva.com.br' },
  { source: 'DF Águas Claras', baseUrl: 'https://dfaguasclaras.com.br' },
  { source: 'Jornal do Guará', baseUrl: 'https://jornaldoguara.com.br' }
];

/**
 * Domínios prioritários do DF para buscas Web (Tavily & Google News).
 */
export const DF_SEARCH_DOMAINS = [
  'cl.df.gov.br',
  'dados.cl.df.gov.br',
  'gpsbrasilia.com.br',
  'metropoles.com',
  'correiobraziliense.com.br',
  'jornaldebrasilia.com.br',
  'g1.globo.com',
  'noticias.r7.com',
  'politicadf.com.br',
  'radardf.com.br',
  'brasiliaagora.com.br',
  'blogdoamarildo.com.br',
  'donnysilva.com.br',
  'diariodopoder.com.br',
  'poder360.com.br',
  'congressoemfoco.uol.com.br',
  'dfaguasclaras.com.br',
  'taguacei.com.br',
  'jornaldoguara.com.br',
  'agenciabrasilia.df.gov.br',
  'dodf.df.gov.br',
  'sinj.df.gov.br',
  'mpdft.mp.br',
  'tc.df.gov.br',
  'tjdft.jus.br'
];

const URL_TO_SOURCE_RULES = [
  { match: 'dados.cl.df.gov.br', label: 'Dados Abertos CLDF' },
  { match: 'cl.df.gov.br/dcl', label: 'DCL • CLDF' },
  { match: 'cl.df.gov.br/web/portal-transparencia', label: 'Transparência CLDF' },
  { match: 'cl.df.gov.br', label: 'Agência CLDF' },
  { match: 'gpsbrasilia.com.br', label: 'GPS Brasília' },
  { match: 'metropoles.com/colunas/grande-angular', label: 'Grande Angular • Metrópoles' },
  { match: 'metropoles.com', label: 'Metrópoles' },
  { match: 'correiobraziliense.com.br/eixo-capital', label: 'Eixo Capital • Correio' },
  { match: 'blogs.correiobraziliense.com.br/cbpoder', label: 'CB.Poder • Correio' },
  { match: 'correiobraziliense.com.br', label: 'Correio Braziliense' },
  { match: 'jornaldebrasilia.com.br', label: 'Jornal de Brasília' },
  { match: 'g1.globo.com', label: 'G1 DF' },
  { match: 'noticias.r7.com', label: 'R7 DF' },
  { match: 'politicadf.com.br', label: 'Política-DF' },
  { match: 'radardf.com.br', label: 'Radar DF' },
  { match: 'brasiliaagora.com.br', label: 'Brasília Agora' },
  { match: 'blogdoamarildo.com.br', label: 'Blog do Amarildo' },
  { match: 'donnysilva.com.br', label: 'Donny Silva' },
  { match: 'diariodopoder.com.br', label: 'Diário do Poder' },
  { match: 'poder360.com.br', label: 'Poder360' },
  { match: 'congressoemfoco.uol.com.br', label: 'Congresso em Foco' },
  { match: 'dfaguasclaras.com.br', label: 'DF Águas Claras' },
  { match: 'taguacei.com.br', label: 'TaguaCei' },
  { match: 'jornaldoguara.com.br', label: 'Jornal do Guará' },
  { match: 'agenciabrasilia.df.gov.br', label: 'Agência Brasília' },
  { match: 'dodf.df.gov.br', label: 'DODF' },
  { match: 'sinj.df.gov.br', label: 'SINJ-DF' },
  { match: 'mpdft.mp.br', label: 'MPDFT' },
  { match: 'tc.df.gov.br', label: 'TCDF' },
  { match: 'tjdft.jus.br', label: 'TJDFT' }
];

/**
 * Identifica o nome institucional limpo do veículo/órgão a partir da URL.
 */
export function identifyDfSource(rawUrl = '', fallback = 'Imprensa DF') {
  const lower = String(rawUrl).toLowerCase();
  for (const rule of URL_TO_SOURCE_RULES) {
    if (lower.includes(rule.match)) {
      return rule.label;
    }
  }
  return fallback || 'Imprensa DF';
}
