import crypto from 'crypto';
import { LEAKED_JWT_SECRET_HASHES, LEAKED_PASSWORD_HASHES } from '@/lib/leaked-values';

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');

/**
 * Segredo que assina as sessões. Sem valor padrão: um segredo escrito no código
 * permitiria a qualquer leitor do repositório fabricar uma sessão válida.
 */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET || '';
  if (secret.length < 32 || LEAKED_JWT_SECRET_HASHES.includes(sha256(secret))) {
    throw new Error('JWT_SECRET ausente, curto (mínimo 32 caracteres) ou já exposto. Gere um novo valor.');
  }
  return secret;
}

export function isLeakedPassword(password) {
  return LEAKED_PASSWORD_HASHES.includes(sha256(String(password).toLowerCase()));
}

/** Compara segredos em tempo constante. Segredo esperado vazio nunca autoriza. */
export function secretMatches(provided, expected) {
  if (!provided || !expected) return false;
  return crypto.timingSafeEqual(
    crypto.createHash('sha256').update(String(provided)).digest(),
    crypto.createHash('sha256').update(String(expected)).digest()
  );
}
