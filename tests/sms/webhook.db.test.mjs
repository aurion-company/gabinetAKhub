import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { connect, reset, config, phone, skip } from './db.mjs';
import { createCampaign } from '../../lib/sms/campaigns.mjs';
import { handleSmsWebhook, isOptOutMessage } from '../../lib/sms/webhook.mjs';

const SECRET = 'segredo-de-teste';
const bearer = { authorization: `Bearer ${SECRET}` };
const call = (body, { headers = bearer, secret = SECRET, prisma = null } = {}) =>
  handleSmsWebhook({
    prisma, secret, headers: new Headers(headers),
    rawBody: typeof body === 'string' ? body : JSON.stringify(body),
  });

for (const text of ['SAIR', 'sair.', ' Pare ', 'PARAR', 'stop', 'Cancelar', 'Quero sair da lista', 'Não quero receber', 'nao me mande mais', 'descadastrar', 'para de mandar mensagem']) {
  test(`"${text}" é opt-out`, () => assert.equal(isOptOutMessage(text), true));
}
for (const text of ['Vou sair de casa agora', 'Obrigado!', 'Não entendi', 'Para que serve?', '']) {
  test(`"${text}" não é opt-out`, () => assert.equal(isOptOutMessage(text), false));
}

test('sem segredo configurado o webhook fica fechado', async () => {
  assert.equal((await call({}, { secret: null })).status, 503);
});
test('recusa sem credencial, com token errado ou assinatura errada', async () => {
  assert.equal((await call({}, { headers: {} })).status, 401);
  assert.equal((await call({}, { headers: { authorization: 'Bearer x' } })).status, 401);
  assert.equal((await call({}, { headers: { 'x-sms-signature': 'sha256=00' } })).status, 401);
});
test('recusa JSON inválido', async () => {
  assert.equal((await call('{')).status, 400);
  assert.equal((await call('null')).status, 400);
});

test('webhook (PostgreSQL)', { skip }, async (t) => {
  const prisma = connect();
  let row;
  t.beforeEach(async () => {
    const cabinet = await reset(prisma);
    await createCampaign({ prisma, config, cabinetId: cabinet.id, name: 'C', message: 'Oi', phones: [phone(1)] });
    const [{ id }] = await prisma.smsDispatchLog.findMany();
    row = await prisma.smsDispatchLog.update({ where: { id }, data: { status: 'sent', providerMessageId: 'm1' } });
  });
  t.after(() => prisma.$disconnect());
  const post = async (body, opts) => call(body, { prisma, ...opts });
  const current = () => prisma.smsDispatchLog.findUnique({ where: { id: row.id } });

  await t.test('aceita assinatura HMAC do corpo', async () => {
    const body = JSON.stringify({ messageId: 'm1', status: 'delivered' });
    const sig = crypto.createHmac('sha256', SECRET).update(body).digest('hex');
    assert.equal((await post(body, { headers: { 'x-sms-signature': `sha256=${sig}` } })).status, 200);
    assert.equal((await current()).status, 'delivered');
  });

  await t.test('marca entregue e não volta atrás com evento atrasado', async () => {
    await post({ messageId: 'm1', status: 'DELIVRD' });
    await post({ messageId: 'm1', status: 'failed' });
    await post({ messageId: 'm1', status: 'sent' });
    const r = await current();
    assert.equal(r.status, 'delivered');
    assert.ok(r.deliveredAt);
  });

  await t.test('marca falha com o código do provedor e aceita entrega posterior', async () => {
    await post({ messageId: 'm1', status: 'undelivered', errorCode: 30003 });
    assert.deepEqual([(await current()).status, (await current()).lastErrorCode], ['failed', '30003']);
    await post({ messageId: 'm1', status: 'delivered' });
    assert.equal((await current()).status, 'delivered');
  });

  await t.test('acha o envio pela nossa referência', async () => {
    await post({ reference: row.idempotencyKey, status: 'delivered' });
    assert.equal((await current()).status, 'delivered');
  });

  await t.test('processa lista e informa o que ignorou', async () => {
    const r = await post({
      events: [
        { messageId: 'm1', status: 'delivered' },
        { messageId: 'nao-existe', status: 'delivered' },
        { messageId: 'm1', status: 'xyz' },
        { from: phone(1), text: 'Obrigado' },
        null,
      ],
    });
    assert.deepEqual(r.body, { received: 5, updated: 1, optOuts: 0, ignored: 4 });
  });

  await t.test('resposta SAIR registra opt-out e cancela pendentes, sem apagar o que já foi enviado', async () => {
    const cabinet = await prisma.cabinet.findFirst({ where: { name: 'TESTE SMS' } });
    const { campaign } = await createCampaign({ prisma, config, cabinetId: cabinet.id, name: 'D', message: 'Oi', phones: [phone(1)] });
    const r = await post({ from: phone(1).slice(1), text: 'Sair' });
    assert.equal(r.body.optOuts, 1);
    const [opt] = await prisma.smsOptOut.findMany();
    assert.deepEqual([opt.phoneE164, opt.source], [phone(1), 'webhook_reply']);
    assert.equal((await current()).status, 'sent');
    const [other] = await prisma.smsDispatchLog.findMany({ where: { campaignId: campaign.id } });
    assert.equal(other.status, 'opted_out');
  });

  await t.test('descadastro avisado pelo provedor também registra opt-out', async () => {
    await post({ messageId: 'm1', status: 'unsubscribed' });
    assert.equal((await current()).status, 'opted_out');
    assert.equal((await prisma.smsOptOut.findFirst()).phoneE164, phone(1));
  });
});
