import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { getJwtSecret } from '@/lib/server-secrets';
import { STAFF_ROLES } from '@/lib/session-roles';

const SESSION_COOKIE = 'gp360_session';
const SESSION_SECONDS = 60 * 60 * 24; // 24 horas

/**
 * Lê o cookie de sessão, decodifica o JWT e retorna as informações do usuário logado.
 * Retorna nulo se o token for inválido, não existir ou não for da equipe.
 */
export function getSession() {
  try {
    const token = cookies().get(SESSION_COOKIE)?.value;
    if (!token) return null;

    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    return STAFF_ROLES.includes(decoded.role) ? decoded : null; // { userId, name, email, role, cabinetId, iat, exp }
  } catch (error) {
    return null;
  }
}

/**
 * Verifica se a sessão atual possui uma das roles permitidas.
 */
export function requireRole(session, allowedRoles) {
  if (!session || !session.role) return false;
  return allowedRoles.includes(session.role);
}

/**
 * Bloqueia a rota de API sem sessão válida da equipe (401) ou sem o perfil exigido (403).
 * Uso: const denied = denyWithoutSession(); if (denied) return denied;
 */
export function denyWithoutSession(allowedRoles = null) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }
  if (allowedRoles && !requireRole(session, allowedRoles)) {
    return NextResponse.json({ error: 'Permissão negada.' }, { status: 403 });
  }
  return null;
}

/** Grava o cookie de sessão da equipe na resposta. */
export function setSessionCookie(response, user) {
  const token = jwt.sign(
    { userId: user.id, name: user.name, email: user.email, role: user.role, cabinetId: user.cabinetId },
    getJwtSecret(),
    { expiresIn: SESSION_SECONDS }
  );
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_SECONDS,
    path: '/'
  });
  return response;
}
