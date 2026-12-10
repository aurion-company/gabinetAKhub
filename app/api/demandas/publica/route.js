import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { createDemandRecord, getWhatsAppSettings } from '@/lib/demands-store';
import { saveUploadedMedia } from '@/lib/media-upload';
import { buildPublicWhatsAppUrl, OFFICIAL_ANDRE_WHATSAPP } from '@/lib/whatsapp-service';
import { dispatchActivepiecesDemandCreated } from '@/lib/activepieces-service';

const PublicDemandSchema = z.object({
  citizenName: z.string().trim().min(2, 'Informe seu nome.').max(120).optional().or(z.literal('')),
  whatsappPhone: z.string().trim().max(30).optional().or(z.literal('')),
  location: z.string().trim().max(300).optional().or(z.literal('')),
  locationUrl: z.string().trim().max(300).optional().or(z.literal('')),
  ra: z.string().trim().min(2, 'Selecione a Região Administrativa (RA).').max(80),
  category: z.string().trim().min(2, 'Selecione o Tema / Área.').max(80),
  description: z
    .string()
    .trim()
    .min(10, 'Descreva o problema e o local com pelo menos 10 caracteres.')
    .max(1200, 'A descrição pode ter no máximo 1200 caracteres.'),
  lgpdConsent: z.literal(true, {
    errorMap: () => ({ message: 'O aceite de consentimento LGPD é obrigatório.' })
  })
});

export async function POST(request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`demandas_publica_post:${ip}`, 12, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Limite de envios atingido. Aguarde um minuto e tente novamente.' },
        { status: 429 }
      );
    }

    const contentType = request.headers.get('content-type') || '';
    let payload = {};
    let photoUrl = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      payload = {
        citizenName: String(formData.get('citizenName') || ''),
        whatsappPhone: String(formData.get('whatsappPhone') || ''),
        location: String(formData.get('location') || ''),
        locationUrl: String(formData.get('locationUrl') || ''),
        ra: String(formData.get('ra') || ''),
        category: String(formData.get('category') || ''),
        description: String(formData.get('description') || ''),
        lgpdConsent: formData.get('lgpdConsent') === 'true' || formData.get('lgpdConsent') === 'on'
      };

      const photoFile = formData.get('photo');
      if (photoFile && typeof photoFile === 'object' && photoFile.size > 0) {
        const mime = photoFile.type || 'image/jpeg';
        if (!mime.startsWith('image/')) {
          return NextResponse.json(
            { error: 'O anexo deve ser uma imagem (JPG, PNG ou WebP).' },
            { status: 400 }
          );
        }
        const saved = await saveUploadedMedia({
          file: photoFile,
          folder: 'demandas',
          maxBytes: 8 * 1024 * 1024
        });
        photoUrl = saved.url;
      }
    } else {
      const body = await request.json();
      payload = {
        citizenName: body?.citizenName || '',
        whatsappPhone: body?.whatsappPhone || '',
        location: body?.location || '',
        locationUrl: body?.locationUrl || '',
        ra: body?.ra || '',
        category: body?.category || '',
        description: body?.description || '',
        lgpdConsent: body?.lgpdConsent === true
      };
      if (typeof body?.photoUrl === 'string' && body.photoUrl.trim()) {
        photoUrl = body.photoUrl.trim();
      }
    }

    const parsed = PublicDemandSchema.safeParse(payload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Dados inválidos.' },
        { status: 400 }
      );
    }

    const { citizenName, whatsappPhone, location, locationUrl, ra, category, description } = parsed.data;
    const summaryTitle = description.length > 90 ? `${description.slice(0, 87).trim()}...` : description;
    const locParts = [];
    if (location?.trim()) locParts.push(`Endereço: ${location.trim()}`);
    if (locationUrl?.trim()) locParts.push(`Mapa GPS: ${locationUrl.trim()}`);
    const fullDescription = locParts.length > 0 ? `${description}\n${locParts.join(' | ')}` : description;

    const demand = await createDemandRecord({
      cabinetId: 'cab_01',
      citizenName: citizenName?.trim() || null,
      whatsappPhone: whatsappPhone?.trim() || null,
      ra,
      category,
      title: summaryTitle,
      description: fullDescription,
      photoUrl,
      source: 'PORTAL_CIDADAO',
      status: 'RECEBIDA',
      priority: 'MEDIA',
      consentIp: ip,
      tags: whatsappPhone?.trim() ? ['Demanda Portal', 'WhatsApp Vinculado'] : ['Demanda Portal']
    });

    const waSettings = await getWhatsAppSettings();
    const targetPhone = waSettings.targetPhone || OFFICIAL_ANDRE_WHATSAPP;

    // Dispara webhook assíncrono para o Activepieces (não bloqueia a resposta do cidadão)
    dispatchActivepiecesDemandCreated(demand).catch(() => {});

    const { url: whatsappUrl, message: whatsappMessage } = buildPublicWhatsAppUrl({
      protocol: demand.protocol,
      ra: demand.ra,
      category: demand.category,
      description: demand.description,
      phone: targetPhone
    });

    return NextResponse.json(
      {
        success: true,
        protocol: demand.protocol,
        status: demand.status,
        whatsappPhoneTarget: targetPhone,
        whatsappUrl,
        whatsappMessage,
        photoUrl: demand.photoUrl,
        consentRecordedAt: demand.consentAt,
        demand: {
          id: demand.id,
          protocol: demand.protocol,
          ra: demand.ra,
          category: demand.category,
          title: demand.title,
          status: demand.status,
          source: demand.source,
          photoUrl: demand.photoUrl,
          createdAt: demand.createdAt
        }
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[POST /api/demandas/publica] erro:', error);
    return NextResponse.json(
      { error: error?.message || 'Erro ao registrar demanda cidadã.' },
      { status: 500 }
    );
  }
}
