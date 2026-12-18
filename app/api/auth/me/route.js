import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { readUsersOrgStore } from '@/lib/users-org-store';

const JWT_SECRET = process.env.JWT_SECRET || 'chave_secreta_padrao_segura_vps_2026';
const MASTER_EMAIL = 'aurioncompany@gmail.com';

export async function GET(request) {
  try {
    const token = request.cookies.get('gp360_session')?.value;
    if (!token) {
      return NextResponse.json({ authenticated: false, error: 'Não autenticado' }, { status: 401 });
    }
    const decoded = jwt.verify(token, JWT_SECRET);
    const email = String(decoded?.email || '').toLowerCase().trim();

    let resolvedName = decoded?.name || '';
    let resolvedRole = decoded?.role || 'ASSESSOR';

    if (email === MASTER_EMAIL) {
      resolvedName = 'Bruno Machado';
      resolvedRole = 'MASTER';
    } else {
      try {
        const org = readUsersOrgStore();
        const found = (org?.users || []).find(
          (u) => String(u.email || '').toLowerCase().trim() === email
        );
        if (found) {
          resolvedName = found.nome || resolvedName;
          resolvedRole = found.role || resolvedRole;
        }
      } catch {}
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        ...decoded,
        name: resolvedName || email.split('@')[0] || 'Usuário',
        role: resolvedRole
      }
    });
  } catch (err) {
    return NextResponse.json({ authenticated: false, error: 'Sessão inválida ou expirada' }, { status: 401 });
  }
}
