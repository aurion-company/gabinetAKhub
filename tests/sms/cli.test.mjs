import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { connect, reset, skip, TEST_DB } from './db.mjs';
import { registerOptOut } from '../../lib/sms/opt-out.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const csv = 'tests/sms/fixtures/contatos.csv';
const optOut = 'tests/sms/fixtures/opt-out.csv';
const run = (script, args, env = {}) =>
  spawnSync(process.execPath, [`scripts/${script}`, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { PATH: process.env.PATH, ...env },
  });
const dryRun = (args, env) => run('sms-dry-run.mjs', args, env);

test('imprime válidos, duplicados, opt-out, inválidos e custo', () => {
  const r = dryRun(['--csv', csv, '--texto', 'Reuniao hoje', '--opt-out', optOut, '--custo', '7,5']);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Linhas lidas: +7/);
  assert.match(r.stdout, /Válidos: +2/);
  assert.match(r.stdout, /Duplicados: +1/);
  assert.match(r.stdout, /Bloqueados por opt-out: +1/);
  assert.match(r.stdout, /Inválidos: +3/);
  assert.match(r.stdout, /Custo estimado: +R\$ 0,15/);
  assert.doesNotMatch(r.stdout, /90000/);
});

test('avisa quando o opt-out não foi conferido, em vez de mostrar zero', () => {
  const r = dryRun(['--csv', csv, '--texto', 'Oi', '--custo', '8']);
  assert.match(r.stdout, /Bloqueados por opt-out: +não conferido/);
});

test('avisa quando o custo não foi informado', () => {
  assert.match(dryRun(['--csv', csv, '--texto', 'Oi']).stdout, /Custo estimado: +não calculado/);
});

test('termina com erro quando o texto seria bloqueado', () => {
  const r = dryRun(['--csv', csv, '--texto', 'Reunião', '--custo', '8']);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /BLOQUEADO.*ã/);
});

test('explica como usar quando falta argumento ou arquivo', () => {
  assert.equal(dryRun([]).status, 2);
  const r = dryRun(['--csv', 'nao-existe.csv', '--texto', 'Oi']);
  assert.equal(r.status, 2);
  assert.doesNotMatch(r.stderr, /at .*\.mjs/);
});

test('confere o opt-out no banco quando pedido', { skip }, async () => {
  const prisma = connect();
  await reset(prisma);
  await registerOptOut(prisma, '+5561900000001', 'manual');
  await prisma.$disconnect();
  const r = dryRun(['--csv', csv, '--texto', 'Oi', '--custo', '8', '--opt-out-banco'], { DATABASE_URL: TEST_DB });
  assert.match(r.stdout, /Bloqueados por opt-out: +1/, r.stderr);
});

test('worker não roda sem banco e provedor escolhidos na hora', () => {
  assert.match(run('sms-worker.mjs', []).stderr, /DATABASE_URL/);
  assert.match(run('sms-worker.mjs', [], { DATABASE_URL: 'postgresql://x@127.0.0.1:1/x' }).stderr, /SMS_PROVIDER/);
});

test('worker simulado roda uma vez e termina', { skip }, () => {
  const r = run('sms-worker.mjs', ['--uma-vez'], { DATABASE_URL: TEST_DB, SMS_PROVIDER: 'mock' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /SIMULADO/);
});
