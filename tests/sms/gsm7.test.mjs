import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSmsText } from '../../lib/sms/gsm7.mjs';

test('aceita texto simples em um segmento', () => {
  assert.deepEqual(validateSmsText('Reuniao amanha as 19h.'), {
    ok: true,
    errors: [],
    septets: 22,
    segments: 1,
  });
});

test('bloqueia acentos fora do GSM-7 e aponta cada caractere uma vez', () => {
  const r = validateSmsText('Reunião amanhã, ação às 19h');
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, [{ code: 'NON_GSM7', characters: ['ã', 'ç'] }]);
  assert.equal(r.segments, null);
});

test('bloqueia emoji, aspas curvas e cedilha minúscula', () => {
  assert.deepEqual(validateSmsText('Oi “você” ç 😀').errors[0].characters, ['“', 'ê', '”', 'ç', '😀']);
});

test('aceita os acentos que existem no GSM-7', () => {
  assert.equal(validateSmsText('é à ù ñ ü Ç').ok, true);
});

test('bloqueia acento decomposto (letra + sinal combinado)', () => {
  assert.equal(validateSmsText('Reunia\u0303o').ok, false);
});

test('bloqueia tabulação', () => {
  assert.equal(validateSmsText('a\tb').ok, false);
});

test('conta caracteres estendidos como dois', () => {
  assert.equal(validateSmsText('R$ 10 [ok] €').septets, 15);
});

test('aceita exatamente 160 e bloqueia 161 no limite padrão', () => {
  assert.equal(validateSmsText('a'.repeat(160)).ok, true);
  const r = validateSmsText('a'.repeat(161));
  assert.deepEqual(r.errors, [{ code: 'TOO_LONG', septets: 161, limit: 160 }]);
});

test('usa o limite configurado', () => {
  assert.equal(validateSmsText('a'.repeat(141), { maxSeptets: 140 }).ok, false);
  const long = validateSmsText('a'.repeat(306), { maxSeptets: 320 });
  assert.equal(long.ok, true);
  assert.equal(long.segments, 2);
  assert.equal(validateSmsText('a'.repeat(307), { maxSeptets: 320 }).segments, 3);
});

test('não divide um caractere estendido entre dois segmentos', () => {
  // 152 + "€"(2) não cabe em 153, então o "€" abre o segmento seguinte
  const text = 'a'.repeat(152) + '€' + 'a'.repeat(152);
  assert.equal(validateSmsText(text, { maxSeptets: 500 }).segments, 3);
});

test('bloqueia texto vazio', () => {
  assert.deepEqual(validateSmsText('   ').errors, [{ code: 'EMPTY' }]);
});

test('bloqueia variável não preenchida como {nome}', () => {
  assert.deepEqual(validateSmsText('Oi {nome}, tudo bem?').errors, [
    { code: 'PLACEHOLDER', placeholders: ['{nome}'] },
  ]);
});
