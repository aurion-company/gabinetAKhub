const CHUNK = 5000;

export async function isOptedOut(prisma, phoneE164) {
  const row = await prisma.smsOptOut.findUnique({ where: { phoneE164 }, select: { id: true } });
  return row !== null;
}

export async function findOptedOut(prisma, phones) {
  const found = new Set();
  for (let i = 0; i < phones.length; i += CHUNK) {
    const rows = await prisma.smsOptOut.findMany({
      where: { phoneE164: { in: phones.slice(i, i + CHUNK) } },
      select: { phoneE164: true },
    });
    rows.forEach((r) => found.add(r.phoneE164));
  }
  return found;
}

/** Registra o pedido e cancela os envios pendentes da pessoa em todas as campanhas. */
export async function registerOptOut(prisma, phoneE164, source) {
  await prisma.$transaction([
    prisma.smsOptOut.createMany({ data: [{ phoneE164, source }], skipDuplicates: true }),
    prisma.smsDispatchLog.updateMany({
      // sendingAt preenchido: a chamada ao provedor já começou e o worker grava o resultado
      where: { phoneE164, status: 'pending', sendingAt: null },
      data: { status: 'opted_out', lockedBy: null, lockedUntil: null },
    }),
  ]);
}
