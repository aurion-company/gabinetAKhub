import test from 'node:test';
import assert from 'node:assert/strict';
import { connect, reset, config, phone, skip } from './db.mjs';
import { createCampaign, changeCampaignStatus } from '../../lib/sms/campaigns.mjs';
import { registerOptOut } from '../../lib/sms/opt-out.mjs';

test('campanhas (PostgreSQL)', { skip }, async (t) => {
  const prisma = connect();
  let cabinet;
  t.beforeEach(async () => { cabinet = await reset(prisma); });
  t.after(() => prisma.$disconnect());
  const input = (extra) => ({
    prisma, config, cabinetId: cabinet.id, name: 'Mutirao', message: 'Oi', phones: [phone(1), phone(2)], ...extra,
  });

  await t.test('cria em rascunho, com opt-out registrado e custo só dos válidos', async () => {
    await registerOptOut(prisma, phone(3), 'manual');
    const { campaign, created, summary } = await createCampaign(
      input({ phones: [phone(1), phone(1), phone(2), phone(3), 'x'] })
    );
    assert.equal(created, true);
    assert.equal(campaign.status, 'draft');
    assert.equal(campaign.totalRecipients, 2);
    assert.equal(campaign.estimatedCostCents, 15);
    assert.equal(summary.duplicates, 1);
    const rows = await prisma.smsDispatchLog.findMany({ orderBy: { phoneE164: 'asc' } });
    assert.deepEqual(
      rows.map((r) => [r.phoneE164, r.status, r.estimatedCostCents]),
      [[phone(1), 'pending', 8], [phone(2), 'pending', 8], [phone(3), 'opted_out', 0]]
    );
    assert.match(rows[0].idempotencyKey, /^[0-9a-f]{64}$/);
  });

  await t.test('clique duplo não cria a campanha duas vezes', async () => {
    const results = await Promise.all([createCampaign(input()), createCampaign(input())]);
    assert.equal(results[0].campaign.id, results[1].campaign.id);
    assert.deepEqual(results.map((r) => r.created).sort(), [false, true]);
    assert.equal(await prisma.smsDispatchLog.count(), 2);
  });

  await t.test('recusa texto com acento e não grava nada', async () => {
    await assert.rejects(createCampaign(input({ message: 'Reunião' })), { code: 'INVALID_TEXT' });
    assert.equal(await prisma.smsCampaign.count(), 0);
  });

  await t.test('recusa sem custo configurado e sem destinatário válido', async () => {
    await assert.rejects(
      createCampaign(input({ config: { ...config, costPerSegmentCents: null } })),
      { code: 'COST_NOT_CONFIGURED' }
    );
    await assert.rejects(createCampaign(input({ phones: ['x'] })), { code: 'NO_RECIPIENTS' });
  });

  await t.test('só muda de status por caminhos permitidos e no gabinete dono', async () => {
    const { campaign } = await createCampaign(input());
    const change = (status, cabinetId = cabinet.id) =>
      changeCampaignStatus({ prisma, campaignId: campaign.id, cabinetId, status });
    await assert.rejects(change('running', 'outro'), { code: 'INVALID_TRANSITION' });
    assert.ok((await change('running')).startedAt);
    assert.equal((await change('paused')).status, 'paused');
    assert.equal((await change('canceled')).status, 'canceled');
    await assert.rejects(change('running'), { code: 'INVALID_TRANSITION' });
  });
});
