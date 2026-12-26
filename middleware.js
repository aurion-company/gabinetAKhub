import { NextResponse } from 'next/server';
import { verifyStaffToken } from '@/lib/edge-session';

export async function middleware(request) {
  const { pathname, search } = request.nextUrl;
  const rawHost = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
  const host = rawHost.split(',')[0].trim().toLowerCase();

  // Subdomínio dedicado do Deputado (ex: deputado.ak.app.br ou deputado.localhost:3007)
  const isDeputadoSubdomain = host.startsWith('deputado.');
  if (
    isDeputadoSubdomain &&
    !pathname.startsWith('/deputado') &&
    !pathname.startsWith('/api/') &&
    !pathname.startsWith('/_next') &&
    !pathname.startsWith('/assets/') &&
    !pathname.startsWith('/logo/') &&
    !pathname.startsWith('/uploads/') &&
    pathname !== '/manifest-deputado.json' &&
    pathname !== '/sw-deputado.js' &&
    pathname !== '/favicon.ico'
  ) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = '/deputado';
    return NextResponse.rewrite(rewriteUrl);
  }

  // Redirecionamento amigável /login -> /painel
  if (pathname === '/login') {
    return NextResponse.redirect(new URL('/painel' + search, request.url));
  }

  // Redirecionamento legado /app -> /painel
  if (pathname === '/app') {
    const url = new URL('/painel' + search, request.url);
    return NextResponse.redirect(url);
  }

  // Permitir rotas públicas de páginas e estáticos (Portal do Cidadão, PWA do Deputado e APIs públicas)
  if (
    pathname === '/' ||
    pathname.startsWith('/deputado') ||
    pathname === '/manifest-deputado.json' ||
    pathname === '/sw-deputado.js' ||
    pathname.startsWith('/portal') ||
    pathname === '/cadastro' ||
    pathname === '/acessar' ||
    pathname.startsWith('/lgpd') ||
    pathname.startsWith('/politica-de-privacidade') ||
    pathname.startsWith('/termos-de-uso') ||
    pathname.startsWith('/uso-apis-google') ||
    pathname.startsWith('/s/') ||
    pathname.startsWith('/logo/') ||
    pathname.startsWith('/assets/') ||
    pathname.startsWith('/uploads/') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon.ico') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/gemini') ||
    pathname.startsWith('/api/public/') ||
    pathname.startsWith('/api/portal/') ||
    pathname.startsWith('/api/demandas/publica') ||
    pathname.startsWith('/api/whatsapp/webhook') ||
    pathname.startsWith('/api/activepieces/') ||
    pathname.startsWith('/api/cron/') ||
    pathname.startsWith('/api/agenda/cron/') ||
    pathname === '/api/agenda/google/callback' ||
    (pathname.startsWith('/api/media/') && !pathname.startsWith('/api/media/upload'))
  ) {
    return NextResponse.next();
  }

  // ========================================================
  // PROTEÇÃO DO PAINEL DO GABINETE (/painel e /admin)
  // - ak.app.br/painel sem sessão exibe a tela de login na própria URL /painel
  // - Com sessão ativa, carrega o CRM completo do Gabinete
  // ========================================================
  if (pathname === '/painel' || pathname === '/painel/') {
    const session = await verifyStaffToken(request.cookies.get('gp360_session')?.value);
    if (!session) {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = '/acessar';
      return NextResponse.rewrite(rewriteUrl);
    }
    return NextResponse.next();
  }

  if (pathname.startsWith('/painel/') || pathname.startsWith('/admin')) {
    const session = await verifyStaffToken(request.cookies.get('gp360_session')?.value);

    if (!session) {
      const loginUrl = new URL('/painel', request.url);
      loginUrl.searchParams.set('redirect', pathname + search);
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  }

  // Verificar token JWT de sessão em rotas de API protegidas
  if (pathname.startsWith('/api/')) {
    const session = await verifyStaffToken(request.cookies.get('gp360_session')?.value);

    if (!session) {
      return NextResponse.json(
        { error: 'Acesso não autorizado. Sessão restrita ao Gabinete.' },
        { status: 401 }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
