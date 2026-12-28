import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleSmsWebhook } from '@/lib/sms/webhook.mjs';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 1024 * 1024;

export async function POST(request) {
  if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES) {
    return NextResponse.json({ error: 'Conteúdo grande demais.' }, { status: 413 });
  }
  try {
    const { status, body } = await handleSmsWebhook({
      prisma,
      secret: process.env.SMS_WEBHOOK_SECRET,
      headers: request.headers,
      rawBody: await request.text(),
    });
    return NextResponse.json(body, { status });
  } catch (error) {
    console.error('[sms/webhook]', error.code || error.name);
    return NextResponse.json({ error: 'Falha ao processar o evento.' }, { status: 500 });
  }
}
