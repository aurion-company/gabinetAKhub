import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { getSession } from '@/lib/auth';
import {
  findDemandByIdOrProtocol,
  updateDemandAndAppendTimeline
} from '@/lib/demands-store';
import {
  DEFAULT_STATUS_TEMPLATES,
  DEMAND_STATUS_META,
  interpolateTemplate,
  normalizeDemandStatus
} from '@/lib/whatsapp-service';

export async function POST(request, { params }) {
  try {
    const session = getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const existing = await findDemandByIdOrProtocol(params?.id);
    if (!existing) {
      return NextResponse.json({ error: 'Demanda não encontrada.' }, { status: 404 });
    }

    const body = await request.json();
    const toEmail = String(body?.email || existing.citizenEmail || '').trim();
    if (!toEmail || !toEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Informe um endereço de e-mail válido do cidadão antes de enviar.' },
        { status: 400 }
      );
    }

    const status = normalizeDemandStatus(body?.status || existing.status);
    const statusLabel = DEMAND_STATUS_META[status]?.label || status;
    const subject =
      String(body?.subject || '').trim() ||
      `Atualização da sua demanda #${existing.protocol} — ${statusLabel} | Gabinete André Kubitschek`;

    const vars = {
      nome: body?.citizenName || existing.citizenName || 'cidadão(ã)',
      protocolo: existing.protocol,
      ra: existing.ra || 'Distrito Federal',
      tema: existing.category || 'Demanda Cidadã',
      oficio: body?.officialDocRef || existing.officialDocRef || ''
    };

    const messageText =
      String(body?.message || '').trim() ||
      interpolateTemplate(DEFAULT_STATUS_TEMPLATES[status] || DEFAULT_STATUS_TEMPLATES.EM_ANALISE, vars);

    let emailStatus = 'SIMULATED';
    let emailProviderId = null;

    if (process.env.RESEND_API_KEY) {
      try {
        const resend = new Resend(process.env.RESEND_API_KEY);
        const from = process.env.EMAIL_FROM || 'Gabinete André Kubitschek <contato@gabinetak.df.gov.br>';
        const sent = await resend.emails.send({
          from,
          to: [toEmail],
          subject,
          text: `${messageText}\n\nProtocolo: #${existing.protocol}\nRA: ${existing.ra}\nStatus atual: ${statusLabel}\n\nGabinete Parlamentar André Kubitschek`
        });
        emailStatus = sent?.error ? 'FAILED' : 'SENT';
        emailProviderId = sent?.data?.id || null;
      } catch {
        emailStatus = 'FAILED';
      }
    }

    const result = await updateDemandAndAppendTimeline(
      existing.id,
      {
        citizenEmail: toEmail
      },
      {
        previousStatus: existing.status,
        newStatus: existing.status,
        message: `[E-mail enviado para ${toEmail}] ${messageText}`,
        mode: 'EMAIL',
        officialDocRef: existing.officialDocRef || null,
        whatsappStatus: emailStatus === 'SENT' ? 'SENT' : 'SIMULATED',
        whatsappMessageId: emailProviderId,
        authorUserId: session.userId,
        authorName: session.email || 'Equipe Gabinete'
      }
    );

    const mailtoUrl = `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(messageText)}`;

    return NextResponse.json({
      success: true,
      emailStatus,
      toEmail,
      mailtoUrl,
      demand: result.demand,
      update: result.update
    });
  } catch (error) {
    console.error('[POST /api/demands/:id/email] erro:', error);
    return NextResponse.json({ error: 'Erro ao enviar e-mail.' }, { status: 500 });
  }
}
