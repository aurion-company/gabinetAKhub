import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { saveUploadedMedia } from '@/lib/media-upload';

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') || formData.get('image');
    if (!file || typeof file !== 'object' || !file.size) {
      return NextResponse.json({ error: 'Selecione uma imagem válida.' }, { status: 400 });
    }
    if (file.type && !file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'Envie apenas arquivos de imagem (JPG, PNG, WebP ou SVG).' }, { status: 400 });
    }

    const saved = await saveUploadedMedia({
      file,
      folder: 'portal',
      maxBytes: 10 * 1024 * 1024
    });

    return NextResponse.json({
      success: true,
      url: saved.url,
      storage: saved.storage
    }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/admin/portal-cms/upload] erro:', err);
    return NextResponse.json({ error: err?.message || 'Erro no upload da imagem.' }, { status: 500 });
  }
}
