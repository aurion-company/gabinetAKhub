import { normalizePhoneE164 } from './phone.mjs';

/** Cada entrada cai em exatamente um grupo: total = válidos + duplicados + inválidos + opt-out. */
export function classifyRecipients(rawPhones, optedOutPhones = new Set()) {
  const seen = new Set();
  const result = { total: 0, valid: [], optedOut: [], duplicates: 0, invalid: {} };
  for (const raw of rawPhones) {
    result.total += 1;
    const phone = normalizePhoneE164(raw);
    if (!phone.ok) {
      result.invalid[phone.reason] = (result.invalid[phone.reason] || 0) + 1;
    } else if (seen.has(phone.e164)) {
      result.duplicates += 1;
    } else {
      seen.add(phone.e164);
      (optedOutPhones.has(phone.e164) ? result.optedOut : result.valid).push(phone.e164);
    }
  }
  return result;
}

export function estimateCostCents({ messages, segments, costPerSegmentCents }) {
  // toFixed remove o ruído de ponto flutuante antes de arredondar para cima.
  return Math.ceil(Number((messages * segments * costPerSegmentCents).toFixed(6)));
}
