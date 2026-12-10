# Especificação Completa: Portal do Cidadão Minimalista + Aba "Mandato Vivo"

> **Objetivo:** Redesenhar o **Portal do Cidadão** do **GabinetAK HUB** (mandato de **André Kubitschek — CLDF**) para uma experiência **minimalista, clean e intuitiva**, aplicando a **Identidade Visual oficial do candidato**, com Hero Banner interativo (*motion* no scroll), Barra de IA estilo Google Gemini, Feed de Notícias matinal exclusivo sobre o candidato no DF e a aba pública **Mandato Vivo** (inspirada no PoliteiA).

---

## 1. Diretriz de Simplificação (Menos Ruído, Mais Clareza)

Em comparação ao protótipo atual (que possui sidebar carregada com 9+ itens e cores roxas genéricas), o novo Portal do Cidadão deve seguir uma arquitetura **minimalista e objetiva**:

- **Navegação Superior Limpa (Header Fixo Minimalista):** Substituir a sidebar lateral pesada por um cabeçalho superior limpo (com menu hambúrguer no mobile) contendo apenas **4 pontos de entrada**:
  1. `Início` (Banner Motion + Busca IA Gemini + Notícias do DF)
  2. `Mandato Vivo` (Mapa de Emendas, Projetos CLDF, Enquetes e Resumo Semanal)
  3. `Registrar Demanda` (Botão secundário / modal rápido)
  4. `Consultar Protocolo` (Acesso direto por número)
- **Respiro Visual:** Fundo claro (`#F8FAFC` / `#FFFFFF`), espaçamento generoso, cards limpos sem excesso de bordas ou textos longos.
- **Regra de Ouro (LGPD & Segurança):** O Portal do Cidadão é **100% público**. Ele **nunca** pode expor dados do CRM interno (votos/redutos do TSE, monitoramento de adversários, alertas de crise, telefones/CPFs de cidadãos ou conversas de WhatsApp).

---

## 2. Identidade Visual Oficial (André Kubitschek)

Extraída diretamente dos materiais oficiais anexados (`AK ELEITO! 2026` e `TIME André Kubitschek`). **Remover completamente o roxo (`#6D28D9`) do protótipo anterior.**

### 2.1 Paleta de Cores (Tailwind / CSS Variables)
| Token | Hex | Uso no Portal |
| :--- | :--- | :--- |
| `--ak-blue-primary` | `#0052CC` | Cor principal da marca, botões primários, links ativos, gradiente do banner. |
| `--ak-blue-deep` | `#0A224E` | Textos de títulos fortes, contraste sobre amarelo, base escura do gradiente. |
| `--ak-blue-sky` | `#2B7DE9` | Realces suaves, gradiente luminoso do Hero Banner e marca d'água `ak`. |
| `--ak-yellow` | `#FFD600` | Destaques pontuais, selos/badges (`pílula` com texto `#0A224E`) e microdetalhes. |
| `--ak-green` | `#1DB954` | Status positivos (emenda paga, projeto aprovado) e grafismo geométrico. |
| `--ak-bg-light` | `#F8FAFC` | Fundo principal da página (Light Mode minimalista). |
| `--ak-surface` | `#FFFFFF` | Cards, barra de IA estilo Gemini e modais. |
| `--ak-text-body` | `#334155` | Texto corrido de alta legibilidade. |

### 2.2 Tipografia e Elementos Gráficos
- **Fontes (`next/font/google`):**
  - **Títulos e Logo Tipográfica:** `Plus Jakarta Sans` (pesos `600`, `700`, `800`, *tracking* levemente fechado `-0.02em`, seguindo o estilo geométrico limpo de `"André Kubitschek"` nas artes oficiais).
  - **Corpo e Interface:** `Inter` (pesos `400`, `500`, `600`).
  - **Subtítulos / Selos institucionais:** Caixa alta com espaçamento aberto (`tracking-[0.2em]`, peso `300/400`, como em `SEJA BEM-VINDO(A)`).
- **Logo Oficial:**
  - Monograma **`ak`** em caixa baixa geométrica bold + nome **`André Kubitschek`** no cabeçalho.
  - Marca d'água gigante e sutil (`opacity: 0.08`) das letras **`ak`** ao fundo do Hero Banner azul.
- **Grafismo de Brasília (Uso Minimalista):**
  - Faixa geométrica inspirada em Athos Bulcão (quartos de círculo e triângulos em `#FFD600`, `#1DB954` e `#0052CC`) aplicada de forma bem discreta e elegante apenas como detalhe lateral ou divisor fino no Hero Banner — sem poluir o conteúdo.

### 2.3 Mapeamento de Assets (Salvar em `public/assets/ak/`)
Recortar/preparar em PNG transparente (ou WebP otimizado) a partir das fotos oficiais enviadas:
1. `ak-povo.png` — Foto do André de jaqueta azul `ak` cumprimentando/falando com o cidadão (*Estado 1 do Banner*).
2. `ak-bracos-cruzados.png` — Foto do André de camisa azul-marinho, braços cruzados e sorrindo (*Estado 2 do Banner após scroll*).
3. `ak-avatar.png` — Close-up do rosto sorrindo (*Avatar da Barra de IA e favicon*).
4. `ak-tribuna.png` — Foto na tribuna discursando (*Opcional para cabeçalho da seção Projetos CLDF*).
5. `ak-logo.svg` — Logo oficial `ak` / `André Kubitschek`.

---

## 3. Estrutura da Página Inicial (`/` — Minimalista em 3 Blocos)

A Home do Portal do Cidadão deve conter **apenas 3 seções principais**, em fluxo vertical natural:

### Bloco 1: Hero Banner com Motion Interativo no Scroll Down
- **Tecnologia:** `framer-motion` (`useScroll` + `useTransform` em um container *sticky* curto, ex: `h-[150vh]` com viewport interna `h-[80vh]` ou `min-h-[540px]`, garantindo fluidez sem travar a rolagem do usuário).
- **Fundo:** Gradiente azul oficial (`from-[#0A224E] via-[#0052CC] to-[#2B7DE9]`), marca d'água `ak` sutil e detalhe geométrico fino na borda esquerda.
- **Coreografia da Animação (Scroll Down):**
  - **Estado Inicial (`scroll 0% → 40%`):**
    - Exibe o André **falando e cumprimentando o povo** (`ak-povo.png`) à direita/centro.
    - Texto curto à esquerda: Selo amarelo `MANDATO NO DF` + Título: **"Ouvindo Brasília. Trabalhando por você."** + indicador discreto de rolagem (*Role para perguntar à IA ↓*).
  - **Transição (`scroll 40% → 70%`):**
    - `ak-povo.png` faz *fade-out* suave com leve deslocamento lateral/vertical (`opacity: 1 → 0`, `y: 0 → -24px`).
    - `ak-bracos-cruzados.png` entra em *crossfade* com leve *scale-up* (`opacity: 0 → 1`, `scale: 0.96 → 1`).
  - **Estado Final (`scroll 70% → 100%`):**
    - Consolida a imagem de perfil do **André de braços cruzados sorrindo** (`ak-bracos-cruzados.png`).
    - Headline transita suavemente para: **"André Kubitschek • Transparência e resultados no DF."**
- **Performance e Acessibilidade:** Respeitar `prefers-reduced-motion` (exibindo diretamente a foto de braços cruzados se o usuário desativar animações no dispositivo) e manter excelente enquadramento no mobile.

### Bloco 2: Barra de Pesquisa e Fala de IA (Estilo Google Gemini)
Posicionada imediatamente abaixo do Hero Banner, sendo o coração funcional do portal.
- **Visual (Inspirado no Google Gemini):**
  - Caixa central ampla (`max-w-3xl mx-auto`), fundo branco puro, borda sutil com brilho azul oficial no foco (`ring-2 ring-[#0052CC]/30`), cantos bem arredondados (`rounded-3xl`) e sombra suave.
  - **Entrada por Texto e Voz:**
    - Placeholder dinâmico: *"Pergunte sobre projetos do André Kubitschek, emendas na sua cidade ou dados do DF..."*
    - **Botão de Microfone (Fala de IA):** Usa a `Web Speech API` (`pt-BR`) do navegador para transcrever a fala do cidadão em tempo real direto na barra, com animação de ondas sonoras em azul/amarelo enquanto ouve.
    - Botão de envio minimalista em `#0052CC`.
- **9 Sugestões de Pesquisa (Grid 3×3 clean no desktop / carrossel ou lista compacta no mobile):**
  Cada chip/card clicável dispara imediatamente a pergunta na IA, cobrindo **9 temas distintos** sobre o André Kubitschek e dados públicos do DF:
  1. 💼 **Emprego & Renda:** *"Quais projetos do André geram emprego e renda no DF?"*
  2. 🎓 **Juventude & Capacitação:** *"O que o André realizou na Secretaria da Juventude e em capacitação?"*
  3. 🏥 **Saúde no DF:** *"Quais emendas e ações foram destinadas para a Saúde?"*
  4. 📍 **Emendas por Cidade:** *"Quais obras e emendas do mandato estão previstas para a minha RA?"*
  5. 📜 **Projetos na CLDF:** *"Quais projetos de lei do André estão tramitando na CLDF hoje?"*
  6. 💻 **Tecnologia & GDF:** *"Como o mandato propõe usar tecnologia para melhorar serviços do GDF?"*
  7. 🏫 **Educação & Futuro:** *"Quais iniciativas de educação e primeiro emprego o André defende?"*
  8. 🛡️ **Segurança & Mobilidade:** *"Quais cobranças e requerimentos foram enviados ao GDF para infraestrutura?"*
  9. 📊 **Transparência & Contas:** *"Como funciona a prestação de contas e o uso da cota parlamentar?"*
- **Comportamento e Escopo Estrito da IA (Gemini API + RAG `pgvector`):**
  - **System Prompt com Guardrail:** A IA só responde perguntas relacionadas a **André Kubitschek** (biografia, atuação, propostas, emendas, PLs) e **dados públicos do Governo do Distrito Federal / CLDF**. Se o usuário perguntar assuntos fora desse escopo (ex: receitas culinárias, futebol, outros estados), a IA recusa educadamente e redireciona para os temas do mandato e do DF.
  - **Sempre citar a fonte oficial** ao final da resposta (ex: *Fonte: Portal da Transparência DF / API CLDF / Mandato AK*).

### Bloco 3: Notícias em Tempo Real sobre o Candidato (Atualização Matinal DF)
Posicionada logo abaixo da Barra de IA, mantendo a página viva e atualizada diariamente.
- **Regra de Curadoria Estrita:** Exibir **exclusivamente** matérias relevantes onde **André Kubitschek** seja o tema ou fonte relevante (descartar menções irrelevantes ou duplicadas usando filtro semântico via Gemini API).
- **Automação Diária (Cron Matinal):**
  - Worker agendado para rodar **todos os dias às 07:00 (horário de Brasília — `America/Sao_Paulo`)** (com opção de gatilho manual pelo CRM interno).
  - **Fontes Pertinentes do DF monitoradas:**
    - Google News RSS DF (`"André Kubitschek"` + `Distrito Federal` / `Brasília` / `CLDF`)
    - Feeds / buscas públicas de portais locais relevantes: *Metrópoles, Correio Braziliense, Jornal de Brasília, G1 DF, Agência Brasília, Agência CLDF, Brasília Capital*.
- **Interface Minimalista:**
  - Título da seção: **Na Imprensa do DF** + selo discreto `Atualizado hoje às 07h00`.
  - Grid limpo com **3 a 6 cards** contendo: Nome do veículo (badge), data, título objetivo, resumo de 2 linhas (gerado pelo Gemini) e link externo `"Ler matéria completa ↗"`.

---

## 4. Aba Secundária: "Mandato Vivo" (`/portal/mandato-vivo`)

Para manter a Home minimalista, todos os recursos profundos inspirados no **PoliteiA** ficam organizados de forma limpa na aba dedicada **Mandato Vivo**, com 5 sub-blocos interativos:

1. **Emendas no Mapa do DF:** Mapa interativo das 35 RAs do DF. Ao clicar em uma RA, exibe cards com valor, órgão executor, fonte (*Portal da Transparência DF / SIAFI*), barra de progresso em 5 etapas (`Apresentada → Aprovada → Empenhada → Liquidada → Paga`) e selo *"Em cobrança pelo gabinete"* caso esteja parada há >60 dias.
2. **Projetos na CLDF em Tempo Real:** Sincronizado com a API da CLDF (`dados.cl.df.gov.br` / PLE), status colorido (🟢 Em pauta / 🟡 Mudou de comissão / 🔵 Votação prevista / ✅ Aprovado) e botão **"Entender em 30 segundos (IA)"** via Gemini API com cache no PostgreSQL.
3. **Central de Demandas e Protocolo:** Formulário rápido para abrir demanda (com checkbox obrigatório de consentimento LGPD salvando `consentAt` e `consentIp`), gerando protocolo único (ex: `AK-2026-0418`) direto no CRM interno + consulta pública sanitizada por protocolo + disparo de aviso automático quando a demanda for atendida.
4. **Opine Antes da Decisão (Consulta Pública):** Enquetes rápidas comparativas (**Opção A** vs. **Opção B**) por tema/RA com resultado parcial em tempo real após o voto (sem spam via hash anônimo).
5. **Resumo da Semana:** Card vertical compacto gerado automaticamente toda sexta-feira com entregas da semana e botão **"Compartilhar no WhatsApp"**.

---

## 5. Stack Tecnológica e Banco de Dados (Coolify / Hetzner)

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, `framer-motion` (Banner Motion), `lucide-react`.
- **Banco de Dados:** **PostgreSQL puro rodando no Coolify (Hetzner)** com **Prisma ORM** + `pgvector` (**NÃO usar Supabase**).
- **IA:** Google Gemini API (`GEMINI_API_KEY`).

### Novos Modelos / Tabelas (`prisma/schema.prisma`)
Adicionar ao schema existente (mantendo compatibilidade com `Demand` e `OfficialDoc`):

```prisma
model CandidateNews {
  id          String   @id @default(cuid())
  title       String
  summary     String   // Resumo curto (2 linhas) gerado pelo Gemini
  source      String   // ex: "Metrópoles", "Correio Braziliense", "Agência CLDF"
  url         String   @unique
  imageUrl    String?
  publishedAt DateTime
  fetchedAt   DateTime @default(now())
  isRelevant  Boolean  @default(true)
}

model Amendment {
  id            String    @id @default(cuid())
  code          String    @unique // ex: "2026-0052"
  title         String
  description   String?
  ra            String    // Região Administrativa do DF
  amount        Decimal   @db.Decimal(14, 2)
  agency        String    // Órgão executor
  status        String    // PRESENTED | APPROVED | COMMITTED | LIQUIDATED | PAID
  presentedAt   DateTime?
  approvedAt    DateTime?
  committedAt   DateTime?
  liquidatedAt  DateTime?
  paidAt        DateTime?
  stalledNotice String?   // ex: "Ofício nº 118/2026 enviado"
  sourceUrl     String?
  isPublic      Boolean   @default(true)
  updatedAt     DateTime  @updatedAt
}

model PublicPoll {
  id           String           @id @default(cuid())
  question     String
  optionALabel String
  optionBLabel String
  raScope      String?
  active       Boolean          @default(true)
  createdAt    DateTime         @default(now())
  votes        PublicPollVote[]
}

model PublicPollVote {
  id        String     @id @default(cuid())
  pollId    String
  poll      PublicPoll @relation(fields: [pollId], references: [id], onDelete: Cascade)
  choice    String     // "A" | "B"
  ra        String?
  voterHash String
  createdAt DateTime   @default(now())

  @@unique([pollId, voterHash])
}
```

---

## 6. Rotas de API Públicas e Worker Matinal

Todas as rotas sob `/api/public/*` devem validar entradas com **Zod**, aplicar *rate limiting* básico e **nunca retornar dados privados/LGPD**:

1. `POST /api/public/ak-assistant` — Motor de IA estilo Gemini (RAG `pgvector` + APIs públicas DF/CLDF + guardrail restrito a André Kubitschek e dados do DF).
2. `GET /api/public/news` — Retorna as últimas matérias relevantes filtradas de `CandidateNews` + horário da última atualização matinal.
3. `POST /api/cron/morning-news` — Endpoint protegido por `CRON_SECRET` (chamado todo dia às `07:00 BRT` via cron do Coolify/worker Node) que coleta notícias nos portais do DF, filtra relevância sobre André Kubitschek com Gemini e grava no PostgreSQL.
4. `GET /api/public/mandato-vivo/amendments?ra=...` — Emendas públicas por RA.
5. `GET /api/public/mandato-vivo/propositions` e `POST /api/public/mandato-vivo/propositions/[id]/explain` — Proposições CLDF + resumo cidadão em 30s (com cache).
6. `POST /api/public/demands` e `GET /api/public/demands/[protocol]` — Abertura com consentimento LGPD e consulta pública sanitizada.
7. `GET /api/public/mandato-vivo/polls`, `POST /api/public/mandato-vivo/polls/[id]/vote` e `GET /api/public/mandato-vivo/weekly-summary`.

---

## 7. Prompt Pronto para Executar no Google Antigravity

Salve este arquivo em `docs/portal-cidadao-mandato-vivo.md`, coloque as imagens do André em `public/assets/ak/` e cole o comando abaixo no chat do Antigravity:

> `/plan` Leia o arquivo `docs/portal-cidadao-mandato-vivo.md` e crie um plano de implementação em **4 etapas** para redesenhar o Portal do Cidadão do **GabinetAK HUB** (preservando intacto o CRM Interno):
> - **Etapa 1 (Banco + Identidade Visual):** Atualizar `prisma/schema.prisma` (PostgreSQL puro no Coolify/Hetzner, sem Supabase) com `CandidateNews`, `Amendment`, `PublicPoll` e `PublicPollVote`, rodar `prisma db push` e configurar no Tailwind/CSS a paleta oficial do André Kubitschek (`#0052CC`, `#0A224E`, `#2B7DE9`, `#FFD600`, `#1DB954`) e as fontes `Plus Jakarta Sans` + `Inter`.
> - **Etapa 2 (Home Minimalista + Banner Motion + IA Gemini):** Remover o excesso de menus da interface pública atual, criar o cabeçalho minimalista (4 itens), implementar o Hero Banner com *motion* no scroll via `framer-motion` (transição da foto `ak-povo.png` falando com o povo para `ak-bracos-cruzados.png` sorrindo) e a barra de pesquisa/fala de IA estilo Google Gemini (com microfone `Web Speech API`, guardrail estrito para André Kubitschek + DF e as 9 sugestões temáticas).
> - **Etapa 3 (Notícias Matinais do DF):** Criar o feed minimalista abaixo da barra de IA e o worker/cron matinal (`/api/cron/morning-news` às 07:00 BRT) filtrando apenas notícias relevantes sobre André Kubitschek nos portais do DF.
> - **Etapa 4 (Aba Mandato Vivo):** Construir `/portal/mandato-vivo` com os 5 blocos (Mapa de Emendas por RA com stepper de 5 etapas, Projetos CLDF com tradutor IA em 30s, Central de Demandas/Protocolo com LGPD, Enquete Participativa e Resumo Semanal).
>
> Apresente o plano detalhado e aguarde minha aprovação antes de alterar os arquivos.