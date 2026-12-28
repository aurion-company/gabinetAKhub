import test from 'node:test';
import assert from 'node:assert/strict';
import { readSmsConfig } from '../../lib/sms/config.mjs';

test('usa padrões seguros sem nenhuma variável', () => {
  const c = readSmsConfig({});
  assert.equal(c.maxSeptets, 160);
  assert.equal(c.costPerSegmentCents, null);
  assert.equal(c.providerIdempotent, false);
  assert.ok(c.batchSize > 0 && c.sendIntervalMs > 0 && c.maxAttempts > 0);
});

test('lê valores configurados, inclusive custo com vírgula ou ponto', () => {
  const c = readSmsConfig({ SMS_BATCH_SIZE: '10', SMS_SEND_INTERVAL_MS: '0', SMS_COST_PER_SEGMENT_CENTS: '7,5' });
  assert.equal(c.batchSize, 10);
  assert.equal(c.sendIntervalMs, 0);
  assert.equal(c.costPerSegmentCents, 7.5);
});

for (const [k, v] of [
  ['SMS_BATCH_SIZE', '0'],
  ['SMS_BATCH_SIZE', 'abc'],
  ['SMS_SEND_INTERVAL_MS', '-1'],
  ['SMS_COST_PER_SEGMENT_CENTS', 'x'],
]) {
  test(`recusa ${k}=${v} em vez de adivinhar`, () => {
    assert.throws(() => readSmsConfig({ [k]: v }), new RegExp(k));
  });
}
