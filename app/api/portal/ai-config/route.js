import { NextResponse } from 'next/server';
import { getPublicAiPortalConfig } from '@/lib/ai/portal-config-store';

export const dynamic = 'force-dynamic';

/**
 * Rota pública segura do Chat IA do Portal do Cidadão.
 * Retorna APENAS { active, ui_suggestions, whatsapp_url }.
 * NUNCA expõe system_prompt, guardrails internos ou chaves de API.
 */
export async function GET() {
  try {
    const publicConfig = await getPublicAiPortalConfig();
    return NextResponse.json(publicConfig, {
      headers: {
        'Cache-Control': 'no-store, max-age=0'
      }
    });
  } catch (err) {
    console.error('[GET /api/portal/ai-config] erro:', err);
    return NextResponse.json(
      {
        active: true,
        ui_suggestions: [],
        whatsapp_url: 'https://wa.me/5561999531555'
      },
      { status: 200 }
    );
  }
}
