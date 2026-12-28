import { DEFAULT_MAX_SEPTETS } from './gsm7.mjs';

function number(env, key, fallback, { min, integer = true }) {
  const raw = env[key];
  if (raw === undefined || String(raw).trim() === '') return fallback;
  const value = Number(String(raw).trim().replace(',', '.'));
  if (!Number.isFinite(value) || value < min || (integer && !Number.isInteger(value))) {
    throw new Error(`Configuração inválida: ${key}="${raw}"`);
  }
  return value;
}

export function readSmsConfig(env = process.env) {
  return {
    maxSeptets: number(env, 'SMS_MAX_SEPTETS', DEFAULT_MAX_SEPTETS, { min: 1 }),
    // Sem padrão: o preço depende do contrato, e um valor inventado geraria estimativa errada.
    costPerSegmentCents: number(env, 'SMS_COST_PER_SEGMENT_CENTS', null, { min: 0, integer: false }),
    batchSize: number(env, 'SMS_BATCH_SIZE', 50, { min: 1 }),
    sendIntervalMs: number(env, 'SMS_SEND_INTERVAL_MS', 200, { min: 0 }),
    batchIntervalMs: number(env, 'SMS_BATCH_INTERVAL_MS', 5000, { min: 0 }),
    maxAttempts: number(env, 'SMS_MAX_ATTEMPTS', 5, { min: 1 }),
    backoffBaseMs: number(env, 'SMS_BACKOFF_BASE_MS', 30_000, { min: 1 }),
    backoffMaxMs: number(env, 'SMS_BACKOFF_MAX_MS', 3_600_000, { min: 1 }),
    httpTimeoutMs: number(env, 'SMS_HTTP_TIMEOUT_MS', 15_000, { min: 1 }),
    // Só ligue se o provedor garantir que a mesma referência nunca é entregue duas vezes.
    providerIdempotent: env.SMS_PROVIDER_IDEMPOTENT === 'true',
  };
}
