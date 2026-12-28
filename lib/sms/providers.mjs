import crypto from 'node:crypto';
import { readSmsConfig } from './config.mjs';

/**
 * Contrato de um provedor de SMS:
 *   { name, send({ to, text, reference }) => Promise<Resultado> }
 *
 * Resultado.outcome:
 *   accepted  o provedor aceitou ({ providerMessageId })
 *   rejected  recusa definitiva, não adianta repetir ({ errorCode })
 *   retry     com certeza não foi enviado, pode repetir ({ errorCode, retryAfterMs? })
 *   halt      credencial, saldo ou endereço errados: nenhum envio vai passar ({ errorCode })
 *   unknown   não dá para saber se saiu; repetir pode duplicar o SMS ({ errorCode })
 */

export function createMockProvider() {
  return {
    name: 'mock',
    async send() {
      return { outcome: 'accepted', providerMessageId: `mock-${crypto.randomUUID()}` };
    },
  };
}

const NOT_CONNECTED = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ENETUNREACH',
  'EHOSTUNREACH',
  'UND_ERR_CONNECT_TIMEOUT',
]);
const RETRYABLE_STATUS = new Set([429, 500, 503]);
const AMBIGUOUS_STATUS = new Set([408, 502, 504]);
const HALT_STATUS = new Set([401, 402, 403, 404]);

function outcomeForStatus(status) {
  if (RETRYABLE_STATUS.has(status)) return 'retry';
  if (AMBIGUOUS_STATUS.has(status)) return 'unknown';
  if (HALT_STATUS.has(status) || (status >= 300 && status < 400)) return 'halt';
  return 'rejected';
}

function parseRetryAfter(value) {
  if (!value) return null;
  const ms = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) && ms > 0 ? ms : null;
}

const defaultBody = ({ to, text, reference, sender }) => ({
  to,
  text,
  reference,
  ...(sender ? { from: sender } : {}),
});
const defaultMessageId = (json) => json.id ?? json.messageId ?? json.message_id;

export function createHttpProvider({
  url,
  token,
  sender,
  timeoutMs = 15_000,
  buildBody = defaultBody,
  parseMessageId = defaultMessageId,
}) {
  const { protocol, hostname } = new URL(url);
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  if (protocol !== 'https:' && !isLocal) throw new Error('SMS_HTTP_URL precisa usar https.');

  return {
    name: 'http',
    async send({ to, text, reference }) {
      let response;
      try {
        response = await fetch(url, {
          method: 'POST',
          redirect: 'manual', // seguir um redirecionamento poderia repetir o envio
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'Idempotency-Key': reference,
          },
          body: JSON.stringify(buildBody({ to, text, reference, sender })),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (error.name === 'TimeoutError') return { outcome: 'unknown', errorCode: 'TIMEOUT' };
        const code = error.cause?.code || 'NETWORK_ERROR';
        return { outcome: NOT_CONNECTED.has(code) ? 'retry' : 'unknown', errorCode: code };
      }

      if (response.ok) {
        // O provedor já aceitou: corpo ilegível não pode virar um segundo envio.
        let id = null;
        try {
          id = parseMessageId(await response.json()) ?? null;
        } catch {
          id = null;
        }
        return { outcome: 'accepted', providerMessageId: id === null ? null : String(id) };
      }

      await response.body?.cancel().catch(() => {});
      const errorCode = `HTTP_${response.status}`;
      const outcome = outcomeForStatus(response.status);
      const retryAfterMs =
        outcome === 'retry' ? parseRetryAfter(response.headers.get('retry-after')) : null;
      return { outcome, errorCode, ...(retryAfterMs ? { retryAfterMs } : {}) };
    },
  };
}

export function createProviderFromEnv(env = process.env) {
  if (env.SMS_PROVIDER === 'mock') return createMockProvider();
  if (env.SMS_PROVIDER !== 'http') {
    throw new Error('Defina SMS_PROVIDER como "mock" (simulado) ou "http" (envio real).');
  }
  if (env.SMS_REAL_SENDING_ENABLED !== 'true') {
    throw new Error('Envio real bloqueado. Para liberar, defina SMS_REAL_SENDING_ENABLED=true.');
  }
  if (!env.SMS_HTTP_URL || !env.SMS_HTTP_TOKEN) {
    throw new Error('Defina SMS_HTTP_URL e SMS_HTTP_TOKEN.');
  }
  return createHttpProvider({
    url: env.SMS_HTTP_URL,
    token: env.SMS_HTTP_TOKEN,
    sender: env.SMS_HTTP_SENDER,
    timeoutMs: readSmsConfig(env).httpTimeoutMs,
  });
}
