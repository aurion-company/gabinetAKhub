# Campanhas de SMS em fila

Código em `lib/sms`. Nada é enviado sozinho: o site não liga o worker, a campanha nasce em
rascunho e o provedor real exige `SMS_REAL_SENDING_ENABLED="true"`. A tela Campanhas SMS do
painel ainda é demonstrativa e não usa este módulo.

## Fluxo

1. `createCampaign` valida o texto, normaliza os telefones, separa duplicados e opt-out e grava a
   campanha em rascunho com um registro por pessoa.
2. `changeCampaignStatus(..., 'running')` libera a campanha. Também dá para pausar e cancelar.
3. O worker (`npm run sms:worker`) envia um por um, respeitando intervalo e lotes.
4. O webhook atualiza a entrega e registra quem pediu para sair.

## Regras

- **Telefone:** só celular do Brasil, gravado como `+55DDD9XXXXXXXX`. Números antigos sem o nono
  dígito recebem o 9.
- **Texto:** só o alfabeto GSM-7. `ã á â ç í ó õ ú ê ô` e emojis bloqueiam; `é à ù ñ ü` existem no
  alfabeto e passam. `^ { } \ [ ] ~ | €` contam como dois caracteres. `{nome}` é bloqueado, porque
  não há personalização.
- **Repetição:** a mesma pessoa recebe no máximo um envio por campanha. Criar de novo com o mesmo
  gabinete, nome e texto devolve a campanha existente.
- **Opt-out:** vale para todas as campanhas e gabinetes e é consultado antes de cada chamada ao
  provedor. Se a consulta falhar, nada é enviado.
- **Novas tentativas:** HTTP 429, 500, 503 e falha de conexão voltam para a fila com espera
  crescente. Erros 401 a 404 param o worker sem perder a fila.
- **Resultado incerto** (timeout, 502, 504, queda do worker): vira `failed` com código
  `UNCONFIRMED_*` e não é repetido, para não mandar dois SMS. Se o provedor garantir idempotência
  pela referência, use `SMS_PROVIDER_IDEMPOTENT="true"` para repetir.
- **Custo:** arredondado para cima por envio e, na campanha, só no total. Por isso a soma dos envios
  pode passar do total da campanha.

## Simulação com CSV

```
npm run sms:dry-run -- --csv tests/sms/fixtures/contatos.csv --texto "Reuniao hoje as 19h" --opt-out tests/sms/fixtures/opt-out.csv --custo 8
```

Não envia nem grava nada. O valor de `--custo` é só exemplo: use o preço do contrato, em centavos.

## Webhook

`POST /api/public/sms/webhook`, com `Authorization: Bearer <SMS_WEBHOOK_SECRET>` ou
`x-sms-signature: sha256=<HMAC do corpo>`. Sem o segredo configurado, responde 503.

```json
{ "events": [
  { "messageId": "abc", "status": "delivered" },
  { "messageId": "def", "status": "failed", "errorCode": "30003" },
  { "from": "+5561900000001", "text": "SAIR" }
] }
```

Cada provedor usa nomes próprios de campos. Ao contratar um, ajuste `buildBody` e `parseMessageId`
em `lib/sms/providers.mjs` e a leitura dos eventos em `lib/sms/webhook.mjs`.

## Banco

A migração está em `prisma/migrations/20261228030000_sms_campaigns` e só cria tabelas novas. O
container do site roda `prisma db push` ao iniciar, então o deploy cria essas tabelas a partir do
`schema.prisma`, sem usar a migração. Use um caminho ou o outro: rodar o SQL depois do deploy falha
porque as tabelas já existem.

## Testes

`SMS_TEST_DATABASE_URL=postgresql://... npm run test:sms`, com um PostgreSQL local descartável que
já tenha o schema. Sem a variável, os testes de banco são pulados.
