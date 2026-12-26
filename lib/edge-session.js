import { LEAKED_JWT_SECRET_HASHES } from '@/lib/leaked-values';
import { STAFF_ROLES } from '@/lib/session-roles';

const encoder = new TextEncoder();

function base64UrlToBytes(value) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

/**
 * Valida o cookie de sessão no middleware (Edge Runtime, onde jsonwebtoken não roda).
 * Confere assinatura HS256, validade e perfil da equipe.
 */
export async function verifyStaffToken(token) {
  try {
    const secret = process.env.JWT_SECRET || '';
    if (!token || secret.length < 32) return null;

    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
    const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    if (LEAKED_JWT_SECRET_HASHES.includes(hash)) return null;

    const [header, payload, signature, extra] = token.split('.');
    if (!signature || extra !== undefined) return null;
    const decode = (part) => JSON.parse(new TextDecoder().decode(base64UrlToBytes(part)));
    if (decode(header).alg !== 'HS256') return null;

    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      base64UrlToBytes(signature),
      encoder.encode(`${header}.${payload}`)
    );
    if (!valid) return null;

    const session = decode(payload);
    if (!session.exp || session.exp * 1000 <= Date.now()) return null;
    return STAFF_ROLES.includes(session.role) ? session : null;
  } catch {
    return null;
  }
}
