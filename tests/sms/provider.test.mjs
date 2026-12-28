import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createMockProvider, createHttpProvider, createProviderFromEnv } from '../../lib/sms/providers.mjs';

const MSG = { to: '+5561900000001', text: 'Oi', reference: 'ref-1' };

async function withServer(handler, run) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      requests.push({ method: req.method, headers: req.headers, body });
      handler(req, res);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    return await run(`http://127.0.0.1:${server.address().port}/send`, requests);
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
}
const reply = (status, body = '{}', headers = {}) => (req, res) => {
  res.writeHead(status, headers);
  res.end(body);
};

test('mock devolve ids únicos', async () => {
  const p = createMockProvider();
  const a = await p.send(MSG);
  const b = await p.send(MSG);
  assert.equal(a.outcome, 'accepted');
  assert.notEqual(a.providerMessageId, b.providerMessageId);
});

test('http envia destino, texto, referência, chave de idempotência e autorização', async () => {
  await withServer(reply(200, '{"id":"abc"}'), async (url, reqs) => {
    const p = createHttpProvider({ url, token: 't0k', sender: 'GAB' });
    assert.deepEqual(await p.send(MSG), { outcome: 'accepted', providerMessageId: 'abc' });
    assert.equal(reqs[0].method, 'POST');
    assert.equal(reqs[0].headers.authorization, 'Bearer t0k');
    assert.equal(reqs[0].headers['idempotency-key'], 'ref-1');
    assert.deepEqual(JSON.parse(reqs[0].body), {
      to: '+5561900000001',
      text: 'Oi',
      reference: 'ref-1',
      from: 'GAB',
    });
  });
});

test('http aceita formato próprio de corpo e resposta', async () => {
  await withServer(reply(201, '{"data":{"sid":7}}'), async (url, reqs) => {
    const p = createHttpProvider({
      url,
      token: 't',
      buildBody: (m) => ({ destino: m.to }),
      parseMessageId: (json) => json.data.sid,
    });
    assert.equal((await p.send(MSG)).providerMessageId, '7');
    assert.deepEqual(JSON.parse(reqs[0].body), { destino: '+5561900000001' });
  });
});

test('2xx sem JSON ainda conta como aceito', async () => {
  await withServer(reply(200, 'OK'), async (url) => {
    const r = await createHttpProvider({ url, token: 't' }).send(MSG);
    assert.deepEqual(r, { outcome: 'accepted', providerMessageId: null });
  });
});

for (const [status, outcome] of [
  [400, 'rejected'], [422, 'rejected'],
  // Credencial, saldo ou endereço errados: parar tudo em vez de queimar a lista inteira
  [401, 'halt'], [402, 'halt'], [403, 'halt'], [404, 'halt'], [302, 'halt'],
  [429, 'retry'], [500, 'retry'], [503, 'retry'],
  [502, 'unknown'], [504, 'unknown'],
]) {
  test(`HTTP ${status} vira ${outcome}`, async () => {
    await withServer(reply(status, '{}', status === 302 ? { location: '/x' } : {}), async (url, reqs) => {
      const r = await createHttpProvider({ url, token: 't' }).send(MSG);
      assert.equal(r.outcome, outcome);
      assert.equal(r.errorCode, `HTTP_${status}`);
      assert.equal(reqs.length, 1);
    });
  });
}

test('respeita Retry-After', async () => {
  await withServer(reply(429, '{}', { 'retry-after': '12' }), async (url) => {
    assert.equal((await createHttpProvider({ url, token: 't' }).send(MSG)).retryAfterMs, 12000);
  });
});

test('timeout tem resultado desconhecido', async () => {
  await withServer(() => {}, async (url) => {
    const r = await createHttpProvider({ url, token: 't', timeoutMs: 50 }).send(MSG);
    assert.deepEqual(r, { outcome: 'unknown', errorCode: 'TIMEOUT' });
  });
});

test('conexão recusada pode ser tentada de novo', async () => {
  const url = await withServer(reply(200), async (u) => u);
  const r = await createHttpProvider({ url, token: 't' }).send(MSG);
  assert.equal(r.outcome, 'retry');
});

test('http exige https fora do computador local', () => {
  assert.throws(() => createHttpProvider({ url: 'http://sms.example.com', token: 't' }), /https/);
});

test('sem SMS_PROVIDER o worker não escolhe sozinho', () => {
  assert.throws(() => createProviderFromEnv({}), /SMS_PROVIDER/);
});

test('envio real só com a liberação explícita', () => {
  const env = { SMS_PROVIDER: 'http', SMS_HTTP_URL: 'https://sms.example.com', SMS_HTTP_TOKEN: 't' };
  assert.throws(() => createProviderFromEnv(env), /SMS_REAL_SENDING_ENABLED/);
  assert.equal(createProviderFromEnv({ ...env, SMS_REAL_SENDING_ENABLED: 'true' }).name, 'http');
});
