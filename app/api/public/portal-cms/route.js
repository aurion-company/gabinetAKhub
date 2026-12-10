import { NextResponse } from 'next/server';
import { readPortalCms } from '@/lib/portal-cms-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await readPortalCms();
    return NextResponse.json({
      success: true,
      ...data
    });
  } catch (err) {
    console.error('[GET /api/public/portal-cms] erro:', err);
    return NextResponse.json({ error: 'Erro ao carregar conteúdo público.' }, { status: 500 });
  }
}
