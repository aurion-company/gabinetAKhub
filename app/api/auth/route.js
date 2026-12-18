import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const JWT_SECRET = process.env.JWT_SECRET || 'chave_secreta_padrao_segura_vps_2026';

const MASTER_EMAIL = 'aurioncompany@gmail.com';
const MASTER_PASS = 'Aurion100@';

const CABINET_ACCOUNTS = {
  'andre@gabineteak.com.br': {
    id: 'usr_deputado',
    name: 'André Kubitschek',
    role: 'DEPUTADO',
    defaultPass: 'GabineteAK@2026'
  },
  'fabiana@gabineteak.com.br': {
    id: 'usr_chefe',
    name: 'Fabiana',
    role: 'POLITICO',
    defaultPass: 'GabineteAK@2026'
  },
  'bruna@gabineteak.com.br': {
    id: 'usr_recepcao_bruna',
    name: 'Bruna',
    role: 'RECEPCAO',
    defaultPass: 'GabineteAK@2026'
  }
};

export async function POST(request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'E-mail e senha são obrigatórios.' }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const isMasterAccount = normalizedEmail === MASTER_EMAIL;
    const cabinetAccount = CABINET_ACCOUNTS[normalizedEmail] || null;

    // Validação direta para o login Master Admin oficial (Bruno Machado)
    if (isMasterAccount && password !== MASTER_PASS) {
      return NextResponse.json({ error: 'Credenciais inválidas para o acesso Master.' }, { status: 401 });
    }

    let user = null;

    // Tenta conectar ao banco via Prisma se disponível
    try {
      const prismaModule = await import('@/lib/prisma');
      const prisma = prismaModule.default;

      if (prisma && prisma.user) {
        user = await prisma.user.findUnique({
          where: { email: normalizedEmail },
          include: { cabinet: true }
        });

        if (!user) {
          let cabinet = await prisma.cabinet.findFirst();
          if (!cabinet) {
            cabinet = await prisma.cabinet.create({
              data: {
                id: 'cab_01',
                name: 'Master System',
                candidateName: 'Aurion Master',
                state: 'DF',
                city: 'Brasília',
                plan: 'ENTERPRISE'
              }
            });
          }

          const hashedPassword = await bcrypt.hash(password, 10);
          user = await prisma.user.create({
            data: {
              cabinetId: cabinet.id,
              name: isMasterAccount
                ? 'Bruno Machado'
                : cabinetAccount
                ? cabinetAccount.name
                : normalizedEmail.split('@')[0],
              email: normalizedEmail,
              password: hashedPassword,
              role: isMasterAccount
                ? 'MASTER'
                : cabinetAccount
                ? cabinetAccount.role
                : 'ASSESSOR'
            },
            include: { cabinet: true }
          });
        } else {
          if (isMasterAccount && password === MASTER_PASS) {
            // Garante que o usuário Master (Bruno Machado) tenha role MASTER e senha atualizada no banco
            const hashedPassword = await bcrypt.hash(MASTER_PASS, 10);
            user = await prisma.user.update({
              where: { id: user.id },
              data: { password: hashedPassword, role: 'MASTER', name: 'Bruno Machado' },
              include: { cabinet: true }
            });
          } else {
            const passwordMatch = await bcrypt.compare(password, user.password).catch(() => false);
            if (!passwordMatch && user.password !== password) {
              return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 401 });
            }
          }
        }
      }
    } catch (dbError) {
      console.warn('Banco de dados remoto indisponível, aplicando fallback local de desenvolvimento:', dbError.message);
      if (isMasterAccount) {
        user = {
          id: 'usr_master',
          name: 'Bruno Machado',
          email: MASTER_EMAIL,
          role: 'MASTER',
          cabinetId: 'cab_01'
        };
      } else if (cabinetAccount && password === cabinetAccount.defaultPass) {
        user = {
          id: cabinetAccount.id,
          name: cabinetAccount.name,
          email: normalizedEmail,
          role: cabinetAccount.role,
          cabinetId: 'cab_01'
        };
      } else {
        return NextResponse.json({ error: 'Credenciais inválidas.' }, { status: 401 });
      }
    }

    // Se por qualquer razão ainda não tiver usuário montado, garante o fallback do Master
    if (!user) {
      user = {
        id: isMasterAccount ? 'usr_master' : (cabinetAccount?.id || 'user_local'),
        name: isMasterAccount ? 'Bruno Machado' : (cabinetAccount?.name || normalizedEmail.split('@')[0] || 'Usuário'),
        email: normalizedEmail,
        role: isMasterAccount ? 'MASTER' : (cabinetAccount?.role || 'ASSESSOR'),
        cabinetId: 'cab_01'
      };
    }

    const DEFAULT_PASSWORDS = [
      'Gabinete@2026',
      'gabinete@2026',
      'Gabinete2026',
      'gabinete2026',
      'ak@2026',
      'mudar123',
      'Mudar@123',
      'admin123',
      '123456',
      'GabineteAK@2026'
    ];
    const isDefaultPassword = DEFAULT_PASSWORDS.includes(password);

    // Gerar JWT de Sessão (inclui nome e role corretos)
    const token = jwt.sign(
      { userId: user.id, name: user.name, email: user.email, role: user.role, cabinetId: user.cabinetId },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    const response = NextResponse.json({
      success: true,
      mustChangePassword: isDefaultPassword,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        cabinetId: user.cabinetId
      }
    });

    // Definir Cookie HttpOnly Seguro
    response.cookies.set({
      name: 'gp360_session',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24, // 24 horas
      path: '/',
    });

    return response;
  } catch (error) {
    console.error('Erro na autenticação:', error);
    return NextResponse.json({ error: 'Erro no processamento da autenticação' }, { status: 500 });
  }
}

export async function GET(request) {
  try {
    const token = request.cookies.get('gp360_session')?.value;
    if (!token) {
      return NextResponse.json({ authenticated: false, error: 'Não autenticado' }, { status: 401 });
    }
    const decoded = jwt.verify(token, JWT_SECRET);
    return NextResponse.json({ authenticated: true, user: decoded });
  } catch (err) {
    return NextResponse.json({ authenticated: false, error: 'Sessão inválida ou expirada' }, { status: 401 });
  }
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
