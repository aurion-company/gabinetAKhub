/**
 * Integração bidirecional GabinetAK HUB <-> Activepieces (Fluxo Mestre Dinâmico)
 */

export function getActivepiecesConfig() {
  return {
    baseUrl: (process.env.ACTIVEPIECES_URL || 'https://fluxos.ak.app.br').replace(/\/$/, ''),
    secret: process.env.ACTIVEPIECES_WEBHOOK_SECRET || 'ak_webhook_seguro_2026',
    demandWebhookUrl: process.env.ACTIVEPIECES_FLOW_DEMANDA_WEBHOOK || '',
    notificationWebhookUrl: process.env.ACTIVEPIECES_FLOW_NOTIFICACAO_WEBHOOK || '',
    publicAppUrl: (process.env.PUBLIC_APP_URL || 'https://ak.app.br').replace(/\/$/, '')
  };
}

/**
 * Converte caminhos relativos (/uploads/...) em URLs públicas absolutas para o Activepieces enviar mídia no WhatsApp.
 */
export function resolvePublicMediaUrl(url) {
  if (!url) return null;
  const trimmed = String(url).trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const { publicAppUrl } = getActivepiecesConfig();
  return `${publicAppUrl}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

/**
 * Valida o segredo compartilhado enviado pelo Activepieces no header:
 * - x-activepieces-secret: <secret>
 * - Authorization: Bearer <secret>
 * - ?secret=<secret>
 */
export function verifyActivepiecesSecret(request) {
  const { secret } = getActivepiecesConfig();
  if (!secret) return true;

  const headerSecret = request.headers.get('x-activepieces-secret')?.trim();
  const authHeader = request.headers.get('authorization')?.trim() || '';
  const bearerSecret = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  let querySecret = '';
  try {
    querySecret = new URL(request.url).searchParams.get('secret')?.trim() || '';
  } catch {}

  const provided = headerSecret || bearerSecret || querySecret;
  return Boolean(provided && provided === secret);
}

async function postWebhook(url, payload, label) {
  if (!url) {
    return { sent: false, skipped: true, reason: `Webhook ${label} não configurado.` };
  }
  const { secret } = getActivepiecesConfig();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-activepieces-secret': secret
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeout);
    return { sent: res.ok, status: res.status };
  } catch (err) {
    console.warn(`[Activepieces:${label}] Falha ao disparar webhook:`, err?.message || err);
    return { sent: false, error: String(err?.message || err) };
  }
}

/**
 * Dispara o webhook de Nova Demanda Cidadã no Activepieces.
 */
export async function dispatchActivepiecesDemandCreated(demand) {
  const { demandWebhookUrl } = getActivepiecesConfig();
  return postWebhook(
    demandWebhookUrl,
    {
      event: 'DEMAND_CREATED',
      timestamp: new Date().toISOString(),
      demand: {
        id: demand.id,
        protocol: demand.protocol,
        ra: demand.ra,
        category: demand.category,
        title: demand.title,
        description: demand.description,
        status: demand.status,
        citizenName: demand.citizenName || null,
        whatsappPhone: demand.whatsappPhone || null,
        photoUrl: resolvePublicMediaUrl(demand.photoUrl),
        source: demand.source || 'PORTAL_CIDADAO',
        tags: demand.tags || []
      }
    },
    'DEMANDA'
  );
}

/**
 * Dispara o webhook de Notificação de Atualização (1-Clique ou Manual) no Activepieces.
 */
export async function dispatchActivepiecesNotification({
  demand,
  status,
  message,
  mode,
  officialDocRef,
  authorName,
  phone
}) {
  const { notificationWebhookUrl } = getActivepiecesConfig();
  return postWebhook(
    notificationWebhookUrl,
    {
      event: 'DEMAND_STATUS_NOTIFICATION',
      timestamp: new Date().toISOString(),
      phone: phone || demand?.whatsappPhone || null,
      message,
      status,
      mode,
      officialDocRef: officialDocRef || null,
      authorName: authorName || 'Equipe Gabinete',
      demand: {
        id: demand?.id,
        protocol: demand?.protocol,
        ra: demand?.ra,
        category: demand?.category,
        citizenName: demand?.citizenName || null,
        citizenEmail: demand?.citizenEmail || null
      }
    },
    'NOTIFICACAO'
  );
}
