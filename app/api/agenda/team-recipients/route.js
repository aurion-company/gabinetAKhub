import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { readUsersOrgStore } from '@/lib/users-org-store';
import { normalizeWhatsAppPhone } from '@/lib/whatsapp-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const org = readUsersOrgStore();
  const users = Array.isArray(org?.users) ? org.users : [];

  const recipients = users
    .filter((u) => u && u.ativo !== false)
    .map((u) => {
      const phoneE164 = normalizeWhatsAppPhone(u.telefone || '');
      return {
        id: u.id,
        nome: u.nome || 'Usuário',
        setor: u.setor || 'Gabinete',
        role: u.role || 'ASSESSOR',
        email: u.email || '',
        avatarUrl: u.avatarUrl || '',
        telefoneRaw: u.telefone || '',
        phoneE164: phoneE164 || '',
        hasPhone: Boolean(phoneE164 && phoneE164.length >= 12),
      };
    });

  const setores = Array.from(new Set(recipients.map((r) => r.setor).filter(Boolean)));

  return NextResponse.json({
    success: true,
    recipients,
    setores,
  });
}
