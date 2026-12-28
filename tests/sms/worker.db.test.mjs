import test from 'node:test';
import assert from 'node:assert/strict';
import { connect, reset, config, phone, skip } from './db.mjs';
import { createCampaign, changeCampaignStatus } from '../../lib/sms/campaigns.mjs';
import { registerOptOut } from '../../lib/sms/opt-out.mjs';
import { runSmsWorker, backoffDelay } from '../../lib/sms/worker.mjs';

test('backoff dobra, respeita o teto e o pedido do provedor', () => {
  const opts = { backoffBaseMs: 1000, backoffMaxMs: 5000 };
  assert.equal(backoffDelay(1, opts, { random: () => 1 }), 1000);
  assert.equal(backoffDelay(3, opts, { random: () => 1 }), 4000);
  assert.equal(backoffDelay(9, opts, { random: () => 1 }), 5000);
  assert.equal(backoffDelay(3, opts, { random: () => 0 }), 2000);
  assert.equal(backoffDelay(1, opts, { random: () => 1, retryAfterMs: 90_000 }), 90_000);
});

test('worker (PostgreSQL)', { skip }, async (t) => {
  const prisma = connect();
  let cabinet;
  let clock;
  let sleeps;
  t.beforeEach(async () => {
    cabinet = await reset(prisma);
    clock = Date.now() + 1000;
    sleeps = [];
  });
  t.after(() => prisma.$disconnect());

  const running = async (phones, name = 'C', message = 'Oi') => {
    const { campaign } = await createCampaign({ prisma, config, cabinetId: cabinet.id, name, message, phones });
    await changeCampaignStatus({ prisma, campaignId: campaign.id, cabinetId: cabinet.id, status: 'running' });
    return campaign;
  };
  const fakeProvider = (respond = () => ({ outcome: 'accepted' })) => {
    const calls = [];
    return {
      name: 'fake',
      calls,
      async send(msg) {
        calls.push(msg);
        const r = await respond(msg, calls.length);
        return r.outcome === 'accepted' ? { providerMessageId: `id-${calls.length}`, ...r } : r;
      },
    };
  };
  const run = (provider, extra = {}) =>
    runSmsWorker({
      prisma, provider, config, once: true, random: () => 1,
      now: () => new Date(clock),
      sleep: async (ms) => { sleeps.push(ms); clock += ms; },
      ...extra,
    });
  const rows = () => prisma.smsDispatchLog.findMany({ orderBy: { phoneE164: 'asc' } });

  await t.test('envia, grava o id do provedor e conclui a campanha', async () => {
    const campaign = await running([phone(1)]);
    const provider = fakeProvider();
    await run(provider);
    const [row] = await rows();
    assert.deepEqual(provider.calls, [{ to: phone(1), text: 'Oi', reference: row.idempotencyKey }]);
    assert.equal(row.status, 'sent');
    assert.equal(row.providerMessageId, 'id-1');
    assert.equal(row.provider, 'fake');
    assert.equal(row.attempts, 1);
    assert.equal(row.lockedBy, null);
    assert.equal((await prisma.smsCampaign.findUnique({ where: { id: campaign.id } })).status, 'completed');
  });

  await t.test('não envia rascunho nem campanha pausada', async () => {
    await createCampaign({ prisma, config, cabinetId: cabinet.id, name: 'R', message: 'Oi', phones: [phone(1)] });
    const c = await running([phone(2)]);
    await changeCampaignStatus({ prisma, campaignId: c.id, cabinetId: cabinet.id, status: 'paused' });
    const provider = fakeProvider();
    await run(provider);
    assert.equal(provider.calls.length, 0);
  });

  await t.test('espera entre envios e entre lotes', async () => {
    await running([1, 2, 3, 4, 5].map(phone));
    await run(fakeProvider());
    assert.deepEqual(sleeps, [100, 5000, 100, 5000, 100]);
  });

  await t.test('opt-out no meio da campanha impede os próximos envios', async () => {
    await running([1, 2, 3].map(phone));
    const provider = fakeProvider(async (_m, n) => {
      if (n === 1) {
        const rest = [1, 2, 3].map(phone).filter((p) => p !== provider.calls[0].to);
        // direto na tabela, para provar que a checagem do worker basta sozinha
        await prisma.smsOptOut.createMany({ data: rest.map((p) => ({ phoneE164: p, source: 'manual' })) });
      }
      return { outcome: 'accepted' };
    });
    await run(provider);
    assert.equal(provider.calls.length, 1);
    assert.deepEqual((await rows()).map((r) => r.status).sort(), ['opted_out', 'opted_out', 'sent']);
  });

  await t.test('se a checagem de opt-out falhar, não envia', async () => {
    await running([phone(1)]);
    const provider = fakeProvider();
    const broken = new Proxy(prisma, {
      get: (target, key) =>
        key === 'smsOptOut' ? { findUnique: async () => { throw new Error('banco fora'); } } : target[key],
    });
    await assert.rejects(run(provider, { prisma: broken }), /banco fora/);
    assert.equal(provider.calls.length, 0);
    assert.equal((await rows())[0].status, 'pending');
  });

  await t.test('tenta de novo com espera crescente até funcionar', async () => {
    await running([phone(1)]);
    const provider = fakeProvider((_m, n) => (n < 3 ? { outcome: 'retry', errorCode: 'HTTP_503' } : { outcome: 'accepted' }));
    await run(provider);
    let [row] = await rows();
    assert.equal(row.status, 'pending');
    assert.equal(row.lastErrorCode, 'HTTP_503');
    assert.equal(provider.calls.length, 1);
    clock = row.nextAttemptAt.getTime();
    await run(provider);
    clock += 1500; // segunda espera é de 2000
    await run(provider);
    assert.equal(provider.calls.length, 2);
    clock += 1000;
    await run(provider);
    [row] = await rows();
    assert.equal(row.status, 'sent');
    assert.equal(row.attempts, 3);
    assert.equal(row.lastErrorCode, null);
  });

  await t.test('desiste depois do máximo de tentativas', async () => {
    await running([phone(1)]);
    const provider = fakeProvider(() => ({ outcome: 'retry', errorCode: 'HTTP_500' }));
    for (let i = 0; i < 5; i += 1) { await run(provider); clock += 60_000; }
    assert.equal(provider.calls.length, 3);
    assert.equal((await rows())[0].status, 'failed');
  });

  await t.test('recusa definitiva não é repetida', async () => {
    await running([phone(1)]);
    const provider = fakeProvider(() => ({ outcome: 'rejected', errorCode: 'HTTP_400' }));
    await run(provider);
    assert.equal((await rows())[0].status, 'failed');
    assert.equal((await rows())[0].lastErrorCode, 'HTTP_400');
  });

  await t.test('resultado desconhecido não é repetido, para não duplicar o SMS', async () => {
    await running([phone(1)]);
    await run(fakeProvider(() => ({ outcome: 'unknown', errorCode: 'TIMEOUT' })));
    const [row] = await rows();
    assert.equal(row.status, 'failed');
    assert.equal(row.lastErrorCode, 'UNCONFIRMED_TIMEOUT');
  });

  await t.test('resultado desconhecido é repetido se o provedor for idempotente', async () => {
    await running([phone(1)]);
    await run(fakeProvider(() => ({ outcome: 'unknown', errorCode: 'TIMEOUT' })), {
      config: { ...config, providerIdempotent: true },
    });
    assert.equal((await rows())[0].status, 'pending');
  });

  await t.test('credencial inválida para o worker sem queimar a lista', async () => {
    await running([1, 2, 3].map(phone));
    const provider = fakeProvider(() => ({ outcome: 'halt', errorCode: 'HTTP_401' }));
    await assert.rejects(run(provider), /HTTP_401/);
    assert.equal(provider.calls.length, 1);
    for (const r of await rows()) {
      assert.deepEqual([r.status, r.attempts, r.lockedBy, r.sendingAt], ['pending', 0, null, null]);
    }
  });

  await t.test('dois workers ao mesmo tempo não repetem ninguém', async () => {
    await running(Array.from({ length: 30 }, (_, i) => phone(i)));
    const provider = fakeProvider(async () => { await new Promise((r) => setTimeout(r, 5)); return { outcome: 'accepted' }; });
    await Promise.all([run(provider), run(provider), run(provider)]);
    assert.equal(provider.calls.length, 30);
    assert.equal(new Set(provider.calls.map((c) => c.to)).size, 30);
  });

  await t.test('queda durante o envio vira não confirmado; queda antes do envio é retomada', async () => {
    await running([phone(1), phone(2)]);
    const [a, b] = await rows();
    const old = { lockedBy: 'morto', lockedUntil: new Date(clock - 1) };
    await prisma.smsDispatchLog.update({ where: { id: a.id }, data: { ...old, sendingAt: new Date(clock - 9) } });
    await prisma.smsDispatchLog.update({ where: { id: b.id }, data: old });
    const provider = fakeProvider();
    await run(provider);
    assert.deepEqual(provider.calls.map((c) => c.to), [phone(2)]);
    assert.deepEqual((await rows()).map((r) => [r.status, r.lastErrorCode]), [
      ['failed', 'UNCONFIRMED_WORKER_STOPPED'],
      ['sent', null],
    ]);
  });

  await t.test('não mexe em envio reservado por outro worker ativo', async () => {
    await running([phone(1)]);
    await prisma.smsDispatchLog.updateMany({ data: { lockedBy: 'outro', lockedUntil: new Date(clock + 60_000), sendingAt: new Date(clock) } });
    const provider = fakeProvider();
    await run(provider);
    assert.equal(provider.calls.length, 0);
    assert.equal((await rows())[0].status, 'pending');
  });

  await t.test('pausar durante a campanha interrompe na hora', async () => {
    const c = await running([1, 2, 3].map(phone));
    const provider = fakeProvider(async () => {
      await changeCampaignStatus({ prisma, campaignId: c.id, cabinetId: cabinet.id, status: 'paused' });
      return { outcome: 'accepted' };
    });
    await run(provider);
    assert.equal(provider.calls.length, 1);
  });

  await t.test('pausa a campanha se o texto gravado for inválido', async () => {
    const c = await running([phone(1)]);
    await prisma.smsCampaign.update({ where: { id: c.id }, data: { message: 'Reunião' } });
    const provider = fakeProvider();
    await run(provider);
    assert.equal(provider.calls.length, 0);
    assert.equal((await prisma.smsCampaign.findUnique({ where: { id: c.id } })).status, 'paused');
    assert.equal((await rows())[0].status, 'pending');
  });

  await t.test('não rebaixa um status que o webhook já atualizou', async () => {
    await running([phone(1)]);
    const provider = fakeProvider(async () => {
      await prisma.smsDispatchLog.updateMany({ data: { status: 'delivered' } });
      return { outcome: 'accepted' };
    });
    await run(provider);
    const [row] = await rows();
    assert.equal(row.status, 'delivered');
    assert.equal(row.providerMessageId, 'id-1');
    assert.equal(row.lockedBy, null);
  });

  await t.test('para quando recebe o sinal de desligar', async () => {
    await running([1, 2, 3].map(phone));
    const ctrl = new AbortController();
    const provider = fakeProvider(() => { ctrl.abort(); return { outcome: 'accepted' }; });
    await run(provider, { once: false, signal: ctrl.signal });
    assert.equal(provider.calls.length, 1);
    assert.equal((await rows()).filter((r) => r.status === 'sent').length, 1);
  });

  await t.test('registrar opt-out bloqueia os pendentes de todas as campanhas', async () => {
    await running([phone(1)], 'A');
    await running([phone(1)], 'B');
    await registerOptOut(prisma, phone(1), 'manual');
    await registerOptOut(prisma, phone(1), 'manual');
    assert.deepEqual((await rows()).map((r) => r.status), ['opted_out', 'opted_out']);
    assert.equal(await prisma.smsOptOut.count(), 1);
  });
});
