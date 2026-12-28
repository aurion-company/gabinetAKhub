import test from 'node:test';
import assert from 'node:assert/strict';
import { readPhonesFromCsv } from '../../lib/sms/csv.mjs';

const phones = (s, o) => readPhonesFromCsv(Buffer.from(s), o).phones;

test('acha a coluna de telefone pelo cabeçalho', () => {
  assert.deepEqual(phones('nome,telefone\nA,61900000001\nB,61900000002\n'), ['61900000001', '61900000002']);
});
test('aceita ponto e vírgula, BOM, CRLF e aspas do Excel', () => {
  assert.deepEqual(phones('\ufeffNome;Celular\r\n"Silva; Ana";"(61) 90000-0001"\r\n'), ['(61) 90000-0001']);
});
test('aceita aspas escapadas e quebra de linha dentro do campo', () => {
  assert.deepEqual(phones('nome,telefone\n"A ""x""\ny",61900000001'), ['61900000001']);
});
test('aceita arquivo sem cabeçalho', () => {
  assert.deepEqual(phones('61900000001\n61900000002'), ['61900000001', '61900000002']);
});
test('lê arquivo em Windows-1252', () => {
  const buf = Buffer.from('nome;número\nJosé;61900000001', 'latin1');
  assert.deepEqual(readPhonesFromCsv(buf).phones, ['61900000001']);
});
test('ignora linhas em branco, mas mantém linha com telefone vazio', () => {
  assert.deepEqual(phones('nome,telefone\n\nA,\nB,61900000001\n'), ['', '61900000001']);
});
test('usa a coluna pedida', () => {
  assert.deepEqual(phones('telefone,contato2\n1,61900000001', { column: 'contato2' }), ['61900000001']);
});
test('explica quando não acha a coluna', () => {
  assert.throws(() => phones('nome,email\nA,a@example.com'), /coluna de telefone/i);
});
