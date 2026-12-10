import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import { getWhatsAppSettings, saveWhatsAppSettings } from '@/lib/demands-store';
import { OFFICIAL_ANDRE_WHATSAPP } from '@/lib/whatsapp-service';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }
  if (!requireRole(session, ['MASTER'])) {
    return NextResponse.json({ error: 'Acesso restrito ao perfil Admin Master.' }, { status: 403 });
  }

  const settings = await getWhatsAppSettings();
  return NextResponse.json({
    success: true,
    settings,
    officialDefault: OFFICIAL_ANDRE_WHATSAPP,
    providerConfigured: Boolean(
      (process.env.EVOLUTION_API_URL && process.env.EVOLUTION_API_KEY && process.env.EVOLUTION_INSTANCE) ||
        (process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN)
    ),
    providerType:
      process.env.EVOLUTION_API_URL && process.env.EVOLUTION_API_KEY
        ? 'EVOLUTION_API'
        : process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN
        ? 'META_CLOUD_API'
        : 'MODO_TESTE_LOCAL'
  });
}

export async function PUT(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
  }
  if (!requireRole(session, ['MASTER'])) {
    return NextResponse.json({ error: 'Acesso restrito ao perfil Admin Master.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const saved = await saveWhatsAppSettings({
      targetPhone: body?.targetPhone,
      candidateName: body?.candidateName
    });
    return NextResponse.json({ success: true, settings: saved });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Erro ao salvar número do WhatsApp.' },
      { status: 400 }
    );
  }
}
