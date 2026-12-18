# Módulo: Agenda do Mandato (GabinetAK HUB)

> **Objetivo:** Especificação técnica e funcional para evoluir a aba **Agenda do Mandato** dentro do CRM Interno (`Demandas & Gabinete > Agenda do Mandato`), replicando as funcionalidades de **Integração Google (Unidirecional)**, **Configurações com Alarme/Notificação Diária**, **Impressão e Compartilhamento via WhatsApp** e **Exclusão por Período**.

---

## 1. Regras de Negócio e Restrições (OBRIGATÓRIAS)

1. **Sincronização Google Calendar ESTRITAMENTE Unidirecional (`Sistema → Google`)**
   - **Permitido:** Criar, atualizar e remover **apenas** os eventos originados dentro do **GabinetAK HUB** em uma agenda dedicada no Google Calendar do usuário (ex.: `"Agenda Mandato AK"`).
   - **PROIBIDO:** Ler, listar, importar ou exibir eventos pessoais da conta Google do usuário dentro do GabinetAK HUB. Nenhuma agenda pessoal do celular deve jamais aparecer no sistema.
   - **Implementação de segurança:** Não criar webhooks/canais de *watch* recebendo alterações do Google (`events.watch`) nem rotinas de `events.list` para importar compromissos externos. Usar escopo mínimo do Google OAuth sempre que possível (ex.: `https://www.googleapis.com/auth/calendar.app.created` ou `calendar.events` apenas para escrita nos eventos criados pelo próprio app, armazenando o `googleEventId` retornado no banco).

2. **LGPD e Isolamento de Dados**
   - Cada usuário só integra sua própria conta Google (via OAuth 2.0), e os tokens (`access_token` / `refresh_token`) devem ser armazenados criptografados no banco ou em variáveis seguras.
   - Ao desconectar o Google Calendar, revogar o token e parar novos envios.

---

## 2. Interface e Fluxos (Baseado nos Prints de Referência)

### 2.1 Barra de Ações do Topo da Agenda
Manter os controles principais no cabeçalho da tela da Agenda (seguindo o design system minimalista do GabinetAK HUB):
- **Botão Imprimir / Compartilhar** (ícone de impressora) → abre o modal **Imprimir Agenda**.
- **Botão Configurações** (ícone de engrenagem) → abre o modal **Configurações da Agenda**.
- **Navegação:** `Hoje`, `<` (anterior), `>` (próximo).
- **Menu de Mais Opções (`⋮`)** com 2 ações:
  1. `Integrar com Google` (ícone do Google) → abre fluxo de conexão/status da sincronização **somente ida (`Sistema → Google`)**.
  2. `Excluir eventos por período` (texto em vermelho + ícone lixeira) → abre modal para exclusão em lote por intervalo de datas e filtro de agenda.

### 2.2 Modal: Configurações da Agenda (Engrenagem)
Campos e comportamentos:
- **Checkbox:** `Notificar diariamente (Agenda do dia)` — ativa/desativa o disparo automático diário.
- **Select:** `Horário de Notificação` — lista de horários cheios (ex.: `06:00`, `07:00`, `08:00`, ..., `20:00`), padrão `7 horas`.
- **Multi-select:** `Agenda a ser notificada` — seleção de quais agendas internas entram no resumo diário (ex.: *Agenda Deputado*, *Chefia de Gabinete*, *Saúde*, *Educação*, *Plenário*).
- **Lista dinâmica:** `Telefones para Notificação` — botão `Adicionar telefone para Notificação`, permitindo cadastrar múltiplos números de WhatsApp (com máscara DDI+DDD e opção de remover).
- **Divisor horizontal**
- **Checkbox:** `Permitir arrastar e soltar eventos` — habilita/desabilita *drag-and-drop* na grade do calendário.
- **Rodapé:** botões `Cancelar` e `Salvar`.

### 2.3 Modal: Imprimir e Compartilhar Agenda (Impressora)
Campos e comportamentos:
- **Ícone central de impressora** + título `Imprimir Agenda` + subtítulo *"Selecione uma das modalidades para imprimir a agenda."*
- **Select de filtro:** `Todas as agendas` (ou selecionar uma agenda específica).
- **Botões de período:** `Dia` | `Semana` | `Mês` | `Fechar`.
  - Ao clicar em `Dia`, `Semana` ou `Mês`, gera visualização de impressão limpa (`window.print()` / `@media print`) apenas com os compromissos do período e agenda selecionada.
- **Divisor com texto:** `OU`
- **Botão verde:** `Enviar via WhatsApp` (ícone WhatsApp).
  - Monta um texto formatado e limpo da agenda do período selecionado (ex.: título, data, horário, local/RA e observações) e:
    - Abre o link `https://wa.me/?text=...` (ou envia diretamente via instância WhatsApp/Evolution conectada, se o usuário escolher um destinatário).

### 2.4 Modal: Excluir Eventos por Período (`⋮ > Excluir eventos por período`)
- **Inputs:** Data inicial (`startDate`), Data final (`endDate`), Select de Agenda (opcional: todas ou específica).
- **Trava de segurança:** Mostrar prévia com a quantidade de eventos que serão apagados e exigir confirmação explícita antes de excluir.
- Se um evento excluído tiver `googleEventId`, disparar também a remoção correspondente no Google Calendar do usuário vinculado.

---

## 3. Modelagem de Banco de Dados (Prisma / PostgreSQL)

Sugestão de adição ao `prisma/schema.prisma`:

```prisma
model Calendar {
  id          String          @id @default(cuid())
  name        String
  color       String          @default("#2563EB")
  isActive    Boolean         @default(true)
  events      CalendarEvent[]
  createdAt   DateTime        @default(now())
  updatedAt   DateTime        @updatedAt
}

model CalendarEvent {
  id            String   @id @default(cuid())
  calendarId    String
  calendar      Calendar @relation(fields: [calendarId], references: [id], onDelete: Cascade)
  title         String
  description   String?
  location      String?
  startAt       DateTime
  endAt         DateTime
  allDay        Boolean  @default(false)
  createdById   String?
  // Sincronização unidirecional (Sistema -> Google)
  googleSynced  Boolean  @default(false)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  googleLinks   GoogleEventLink[]
}

model CalendarSettings {
  id                   String   @id @default(cuid())
  userId               String   @unique
  dailyNotifyEnabled   Boolean  @default(false)
  notifyHour           Int      @default(7) // Ex: 7 = 07:00
  notifyCalendarIds    String[] @default([])
  notifyPhones         String[] @default([]) // Formato E.164 (ex: 5561999999999)
  allowDragAndDrop     Boolean  @default(true)
  updatedAt            DateTime @updatedAt
}

model GoogleCalendarIntegration {
  id               String   @id @default(cuid())
  userId           String   @unique
  googleEmail      String?
  targetCalendarId String?  // ID da agenda secundária criada pelo app no Google do usuário
  accessTokenEnc   String   // Criptografado
  refreshTokenEnc  String?  // Criptografado
  tokenExpiresAt   DateTime?
  isEnabled        Boolean  @default(true)
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  eventLinks       GoogleEventLink[]
}

model GoogleEventLink {
  id            String                    @id @default(cuid())
  integrationId String
  integration   GoogleCalendarIntegration @relation(fields: [integrationId], references: [id], onDelete: Cascade)
  eventId       String
  event         CalendarEvent             @relation(fields: [eventId], references: [id], onDelete: Cascade)
  googleEventId String
  lastSyncedAt  DateTime                  @default(now())

  @@unique([integrationId, eventId])
}
```

---

## 4. Rotas de API Necessárias (Next.js Route Handlers)

- **Configurações da Agenda:**
  - `GET /api/agenda/settings` — retorna as configurações do usuário logado.
  - `PUT /api/agenda/settings` — valida com Zod e salva notificação diária, horário, agendas selecionadas, telefones e `allowDragAndDrop`.
- **Integração Google (SOMENTE IDA):**
  - `GET /api/agenda/google/auth` — inicia OAuth 2.0 com escopo restrito.
  - `GET /api/agenda/google/callback` — salva tokens criptografados e cria a agenda secundária `"Agenda Mandato AK"` no Google do usuário.
  - `GET /api/agenda/google/status` — retorna apenas `{ connected: boolean, email?: string }`.
  - `DELETE /api/agenda/google/disconnect` — revoga token e remove o vínculo.
  - **Serviço interno `pushEventToGoogle(event)`** — chamado apenas em `POST / PATCH / DELETE` de eventos criados no sistema. **Não expor nenhuma rota de importação/pull do Google.**
- **Compartilhar e Excluir em Lote:**
  - `GET /api/agenda/export?calendarId=&range=day|week|month&date=` — devolve dados estruturados para impressão ou texto pronto para WhatsApp.
  - `POST /api/agenda/events/bulk-delete` — recebe `{ startDate, endDate, calendarId?, confirm: true }`, remove eventos do banco e apaga seus respectivos `googleEventId` via API.
- **Job Diário de Notificação (Cron / Activepieces):**
  - Endpoint protegido por segredo (`POST /api/agenda/cron/daily-notify`): verifica usuários com `dailyNotifyEnabled = true` e `notifyHour == horaAtual (America/Sao_Paulo)`, monta o resumo do dia das agendas selecionadas e envia para cada número em `notifyPhones` (via WhatsApp API/Evolution/Activepieces).

---

## 5. Prompt Pronto para o Google Antigravity

Copie e cole no chat do Antigravity após salvar este arquivo em `docs/features/agenda-mandato.md`:

```text
/plan Leia @docs/features/agenda-mandato.md e inspecione os arquivos atuais da Agenda no projeto.
Crie um plano em 3 fases pequenas para implementar:
1. Schema Prisma + Configurações da Agenda (engrenagem) com notificação diária, telefones e drag-and-drop.
2. Modal Imprimir/Compartilhar Agenda (Dia/Semana/Mês + Enviar via WhatsApp) + Excluir eventos por período (menu ⋮).
3. Integração Google Calendar ESTRITAMENTE unidirecional (Sistema -> Google): eventos do sistema vão para uma agenda dedicada no Google do usuário, mas NUNCA leia, importe ou exiba eventos pessoais do Google dentro do sistema.

Não remova nenhuma funcionalidade existente da agenda atual. Aguarde minha aprovação antes de editar o código.
```