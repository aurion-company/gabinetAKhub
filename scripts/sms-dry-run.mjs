// Simula uma campanha a partir de um CSV: não envia SMS e não grava nada.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { readSmsConfig } from '../lib/sms/config.mjs';
import { readPhonesFromCsv } from '../lib/sms/csv.mjs';
import { validateSmsText, describeTextErrors } from '../lib/sms/gsm7.mjs';
import { normalizePhoneE164 } from '../lib/sms/phone.mjs';
import { classifyRecipients, estimateCostCents } from '../lib/sms/recipients.mjs';

const USAGE = `Uso: npm run sms:dry-run -- --csv contatos.csv --texto "Mensagem" [opções]

  --coluna nome      coluna do telefone (padrão: acha pelo cabeçalho)
  --opt-out arq.csv  lista de quem pediu para sair
  --opt-out-banco    confere o opt-out no banco de DATABASE_URL (só leitura)
  --custo 8          custo por segmento em centavos (padrão: SMS_COST_PER_SEGMENT_CENTS)`;

const INVALID_REASONS = {
  EMPTY: 'sem telefone',
  INVALID_FORMAT: 'formato inválido',
  INVALID_LENGTH: 'quantidade de dígitos errada',
  INVALID_AREA_CODE: 'DDD inexistente',
  MISSING_AREA_CODE: 'sem DDD',
  NOT_MOBILE: 'não é celular',
  UNSUPPORTED_COUNTRY: 'fora do Brasil',
};

const normalizedPhones = (phones) =>
  phones.map(normalizePhoneE164).filter((p) => p.ok).map((p) => p.e164);

async function loadOptOuts(options, phones) {
  const optedOut = new Set();
  if (options['opt-out']) {
    normalizedPhones(readPhonesFromCsv(readFileSync(options['opt-out'])).phones).forEach((p) => optedOut.add(p));
  }
  if (options['opt-out-banco']) {
    if (!process.env.DATABASE_URL) throw new Error('--opt-out-banco precisa de DATABASE_URL.');
    const { PrismaClient } = await import('@prisma/client');
    const { findOptedOut } = await import('../lib/sms/opt-out.mjs');
    const prisma = new PrismaClient();
    try {
      (await findOptedOut(prisma, [...new Set(normalizedPhones(phones))])).forEach((p) => optedOut.add(p));
    } finally {
      await prisma.$disconnect();
    }
  }
  return optedOut;
}

async function main() {
  const { values: options } = parseArgs({
    options: {
      csv: { type: 'string' },
      texto: { type: 'string' },
      coluna: { type: 'string' },
      'opt-out': { type: 'string' },
      'opt-out-banco': { type: 'boolean' },
      custo: { type: 'string' },
    },
  });
  if (!options.csv || options.texto === undefined) throw new Error('Informe --csv e --texto.');

  const config = readSmsConfig({
    ...process.env,
    ...(options.custo ? { SMS_COST_PER_SEGMENT_CENTS: options.custo } : {}),
  });
  const { phones } = readPhonesFromCsv(readFileSync(options.csv), { column: options.coluna });
  const checkedOptOut = Boolean(options['opt-out'] || options['opt-out-banco']);
  const result = classifyRecipients(phones, await loadOptOuts(options, phones));
  const text = validateSmsText(options.texto, { maxSeptets: config.maxSeptets });

  const line = (label, value) => console.log(`${`${label}:`.padEnd(26)}${value}`);
  const invalidTotal = Object.values(result.invalid).reduce((a, b) => a + b, 0);

  console.log('SIMULAÇÃO: nenhum SMS foi enviado e nada foi gravado.\n');
  line('Linhas lidas', result.total);
  line('Válidos', result.valid.length);
  line('Duplicados', result.duplicates);
  line('Bloqueados por opt-out', checkedOptOut ? result.optedOut.length : 'não conferido (use --opt-out ou --opt-out-banco)');
  line('Inválidos', invalidTotal);
  for (const [reason, count] of Object.entries(result.invalid)) {
    console.log(`  - ${INVALID_REASONS[reason] ?? reason}: ${count}`);
  }
  console.log('');
  if (text.ok) {
    line('Texto', `OK (${text.septets} de ${config.maxSeptets} caracteres, ${text.segments} segmento(s))`);
  } else {
    line('Texto', `BLOQUEADO. ${describeTextErrors(text.errors).join(' ')}`);
  }

  if (text.segments === null) line('Custo estimado', 'não calculado (corrija o texto)');
  else if (config.costPerSegmentCents === null) line('Custo estimado', 'não calculado (informe --custo)');
  else {
    const cents = estimateCostCents({
      messages: result.valid.length,
      segments: text.segments,
      costPerSegmentCents: config.costPerSegmentCents,
    });
    line('Custo estimado', `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`);
  }
  if (!text.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`Erro: ${error.message}\n\n${USAGE}`);
  process.exitCode = 2;
});
