import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import {
  findDemandByIdOrProtocol,
  updateDemandAndAppendTimeline
} from '@/lib/demands-store';
import {
  DEFAULT_STATUS_TEMPLATES,
  DEMAND_STATUS_META,
  interpolateTemplate,
  normalizeDemandStatus,
  sendWhatsAppText
} from '@/lib/whatsapp-service';
import { dispatchActivepiecesNotification } from '@/lib/activepieces-service';

export async function POST(request, { params }) {
  try {
    const session = getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 });
    }

    const demandId = params?.id;
    const existing = await findDemandByIdOrProtocol(demandId);
    if (!existing) {
      return NextResponse.json({ error: 'Demanda não encontrada.' }, { status: 404 });
    }

    const body = await request.json();
    const nextStatus = body?.status
      ? normalizeDemandStatus(body.status)
      : normalizeDemandStatus(existing.status);
    const mode = body?.mode === 'MANUAL' ? 'MANUAL' : body?.mode === 'INTERNAL_ONLY' ? 'INTERNAL_ONLY' : 'AUTO_1_CLICK';
    const notifyWhatsApp = body?.notifyWhatsApp !== false && mode !== 'INTERNAL_ONLY';
    const officialDocRef =
      body?.officialDocRef !== undefined ? String(body.officialDocRef || '').trim() || null : existing.officialDocRef;
    const assignedTo =
      body?.assignedTo !== undefined ? String(body.assignedTo || '').trim() || null : existing.assignedTo;
    const incomingPhone =
      body?.whatsappPhone !== undefined ? String(body.whatsappPhone || '').replace(/\D/g, '') : '';
    const effectivePhone = incomingPhone || existing.whatsappPhone || null;
    const effectiveCitizenName =
      body?.citizenName !== undefined && String(body.citizenName).trim()
        ? String(body.citizenName).trim()
        : existing.citizenName;
    const effectiveCitizenEmail =
      body?.citizenEmail !== undefined ? String(body.citizenEmail || '').trim() || null : existing.citizenEmail || null;
    const replaceTags = Array.isArray(body?.tags) ? body.tags : undefined;

    const vars = {
      nome: effectiveCitizenName || 'cidadão(ã)',
      protocolo: existing.protocol,
      ra: existing.ra || 'Distrito Federal',
      tema: existing.category || 'Demanda Cidadã',
      oficio: officialDocRef ? `Ofício ${officialDocRef}` : 'Ofício em tramitação'
    };

    let finalMessage = '';
    if (mode === 'MANUAL') {
      finalMessage = String(body?.customMessage || '').trim();
      if (!finalMessage) {
        return NextResponse.json(
          { error: 'Escreva a mensagem manual antes de enviar.' },
          { status: 400 }
        );
      }
      if (officialDocRef && !finalMessage.includes(officialDocRef)) {
        finalMessage = `${finalMessage}\n\nRef. GDF: ${officialDocRef}`;
      }
    } else {
      const tpl = DEFAULT_STATUS_TEMPLATES[nextStatus] || DEFAULT_STATUS_TEMPLATES.EM_ANALISE;
      finalMessage = interpolateTemplate(tpl, vars);
    }

    let whatsappStatus = 'NO_WHATSAPP';
    let whatsappMessageId = null;
    let whatsappResult = null;
    let whatsappDirectUrl = null;

    if (effectivePhone) {
      const normalized = effectivePhone.startsWith('55') ? effectivePhone : `55${effectivePhone}`;
      whatsappDirectUrl = `https://wa.me/${normalized}?text=${encodeURIComponent(finalMessage)}`;
    }

    let activepiecesResult = null;
    if (notifyWhatsApp) {
      if (effectivePhone) {
        whatsappResult = await sendWhatsAppText({
          phone: effectivePhone,
          text: finalMessage
        });
        whatsappStatus = whatsappResult?.status || 'SIMULATED';
        whatsappMessageId = whatsappResult?.messageId || null;

        // Dispara também para o Fluxo de Notificação no Activepieces
        activepiecesResult = await dispatchActivepiecesNotification({
          demand: existing,
          status: nextStatus,
          message: finalMessage,
          mode,
          officialDocRef,
          authorName: session.name || session.email || 'Equipe Gabinete',
          phone: effectivePhone
        });
        if (activepiecesResult?.sent && whatsappStatus === 'SIMULATED') {
          whatsappStatus = 'DISPATCHED_ACTIVEPIECES';
        }
      } else {
        whatsappStatus = 'NO_WHATSAPP';
      }
    }

    const authorName = session.name || session.email || 'Equipe Gabinete';
    const result = await updateDemandAndAppendTimeline(
      existing.id,
      {
        status: nextStatus,
        officialDocRef,
        assignedTo,
        ...(effectivePhone && effectivePhone !== existing.whatsappPhone
          ? { whatsappPhone: effectivePhone, whatsappLinkedAt: new Date().toISOString() }
          : {}),
        ...(effectiveCitizenName && effectiveCitizenName !== existing.citizenName
          ? { citizenName: effectiveCitizenName }
          : {}),
        ...(effectiveCitizenEmail !== existing.citizenEmail ? { citizenEmail: effectiveCitizenEmail } : {}),
        ...(replaceTags ? { replaceTags } : {})
      },
      {
        previousStatus: existing.status,
        newStatus: nextStatus,
        message: finalMessage,
        mode,
        officialDocRef,
        whatsappStatus,
        whatsappMessageId,
        authorUserId: session.userId,
        authorName
      }
    );

    // Registra também na trilha AuditLog do PostgreSQL quando disponível
    try {
      const prismaModule = await import('@/lib/prisma');
      const prisma = prismaModule.default;
      if (prisma?.auditLog) {
        await prisma.auditLog.create({
          data: {
            cabinetId: existing.cabinetId || session.cabinetId || 'cab_01',
            userId: session.userId || null,
            action: `DEMAND_UPDATE_${mode}`,
            entity: 'Demand',
            entityId: existing.id,
            details: `${existing.protocol}: ${existing.status} -> ${nextStatus} (${DEMAND_STATUS_META[nextStatus]?.label || nextStatus}) | WhatsApp: ${whatsappStatus}`
          }
        });
      }
    } catch {}

    return NextResponse.json({
      success: true,
      demand: result.demand,
      update: result.update,
      whatsappResult,
      activepiecesResult,
      whatsappDirectUrl
    });
  } catch (error) {
    console.error('[POST /api/demands/:id/updates] erro:', error);
    return NextResponse.json(
      { error: 'Erro ao atualizar andamento da demanda.' },
      { status: 500 }
    );
  }
}
