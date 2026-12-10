import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import {
  getFromR2,
  isR2Configured,
  normalizeR2Key,
  detectContentType
} from '@/lib/r2';

export const runtime = 'nodejs';

/**
 * GET /api/media/[...key]
 * Entrega mídias armazenadas no Cloudflare R2 em qualidade 100% original (bytes intactos, sem recompressão),
 * com Cache-Control immutable e fallback seguro para /public caso o bucket ainda não esteja vinculado.
 */
export async function GET(request, { params }) {
  try {
    const rawSegments = Array.isArray(params?.key) ? params.key : [];
    const decodedSegments = rawSegments.map((s) => decodeURIComponent(s));
    const key = normalizeR2Key(decodedSegments.join('/'));

    if (!key) {
      return NextResponse.json({ error: 'Chave de mídia inválida.' }, { status: 400 });
    }

    // 1. Prioridade: Cloudflare R2 (qualidade original lossless)
    if (isR2Configured()) {
      try {
        const obj = await getFromR2(key);
        const bytes = await obj.Body.transformToByteArray();
        const contentType = obj.ContentType || detectContentType(key);

        const headers = new Headers({
          'Content-Type': contentType,
          'Content-Length': String(bytes.byteLength),
          'Cache-Control': 'public, max-age=31536000, immutable',
          'X-Media-Source': 'cloudflare-r2',
          'X-Media-Quality': 'original-lossless'
        });
        if (obj.ETag) headers.set('ETag', obj.ETag);

        return new NextResponse(Buffer.from(bytes), { status: 200, headers });
      } catch (r2Err) {
        if (r2Err?.name !== 'NoSuchKey' && r2Err?.$metadata?.httpStatusCode !== 404) {
          console.error('[R2 GET Error]:', r2Err?.message || r2Err);
        }
      }
    }

    // 2. Fallback seguro para /public local (garante zero quebra enquanto migra/configura bucket)
    const publicDir = path.resolve(process.cwd(), 'public');
    const localPath = path.resolve(publicDir, key);
    if (!localPath.startsWith(publicDir + path.sep)) {
      return NextResponse.json({ error: 'Acesso negado.' }, { status: 403 });
    }

    try {
      const fileBuffer = await fs.readFile(localPath);
      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          'Content-Type': detectContentType(key),
          'Content-Length': String(fileBuffer.byteLength),
          'Cache-Control': 'public, max-age=3600',
          'X-Media-Source': 'local-fallback'
        }
      });
    } catch {
      return NextResponse.json({ error: 'Mídia não encontrada.' }, { status: 404 });
    }
  } catch (err) {
    console.error('[Media Proxy Error]:', err);
    return NextResponse.json({ error: 'Erro interno ao servir mídia.' }, { status: 500 });
  }
}
