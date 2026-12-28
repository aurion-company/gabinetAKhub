import crypto from 'node:crypto';
import { validateSmsText, describeTextErrors } from './gsm7.mjs';
import { normalizePhoneE164 } from './phone.mjs';
import { classifyRecipients, estimateCostCents } from './recipients.mjs';
import { findOptedOut } from './opt-out.mjs';

const CHUNK = 1000;

export class SmsCampaignError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SmsCampaignError';
    this.code = code;
  }
}

const hash = (...parts) => crypto.createHash('sha256').update(JSON.stringify(parts)).digest('hex');

/**
 * Cria a campanha em rascunho. Nada é enviado até changeCampaignStatus(..., 'running').
 *
 * Repetir a chamada com o mesmo gabinete, nome e texto devolve a campanha que já existe
 * (created: false) sem acrescentar destinatários: um clique duplo não duplica SMS.
 */
export async function createCampaign({ prisma, config, cabinetId, name, message, phones }) {
  const text = validateSmsText(message, { maxSeptets: config.maxSeptets });
  if (!text.ok) throw new SmsCampaignError('INVALID_TEXT', describeTextErrors(text.errors).join(' '));
  if (config.costPerSegmentCents === null) {
    throw new SmsCampaignError('COST_NOT_CONFIGURED', 'Defina SMS_COST_PER_SEGMENT_CENTS.');
  }

  const normalized = phones.map(normalizePhoneE164).filter((p) => p.ok).map((p) => p.e164);
  const summary = classifyRecipients(phones, await findOptedOut(prisma, [...new Set(normalized)]));
  if (!summary.valid.length) {
    throw new SmsCampaignError('NO_RECIPIENTS', 'Nenhum telefone válido para enviar.');
  }

  const cost = (messages) =>
    estimateCostCents({
      messages,
      segments: text.segments,
      costPerSegmentCents: config.costPerSegmentCents,
    });
  const idempotencyKey = hash(cabinetId, name, message);

  try {
    const campaign = await prisma.$transaction(
      async (tx) => {
        const created = await tx.smsCampaign.create({
          data: {
            cabinetId,
            name,
            message,
            idempotencyKey,
            segments: text.segments,
            totalRecipients: summary.valid.length,
            estimatedCostCents: cost(summary.valid.length),
          },
        });
        const row = (status, estimatedCostCents) => (phoneE164) => ({
          campaignId: created.id,
          phoneE164,
          idempotencyKey: hash(created.id, phoneE164),
          status,
          estimatedCostCents,
        });
        const rows = [
          ...summary.valid.map(row('pending', cost(1))),
          ...summary.optedOut.map(row('opted_out', 0)),
        ];
        for (let i = 0; i < rows.length; i += CHUNK) {
          await tx.smsDispatchLog.createMany({ data: rows.slice(i, i + CHUNK) });
        }
        return created;
      },
      { timeout: 120_000, maxWait: 10_000 }
    );
    return { campaign, created: true, summary };
  } catch (error) {
    if (error.code !== 'P2002') throw error;
    const campaign = await prisma.smsCampaign.findUnique({ where: { idempotencyKey } });
    if (!campaign) throw error;
    return { campaign, created: false, summary };
  }
}

const ALLOWED_FROM = {
  running: ['draft', 'paused'],
  paused: ['running'],
  canceled: ['draft', 'running', 'paused'],
};

export async function changeCampaignStatus({ prisma, campaignId, cabinetId, status }) {
  const { count } = await prisma.smsCampaign.updateMany({
    where: { id: campaignId, cabinetId, status: { in: ALLOWED_FROM[status] ?? [] } },
    data: { status },
  });
  if (!count) {
    throw new SmsCampaignError('INVALID_TRANSITION', `Não é possível mudar esta campanha para "${status}".`);
  }
  if (status === 'running') {
    await prisma.smsCampaign.updateMany({
      where: { id: campaignId, startedAt: null },
      data: { startedAt: new Date() },
    });
  }
  return prisma.smsCampaign.findUnique({ where: { id: campaignId } });
}
