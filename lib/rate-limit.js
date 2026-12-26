import crypto from 'crypto';

const buckets = new Map();
const FALLBACK_SALT = crypto.randomBytes(32).toString('hex');

/**
 * Extrai o IP do cliente a partir dos headers de proxy (Cloudflare / Coolify / Next.js)
 */
export function getClientIp(request) {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  const realIp = request.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return '127.0.0.1';
}

/**
 * Rate limiter leve em memória para proteger rotas /api/public/*
 */
export function checkRateLimit(key, limit = 30, windowMs = 60_000) {
  const now = Date.now();
  const record = buckets.get(key);

  if (!record || now > record.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }

  if (record.count >= limit) {
    return { allowed: false, remaining: 0, retryAfterSec: Math.ceil((record.resetAt - now) / 1000) };
  }

  record.count += 1;
  return { allowed: true, remaining: limit - record.count };
}

/**
 * Gera hash anônimo irreversível (LGPD-compliant) combinando IP + User-Agent + fingerprint de hardware
 * para impedir votos duplicados do mesmo dispositivo mesmo após recarregar ou abrir guia anônima.
 */
export function buildAnonymousVoterHash(request, pollId, deviceFp = '') {
  const ip = getClientIp(request);
  const ua = request.headers.get('user-agent') || 'unknown-agent';
  const lang = request.headers.get('accept-language') || '';
  const salt = process.env.JWT_SECRET || FALLBACK_SALT;
  const fp = String(deviceFp || '').trim().slice(0, 128);
  return crypto
    .createHash('sha256')
    .update(`${pollId}:${ip}:${ua}:${lang}:${fp}:${salt}`)
    .digest('hex');
}

/**
 * Hash secundário por IP + navegador base (captura mesmo se o usuário trocar para guia anônima sem fingerprint)
 */
export function buildDeviceIpHash(request, pollId) {
  const ip = getClientIp(request);
  const ua = request.headers.get('user-agent') || 'unknown-agent';
  const salt = process.env.JWT_SECRET || FALLBACK_SALT;
  return crypto
    .createHash('sha256')
    .update(`ip:${pollId}:${ip}:${ua}:${salt}`)
    .digest('hex');
}
