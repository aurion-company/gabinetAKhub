import { promises as fs } from 'fs';
import path from 'path';
import { isR2Configured, uploadToR2, detectContentType } from '@/lib/r2';

function sanitizeFileName(name = 'arquivo') {
  const ext = path.extname(name).toLowerCase();
  const base = path
    .basename(name, ext)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `${base || 'media'}${ext}`;
}

/**
 * Salva mídia enviada (foto de demanda ou áudio PTT do André) no Cloudflare R2
 * quando configurado, ou com fallback seguro em public/uploads/<folder>/.
 */
export async function saveUploadedMedia({
  file = null,
  buffer = null,
  filename = null,
  folder = 'demandas',
  contentType = null,
  maxBytes = 15 * 1024 * 1024
}) {
  let finalBuffer = buffer;
  let finalFilename = filename;
  let finalContentType = contentType;

  if (!finalBuffer && file && typeof file.arrayBuffer === 'function') {
    const ab = await file.arrayBuffer();
    finalBuffer = Buffer.from(ab);
    if (!finalFilename) finalFilename = file.name || 'arquivo';
    if (!finalContentType && file.type) finalContentType = file.type;
  }

  if (!finalBuffer || !Buffer.isBuffer(finalBuffer) || finalBuffer.byteLength === 0) {
    throw new Error('Arquivo inválido ou vazio.');
  }

  if (maxBytes && finalBuffer.byteLength > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`Arquivo excede o limite máximo de ${maxMb}MB.`);
  }

  const safeName = sanitizeFileName(finalFilename || 'arquivo');
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const key = `uploads/${folder}/${stamp}-${safeName}`;
  const resolvedType = finalContentType || detectContentType(safeName);

  if (isR2Configured()) {
    try {
      const uploaded = await uploadToR2({
        key,
        body: finalBuffer,
        contentType: resolvedType,
        metadata: { folder, originalName: safeName }
      });
      return {
        url: uploaded.url,
        key: uploaded.key,
        storage: 'cloudflare-r2',
        contentType: resolvedType,
        size: finalBuffer.byteLength
      };
    } catch (err) {
      console.warn('[MediaUpload] R2 indisponível, gravando fallback local:', err?.message);
    }
  }

  const targetDir = path.join(process.cwd(), 'public', 'uploads', folder);
  await fs.mkdir(targetDir, { recursive: true });
  const diskFilename = `${stamp}-${safeName}`;
  const fullPath = path.join(targetDir, diskFilename);
  await fs.writeFile(fullPath, finalBuffer);

  return {
    url: `/uploads/${folder}/${diskFilename}`,
    key,
    storage: 'local-public',
    contentType: resolvedType,
    size: finalBuffer.byteLength
  };
}
