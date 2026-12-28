// Validação do texto no alfabeto GSM-7 (3GPP TS 23.038).
// Um único caractere fora do alfabeto (ã, ç, á, emoji...) muda a mensagem inteira
// para UCS-2 e reduz o segmento de 160 para 70 caracteres, multiplicando o custo.

const BASIC = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?' +
    '¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà'
);
const EXTENDED = new Set('^{}\\[~]|€'); // ocupam 2 posições (escape + caractere)

const SINGLE_SEGMENT = 160;
const MULTI_SEGMENT = 153;
export const DEFAULT_MAX_SEPTETS = 160;

function countSegments(sizes, septets) {
  if (septets <= SINGLE_SEGMENT) return 1;
  let segments = 1;
  let used = 0;
  for (const size of sizes) {
    if (used + size > MULTI_SEGMENT) {
      segments += 1;
      used = 0;
    }
    used += size;
  }
  return segments;
}

export function validateSmsText(text, { maxSeptets = DEFAULT_MAX_SEPTETS } = {}) {
  const value = String(text ?? '');
  if (!value.trim()) return { ok: false, errors: [{ code: 'EMPTY' }], septets: 0, segments: null };

  const errors = [];
  const invalid = new Set();
  const sizes = [];
  for (const char of value) {
    if (BASIC.has(char)) sizes.push(1);
    else if (EXTENDED.has(char)) sizes.push(2);
    else invalid.add(char);
  }
  if (invalid.size) {
    errors.push({ code: 'NON_GSM7', characters: [...invalid] });
    return { ok: false, errors, septets: null, segments: null };
  }

  // Não há personalização por pessoa: "{nome}" chegaria assim mesmo no celular.
  const placeholders = value.match(/\{\s*[A-Za-z_]+\s*\}/g);
  if (placeholders) errors.push({ code: 'PLACEHOLDER', placeholders: [...new Set(placeholders)] });

  const septets = sizes.reduce((sum, size) => sum + size, 0);
  if (septets > maxSeptets) errors.push({ code: 'TOO_LONG', septets, limit: maxSeptets });

  return { ok: errors.length === 0, errors, septets, segments: countSegments(sizes, septets) };
}

export function describeTextErrors(errors) {
  return errors.map((e) => {
    switch (e.code) {
      case 'EMPTY':
        return 'O texto está vazio.';
      case 'NON_GSM7':
        return `Caracteres não permitidos: ${e.characters.map((c) => JSON.stringify(c)).join(' ')}`;
      case 'PLACEHOLDER':
        return `Variável não preenchida: ${e.placeholders.join(' ')}`;
      case 'TOO_LONG':
        return `Texto com ${e.septets} caracteres; o limite é ${e.limit}.`;
      default:
        return e.code;
    }
  });
}
