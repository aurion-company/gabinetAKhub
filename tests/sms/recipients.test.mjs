import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyRecipients, estimateCostCents } from '../../lib/sms/recipients.mjs';

test('separa válidos, duplicados, inválidos e opt-out sem contar ninguém duas vezes', () => {
  const r = classifyRecipients(
    ['61900000001', '+55 61 90000-0001', '61900000002', '61900000002', '61 3000-0001', '', '61900000003'],
    new Set(['+5561900000002'])
  );
  assert.deepEqual(r.valid, ['+5561900000001', '+5561900000003']);
  assert.deepEqual(r.optedOut, ['+5561900000002']);
  assert.equal(r.duplicates, 2);
  assert.deepEqual(r.invalid, { NOT_MOBILE: 1, EMPTY: 1 });
  assert.equal(r.total, 7);
});

test('arredonda o custo total para cima, só no fim', () => {
  assert.equal(estimateCostCents({ messages: 3, segments: 1, costPerSegmentCents: 7.5 }), 23);
  assert.equal(estimateCostCents({ messages: 100, segments: 2, costPerSegmentCents: 8 }), 1600);
  // 0.07*100 em ponto flutuante dá 7.000000000000001: não pode virar 8
  assert.equal(estimateCostCents({ messages: 100, segments: 1, costPerSegmentCents: 0.07 }), 7);
});
