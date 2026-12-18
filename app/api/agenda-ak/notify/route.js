import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getAgendaAccess, readReceptionConfig } from '@/lib/agenda-ak-store';
import { listAgendaEvents, updateAgendaEvent } from '@/lib/agenda-service';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  const session = getSession();
  if (!session) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
  }

  const access = getAgendaAccess(session);
  if (!access.canEdit) {
    return NextResponse.json(
      { error: 'Sem permissão para disparar confirmações pela Recepção da Agenda do AK.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const eventId = String(body.eventId || '').trim();
    const hostName = String(body.hostName || 'Responsável pela Agenda').trim();
    const rawPhone = String(body.hostPhone || '').replace(/\D/g, '');
    const message = String(body.message || '').trim();

    if (!rawPhone || rawPhone.length < 10) {
      return NextResponse.json(
        { error: 'Informe um número de WhatsApp válido (com DDD) do responsável.' },
        { status: 400 }
      );
    }
    if (!message) {
      return NextResponse.json({ error: 'Escreva a mensagem antes de enviar.' }, { status: 400 });
    }

    const targetPhone = rawPhone.startsWith('55') ? rawPhone : `55${rawPhone}`;
    const config = readReceptionConfig();
    let deliveryMode = 'WHATSAPP_LINK';
    let deliveredDirectly = false;
    let providerNote = `Registrado pelo canal ${config.receptionLabel || 'Recepção AK'} (${config.receptionPhone || 'não configurado'})`;

    if (config.provider === 'EVOLUTION_API' && config.apiUrl && config.instanceName) {
      try {
        const endpoint = `${config.apiUrl.replace(/\/$/, '')}/message/sendText/${encodeURIComponent(config.instanceName)}`;
        const apiRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(config.apiKey ? { apikey: config.apiKey } : {}),
          },
          body: JSON.stringify({
            number: targetPhone,
            text: message,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (apiRes.ok) {
          deliveryMode = 'EVOLUTION_API';
          deliveredDirectly = true;
          providerNote = `Enviado automaticamente via Evolution API (${config.receptionPhone})`;
        } else {
          providerNote = `Evolution API respondeu ${apiRes.status} — fallback via link WhatsApp pronto.`;
        }
      } catch {
        providerNote = 'Evolution API indisponível no momento — fallback via link WhatsApp pronto.';
      }
    } else if (config.provider === 'WEBHOOK' && config.apiUrl) {
      try {
        const hookRes = await fetch(config.apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
          },
          body: JSON.stringify({
            source: 'agenda_ak_recepcao',
            fromReceptionPhone: config.receptionPhone,
            toPhone: targetPhone,
            hostName,
            eventId,
            message,
          }),
          signal: AbortSignal.timeout(10000),
        });
        if (hookRes.ok) {
          deliveryMode = 'WEBHOOK';
          deliveredDirectly = true;
          providerNote = `Enviado via Webhook da Recepção (${config.receptionPhone})`;
        } else {
          providerNote = `Webhook respondeu ${hookRes.status} — fallback via link WhatsApp pronto.`;
        }
      } catch {
        providerNote = 'Webhook indisponível no momento — fallback via link WhatsApp pronto.';
      }
    }

    const whatsappUrl = `https://wa.me/${targetPhone}?text=${encodeURIComponent(message)}`;
    const logEntry = {
      id: `msg-${Date.now()}`,
      sentAt: new Date().toISOString(),
      sentBy: session.email || access.role || 'Recepção',
      fromReceptionPhone: config.receptionPhone || '',
      toPhone: targetPhone,
      hostName,
      deliveryMode,
      deliveredDirectly,
      message,
    };

    if (eventId) {
      const events = await listAgendaEvents();
      const target = events.find((e) => e.id === eventId);
      if (target) {
        const prevLog = Array.isArray(target.notificationsLog) ? target.notificationsLog : [];
        await updateAgendaEvent(
          eventId,
          { notificationsLog: [logEntry, ...prevLog] },
          session
        );
      }
    }

    return NextResponse.json({
      success: true,
      deliveredDirectly,
      deliveryMode,
      providerNote,
      whatsappUrl,
      logEntry,
    });
  } catch (err) {
    console.error('[POST /api/agenda-ak/notify] erro:', err);
    return NextResponse.json({ error: 'Erro ao processar envio de mensagem.' }, { status: 500 });
  }
}
