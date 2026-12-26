import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { loadUsersOrg } from '@/lib/users-org-db';
import { readUsersOrgStore } from '@/lib/users-org-store';
import { secretMatches } from '@/lib/server-secrets';
import { MASTER_EMAIL, STAFF_ROLES } from '@/lib/session-roles';

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

function findMember(org, email) {
  const entry = (org?.users || []).find((u) => normalizeEmail(u.email) === email);
  if (email === MASTER_EMAIL) {
    return { id: entry?.id || 'usr_master', name: entry?.nome || 'Admin Master', email, role: 'MASTER' };
  }
  if (!entry || entry.ativo === false || !STAFF_ROLES.includes(entry.role)) return null;
  return { id: entry.id, name: entry.nome || email.split('@')[0], email, role: entry.role };
}

function matchesInitialPassword(email, password) {
  const expected =
    email === MASTER_EMAIL ? process.env.MASTER_INITIAL_PASSWORD : process.env.TEAM_INITIAL_PASSWORD;
  // Uma senha inicial curta seria um atalho para todas as contas ainda não ativadas.
  return Boolean(expected && expected.length >= 12) && secretMatches(password, expected);
}

/**
 * Confere e-mail e senha de um membro da equipe.
 * - Só entra quem está ativo na lista de Usuários; o login nunca cria acesso para e-mail desconhecido.
 * - Conta sem passwordSetAt (nova ou anterior a esta regra) só aceita a senha inicial do servidor
 *   e precisa criar a própria senha antes de receber uma sessão.
 * Retorna { member, dbUser, mustChangePassword } ou null.
 */
export async function verifyStaffCredentials(rawEmail, password) {
  const email = normalizeEmail(rawEmail);
  if (!email || typeof password !== 'string' || !password) return null;

  let org;
  let dbUser;
  try {
    org = await loadUsersOrg();
    dbUser = await prisma.user.findUnique({ where: { email } });
  } catch (error) {
    if (process.env.NODE_ENV === 'production') throw error;
    // Desenvolvimento sem banco: aceita só a senha inicial definida no .env local.
    const member = findMember(readUsersOrgStore(), email);
    return member && matchesInitialPassword(email, password)
      ? { member: { ...member, cabinetId: 'cab_01' }, dbUser: null, mustChangePassword: false }
      : null;
  }

  const member = findMember(org, email);
  if (!member) return null;

  if (dbUser?.passwordSetAt) {
    const valid = await bcrypt.compare(password, dbUser.password);
    return valid
      ? { member: { ...member, id: dbUser.id, cabinetId: dbUser.cabinetId }, dbUser, mustChangePassword: false }
      : null;
  }

  return matchesInitialPassword(email, password) ? { member, dbUser, mustChangePassword: true } : null;
}
