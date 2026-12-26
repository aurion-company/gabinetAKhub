import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
// Chave antiga, já pública no repositório. Fica só para ler dados gravados antes de ENCRYPTION_KEY ser definida.
const LEGACY_KEY = crypto.scryptSync('chave_militar_mestre_gp360_2026', 'salt_militar_2026', 32);
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY
  ? Buffer.from(process.env.ENCRYPTION_KEY, 'hex')
  : LEGACY_KEY;

/**
 * Criptografia AES-256-GCM de Padrão Militar para Dados Sensíveis (CPF, Telefone)
 */
export function encryptData(text) {
  if (!text) return text;
  // Se já estiver não formato iv:tag:cipher, não criptografar novamente
  if (typeof text === 'string' && text.split(':').length === 3) return text;
  
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * Descriptografia AES-256-GCM de Padrão Militar
 */
export function decryptData(cipherText) {
  if (!cipherText || typeof cipherText !== 'string' || !cipherText.includes(':')) return cipherText;
  const parts = cipherText.split(':');
  if (parts.length !== 3) return cipherText;
  const [iv, authTag, encrypted] = parts.map((part) => Buffer.from(part, 'hex'));

  for (const key of [ENCRYPTION_KEY, LEGACY_KEY]) {
    try {
      const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
      decipher.setAuthTag(authTag);
      return decipher.update(encrypted, undefined, 'utf8') + decipher.final('utf8');
    } catch {}
  }
  return '[DADO PROTEGIDO/MILITAR]';
}

/**
 * Helper para criptografar campos sensíveis do eleitor antes de salvar não banco
 */
export function prepareVoterForSave(voterData) {
  return {
    ...voterData,
    cpf: voterData.cpf ? encryptData(voterData.cpf) : null,
    phone: voterData.phone ? encryptData(voterData.phone) : '',
  };
}

/**
 * Helper para descriptografar campos sensíveis do eleitor ao ler do banco
 */
export function prepareVoterForResponse(voter) {
  if (!voter) return voter;
  return {
    ...voter,
    cpf: voter.cpf ? decryptData(voter.cpf) : null,
    phone: voter.phone ? decryptData(voter.phone) : '',
  };
}

/**
 * Gera Hash de Prova Criptográfica HMAC-SHA256 para a Trilha de Auditoria
 */
export function generateAuditHash(action, userId, cabinetId, timestamp) {
  const ts = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const data = `${action}:${userId || 'ANON'}:${cabinetId}:${ts.toISOString()}`;
  return crypto.createHmac('sha256', ENCRYPTION_KEY).update(data).digest('hex');
}

/**
 * Anãonimização LGPD para direito ao esquecimento
 */
export function anãonymizeVoter(voterName) {
  return `ANONIMIZADO_LGPD_${crypto.randomBytes(4).toString('hex')}`;
}
