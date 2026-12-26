import prisma from '@/lib/prisma';
import { readUsersOrgStore, writeUsersOrgStore } from '@/lib/users-org-store';

const SETTING_KEY = 'USERS_ORG';

/**
 * A lista de usuários define quem pode entrar no painel. O arquivo em .cache se perde
 * a cada deploy, então a cópia oficial fica no PostgreSQL e o arquivo é só um espelho.
 */
export async function loadUsersOrg() {
  const row = await prisma.systemSetting.findFirst({
    where: { key: SETTING_KEY },
    orderBy: { updatedAt: 'desc' }
  });
  if (!row) return readUsersOrgStore();

  const saved = JSON.parse(row.value);
  if (JSON.stringify(readUsersOrgStore().users) !== JSON.stringify(saved.users)) {
    writeUsersOrgStore(saved);
  }
  return saved;
}

export async function saveUsersOrg(users) {
  const cabinet = await getOrCreateCabinet();
  const saved = writeUsersOrgStore({ users });
  const value = JSON.stringify(saved);
  await prisma.systemSetting.upsert({
    where: { cabinetId_key: { cabinetId: cabinet.id, key: SETTING_KEY } },
    update: { value },
    create: { cabinetId: cabinet.id, key: SETTING_KEY, value }
  });
  return saved;
}

export async function getOrCreateCabinet() {
  return (
    (await prisma.cabinet.findFirst({ orderBy: { createdAt: 'asc' } })) ||
    (await prisma.cabinet.create({
      data: {
        id: 'cab_01',
        name: 'Master System',
        candidateName: 'Aurion Master',
        state: 'DF',
        city: 'Brasília',
        plan: 'ENTERPRISE'
      }
    }))
  );
}
