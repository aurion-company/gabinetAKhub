const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const email = 'aurioncompany@gmail.com';
  const plainPassword = process.env.MASTER_PASSWORD || '';
  if (plainPassword.length < 12) {
    throw new Error('Defina MASTER_PASSWORD com pelo menos 12 caracteres antes de rodar este script.');
  }
  const password = await bcrypt.hash(plainPassword, 10);
  let cabinet = await prisma.cabinet.findFirst({ where: { name: 'Master System' } });
  if (!cabinet) {
    cabinet = await prisma.cabinet.create({
      data: { name: 'Master System', candidateName: 'Aurion Master', state: 'DF', city: 'Brasília', plan: 'ENTERPRISE' }
    });
  }
  // Remove old master emails if present so aurioncompany@gmail.com replaces them
  await prisma.user.deleteMany({
    where: {
      email: {
        in: ['brunão.machado@plazabrasilia', 'bruno.machado@plazabrasilia', 'admin@GabinetAK.com.br', 'admin@gabinetak.com.br']
      }
    }
  });
  const user = await prisma.user.upsert({
    where: { email },
    update: { password, passwordSetAt: new Date(), name: 'Aurion Master', role: 'MASTER', cabinetId: cabinet.id },
    create: { email, password, passwordSetAt: new Date(), name: 'Aurion Master', role: 'MASTER', cabinetId: cabinet.id }
  });
  console.log('Master user configured successfully: ' + user.email);
}

main().catch(console.error).finally(() => prisma.$disconnect());
