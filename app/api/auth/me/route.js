import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ authenticated: false, error: 'Sessão inválida ou expirada' }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    user: { ...session, name: session.name || String(session.email || '').split('@')[0] || 'Usuário' }
  });
}
