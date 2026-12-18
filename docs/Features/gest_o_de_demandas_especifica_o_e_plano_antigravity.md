# Módulo: Gestão de Demandas (GabinetAK HUB)

> **Objetivo:** Evoluir a aba **Demandas** atual do **GabinetAK HUB** mantendo **100% do layout claro (Light Mode)** das duas telas atuais, adicionando funcionalidades avançadas de **filtros**, **relatórios personalizáveis (Excel + Impressão)**, **cadastro manual unificado com o Portal do Cidadão**, **tags coloridas por setor (sem `#`)**, **atualização ao cidadão em 1 clique** e **notificações multicanal por setor (E-mail, WhatsApp e Web Push Mobile)**.

---

## 1. Regra Visual Obrigatória (Preservação)

* **MANTER EXATAMENTE** o visual claro (Light Mode) da tela atual **Gestão de Demandas** (cards de KPI no topo, barra de abas/filtros, alternância `Pipelines` / `Lista`, `Demandas` / `Tags`, botão `Atualizar` e `+ Nova Demanda`) e do modal branco **Registrar Demanda Interna**.
* **NÃO** copiar o tema escuro (Dark Mode) das telas de referência — trazer apenas as **funcionalidades, campos, filtros e relatórios** adaptados para a identidade visual clara do GabinetAK HUB.
* **Tags sem `#`:** Exibir apenas o **nome limpo do setor** + **cor de identificação** (ex.: badge `Saúde` verde, `Educação` azul, `Jurídico` roxo, `Comunicação` laranja, `Infraestrutura` âmbar).

---

## 2. Novas Funcionalidades a Incorporar (Baseado nos Prints)

### 2.1 Barra de Ações e Cabeçalho da Tela de Demandas
Manter os controles existentes e adicionar:
* **Botão `Relatório`** (ao lado de `Atualizar` / `+ Nova Demanda`) → abre a tela/modal **Relatório de Demandas**.
* **Botão `Minhas Demandas`** (com contador numérico) nas abas rápidas, além de `Todas`, `Recebidas`, `Em Análise`, `Ofício GDF`, `Em Execução` e `Concluídas`.
* **Botão `Ativar Notificações`** (sino/toggle discreto no cabeçalho ou perfil) → permite que cada assessor ative **Web Push Notification** no navegador/celular para receber alertas instantâneos apenas do seu setor.

### 2.2 Painel de Filtros Avançados (Expansível na Listagem)
Adicionar barra de filtros pesquisáveis (com opção `Aplicar filtros` e `Limpar filtros`):
* **Status:** `Todos` | `Aberto` | `Finalizado`
* **Fase da demanda:** `Todas` | `Em aberto` | `Em andamento` | `Aguardando retorno` | `Concluída` | `Cancelada`
* **Prioridade:** `Todos` | `Normal` | `Média` | `Importante` | `Urgente`
* **Assunto / Setor (Tag colorida sem `#`):** `Todos` | `Saúde` | `Educação` | `Jurídico` | `Comunicação` | `Infraestrutura & Asfalto` | etc.
* **Responsável (atual):** lista de assessores do gabinete.
* **RA / Cidade:** filtro por Região Administrativa do DF.

### 2.3 Cadastro Manual Unificado (`+ Nova Demanda`)
* Manter o modal **Registrar Demanda Interna** e garantir que ele possua os mesmos campos essenciais do formulário do **Portal do Cidadão**:
  * `Região Administrativa (RA)`
  * `Setor / Tag` (com cor, sem `#` — ex.: `Saúde`, `Educação`, `Jurídico`, `Comunicação`)
  * `Atendente / Responsável`
  * `Prioridade` (`Normal`, `Média`, `Importante`, `Urgente`) e `Prazo` (opcional)
  * `Nome do cidadão (opcional)`, `E-mail (opcional)`, `WhatsApp (ex: 5561999998888 — opcional)`
  * `Descrição do problema e local` + `Observações internas (opcional)`
  * `Anexar foto/arquivo (opcional)`
* **Chegada instantânea:** Qualquer demanda enviada pelo cidadão no Portal do Cidadão aparece em tempo real no painel (via polling curto ou SSE/WebSocket) na coluna **Recebidas**.

### 2.4 Atualização ao Cidadão em 1 Clique (Dentro do Card / Detalhe)
Ao abrir uma demanda no `Pipeline` ou na `Lista`:
* Exibir linha do tempo de andamentos, foto anexada, protocolo (`AK-2026-XXXX`) e tag de setor.
* Bloco **"Atualizar e Notificar Cidadão"**:
  * Ao mudar a fase/status (ex.: `Recebida` → `Em Análise` → `Ofício GDF` → `Em Execução` → `Concluída`), permitir clicar em **"Atualizar e Enviar (1 Clique)"** para disparar automaticamente a mensagem de atualização no WhatsApp/E-mail do cidadão (ou editar a mensagem manualmente antes do envio).

### 2.5 Tela / Modal: Relatório de Demandas
Inspirado no módulo de relatórios de referência, adaptado ao Light Mode do GabinetAK HUB:
* **Bloco 1 — Seleção de Colunas (Checkboxes + `Marcar todos`):**
  * `Protocolo`, `Assunto / Setor`, `Fase da demanda`, `Status`, `Prioridade`, `Endereço`, `RA / Cidade`, `Bairro`, `Data Inicial`, `Prazo`, `Solicitante`, `Contato (celular)`, `Responsável Atual`, `Assessor`, `Indicação`, `Descrição`, `Observação`.
* **Bloco 2 — Filtros do Relatório:**
  * `Status`, `Fase da demanda`, `Responsável Atual`, `Setor / Tag`, `RA / Cidade`, `Período (Ano / Mês / Dia)`, `Ano/Mês do Prazo`, `Assunto`, `Solicitante`, `Texto da descrição` e `Situação do andamento`.
* **Ações de Exportação:**
  * **`Exportar Excel (.xlsx / .csv)`** — gera planilha apenas com as colunas marcadas e filtros aplicados.
  * **`Imprimir`** — abre visualização limpa de impressão (estilo papel timbrado do gabinete, com logo `GABINETE AK`, título `Relatório de Demandas`, contador de registros, data/hora de geração e controles de zoom `- A / A +`, `Imprimir` e `Fechar`).

---

## 3. Roteamento por Setor e Notificações (Web Push + WhatsApp + E-mail)

Quando uma demanda é criada (pelo **Portal do Cidadão** ou **manualmente**) ou recebe uma **nova tag de setor**:

1. **Identificação do Setor (Tag sem `#`):**
   * Exemplos iniciais:
     * `Saúde` (`#10B981` — verde)
     * `Educação` (`#3B82F6` — azul)
     * `Jurídico` (`#8B5CF6` — roxo)
     * `Comunicação` (`#F97316` — laranja)
     * `Infraestrutura & Asfalto` (`#EAB308` — âmbar)
     * `Segurança & Mobilidade` (`#EF4444` — vermelho)
2. **Disparo Automático para a Equipe daquele Setor:**
   * O sistema busca todos os usuários vinculados àquela `SectorTag` e respeita a preferência individual de cada um:
     * **Pop-up no sistema (Toast em tempo real):** quando o assessor está com o HUB aberto.
     * **Notificação Web Push (Mobile / Desktop):** via Service Worker (`sw.js`) + VAPID keys. Cada usuário clica em **"Ativar notificações no celular"** dentro do site para receber o alerta mesmo com o navegador minimizado.
     * **WhatsApp:** envia alerta curto para o número cadastrado do assessor com protocolo, RA, setor e link direto para a demanda.
     * **E-mail:** envia resumo da demanda para o e-mail institucional do assessor.

---

## 4. Modelagem de Banco de Dados (Prisma / PostgreSQL)

Sugestão de adição/ajuste no `prisma/schema.prisma`:

```prisma
model SectorTag {
  id          String              @id @default(cuid())
  name        String              @unique // Sem "#", ex: "Saúde", "Jurídico"
  color       String              // Hex, ex: "#10B981"
  isActive    Boolean             @default(true)
  demands     Demand[]
  members     UserSectorPref[]
  createdAt   DateTime            @default(now())
}

model UserSectorPref {
  id             String     @id @default(cuid())
  userId         String
  tagId          String
  tag            SectorTag  @relation(fields: [tagId], references: [id], onDelete: Cascade)
  notifyEmail    Boolean    @default(true)
  notifyWhatsapp Boolean    @default(true)
  notifyPush     Boolean    @default(true)
  notifyPopup    Boolean    @default(true)

  @@unique([userId, tagId])
}

model PushSubscription {
  id        String   @id @default(cuid())
  userId    String
  endpoint  String   @unique
  p256dh    String
  auth      String
  createdAt DateTime @default(now())
}
```

---

## 5. Prompt Pronto para o Google Antigravity

Salve este arquivo em `docs/features/gestao-demandas.md` e cole no chat do Antigravity:

```text
/plan Leia @docs/features/gestao-demandas.md e inspecione os arquivos atuais da aba Demandas no projeto.
Crie um plano em 3 fases pequenas mantendo 100% do layout claro (Light Mode) atual:
1. Filtros avançados (Status, Fase, Prioridade, Setor/Tag sem #, Responsável, RA) + aba "Minhas demandas" + cadastro manual alinhado ao Portal do Cidadão.
2. Tela/modal "Relatório de Demandas" com seleção de colunas ("Marcar todos"), filtros combinados, Exportar Excel (.xlsx/.csv) e visualização limpa de Impressão.
3. Tags coloridas por setor (sem #) + preferências de notificação por usuário + disparo automático por setor (Pop-up, Web Push Mobile via Service Worker, WhatsApp e E-mail) + atualização ao cidadão em 1 clique.

NÃO altere o tema visual claro atual para escuro e NÃO remova nenhuma funcionalidade existente. Aguarde minha aprovação antes de editar o código.
```