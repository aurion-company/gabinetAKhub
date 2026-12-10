const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  const email = 'aurioncompany@gmail.com';
  const password = await bcrypt.hash('Aurion100@', 10);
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
    update: { password, name: 'Aurion Master', role: 'MASTER', cabinetId: cabinet.id },
    create: { email, password, name: 'Aurion Master', role: 'MASTER', cabinetId: cabinet.id }
  });
  console.log('Master user configured successfully: ' + user.email);
}

main().catch(console.error).finally(() => prisma.$disconnect());
