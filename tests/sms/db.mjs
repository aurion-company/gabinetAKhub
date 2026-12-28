// Banco descartável para os testes. Nunca use o banco do site: as tabelas de SMS são apagadas.
import { PrismaClient } from '@prisma/client';

export const TEST_DB = process.env.SMS_TEST_DATABASE_URL;
export const skip = TEST_DB ? false : 'defina SMS_TEST_DATABASE_URL (PostgreSQL local descartável)';

export function connect() {
  const { hostname } = new URL(TEST_DB);
  if (!['localhost', '127.0.0.1'].includes(hostname)) {
    throw new Error('SMS_TEST_DATABASE_URL precisa ser um banco local.');
  }
  return new PrismaClient({ datasourceUrl: TEST_DB });
}

export async function reset(prisma) {
  await prisma.smsCampaign.deleteMany();
  await prisma.smsOptOut.deleteMany();
  await prisma.cabinet.deleteMany({ where: { name: 'TESTE SMS' } });
  return prisma.cabinet.create({
    data: { name: 'TESTE SMS', candidateName: 'Teste', state: 'DF', city: 'Brasilia' },
  });
}

export const config = {
  maxSeptets: 160,
  costPerSegmentCents: 7.5,
  batchSize: 2,
  sendIntervalMs: 100,
  batchIntervalMs: 5000,
  maxAttempts: 3,
  backoffBaseMs: 1000,
  backoffMaxMs: 60_000,
  httpTimeoutMs: 1000,
  providerIdempotent: false,
};
export const phone = (n) => `+5561900000${String(n).padStart(3, '0')}`;
