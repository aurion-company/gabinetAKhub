// Normalização de celulares brasileiros para E.164 (+55DDD9XXXXXXXX).
// Campanhas de SMS só atendem celular do Brasil: fixo e outros países são rejeitados.

const AREA_CODES = new Set(
  (
    '11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 ' +
    '41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 ' +
    '71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'
  ).split(' ')
);

const fail = (reason) => ({ ok: false, reason });

export function normalizePhoneE164(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return fail('EMPTY');
  if (!/^\+?[\d\s().\-/]+$/.test(text)) return fail('INVALID_FORMAT');

  let digits = text.replace(/\D/g, '');
  let international = text.startsWith('+');
  if (!international && digits.startsWith('00')) {
    international = true;
    digits = digits.slice(2);
  }

  let national;
  if (international) {
    if (!digits.startsWith('55')) return fail('UNSUPPORTED_COUNTRY');
    national = digits.slice(2);
  } else if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    // Com 10 ou 11 dígitos, "55" é o DDD de Santa Maria/RS, não o código do país.
    national = digits.slice(2);
  } else {
    national = digits.replace(/^0/, '');
  }

  if (national.length === 8 || national.length === 9) return fail('MISSING_AREA_CODE');
  if (national.length !== 10 && national.length !== 11) return fail('INVALID_LENGTH');

  const areaCode = national.slice(0, 2);
  let subscriber = national.slice(2);
  if (!AREA_CODES.has(areaCode)) return fail('INVALID_AREA_CODE');

  // Celulares antigos (8 dígitos, iniciando em 6 a 9) ganharam o 9 na frente em todo o país.
  if (subscriber.length === 8 && /^[6-9]/.test(subscriber)) subscriber = `9${subscriber}`;
  if (!/^9\d{8}$/.test(subscriber)) return fail('NOT_MOBILE');

  return { ok: true, e164: `+55${areaCode}${subscriber}` };
}

export function maskPhone(e164) {
  return `${e164.slice(0, 5)}*****${e164.slice(-4)}`;
}
