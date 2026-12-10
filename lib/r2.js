import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  HeadObjectCommand
} from '@aws-sdk/client-s3';
import path from 'path';

const MIME_MAP = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.pdf': 'application/pdf',
  '.json': 'application/json'
};

let cachedClient = null;

export function getR2Config() {
  return {
    accountId: process.env.R2_ACCOUNT_ID || '',
    endpoint: process.env.R2_ENDPOINT || '',
    accessKeyId: process.env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || '',
    bucket: process.env.R2_BUCKET_NAME || '',
    publicUrl: (process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '')
  };
}

export function isR2Configured() {
  const cfg = getR2Config();
  return Boolean(cfg.endpoint && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucket);
}

export function getR2Client() {
  if (cachedClient) return cachedClient;
  const cfg = getR2Config();
  if (!cfg.endpoint || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error('Credenciais do Cloudflare R2 não configuradas no ambiente.');
  }

  cachedClient = new S3Client({
    region: 'auto',
    endpoint: cfg.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey
    }
  });

  return cachedClient;
}

export function detectContentType(filename = '') {
  const ext = path.extname(filename).toLowerCase();
  return MIME_MAP[ext] || 'application/octet-stream';
}

export function normalizeR2Key(rawKey = '') {
  return String(rawKey)
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\.\./g, '');
}

/**
 * Resolve a URL pública da mídia.
 * - Se R2_PUBLIC_URL (domínio customizado ou r2.dev) estiver configurado, entrega direto do edge Cloudflare.
 * - Caso contrário, entrega via /api/media/<key> (proxy lossless com cache immutable).
 */
export function getMediaUrl(key) {
  const cleanKey = normalizeR2Key(key);
  const { publicUrl } = getR2Config();
  const encodedPath = cleanKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');

  if (publicUrl) {
    return `${publicUrl}/${encodedPath}`;
  }
  return `/api/media/${encodedPath}`;
}

/**
 * Upload lossless (bytes originais sem recompressão) para o Cloudflare R2.
 */
export async function uploadToR2({
  key,
  body,
  contentType,
  cacheControl = 'public, max-age=31536000, immutable',
  metadata = {}
}) {
  const cfg = getR2Config();
  if (!cfg.bucket) {
    throw new Error('R2_BUCKET_NAME não definido nas variáveis de ambiente.');
  }

  const cleanKey = normalizeR2Key(key);
  const client = getR2Client();
  const resolvedType = contentType || detectContentType(cleanKey);

  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: cleanKey,
      Body: body,
      ContentType: resolvedType,
      CacheControl: cacheControl,
      Metadata: {
        quality: 'original-lossless',
        ...metadata
      }
    })
  );

  return {
    key: cleanKey,
    bucket: cfg.bucket,
    contentType: resolvedType,
    url: getMediaUrl(cleanKey)
  };
}

export async function getFromR2(key) {
  const cfg = getR2Config();
  if (!cfg.bucket) {
    throw new Error('R2_BUCKET_NAME não definido.');
  }
  const client = getR2Client();
  const cleanKey = normalizeR2Key(key);

  return client.send(
    new GetObjectCommand({
      Bucket: cfg.bucket,
      Key: cleanKey
    })
  );
}

export async function headInR2(key) {
  const cfg = getR2Config();
  const client = getR2Client();
  return client.send(
    new HeadObjectCommand({
      Bucket: cfg.bucket,
      Key: normalizeR2Key(key)
    })
  );
}

export async function deleteFromR2(key) {
  const cfg = getR2Config();
  const client = getR2Client();
  return client.send(
    new DeleteObjectCommand({
      Bucket: cfg.bucket,
      Key: normalizeR2Key(key)
    })
  );
}

export async function listR2Objects(prefix = '') {
  const cfg = getR2Config();
  const client = getR2Client();
  const res = await client.send(
    new ListObjectsV2Command({
      Bucket: cfg.bucket,
      Prefix: normalizeR2Key(prefix)
    })
  );
  return res.Contents || [];
}
