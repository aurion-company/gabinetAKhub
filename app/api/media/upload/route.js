import { NextResponse } from 'next/server';
import { denyWithoutSession } from '@/lib/auth';
import path from 'path';
import { uploadToR2, isR2Configured, detectContentType } from '@/lib/r2';

export const runtime = 'nodejs';

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB (suporta imagens 4K PNG e vídeos curtos sem compressão)

const ALLOWED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.avif',
  '.gif',
  '.svg',
  '.ico',
  '.mp4',
  '.webm',
  '.mov',
  '.pdf'
]);

function sanitizeFilename(name = 'arquivo') {
  const ext = path.extname(name).toLowerCase();
  const base = path
    .basename(name, ext)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

  return `${base || 'midia'}${ext}`;
}

/**
 * POST /api/media/upload
 * Upload direto para o Cloudflare R2 preservando 100% os bytes originais da imagem/vídeo (sem compressão lossy).
 * Protegido por sessão autenticada no middleware (gp360_session).
 */
export async function POST(request) {
  const denied = denyWithoutSession();
  if (denied) return denied;

  try {
    if (!isR2Configured()) {
      return NextResponse.json(
        { error: 'Cloudflare R2 não configurado completamente (verifique R2_BUCKET_NAME).' },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const rawFolder = String(formData.get('folder') || 'uploads').trim();

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'Nenhum arquivo enviado no campo "file".' }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: 'Arquivo excede o limite máximo de 50 MB.' },
        { status: 413 }
      );
    }

    const ext = path.extname(file.name || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: `Extensão não permitida (${ext || 'desconhecida'}).` },
        { status: 400 }
      );
    }

    const cleanFolder = rawFolder
      .replace(/\\/g, '/')
      .replace(/^\/+|\/+$/g, '')
      .replace(/[^a-zA-Z0-9/_-]/g, '') || 'uploads';

    const safeName = sanitizeFilename(file.name);
    const stamp = Date.now();
    const key = `${cleanFolder}/${stamp}-${safeName}`;

    // Bytes 100% originais, sem re-encoding ou redução de qualidade
    const buffer = Buffer.from(await file.arrayBuffer());
    const contentType = file.type || detectContentType(safeName);

    const uploaded = await uploadToR2({
      key,
      body: buffer,
      contentType,
      metadata: {
        originalName: safeName
      }
    });

    return NextResponse.json({
      success: true,
      key: uploaded.key,
      url: uploaded.url,
      size: buffer.byteLength,
      contentType: uploaded.contentType,
      quality: 'original-lossless'
    });
  } catch (error) {
    console.error('[R2 Upload Error]:', error);
    return NextResponse.json(
      { error: 'Falha ao enviar mídia para o Cloudflare R2.' },
      { status: 500 }
    );
  }
}
