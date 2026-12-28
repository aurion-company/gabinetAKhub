import crypto from 'node:crypto';
import { Prisma } from '@prisma/client';
import { validateSmsText } from './gsm7.mjs';
import { isOptedOut } from './opt-out.mjs';

const LEASE_MARGIN_MS = 60_000;
const IDLE_POLL_MS = 5000;
const UNLOCKED = { lockedBy: null, lockedUntil: null, sendingAt: null };

export class SmsProviderHaltError extends Error {
  constructor(errorCode) {
    super(`O provedor recusou o acesso (${errorCode}). O worker parou e os envios continuam pendentes.`);
    this.name = 'SmsProviderHaltError';
  }
}

/** Dobra a cada tentativa, até o teto, com sorteio para não repetir tudo ao mesmo tempo. */
export function backoffDelay(attempt, { backoffBaseMs, backoffMaxMs }, { random = Math.random, retryAfterMs = 0 } = {}) {
  const delay = Math.min(backoffMaxMs, backoffBaseMs * 2 ** (attempt - 1));
  return Math.max(Math.round(delay / 2 + (random() * delay) / 2), retryAfterMs);
}

function abortableSleep(ms, signal) {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done);
  });
}

/**
 * Processa a fila de SMS. O limite de velocidade vale por worker: rode um por vez, ou
 * divida o limite entre eles. Vários workers juntos nunca pegam o mesmo envio.
 *
 * once: termina quando não há mais nada para enviar agora (novas tentativas ficam na fila).
 */
export async function runSmsWorker({
  prisma,
  provider,
  config,
  once = false,
  signal,
  workerId = crypto.randomUUID(),
  now = () => new Date(),
  sleep = (ms) => abortableSleep(ms, signal),
  random = Math.random,
}) {
  const stats = { sent: 0, failed: 0, retried: 0, optedOut: 0 };

  // Reserva um envio. SKIP LOCKED faz workers concorrentes pegarem linhas diferentes.
  async function claimNext() {
    const at = now();
    const until = new Date(at.getTime() + config.httpTimeoutMs + LEASE_MARGIN_MS);
    // As colunas são "timestamp" sem fuso, gravadas em UTC pelo Prisma.
    const utc = (date) => Prisma.sql`${date.toISOString().slice(0, -1)}::timestamp`;
    const [row] = await prisma.$queryRaw`
      WITH next AS MATERIALIZED (
        SELECT d.id
        FROM sms_dispatch_logs d
        JOIN sms_campaigns c ON c.id = d.campaign_id
        WHERE d.status = 'pending'
          AND c.status = 'running'
          AND d.next_attempt_at <= ${utc(at)}
          AND d.sending_at IS NULL
          AND (d.locked_until IS NULL OR d.locked_until < ${utc(at)})
        ORDER BY d.next_attempt_at, d.id
        LIMIT 1
        FOR UPDATE OF d SKIP LOCKED
      )
      UPDATE sms_dispatch_logs d
      SET locked_by = ${workerId}, locked_until = ${utc(until)}, updated_at = ${utc(at)}
      FROM next
      WHERE d.id = next.id
      RETURNING d.id`;
    if (!row) return null;
    return prisma.smsDispatchLog.findUnique({ where: { id: row.id }, include: { campaign: true } });
  }

  // Um worker caiu no meio da chamada: não dá para saber se o SMS saiu.
  async function recoverInterrupted() {
    await prisma.smsDispatchLog.updateMany({
      where: { status: 'pending', sendingAt: { not: null }, lockedUntil: { lt: now() } },
      data: config.providerIdempotent
        ? UNLOCKED
        : { ...UNLOCKED, status: 'failed', lastErrorCode: 'UNCONFIRMED_WORKER_STOPPED' },
    });
  }

  async function completeFinishedCampaigns() {
    await prisma.smsCampaign.updateMany({
      where: { status: 'running', dispatches: { none: { status: 'pending' } } },
      data: { status: 'completed', completedAt: now() },
    });
  }

  const update = (dispatch, data) =>
    prisma.smsDispatchLog.updateMany({
      where: { id: dispatch.id, status: 'pending', lockedBy: workerId },
      data,
    });

  async function recordAccepted(dispatch, providerMessageId) {
    const result = { ...UNLOCKED, providerMessageId, sentAt: now() };
    const { count } = await update(dispatch, { ...result, status: 'sent', lastErrorCode: null });
    // O webhook pode ter chegado antes: guarda o id sem mexer no status.
    if (!count) await prisma.smsDispatchLog.update({ where: { id: dispatch.id }, data: result });
    stats.sent += 1;
  }

  async function recordFailure(dispatch, { outcome, errorCode, retryAfterMs }) {
    const attempt = dispatch.attempts + 1;
    const canRepeat = outcome === 'retry' || (outcome === 'unknown' && config.providerIdempotent);
    if (canRepeat && attempt < config.maxAttempts) {
      const delay = backoffDelay(attempt, config, { random, retryAfterMs });
      await update(dispatch, {
        ...UNLOCKED,
        lastErrorCode: errorCode,
        nextAttemptAt: new Date(now().getTime() + delay),
      });
      stats.retried += 1;
      return;
    }
    await update(dispatch, {
      ...UNLOCKED,
      status: 'failed',
      lastErrorCode: outcome === 'unknown' ? `UNCONFIRMED_${errorCode}` : errorCode,
    });
    stats.failed += 1;
  }

  /** Devolve true se o provedor foi chamado. */
  async function processDispatch(dispatch) {
    const { campaign } = dispatch;
    if (!validateSmsText(campaign.message, { maxSeptets: config.maxSeptets }).ok) {
      await prisma.smsCampaign.updateMany({
        where: { id: campaign.id, status: 'running' },
        data: { status: 'paused' },
      });
      await update(dispatch, UNLOCKED);
      return false;
    }

    // Obrigatório antes de cada chamada. Se a consulta falhar, o erro sobe e nada é enviado.
    if (await isOptedOut(prisma, dispatch.phoneE164)) {
      await update(dispatch, { ...UNLOCKED, status: 'opted_out' });
      stats.optedOut += 1;
      return false;
    }

    // Última confirmação: a campanha segue ativa e o envio ainda é deste worker.
    const { count } = await prisma.smsDispatchLog.updateMany({
      where: {
        id: dispatch.id,
        status: 'pending',
        lockedBy: workerId,
        campaign: { status: 'running' },
      },
      data: { sendingAt: now(), attempts: { increment: 1 }, provider: provider.name },
    });
    if (!count) {
      await update(dispatch, UNLOCKED);
      return false;
    }

    let result;
    try {
      result = await provider.send({
        to: dispatch.phoneE164,
        text: campaign.message,
        reference: dispatch.idempotencyKey,
      });
    } catch {
      result = { outcome: 'unknown', errorCode: 'PROVIDER_EXCEPTION' };
    }

    if (result.outcome === 'accepted') {
      await recordAccepted(dispatch, result.providerMessageId);
    } else if (result.outcome === 'halt') {
      await update(dispatch, {
        ...UNLOCKED,
        attempts: dispatch.attempts,
        lastErrorCode: result.errorCode,
      });
      throw new SmsProviderHaltError(result.errorCode);
    } else {
      await recordFailure(dispatch, result);
    }
    return true;
  }

  let calls = 0;
  await recoverInterrupted();
  while (!signal?.aborted) {
    const dispatch = await claimNext();
    if (!dispatch) {
      await completeFinishedCampaigns();
      if (once) break;
      await sleep(IDLE_POLL_MS);
      await recoverInterrupted();
      continue;
    }
    if (await processDispatch(dispatch)) {
      calls += 1;
      await sleep(calls % config.batchSize === 0 ? config.batchIntervalMs : config.sendIntervalMs);
    }
  }
  return stats;
}
