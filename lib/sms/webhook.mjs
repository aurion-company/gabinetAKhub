import crypto from 'node:crypto';
import { normalizePhoneE164 } from './phone.mjs';
import { registerOptOut } from './opt-out.mjs';

const MAX_EVENTS = 1000;

const STATUS = {
  delivered: 'delivered',
  delivrd: 'delivered',
  failed: 'failed',
  undelivered: 'failed',
  undeliv: 'failed',
  rejected: 'failed',
  rejectd: 'failed',
  expired: 'failed',
  opted_out: 'opted_out',
  unsubscribed: 'opted_out',
  blacklisted: 'opted_out',
};

const OPT_OUT_WORDS =
  /^(sair|pare|parar|cancelar|cancele|cancela|remover|remova|descadastrar|descadastre|stop|unsubscribe)\b/;
const OPT_OUT_PHRASES =
  /\b(quero sair|para de (me )?(mandar|enviar)|nao (quero|desejo) (mais )?receber|nao (me )?(mande|envie|mandem|enviem)|me (tire|remova|retire))\b/;

export function isOptOutMessage(text) {
  const value = String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return OPT_OUT_WORDS.test(value) || OPT_OUT_PHRASES.test(value);
}

// Comparar os HMACs iguala os tamanhos e evita vazar o segredo pelo tempo de resposta.
function safeEqual(a, b) {
  const digest = (v) => crypto.createHmac('sha256', 'sms-webhook').update(String(v)).digest();
  return crypto.timingSafeEqual(digest(a), digest(b));
}

function isAuthorized(headers, rawBody, secret) {
  const signature = headers.get('x-sms-signature');
  if (signature) {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return safeEqual(signature.replace(/^sha256=/, '').toLowerCase(), expected);
  }
  const authorization = headers.get('authorization');
  return authorization !== null && safeEqual(authorization, `Bearer ${secret}`);
}

async function findDispatch(prisma, event) {
  const messageId = event.messageId ?? event.message_id ?? event.id;
  if (typeof event.reference === 'string') {
    const found = await prisma.smsDispatchLog.findUnique({ where: { idempotencyKey: event.reference } });
    if (found) return found;
  }
  if (messageId === undefined || messageId === null) return null;
  return prisma.smsDispatchLog.findFirst({ where: { providerMessageId: String(messageId) } });
}

async function applyStatus(prisma, event) {
  const status = STATUS[String(event.status).toLowerCase()];
  if (!status) return 'ignored';
  const dispatch = await findDispatch(prisma, event);
  if (!dispatch) return 'ignored';

  if (status === 'opted_out') {
    await prisma.smsDispatchLog.updateMany({
      where: { id: dispatch.id, status: { in: ['pending', 'sent', 'failed'] } },
      data: { status },
    });
    await registerOptOut(prisma, dispatch.phoneE164, 'webhook_status');
    return 'optOuts';
  }

  // Eventos chegam fora de ordem: "entregue" é definitivo e nunca é rebaixado.
  const { count } =
    status === 'delivered'
      ? await prisma.smsDispatchLog.updateMany({
          where: { id: dispatch.id, status: { in: ['pending', 'sent', 'failed'] } },
          data: { status, deliveredAt: new Date(), lastErrorCode: null },
        })
      : await prisma.smsDispatchLog.updateMany({
          where: {
            id: dispatch.id,
            OR: [{ status: 'sent' }, { status: 'pending', sendingAt: { not: null } }],
          },
          data: { status, lastErrorCode: String(event.errorCode ?? event.status).slice(0, 100) },
        });
  return count ? 'updated' : 'ignored';
}

async function applyReply(prisma, event) {
  const phone = normalizePhoneE164(event.from);
  if (!phone.ok || !isOptOutMessage(event.text)) return 'ignored';
  await registerOptOut(prisma, phone.e164, 'webhook_reply');
  return 'optOuts';
}

/**
 * Aceita um evento, uma lista ou { events: [...] }:
 *   status:   { messageId | reference, status, errorCode? }
 *   resposta: { from, text }
 * Erros de banco sobem como 500 para o provedor reenviar; repetir um evento é inofensivo.
 */
export async function handleSmsWebhook({ prisma, secret, headers, rawBody }) {
  if (!secret) return { status: 503, body: { error: 'Webhook de SMS não configurado.' } };
  if (!isAuthorized(headers, rawBody, secret)) return { status: 401, body: { error: 'Não autorizado.' } };

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    payload = null;
  }
  if (payload === null || typeof payload !== 'object') {
    return { status: 400, body: { error: 'JSON inválido.' } };
  }
  const events = Array.isArray(payload) ? payload : Array.isArray(payload.events) ? payload.events : [payload];
  if (events.length > MAX_EVENTS) {
    return { status: 413, body: { error: `Envie no máximo ${MAX_EVENTS} eventos por vez.` } };
  }

  const body = { received: events.length, updated: 0, optOuts: 0, ignored: 0 };
  for (const event of events) {
    let outcome = 'ignored';
    if (event?.status !== undefined) outcome = await applyStatus(prisma, event);
    else if (event?.from !== undefined) outcome = await applyReply(prisma, event);
    body[outcome] += 1;
  }
  return { status: 200, body };
}
