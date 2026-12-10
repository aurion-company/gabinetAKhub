/**
 * Repositório Público Estruturado e Resiliente — Mandato Vivo (André Kubitschek — CLDF / DF)
 * IMPORTANTE (LGPD): Este módulo contém EXCLUSIVAMENTE dados públicos institucionais do DF e CLDF.
 * NUNCA armazena nem expõe CPFs, telefones, e-mails, dados de eleitores ou métricas internas do CRM.
 */

export const DF_REGIOES_ADMINISTRATIVAS = [
  { id: 'plano-piloto', code: 'RA-I', name: 'Plano Piloto', zone: 'Central' },
  { id: 'gama', code: 'RA-II', name: 'Gama', zone: 'Sul' },
  { id: 'taguatinga', code: 'RA-III', name: 'Taguatinga', zone: 'Oeste' },
  { id: 'brazlandia', code: 'RA-IV', name: 'Brazlândia', zone: 'Oeste' },
  { id: 'sobradinho', code: 'RA-V', name: 'Sobradinho', zone: 'Norte' },
  { id: 'planaltina', code: 'RA-VI', name: 'Planaltina', zone: 'Norte' },
  { id: 'paranoa', code: 'RA-VII', name: 'Paranoá', zone: 'Leste' },
  { id: 'nucleo-bandeirante', code: 'RA-VIII', name: 'Núcleo Bandeirante', zone: 'Central' },
  { id: 'ceilandia', code: 'RA-IX', name: 'Ceilândia', zone: 'Oeste' },
  { id: 'guara', code: 'RA-X', name: 'Guará', zone: 'Central' },
  { id: 'cruzeiro', code: 'RA-XI', name: 'Cruzeiro', zone: 'Central' },
  { id: 'samambaia', code: 'RA-XII', name: 'Samambaia', zone: 'Oeste' },
  { id: 'santa-maria', code: 'RA-XIII', name: 'Santa Maria', zone: 'Sul' },
  { id: 'sao-sebastiao', code: 'RA-XIV', name: 'São Sebastião', zone: 'Leste' },
  { id: 'recanto-das-emas', code: 'RA-XV', name: 'Recanto das Emas', zone: 'Sul' },
  { id: 'lago-sul', code: 'RA-XVI', name: 'Lago Sul', zone: 'Central' },
  { id: 'riacho-fundo', code: 'RA-XVII', name: 'Riacho Fundo', zone: 'Sul' },
  { id: 'lago-norte', code: 'RA-XVIII', name: 'Lago Norte', zone: 'Norte' },
  { id: 'candangolandia', code: 'RA-XIX', name: 'Candangolândia', zone: 'Central' },
  { id: 'aguas-claras', code: 'RA-XX', name: 'Águas Claras', zone: 'Oeste' },
  { id: 'riacho-fundo-ii', code: 'RA-XXI', name: 'Riacho Fundo II', zone: 'Sul' },
  { id: 'sudoeste-octogonal', code: 'RA-XXII', name: 'Sudoeste/Octogonal', zone: 'Central' },
  { id: 'varjao', code: 'RA-XXIII', name: 'Varjão', zone: 'Norte' },
  { id: 'park-way', code: 'RA-XXIV', name: 'Park Way', zone: 'Central' },
  { id: 'scia-estrutural', code: 'RA-XXV', name: 'SCIA / Estrutural', zone: 'Central' },
  { id: 'sobradinho-ii', code: 'RA-XXVI', name: 'Sobradinho II', zone: 'Norte' },
  { id: 'jardim-botanico', code: 'RA-XXVII', name: 'Jardim Botânico', zone: 'Leste' },
  { id: 'itapoa', code: 'RA-XXVIII', name: 'Itapoã', zone: 'Leste' },
  { id: 'sia', code: 'RA-XXIX', name: 'SIA', zone: 'Central' },
  { id: 'vicente-pires', code: 'RA-XXX', name: 'Vicente Pires', zone: 'Oeste' },
  { id: 'fercal', code: 'RA-XXXI', name: 'Fercal', zone: 'Norte' },
  { id: 'sol-nascente-por-do-sol', code: 'RA-XXXII', name: 'Sol Nascente / Pôr do Sol', zone: 'Oeste' },
  { id: 'arniqueira', code: 'RA-XXXIII', name: 'Arniqueira', zone: 'Oeste' },
  { id: 'arapoanga', code: 'RA-XXXIV', name: 'Arapoanga', zone: 'Norte' },
  { id: 'agua-quente', code: 'RA-XXXV', name: 'Água Quente', zone: 'Sul' }
];

export const INITIAL_CANDIDATE_NEWS = [
  {
    id: 'news_ak_01',
    title: 'André Kubitschek defende ampliação de polos de capacitação tecnológica para jovens nas RAs do DF',
    summary: 'Proposta articula parceria entre ensino profissionalizante e empresas de tecnologia de Brasília para acelerar o primeiro emprego juvenil.',
    source: 'Correio Braziliense',
    url: 'https://www.correiobraziliense.com.br/cidades-df',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  },
  {
    id: 'news_ak_02',
    title: 'Mandato de André Kubitschek lança plataforma pública para fiscalização de emendas em tempo real',
    summary: 'Ferramenta aberta permite que moradores das 35 Regiões Administrativas acompanhem cada etapa da execução orçamentária junto ao GDF.',
    source: 'Metrópoles',
    url: 'https://www.metropoles.com/distrito-federal',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  },
  {
    id: 'news_ak_03',
    title: 'Comissão da CLDF debate projeto de André Kubitschek sobre modernização digital no atendimento das UPAs',
    summary: 'Texto prevê painel público de tempo médio de espera e estoque de medicamentos essenciais na rede pública de saúde do Distrito Federal.',
    source: 'Agência CLDF',
    url: 'https://www.cl.df.gov.br/ultimas-noticias',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  },
  {
    id: 'news_ak_04',
    title: 'Juventude e empreendedorismo: atuação de André Kubitschek impulsiona capacitação gratuita em Ceilândia e Taguatinga',
    summary: 'Iniciativas voltadas à economia criativa e qualificação prática já alcançaram milhares de estudantes e microempreendedores locais.',
    source: 'Jornal de Brasília',
    url: 'https://jornaldebrasilia.com.br/brasilia/',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  },
  {
    id: 'news_ak_05',
    title: 'Infraestrutura urbana e iluminação em LED são prioridades em requerimentos encaminhados ao GDF',
    summary: 'Ofícios protocolados pelo gabinete cobram cronograma de obras viárias e reforço na iluminação em pontos de ônibus de Samambaia e Planaltina.',
    source: 'Agência Brasília',
    url: 'https://www.agenciabrasilia.df.gov.br/',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 42).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  },
  {
    id: 'news_ak_06',
    title: 'Economia de cota parlamentar e transparência ativa marcam gestão de gabinete na Câmara Legislativa',
    summary: 'Relatório público detalha renúncia de gastos supérfluos e foco na destinação integral de recursos para saúde, educação e capacitação.',
    source: 'G1 DF',
    url: 'https://g1.globo.com/df/distrito-federal/',
    imageUrl: '/assets/ak/cldf-noite.jpg',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 54).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  },
  {
    id: 'news_ak_07',
    title: 'Polo Jovem Tech prevê formação gratuita em programação e inteligência artificial para estudantes das RAs',
    summary: 'Projeto articulado junto ao setor produtivo abre trilhas práticas de tecnologia para jovens da rede pública do DF.',
    source: 'GPS Brasília',
    url: 'https://gpsbrasilia.com.br/',
    imageUrl: '/assets/ak/brasilia-noite-bg.jpg',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 64).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  },
  {
    id: 'news_ak_08',
    title: 'Proposta de simplificação para MEIs na CLDF busca reduzir abertura de negócios no DF para até 24 horas',
    summary: 'Texto estabelece guichê digital único entre administração regional e órgãos de licenciamento para empreendedores locais.',
    source: 'Política-DF',
    url: 'https://politicadf.com.br/',
    imageUrl: '/assets/ak/fachada%20cldf.jpg',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  },
  {
    id: 'news_ak_09',
    title: 'Acompanhamento de demandas comunitárias por RA ganha protocolo transparente com resposta direta ao cidadão',
    summary: 'Sistema integra ouvidoria territorial e acompanhamento de ofícios protocolados junto ao GDF e empresas públicas.',
    source: 'Blog do Amarildo',
    url: 'https://blogdoamarildo.com.br/',
    imageUrl: '/assets/ak/planta%20cldf.jpg',
    publishedAt: new Date(Date.now() - 1000 * 60 * 60 * 80).toISOString(),
    fetchedAt: new Date().toISOString(),
    isRelevant: true
  }
];

export const INITIAL_AMENDMENTS = [
  {
    id: 'amd_01',
    code: '2026-0014',
    title: 'Modernização e Equipamentos para UBS e UPA de Ceilândia',
    description: 'Aquisição de monitores multiparamétricos, raio-X digital e reforma da sala de acolhimento pediátrico.',
    ra: 'Ceilândia',
    amount: 1250000.00,
    agency: 'Secretaria de Estado de Saúde do DF (SES-DF)',
    status: 'PAID',
    presentedAt: '2026-02-10T10:00:00Z',
    approvedAt: '2026-03-05T10:00:00Z',
    committedAt: '2026-04-12T10:00:00Z',
    liquidatedAt: '2026-06-18T10:00:00Z',
    paidAt: '2026-07-04T10:00:00Z',
    stalledNotice: null,
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_02',
    code: '2026-0029',
    title: 'Polo Juventude Tech & Primeiro Emprego em Taguatinga',
    description: 'Implantação de laboratório público de programação, IA e capacitação profissionalizante com 400 vagas por semestre.',
    ra: 'Taguatinga',
    amount: 850000.00,
    agency: 'Secretaria de Ciência, Tecnologia e Inovação (SECTI-DF)',
    status: 'LIQUIDATED',
    presentedAt: '2026-02-14T10:00:00Z',
    approvedAt: '2026-03-15T10:00:00Z',
    committedAt: '2026-05-02T10:00:00Z',
    liquidatedAt: '2026-08-10T10:00:00Z',
    paidAt: null,
    stalledNotice: null,
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_03',
    code: '2026-0041',
    title: 'Iluminação em LED e Calçadas Acessíveis nas Paradas de Ônibus',
    description: 'Substituição de luminárias por LED de alta potência e requalificação de calçadas no entorno escolar e paradas de transporte.',
    ra: 'Samambaia',
    amount: 680000.00,
    agency: 'CEB IPes / NOVACAP',
    status: 'COMMITTED',
    presentedAt: '2026-02-20T10:00:00Z',
    approvedAt: '2026-03-22T10:00:00Z',
    committedAt: '2026-05-15T10:00:00Z',
    liquidatedAt: null,
    paidAt: null,
    stalledNotice: 'Ofício nº 118/2026 enviado cobrando cronograma de execução (parada > 60 dias)',
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_04',
    code: '2026-0052',
    title: 'Reforma de Quadras Poliesportivas e Espaço da Juventude',
    description: 'Cobertura metálica, pintura epóxi, alambrados e academia ao ar livre para incentivo ao esporte comunitário.',
    ra: 'Planaltina',
    amount: 540000.00,
    agency: 'NOVACAP / Administração Regional de Planaltina',
    status: 'APPROVED',
    presentedAt: '2026-03-01T10:00:00Z',
    approvedAt: '2026-04-10T10:00:00Z',
    committedAt: null,
    liquidatedAt: null,
    paidAt: null,
    stalledNotice: 'Ofício nº 142/2026 protocolado junto à Casa Civil solicitando nota de empenho',
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_05',
    code: '2026-0063',
    title: 'Climatização e Laboratórios de Informática em Escolas Públicas',
    description: 'Instalação de kits de climatização e renovação de computadores em Centros de Ensino Médio do Gama.',
    ra: 'Gama',
    amount: 720000.00,
    agency: 'Secretaria de Estado de Educação do DF (SEEDF)',
    status: 'PAID',
    presentedAt: '2026-01-25T10:00:00Z',
    approvedAt: '2026-02-28T10:00:00Z',
    committedAt: '2026-04-04T10:00:00Z',
    liquidatedAt: '2026-05-29T10:00:00Z',
    paidAt: '2026-06-20T10:00:00Z',
    stalledNotice: null,
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_06',
    code: '2026-0077',
    title: 'Drenagem Pluvial e Recapeamento Asfáltico em Vias Críticas',
    description: 'Obras de microdrenagem e pavimentação para eliminar alagamentos recorrentes no período chuvoso.',
    ra: 'Vicente Pires',
    amount: 1100000.00,
    agency: 'Secretaria de Obras e Infraestrutura do DF (SODF)',
    status: 'COMMITTED',
    presentedAt: '2026-03-12T10:00:00Z',
    approvedAt: '2026-04-28T10:00:00Z',
    committedAt: '2026-07-19T10:00:00Z',
    liquidatedAt: null,
    paidAt: null,
    stalledNotice: null,
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_07',
    code: '2026-0084',
    title: 'Revitalização de Passarelas, Ciclovias e Mobilidade Ativa',
    description: 'Sinalização inteligente, iluminação de travessias de pedestres e manutenção de ciclovias integradas ao metrô.',
    ra: 'Águas Claras',
    amount: 490000.00,
    agency: 'SEMOB-DF / DER-DF',
    status: 'LIQUIDATED',
    presentedAt: '2026-02-18T10:00:00Z',
    approvedAt: '2026-03-30T10:00:00Z',
    committedAt: '2026-05-22T10:00:00Z',
    liquidatedAt: '2026-08-02T10:00:00Z',
    paidAt: null,
    stalledNotice: null,
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_08',
    code: '2026-0091',
    title: 'Centro de Capacitação Empreendedora e Microcrédito Orientado',
    description: 'Apoio técnico para formalização de MEIs, feiras permanentes e capacitação em vendas digitais.',
    ra: 'Sol Nascente / Pôr do Sol',
    amount: 620000.00,
    agency: 'Secretaria de Desenvolvimento Econômico, Trabalho e Renda (SEDET-DF)',
    status: 'PRESENTED',
    presentedAt: '2026-08-05T10:00:00Z',
    approvedAt: null,
    committedAt: null,
    liquidatedAt: null,
    paidAt: null,
    stalledNotice: null,
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_09',
    code: '2026-0098',
    title: 'Acessibilidade e Reforma de Calçadas nas Superquadras e Comércio Local',
    description: 'Implantação de rampas acessíveis NBR 9050, piso tátil e recuperação de passeios públicos.',
    ra: 'Plano Piloto',
    amount: 580000.00,
    agency: 'NOVACAP / Administração do Plano Piloto',
    status: 'APPROVED',
    presentedAt: '2026-06-14T10:00:00Z',
    approvedAt: '2026-08-01T10:00:00Z',
    committedAt: null,
    liquidatedAt: null,
    paidAt: null,
    stalledNotice: null,
    sourceUrl: 'https://www.transparencia.df.gov.br'
  },
  {
    id: 'amd_10',
    code: '2026-0105',
    title: 'Mutirão Oftalmológico e Saúde da Família no Guará e Estrutural',
    description: 'Ampliação de consultas especializadas e fornecimento gratuito de óculos para alunos da rede pública.',
    ra: 'Guará',
    amount: 460000.00,
    agency: 'SES-DF',
    status: 'PAID',
    presentedAt: '2026-01-30T10:00:00Z',
    approvedAt: '2026-03-02T10:00:00Z',
    committedAt: '2026-04-15T10:00:00Z',
    liquidatedAt: '2026-06-05T10:00:00Z',
    paidAt: '2026-07-12T10:00:00Z',
    stalledNotice: null,
    sourceUrl: 'https://www.transparencia.df.gov.br'
  }
];

export const INITIAL_PROPOSITIONS_CLDF = [
  {
    id: 'pl_2026_104',
    code: 'PL 1.104/2026',
    title: 'Programa Jovem Tech DF — Incentivo Fiscal ao Primeiro Emprego em Tecnologia e Inovação',
    ementa: 'Institui incentivos para empresas estabelecidas no Distrito Federal que contratarem jovens de 16 a 24 anos oriundos da rede pública de ensino e cursos profissionalizantes.',
    statusKey: 'VOTING_SOON',
    statusLabel: 'Votação prevista em Plenário',
    commission: 'Comissão de Economia, Orçamento e Finanças (CEOF)',
    updatedAt: '2026-11-24',
    cldfUrl: 'https://ple.cl.df.gov.br/',
    cachedSummary30s: 'Este projeto cria incentivos reais para empresas do DF contratarem jovens de 16 a 24 anos da escola pública no primeiro emprego em tecnologia e serviços digitais, conectando capacitação gratuita com carteira assinada.'
  },
  {
    id: 'pl_2026_087',
    code: 'PL 872/2026',
    title: 'Transparência em Tempo Real nas Filas de Cirurgias, Exames e Estoque de Remédios na SES-DF',
    ementa: 'Determina a divulgação em painel eletrônico aberto e acessível via celular da posição anonimizada em filas de exames, cirurgias eletivas e disponibilidade de medicamentos nas farmácias de alto custo e UBSs.',
    statusKey: 'APPROVED',
    statusLabel: 'Aprovado na CLDF',
    commission: 'Redação Final / Encaminhado à Sanção',
    updatedAt: '2026-11-18',
    cldfUrl: 'https://ple.cl.df.gov.br/',
    cachedSummary30s: 'Garante que qualquer cidadão consulte pelo celular se o remédio está disponível na UBS ou farmácia de alto custo antes de sair de casa, além de acompanhar sua posição na fila de exames com respeito total à LGPD.'
  },
  {
    id: 'pl_2026_142',
    code: 'PL 1.420/2026',
    title: 'GDF Digital Simplificado — Desburocratização de Alvarás para Microempreendedores nas RAs',
    ementa: 'Estabelece emissão automática de licença provisória em até 24 horas para atividades de baixo risco exercidas por MEIs e microempresas em todas as Regiões Administrativas do DF.',
    statusKey: 'IN_AGENDA',
    statusLabel: 'Em pauta na Comissão',
    commission: 'Comissão de Desenvolvimento Econômico Sustentável (CDESCTMAT)',
    updatedAt: '2026-11-25',
    cldfUrl: 'https://ple.cl.df.gov.br/',
    cachedSummary30s: 'Destrava a vida de quem quer trabalhar e empreender no bairro: MEIs e pequenos negócios de baixo risco passam a obter alvará digital em até 24 horas pelo celular, sem fila nas Administrações Regionais.'
  },
  {
    id: 'pl_2026_169',
    code: 'PL 1.695/2026',
    title: 'Rota Segura Escolar & Paradas Iluminadas nas Regiões Administrativas',
    ementa: 'Cria diretrizes prioritárias de iluminação em LED, poda preventiva, câmeras integradas e calçadas acessíveis num raio de 500 metros de escolas públicas e paradas de ônibus com alto fluxo noturno.',
    statusKey: 'CHANGED_COMMISSION',
    statusLabel: 'Mudou de comissão (CCJ)',
    commission: 'Comissão de Constituição e Justiça (CCJ)',
    updatedAt: '2026-11-21',
    cldfUrl: 'https://ple.cl.df.gov.br/',
    cachedSummary30s: 'Obriga o poder público a priorizar iluminação LED, poda de árvores e segurança nas ruas ao redor de escolas públicas e paradas de ônibus usadas por estudantes e trabalhadores à noite.'
  }
];

export const INITIAL_PUBLIC_POLLS = [
  {
    id: 'poll_df_01',
    question: 'Qual deve ser a prioridade da próxima cota de emendas parlamentares do mandato nas Regiões Administrativas?',
    optionALabel: 'Mutirões de exames/consultas rápidas nas UBSs e UPAs',
    optionBLabel: 'Novos polos de capacitação técnica e Primeiro Emprego Jovem',
    raScope: 'Todo o Distrito Federal',
    active: true,
    votesA: 342,
    votesB: 298
  },
  {
    id: 'poll_df_02',
    question: 'Na área de Mobilidade e Segurança Urbana do seu bairro, qual ação é mais urgente hoje?',
    optionALabel: 'Iluminação 100% LED e abrigo coberto nas paradas de ônibus',
    optionBLabel: 'Reforma de calçadas acessíveis e ciclovias ligadas aos terminais',
    raScope: 'Regiões Oeste & Sul (Ceilândia, Taguatinga, Samambaia, Gama)',
    active: true,
    votesA: 418,
    votesB: 215
  }
];

export const WEEKLY_SUMMARY_DATA = {
  weekLabel: 'Semana de 20 a 26 de Novembro de 2026',
  generatedAt: 'Sexta-feira • Atualização Automática',
  headline: 'Entregas e fiscalizações de André Kubitschek no DF nesta semana',
  highlights: [
    '🏥 R$ 1,25 milhão em emenda executada para equipamentos de saúde e atendimento pediátrico em Ceilândia.',
    '📜 Avanço na CLDF do PL Jovem Tech DF (PL 1.104/2026) para ampliar vagas de primeiro emprego em tecnologia.',
    '🔦 14 novos ofícios de fiscalização enviados à NOVACAP e CEB IPes cobrando iluminação LED e tapa-buracos solicitados pelos moradores.',
    '💰 Economia acumulada de 42% na cota parlamentar em 2026 — respeito integral ao dinheiro do contribuinte brasiliense.'
  ],
  stats: [
    { label: 'Demandas Cidadãs Atendidas', value: '87' },
    { label: 'Ofícios de Cobrança ao GDF', value: '14' },
    { label: 'Emendas Fiscalizadas', value: 'R$ 7,29 mi' }
  ]
};

// Memória volátil local para fallback em desenvolvimento (sem tocar dados privados)
const globalStore = globalThis.__akPublicStore || {
  demands: new Map([
    [
      'AK-2026-0418',
      {
        protocol: 'AK-2026-0418',
        title: 'Iluminação queimada e mato alto próximo à parada de ônibus da QNM 18',
        category: 'Segurança & Iluminação',
        ra: 'Ceilândia',
        status: 'EM_ANDAMENTO',
        publicSteps: [
          { step: 'Demanda recebida no Portal do Cidadão', done: true, date: '22/11/2026' },
          { step: 'Triagem técnica pela equipe do Gabinete AK', done: true, date: '23/11/2026' },
          { step: 'Ofício nº 312/2026 protocolado junto à CEB IPes e NOVACAP', done: true, date: '24/11/2026' },
          { step: 'Execução pelo órgão do GDF e confirmação da entrega', done: false, date: 'Em acompanhamento' }
        ],
        createdAt: '2026-11-22T14:20:00Z',
        updatedAt: '2026-11-24T10:15:00Z'
      }
    ]
  ]),
  pollVotes: new Map(), // key: `${pollId}:${voterHash}` => 'A' | 'B'
  pollTallies: new Map([
    ['poll_df_01', { A: 342, B: 298 }],
    ['poll_df_02', { A: 418, B: 215 }]
  ]),
  propositionSummaries: new Map(),
  newsCache: [...INITIAL_CANDIDATE_NEWS],
  lastMorningSync: new Date().toISOString()
};

globalThis.__akPublicStore = globalStore;

export function getPublicStore() {
  return globalStore;
}
