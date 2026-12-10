import { NextResponse } from 'next/server';
import { getSession, requireRole } from '@/lib/auth';
import { getAiPortalConfig } from '@/lib/ai/portal-config-store';
import { runTavilyCldfAkSkill } from '@/lib/ai/skills/tavily-cldf-ak';

export const dynamic = 'force-dynamic';

const ALLOWED_ROLES = ['MASTER', 'POLITICO'];

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado. Faça login.' }, { status: 401 });
  }
  if (!requireRole(session, ALLOWED_ROLES)) {
    return NextResponse.json(
      { error: 'Acesso restrito a Admin Master e Chefe de Gabinete.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const query = String(body?.query || '').trim();
    if (query.length < 2) {
      return NextResponse.json({ error: 'Digite uma pergunta para testar o filtro Tavily.' }, { status: 400 });
    }

    const stored = await getAiPortalConfig();
    const skillConfig = body?.skillConfig && typeof body.skillConfig === 'object'
      ? {
          ...stored.config.skills.tavily_cldf_ak_only,
          ...body.skillConfig
        }
      : stored.config.skills.tavily_cldf_ak_only;

    const result = await runTavilyCldfAkSkill(query, skillConfig);
    return NextResponse.json({
      success: true,
      result
    });
  } catch (err) {
    console.error('[POST /api/admin/ai-portal-config/test-tavily] erro:', err);
    return NextResponse.json({ error: 'Erro ao testar a Skill Tavily.' }, { status: 500 });
  }
}
