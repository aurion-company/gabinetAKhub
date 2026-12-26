import { NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { encryptData } from '@/lib/security';
import { getClientIp } from '@/lib/rate-limit';
import { getJwtSecret } from '@/lib/server-secrets';

const CITIZEN_PORTAL_TAG = 'Cadastro no Portal Cidadão Gabinete HUB AK';

export async function POST(request) {
  try {
    const jwtSecret = getJwtSecret();
    const { name, email, phone, city, password } = await request.json();

    if (!name || !email || !password) {
      return NextResponse.json({ error: 'Nome, e-mail e senha são obrigatórios.' }, { status: 400 });
    }

    let voterUser = null;

    // Tenta registrar na base de dados
    try {
      const prismaModule = await import('@/lib/prisma');
      const prisma = prismaModule.default;

      if (prisma && prisma.voter) {
        // Encontra ou cria o gabinete padrão do mandato
        let cabinet = await prisma.cabinet.findFirst();
        if (!cabinet) {
          cabinet = await prisma.cabinet.create({
            data: {
              id: 'cab_01',
              name: 'Gabinete Distrital',
              candidateName: 'Mandato Parlamentar',
              state: 'DF',
              city: city || 'Brasília'
            }
          });
        }

        // Verifica se já existe eleitor com este e-mail
        const existing = await prisma.voter.findFirst({
          where: { email }
        });

        if (existing) {
          return NextResponse.json({ error: 'Este e-mail já está cadastrado. Faça login na sua conta.' }, { status: 409 });
        }

        voterUser = await prisma.voter.create({
          data: {
            cabinetId: cabinet.id,
            name,
            email,
            phone: phone ? encryptData(phone) : '',
            city: city || 'Brasília',
            state: 'DF',
            neighborhood: city || 'DF',
            lgpdAccepted: true,
            tags: [CITIZEN_PORTAL_TAG, 'CIDADAO_PORTAL']
          }
        });

        // Registra trilha de consentimento LGPD vinculada ao cadastro
        await prisma.lgpdConsentLog.create({
          data: {
            cabinetId: cabinet.id,
            voterId: voterUser.id,
            consentGiven: true,
            ipAddress: getClientIp(request),
            userAgent: request.headers.get('user-agent') || null
          }
        }).catch(() => {});
      }
    } catch (dbErr) {
      console.warn('Banco indisponível para registro de cidadão, usando fallback local:', dbErr.message);
      voterUser = {
        id: 'cidadao_' + Date.now(),
        name,
        email,
        city: city || 'Brasília',
        role: 'CIDADAO'
      };
    }

    if (!voterUser) {
      voterUser = {
        id: 'cidadao_' + Date.now(),
        name,
        email,
        city: city || 'Brasília',
        role: 'CIDADAO'
      };
    }

    // Gera token de sessão cidadã
    const token = jwt.sign(
      { userId: voterUser.id, email: voterUser.email, role: 'CIDADAO', name: voterUser.name },
      jwtSecret,
      { expiresIn: '7d' }
    );

    const response = NextResponse.json({
      success: true,
      message: 'Conta cidadã criada com sucesso!',
      user: {
        id: voterUser.id,
        name: voterUser.name,
        email: voterUser.email,
        city: voterUser.city
      }
    });

    response.cookies.set({
      name: 'citizen_session',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 dias
      path: '/'
    });

    return response;
  } catch (error) {
    console.error('Erro ao cadastrar cidadão:', error);
    return NextResponse.json({ error: 'Erro interno ao processar cadastro' }, { status: 500 });
  }
}

