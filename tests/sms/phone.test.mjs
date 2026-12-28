import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhoneE164, maskPhone } from '../../lib/sms/phone.mjs';

const ok = (raw, e164) =>
  test(`normaliza "${raw}" para ${e164}`, () => {
    assert.deepEqual(normalizePhoneE164(raw), { ok: true, e164 });
  });
const bad = (raw, reason) =>
  test(`rejeita "${raw}" por ${reason}`, () => {
    assert.deepEqual(normalizePhoneE164(raw), { ok: false, reason });
  });

ok('(61) 90000-0001', '+5561900000001');
ok('+55 61 90000-0001', '+5561900000001');
ok('5561900000001', '+5561900000001');
ok('061 90000-0001', '+5561900000001');
ok('0055 61 90000-0001', '+5561900000001');
// Celular salvo sem o nono dígito (comum em listas exportadas do WhatsApp)
ok('61 8000-0001', '+5561980000001');
ok('556180000001', '+5561980000001');
// DDD 55 (Santa Maria/RS) não pode ser confundido com o código do país
ok('55 90000-0001', '+5555900000001');
ok('+55 55 90000-0001', '+5555900000001');

bad('', 'EMPTY');
bad(null, 'EMPTY');
bad('90000-0001', 'MISSING_AREA_CODE');
bad('+55 90000-0001', 'MISSING_AREA_CODE');
bad('61 3000-0001', 'NOT_MOBILE');
bad('20 90000-0001', 'INVALID_AREA_CODE');
bad('+1 415 555 0100', 'UNSUPPORTED_COUNTRY');
bad('5,56199E+12', 'INVALID_FORMAT');
bad('619000000012345', 'INVALID_LENGTH');

test('mascara o telefone mostrando só o final', () => {
  assert.equal(maskPhone('+5561900000001'), '+5561*****0001');
});
