import fs from 'fs';
import path from 'path';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[k]) process.env[k] = v;
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env'));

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
  '.pdf': 'application/pdf'
};

function walkFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

async function main() {
  const endpoint = process.env.R2_ENDPOINT;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.argv[2] || process.env.R2_BUCKET_NAME;

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    console.error('ERRO: Credenciais R2 ausentes (.env / .env.local).');
    process.exit(1);
  }
  if (!bucket) {
    console.error('ERRO: Informe o nome do bucket via R2_BUCKET_NAME ou argumento CLI.');
    process.exit(1);
  }

  const client = new S3Client({
    region: 'auto',
    endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey }
  });

  const publicDir = path.resolve(process.cwd(), 'public');
  const files = walkFiles(publicDir);

  console.log(`Iniciando transferência lossless de ${files.length} mídia(s) para o bucket R2 "${bucket}"...`);

  let ok = 0;
  let failed = 0;

  for (const filePath of files) {
    const relKey = path.relative(publicDir, filePath).replace(/\\/g, '/');
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    const body = fs.readFileSync(filePath);

    try {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: relKey,
          Body: body,
          ContentType: contentType,
          CacheControl: 'public, max-age=31536000, immutable',
          Metadata: { quality: 'original-lossless' }
        })
      );

      // Verificação de integridade (ContentLength idêntico ao original)
      const head = await client.send(
        new HeadObjectCommand({ Bucket: bucket, Key: relKey })
      );

      if (head.ContentLength !== body.byteLength) {
        throw new Error(`Tamanho divergente: local=${body.byteLength} r2=${head.ContentLength}`);
      }

      ok++;
      console.log(`  [OK] ${relKey} (${(body.byteLength / 1024).toFixed(1)} KB, ${contentType})`);
    } catch (err) {
      failed++;
      console.error(`  [ERRO] ${relKey}: ${err.name || ''} ${err.message}`);
    }
  }

  console.log(`\nConcluído: ${ok} transferidos com integridade 100%, ${failed} falhas.`);
  if (failed > 0) process.exit(1);
}

main();
