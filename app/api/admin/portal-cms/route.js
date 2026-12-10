import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { readPortalCms, writePortalCms } from '@/lib/portal-cms-store';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const cms = await readPortalCms();
    return NextResponse.json({ success: true, cms });
  } catch (err) {
    console.error('[GET /api/admin/portal-cms] erro:', err);
    return NextResponse.json({ error: 'Erro ao ler dados do CMS.' }, { status: 500 });
  }
}

export async function PUT(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const updated = await writePortalCms({
      amendments: body?.amendments,
      propositions: body?.propositions,
      manualNews: body?.manualNews,
      textsAndMedia: body?.textsAndMedia,
      weeklySummary: body?.weeklySummary
    });

    return NextResponse.json({ success: true, cms: updated });
  } catch (err) {
    console.error('[PUT /api/admin/portal-cms] erro:', err);
    return NextResponse.json({ error: 'Erro ao salvar alterações do portal.' }, { status: 500 });
  }
}
