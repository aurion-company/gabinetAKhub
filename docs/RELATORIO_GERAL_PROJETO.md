# Relatório Geral do Projeto — Gabinete AK (Deputado Distrital André Kubitschek — CLDF)

> **Última atualização:** 24/12/2026  
> **Repositório:** `https://github.com/aurion-company/gabinetAKhub` (`master`)  
> **Infraestrutura:** Next.js 14 (App Router, Standalone Docker) + PostgreSQL (Prisma 5.22) no Coolify + Cloudflare DNS/R2

---

## 1. Visão Geral & Mapa de Domínios / Rotas

A plataforma **Gabinete AK** é um ecossistema completo de gestão parlamentar, comunicação com o cidadão e inteligência executiva para o mandato do **Deputado Distrital André Kubitschek (CLDF)**, dividido em **3 experiências independentes** servidas pela mesma aplicação:

| Endereço | Experiência | Público-Alvo | Identidade Visual |
| :--- | :--- | :--- | :--- |
| **`ak.app.br`** (`/`) | **Portal do Cidadão & Mandato Vivo** | População do DF (100% público) | Light Mode minimalista institucional (Branco, Azul `#0052CC`/`#0A224E` e Amarelo `#FFD600`) |
| **`ak.app.br/painel`** | **Login & CRM Interno do Gabinete** | Equipe credenciada (RBAC) | Apple Minimalista & Liquid Glass com alternância **Light / Dark (degradê azul AK) / Alto Contraste (100% P&B)** + fonte `Google Sans Flex` |
| **`deputado.ak.app.br`** (`/deputado`) | **Cockpit Executivo iPhone (PWA)** | Deputado André Kubitschek | Interface radial touchscreen estilo iPhone em degradê azul AK + fonte `Roboto` + feedback sonoro *tac-tac* |

### Páginas Institucionais & Legais
- `/portal/mandato-vivo` — Painel público de transparência (emendas, proposições, enquetes e entregas)
- `/cadastro` — Cadastro público de conta cidadã
- `/lgpd`, `/politica-de-privacidade`, `/termos-de-uso`, `/uso-apis-google` — Páginas oficiais de conformidade LGPD e uso de APIs Google
- `/admin/chat-ia` e `/admin/fluxos` — Painéis administrativos do Chat IA e Construtor de Fluxos

---

## 2. Stack Tecnológica & Integrações

- **Frontend / Framework:** Next.js `14.2.x` (App Router), React 18, Framer Motion `14.14.0`, GSAP, Lucide Icons, Recharts, ReactFlow (`@xyflow/react`), Leaflet / Google Maps.
- **Backend & Banco de Dados:** Next.js Route Handlers (`app/api/**`), Prisma ORM `5.22.0` + PostgreSQL persistente no Coolify (com `prisma db push` automático no `Dockerfile` na inicialização do container e fallback local resiliente em `.cache/` para desenvolvimento offline).
- **Inteligência Artificial & Pesquisa:**
  - **Google Gemini API** (Chat IA do Portal, resumos de proposições, resumo matinal de 3 linhas do Radar DF, Assistente IA interno).
  - **Tavily Search API** com **Skill Anti-Cruzamento CLDF** (`lib/ai/skills/tavily-cldf-ak.ts`) restrita a domínios oficiais do DF/CLDF.
- **Automação & Mensageria:**
  - **Activepieces** (`fluxos.ak.app.br`) com **Fluxo Mestre Dinâmico** (`/api/activepieces/motor`).
  - **WhatsApp Unificado** (`lib/whatsapp-service.js`): suporte a Evolution API, Meta WhatsApp Cloud API Oficial e links diretos `wa.me`, incluindo áudio PTT.
  - **Resend** para disparo de e-mails institucionais.
- **Armazenamento de Mídia:** Cloudflare R2 (`@aws-sdk/client-s3`) + proxy de mídia para Instagram.
- **Segurança & Validação:** JWT em cookie `HttpOnly` (`gp360_session`), `bcryptjs`, `zod`, criptografia **AES-256-GCM** e assinatura de auditoria **HMAC-SHA256** (`lib/security.js`), rate limiting (`lib/rate-limit.js`).

---

## 3. Portal Público do Cidadão (`ak.app.br`)

- **Hero 3D Interativo (`HeroBanner3D.tsx`):** banner institucional responsivo (desktop e mobile com enquadramento ajustado para exibir o `"ak"` completo).
- **Chat IA do Portal do Cidadão (`/api/portal/chat`, `/api/portal/ai-config`):**
  - Base fixa auditada do mandato (André Kubitschek, CLDF vs. GDF, fatos imutáveis, WhatsApp oficial `5561999531555`).
  - **Skill Tavily Anti-Cruzamento (`tavily_cldf_ak_only`):** ancora obrigatoriamente `"André Kubitschek"` em domínios oficiais (`cl.df.gov.br`, `dados.cl.df.gov.br`, `transparencia.df.gov.br`, `agenciabrasilia.df.gov.br`, `df.gov.br`), descarta resultados de outros deputados e nunca inventa dados ausentes.
  - **Guardrails configuráveis:** respostas calmas para críticas/ataques, transbordo automático para WhatsApp oficial, vedação legal para pedidos individuais e recusa educada fora de escopo.
  - **9 Cards de Sugestão** dinâmicos alimentados pelo banco + entrada de voz (microfone) e isolamento total LGPD (nunca acessa dados privados do CRM).
  - **Painel de Edição em Tempo Real (`AdminChatIAPortal.js`):** 5 abas no Master Admin (*Identidade & Tom*, *Fatos Fixos*, *WhatsApp & Críticas*, *Funil Tavily com Caixa de Teste*, *9 Cards*) + botão Salvar e Restaurar Padrão.
- **Galeria Slide do Instagram (`InstagramGallery.tsx`, `/api/portal/instagram`, `/api/portal/instagram/media`):**
  - Carrossel *coverflow* (formato Reels 1080×1920) com 20 slides ordenados dos mais recentes para os mais antigos, reprodução direta de vídeo no card central (com controle de som), adaptação inteligente para fotos/carrosséis 4:3 e 1:1, legenda completa, ícones de engajamento (curtir, comentar, compartilhar e WhatsApp direto) e cache SWR ultrarrápido no PostgreSQL + proxy de mídia sem CORS.
- **Imprensa do DF (`MorningNewsFeedAK.js`):** feed de notícias atualizadas com thumbnails e resumo.
- **Mandato Vivo (`MandatoVivoView.js`):**
  - Acompanhamento de **Emendas por RA**, **Proposições na CLDF** com explicação em 30s, **Enquetes Públicas** (*Tinder Legislativo*), **Pizza Tracker** de entregas, **Economômetro**, **Antes/Depois**, **Alerta por Bairro no WhatsApp** e **Registro / Consulta de Protocolo de Demandas** (`NewDemandModal`, `TrackProtocolModal`).
- **CMS do Portal (`GestorConteudoPortal.js`):** gerenciamento de textos, notícias, emendas, enquetes e mídias do portal sem tocar no código.

---

## 4. Painel Interno / CRM do Gabinete (`ak.app.br/painel`)

### 4.1 Design System & Experiência Visual
- **Sidebar Flutuante Glassmorphism (`CrmSidebarGlass.js`):** expansível e recolhível, avatar e cargo do usuário, busca de módulos, grupos em acordeão com máscara hover unificada, status das integrações e atalho `+ Nova Demanda`.
- **Topbar Minimalista (`CrmTopbarGlass.js`):** navegação rápida em pílulas, notificações da equipe em tempo real, busca global e seletor de tema (`ThemeModeSwitcher.js` — **Light**, **Dark em degradê azul AK** e **Alto Contraste 100% P&B**, restrito ao CRM sem afetar o Portal do Cidadão).
- **Modais Centralizados Globalmente (`CenteredModalPortal.js`):** renderização via `createPortal` em `document.body` + correção `clearProps: 'transform'` no GSAP de `app/painel/page.js` para garantir centralização exata em qualquer resolução ou posição de scroll.
- **Seletor Somatório de Equipe (`TeamRecipientTicker.js`):** ticker reutilizável sincronizado com **Admin > Usuários** (`/api/agenda/team-recipients`), permitindo filtrar e somar múltiplos setores e contatos apenas pelo **Nome + Setor** (sem digitar telefones).

### 4.2 Módulos Operacionais Construídos (`components/modules/`)
- **Visão Geral (`CrmHomeOverview.js`)** — Dashboard minimalista em pílulas com KPIs, pipelines e métricas.
- **Gestão de Demandas (`GestaoDemandas.js`) & Kanban Dinâmico (`KanbanDinamico.js`)** — Protocolos, SLA, atualização em 1 clique com notificação no WhatsApp/e-mail e mapa de localização (`DemandLocationMap.js`).
- **Atendimento & Protocolo (`AtendimentoProtocolo.js`)** — Triagem, emissão de recibos e acompanhamento de demandas.
- **Base Eleitoral / Cadastros (`GestaoCadastros.js`) & Geomapeamento (`Geomapeamento.js`)** — CRM eleitoral com tags, higienização de duplicados, consentimento LGPD e mapa de calor por RA.
- **Legislativo (`GestaoLegislativo.js`)** — Projetos de Lei, Emendas, Verbas e Resultados Eleitorais.
- **Documentos & Assinatura:** `DocumentosOficios.js`, `GeradorDocumentos.js`, `AssinadorDigital.js`, `GestaoTiposDocumentos.js`, `GestaoDocumentosRecebidos.js`, `GestaoDocLista.js`, `GeradorEtiquetas.js`.
- **Comunicação & Marketing:** `CentralWhatsApp.js`, `CampanhasEmail.js`, `CampanhasSMS.js`, `IntegracaoMetaAds.js`, `CriadorFormularios.js`, `GestaoPaginasBio.js`, `GestaoLinksCurtos.js`, `GeradorQRCode.js`, `GeradorMolduras.js`.
- **Relatórios BI (`RelatoriosBI.js`)** — Gráficos de atendimentos, demandas, cadastros, ranking de indicações e ranking de grupos.
- **IA Interna:** `AssistenteIA.js` e `AgenteIAModular.js`.
- **Governança & SaaS:** `MasterAdmin.js`, `ConfiguracoesGerais.js`, `LogsAuditoria.js`, `GestaoFaturas.js`, `PainelArrecadacao.js`, `MeuPerfil.js`.

---

## 5. Cockpit Executivo do Deputado, Radar DF & Plenário CLDF

- **Cockpit Executivo (`DeputadoCockpit.js`, `ExecutiveKpiStrip.js`, `ExecutiveChartsPanel.js`, `ProposalDecisionDrawer.js`, `DeputyDecisionsBanner.js`, `RaLiveNewsModal.js`):**
  - Tela inicial padrão para o perfil `DEPUTADO`, com foco visual em gráficos, números do dia, agenda, resumo matinal de 3 linhas, alertas de repercussão e fila de despachos/aprovações com notificação imediata para a equipe.
- **Priorização Territorial TSE/DF (`RaPriorityConfig`, `lib/territorial-priority-store.js`, `/api/admin/ra-priority`):**
  - Ranking territorial editável no Admin destacando automaticamente redutos **Tier 1** (Ceilândia, Taguatinga, Plano Piloto, Samambaia, Guará, Planaltina) e **Tier 2** (Recanto das Emas, Lago Sul, Sobradinho, Santa Maria, SCIA/Estrutural, Águas Claras) no topo do Radar DF e do Cockpit, cruzando votos históricos × demandas abertas × notícias 24h.
- **Radar DF & RAs (`RadarDfRas.js`, `lib/df-radar/radar-engine.js`, `/api/df-radar`, `/api/df-radar/ra-live`):**
  - Aba compartilhada para todo o gabinete (via RBAC) com **Notícias Matinais do DF/RAs**, **Vídeos em Alta nas Últimas 24h**, filtros por RA/tema e resumo executivo diário gerado com Gemini.
- **Espelhamento do Plenário ao Vivo CLDF (`PlenarioConfigAdmin.js`, `lib/plenary/mirror-client.ts`, `/api/plenary/live`, `/api/admin/plenary-config`):**
  - Estrutura *plug-and-play* configurável por URL/endpoint (sem alterar código quando a CLDF liberar o link) para exibir sessão, ata, quórum/presença, cronômetro de fases, PLs em pauta, votos nominais e histórico de votos do Deputado André Kubitschek.

---

## 6. Agenda do Mandato (`Agenda do AK`) — Versão Completa

Módulo central em `AgendaWA.js`, `lib/agenda-service.js` e `components/agenda/`:

- **Persistência PostgreSQL (Prisma):** suporte a múltiplas agendas institucionais (`Agenda do Deputado (AK)`, `Plenário & Comissões CLDF`, `Chefia de Gabinete`, `Agenda da Equipe / RAs`, `Recepção & Atendimento`).
- **Grade Interativa (Diário / Semanal / Mensal):**
  - Clique em qualquer espaço em branco para criar compromisso; classificação visual por cor (`Urgente`, `Importante`, `Evento`, `Reunião Externa`, `Plenário CLDF` recorrente Ter/Qua/Qui, `Comissão CLDF` com seletor de comissões).
  - **Mini-calendário mensal** com máscara circular translúcida animada (`framer-motion`) acompanhando o cursor do mouse.
  - **Arrastar e soltar (Drag & Drop)** nativo nas grades Diária, Semanal e Mensal (ativável/desativável nas Configurações).
- **Agenda Continuada (Recorrência):**
  - Criação em série diretamente no modal `+ Novo Compromisso`: *Dias em sequência*, *Dias úteis (Seg–Sex)*, *Semanal (escolhendo dias)*, *Mensal* e *Anual*, até uma data final (com atalhos *Semana*, *Fim do mês*, *Fim do ano*) ou por quantidade de ocorrências.
- **Subaba Recepção & Mensagem (Bruna):**
  - Permissão dedicada de edição para **Recepção (Bruna)**, **Chefia de Gabinete (Fabiana)**, **Deputado** e **Admin Master** (demais perfis em somente leitura).
  - Seleção somatória de membros da equipe pelo ticker (**Nome + Setor**) ou contato externo, com envio via WhatsApp da Recepção e histórico de confirmações por evento.
- **Modal Configurações da Agenda (`AgendaSettingsModal.js`, `/api/agenda/settings`):**
  - Toggle **Notificar diariamente ("Agenda do dia")**, seletor de horário (06h–20h, fuso Brasília), multi-select de agendas, ticker somatório de destinatários por Nome e Setor, botão **Enviar teste agora** e toggle **Permitir arrastar e soltar eventos**.
  - Worker/Cron diário protegido por `CRON_SECRET` / Activepieces em `POST /api/agenda/cron/daily-notify` com trava de idempotência diária (`lastNotifiedDate`).
- **Modal Imprimir / Compartilhar (`AgendaPrintShareModal.js`, `/api/agenda/export`):**
  - Filtro por agenda, impressão limpa A4 por **Dia / Semana / Mês** e botão verde **Enviar via WhatsApp** com seleção somatória de destinatários (Nome + Setor) e cópia rápida de texto formatado.
- **Menu de Ações Rápidas (`⋮`):**
  - **Integrar com Google (`AgendaGoogleModal.js`, `lib/google-calendar-push.js`, `/api/agenda/google/*`):** sincronização **estritamente unidirecional (`Sistema → Google`)** usando escopo mínimo `calendar.app.created`, criando a agenda dedicada `"Agenda do Mandato — André AK"` no celular do usuário com tokens criptografados (AES-256-GCM) e **zero leitura ou importação de eventos pessoais**.
  - **Excluir eventos por período (`AgendaBulkDeleteModal.js`, `/api/agenda/events/bulk-delete`):** filtro por intervalo de datas e agenda, prévia em tempo real com contagem e amostra de títulos, confirmação explícita e remoção sincronizada no banco e no Google Agenda.

---

## 7. App Executivo do Deputado para iPhone — PWA (`deputado.ak.app.br`)

- **Especificação JSON (`components/deputado-pwa/iphone-ui-spec.json`) & App (`DeputadoMobileApp.js`):**
  - Interface minimalista em degradê azul AK, fonte **Roboto**, suporte instalável como **PWA nativo** no Safari/iOS (`public/manifest-deputado.json`, `public/sw-deputado.js`) e **simulador touchscreen de iPhone** (Dynamic Island, barra iOS, ripple de toque) ao abrir no desktop.
  - **Tela 1 — Seletor Radial Contínuo:** semicírculo centralizado com os 8 destinos (*Cockpit*, *Radar DF*, *Aprovação*, *Agenda*, *Plenário*, *Demandas*, *Ofícios*, *Assinador*), arraste contínuo por toque/mouse na roda, na barra lateral `˄ || ˅`, scroll e teclado, com animações `framer-motion` (*fade-in* escalonado e *spring physics*).
  - **Feedback Sonoro & Tátil (`lib/wheelFeedback.ts`):** pulso suave *"tac-tac"* sintetizado via Web Audio API + vibração háptica + **controlador deslizante de volume (0% a 100%)** e mudo persistidos no `localStorage`.
  - **Tela 2 — Pilha de Cards Interativa:** cards empilhados com inclinação orgânica, swipe horizontal, replicação em tempo real do **Cockpit**, **Radar DF**, **Agenda** e **Fila de Aprovação / Assinador Digital em 1 toque** (`/api/deputado/approvals` com hash criptográfico `AK-DIG-...`).

---

## 8. Gestão de Usuários, Organograma Multinível & RBAC

- **Gestão de Usuários (`GestaoUsuarios.js`) & Organograma Visual (`OrganogramaUsuarios.js`):**
  - Visualização em tabela limpa e em **organograma multinível interativo** (ReactFlow 60fps com nós arrastáveis, foto/iniciais e conexões de hierarquia) para habilitar permissões granulares por módulo (`ver`, `criar`, `editar`, `excluir`).
- **Hierarquia & Perfis Configurados (`lib/users-org-store.js`, `/api/auth`):**
  - **Admin Master (`MASTER`):** Bruno Machado (`aurioncompany@gmail.com`) — acesso total incluindo configurações de sistema/desenvolvedor.
  - **Deputado (`DEPUTADO`):** André Kubitschek (`andre@gabineteak.com.br`) — acesso executivo visual (Cockpit, gráficos, aprovações, agenda) sem telas técnicas de configuração.
  - **Chefia de Gabinete (`POLITICO`):** Fabiana (`fabiana@gabineteak.com.br`) — gestão total do gabinete (exceto área de desenvolvedor).
  - **Recepção (`RECEPCAO`):** Bruna (`bruna@gabineteak.com.br`) — permissão dedicada para gestão e confirmação da Agenda do AK.
  - **Coordenadores, Assessores e Operadores:** acessos granulares controlados pelo organograma.

---

## 9. Automações WhatsApp & Activepieces

- **Construtor Visual de Fluxos (`ConstrutorFluxos.js`, `/api/admin/flows/*`, `lib/flow-engine.js`):** criação de fluxos conversacionais (por palavra-chave, áudio do André, mensagens, esperas e tags) salvos no PostgreSQL.
- **Fluxo Mestre Dinâmico (`/api/activepieces/motor`, `lib/activepieces-service.js`):** integração bidirecional com o Activepieces (`fluxos.ak.app.br`) permitindo criar e editar fluxos inteiramente dentro do painel sem precisar criar novos fluxos manuais no Activepieces.

---

## 10. Banco de Dados — 35 Modelos Prisma (`prisma/schema.prisma`)

- **Core SaaS & Gabinete:** `Cabinet`, `User`, `SystemSetting`, `AuditLog`, `LgpdConsentLog`
- **Eleitores, Demandas & Documentos:** `Voter`, `Demand`, `DemandUpdate`, `OfficialDoc`, `Event`, `Donation`, `Link`, `BioPage`
- **Automações:** `AutomationFlow`, `FlowSession`
- **Portal do Cidadão & Mandato Vivo:** `CandidateNews`, `Amendment`, `PublicPoll`, `PublicPollVote`, `PropositionSummaryCache`, `AiPortalConfig`, `InstagramPostCache`, `InstagramFeaturedPost`
- **Cockpit, Plenário & Radar DF:** `PlenaryMirrorConfig`, `PlenarySnapshotCache`, `DfMorningNewsItem`, `DfTrendingVideo24h`, `RaPriorityConfig`, `ProposalDecisionLog`, `TeamNotification`
- **Agenda do Mandato & Google Unidirecional:** `Calendar`, `CalendarEvent`, `CalendarSettings`, `GoogleCalendarIntegration`, `GoogleEventLink`

---

## 11. Checklist de Produção (Coolify / Cloudflare / Google)

1. **Coolify — Deploy:** executar **Force Rebuild (Rebuild without cache)** a partir do branch `master` (o `Dockerfile` executa `prisma db push` automaticamente ao subir).
2. **Coolify — Domains:** configurar `https://ak.app.br,https://deputado.ak.app.br`.
3. **Cloudflare — DNS:** garantir registro `CNAME` `deputado` → `ak.app.br` (Proxy ativo) para resolver `https://deputado.ak.app.br`.
4. **Google Cloud Console (OAuth Agenda Unidirecional):** adicionar `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` nas variáveis de ambiente do Coolify e autorizar o redirect URI `https://ak.app.br/api/agenda/google/callback`.
5. **Cron Diário da Agenda (opcional no Coolify / Activepieces):** agendar chamada horária `POST https://ak.app.br/api/agenda/cron/daily-notify` com header `Authorization: Bearer <CRON_SECRET>`.
