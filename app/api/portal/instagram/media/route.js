import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const ALLOWED_HOST_SUFFIXES = ['cdninstagram.com', 'fbcdn.net', 'instagram.com'];

function isAllowedInstagramHost(hostname) {
  const host = String(hostname || '').toLowerCase();
  return ALLOWED_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
}

/**
 * GET /api/portal/instagram/media?url=...
 * Proxy validado para imagens (.jpg/.webp) e vídeos (.mp4) do Instagram com suporte a Range
 * para streaming fluido sem bloqueio CORS (NotSameOrigin).
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const targetUrl = searchParams.get('url');

    if (!targetUrl) {
      return NextResponse.json({ error: 'Parâmetro url obrigatório.' }, { status: 400 });
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      return NextResponse.json({ error: 'URL inválida.' }, { status: 400 });
    }

    if (parsedUrl.protocol !== 'https:' || !isAllowedInstagramHost(parsedUrl.hostname)) {
      return NextResponse.json(
        { error: 'Host não permitido pelo proxy de mídia.' },
        { status: 403 }
      );
    }

    const upstreamHeaders = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Referer: 'https://www.instagram.com/',
      Accept: '*/*'
    };

    const rangeHeader = request.headers.get('range');
    if (rangeHeader) {
      upstreamHeaders.Range = rangeHeader;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);

    const upstream = await fetch(parsedUrl.toString(), {
      headers: upstreamHeaders,
      redirect: 'follow',
      signal: controller.signal
    });

    clearTimeout(timer);

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Mídia indisponível na origem (${upstream.status}).` },
        { status: upstream.status === 404 ? 404 : 502 }
      );
    }

    const responseHeaders = new Headers();
    const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
    responseHeaders.set('Content-Type', contentType);
    responseHeaders.set('Accept-Ranges', upstream.headers.get('accept-ranges') || 'bytes');
    responseHeaders.set('Cache-Control', 'public, max-age=1800, stale-while-revalidate=3600');
    responseHeaders.set('Cross-Origin-Resource-Policy', 'cross-origin');

    const contentLength = upstream.headers.get('content-length');
    if (contentLength) responseHeaders.set('Content-Length', contentLength);

    const contentRange = upstream.headers.get('content-range');
    if (contentRange) responseHeaders.set('Content-Range', contentRange);

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: responseHeaders
    });
  } catch (err) {
    console.error('[GET /api/portal/instagram/media] erro:', err?.message || err);
    return NextResponse.json({ error: 'Falha ao carregar mídia do Instagram.' }, { status: 502 });
  }
}
