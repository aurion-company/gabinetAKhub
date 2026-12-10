import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { createDemandRecord, getWhatsAppSettings } from '@/lib/demands-store';
import { buildPublicWhatsAppUrl, OFFICIAL_ANDRE_WHATSAPP } from '@/lib/whatsapp-service';

const CreateDemandSchema = z.object({
  ra: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(80),
  title: z.string().trim().min(5).max(160).optional(),
  description: z.string().trim().min(10).max(1200),
  lgpdConsent: z.literal(true, {
    errorMap: () => ({ message: 'O aceite de consentimento LGPD é obrigatório.' })
  })
});

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`public_demands_post:${ip}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Limite de envios atingido. Aguarde um minuto.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = CreateDemandSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Dados inválidos.' },
        { status: 400 }
      );
    }

    const { ra, category, title, description } = parsed.data;
    const demand = await createDemandRecord({
      cabinetId: 'cab_01',
      ra,
      category,
      title: title || description.slice(0, 90),
      description,
      source: 'PORTAL_CIDADAO',
      status: 'RECEBIDA',
      consentIp: ip,
      tags: ['Demanda Portal']
    });

    const waSettings = await getWhatsAppSettings();
    const { url: whatsappUrl, message: whatsappMessage } = buildPublicWhatsAppUrl({
      protocol: demand.protocol,
      ra: demand.ra,
      category: demand.category,
      description: demand.description,
      phone: waSettings.targetPhone || OFFICIAL_ANDRE_WHATSAPP
    });

    return NextResponse.json(
      {
        success: true,
        protocol: demand.protocol,
        status: demand.status,
        whatsappUrl,
        whatsappMessage,
        consentRecordedAt: demand.consentAt
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      { error: 'Erro ao registrar demanda cidadã.' },
      { status: 500 }
    );
  }
}
