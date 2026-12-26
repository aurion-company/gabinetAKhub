import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import { setSessionCookie } from '@/lib/auth';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { isLeakedPassword } from '@/lib/server-secrets';
import { normalizeEmail, verifyStaffCredentials } from '@/lib/staff-login';
import { getOrCreateCabinet } from '@/lib/users-org-db';

export async function POST(request) {
  try {
    const { email, currentPassword, newPassword } = await request.json();

    if (!email || !currentPassword || typeof newPassword !== 'string') {
      return NextResponse.json({ error: 'E-mail, senha atual e nova senha são obrigatórios.' }, { status: 400 });
    }

    const byIp = checkRateLimit(`login_ip:${getClientIp(request)}`, 20, 15 * 60_000);
    const byAccount = checkRateLimit(`login_account:${normalizeEmail(email)}`, 10, 15 * 60_000);
    if (!byIp.allowed || !byAccount.allowed) {
      return NextResponse.json({ error: 'Muitas tentativas. Aguarde alguns minutos.' }, { status: 429 });
    }

    // A senha atual é conferida antes de qualquer resposta sobre a nova.
    const result = await verifyStaffCredentials(email, currentPassword);
    if (!result) {
      return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 401 });
    }

    if (newPassword.length < 8) {
      return NextResponse.json({ error: 'A nova senha deve ter no mínimo 8 caracteres.' }, { status: 400 });
    }
    if (newPassword === currentPassword || isLeakedPassword(newPassword)) {
      return NextResponse.json({ error: 'Escolha uma senha pessoal diferente e mais forte.' }, { status: 400 });
    }

    const { member, dbUser } = result;
    const data = {
      name: member.name,
      role: member.role,
      password: await bcrypt.hash(newPassword, 10),
      passwordSetAt: new Date()
    };
    const saved = dbUser
      ? await prisma.user.update({ where: { id: dbUser.id }, data })
      : await prisma.user.create({
          data: { ...data, email: member.email, cabinetId: (await getOrCreateCabinet()).id }
        });

    const user = { ...member, id: saved.id, cabinetId: saved.cabinetId };
    return setSessionCookie(
      NextResponse.json({ success: true, message: 'Senha atualizada com sucesso! Acesso ao painel liberado.', user }),
      user
    );
  } catch (err) {
    console.error('Erro ao redefinir senha:', err);
    return NextResponse.json({ error: 'Erro ao atualizar senha. Tente novamente.' }, { status: 500 });
  }
}
