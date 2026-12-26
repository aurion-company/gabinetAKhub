import { NextResponse } from 'next/server';
import { getSession, setSessionCookie } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { normalizeEmail, verifyStaffCredentials } from '@/lib/staff-login';

export async function POST(request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'E-mail e senha são obrigatórios.' }, { status: 400 });
    }

    const byIp = checkRateLimit(`login_ip:${getClientIp(request)}`, 20, 15 * 60_000);
    const byAccount = checkRateLimit(`login_account:${normalizeEmail(email)}`, 10, 15 * 60_000);
    if (!byIp.allowed || !byAccount.allowed) {
      return NextResponse.json({ error: 'Muitas tentativas. Aguarde alguns minutos.' }, { status: 429 });
    }

    const result = await verifyStaffCredentials(email, password);
    if (!result) {
      return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 401 });
    }

    // Primeiro acesso: nenhuma sessão é aberta até a pessoa criar a própria senha.
    if (result.mustChangePassword) {
      return NextResponse.json({
        success: false,
        mustChangePassword: true,
        error: 'Primeiro acesso: entre em ak.app.br/painel para criar sua senha.'
      });
    }

    return setSessionCookie(NextResponse.json({ success: true, user: result.member }), result.member);
  } catch (error) {
    console.error('Erro na autenticação:', error);
    return NextResponse.json({ error: 'Erro no processamento da autenticação' }, { status: 500 });
  }
}

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, error: 'Não autenticado' }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, user: session });
}

export async function DELETE() {
  const response = NextResponse.json({ success: true, message: 'Deslogado com sucesso' });

  response.cookies.set({
    name: 'gp360_session',
    value: '',
    httpOnly: true,
    expires: new Date(0),
    path: '/',
  });

  return response;
}
