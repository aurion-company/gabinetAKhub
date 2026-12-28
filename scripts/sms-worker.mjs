// Worker da fila de SMS. Rode um por vez: o limite de velocidade vale por processo.
//   npm run sms:worker                fica ligado, processando a fila
//   npm run sms:worker -- --uma-vez   processa o que está pronto agora e termina
import { parseArgs } from 'node:util';
import { readSmsConfig } from '../lib/sms/config.mjs';
import { createProviderFromEnv } from '../lib/sms/providers.mjs';

async function main() {
  const { values: options } = parseArgs({ options: { 'uma-vez': { type: 'boolean' } } });

  // O Prisma lê o .env sozinho, e ele pode apontar para o banco do site no ar.
  // Por isso o banco precisa ser informado explicitamente antes de carregar o Prisma.
  if (!process.env.DATABASE_URL) {
    throw new Error('Defina DATABASE_URL no ambiente. O arquivo .env não é usado aqui de propósito.');
  }
  const config = readSmsConfig();
  const provider = createProviderFromEnv();

  const { PrismaClient } = await import('@prisma/client');
  const { runSmsWorker } = await import('../lib/sms/worker.mjs');
  const { hostname, pathname } = new URL(process.env.DATABASE_URL);
  console.log(`Banco: ${hostname}${pathname}`);
  console.log(
    provider.name === 'mock'
      ? 'Modo SIMULADO: nenhum SMS sai, mas os registros são marcados como enviados.'
      : 'Modo REAL: SMS serão enviados e cobrados.'
  );

  const controller = new AbortController();
  for (const event of ['SIGINT', 'SIGTERM']) process.once(event, () => controller.abort());

  const prisma = new PrismaClient();
  try {
    const stats = await runSmsWorker({
      prisma,
      provider,
      config,
      once: options['uma-vez'],
      signal: controller.signal,
    });
    console.log(
      `Enviados: ${stats.sent} | Falhas: ${stats.failed} | Para repetir: ${stats.retried} | Opt-out: ${stats.optedOut}`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(`Erro: ${error.message}`);
  process.exitCode = 1;
});
