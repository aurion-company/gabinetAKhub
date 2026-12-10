import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { getPublicStore } from '@/lib/mandato-vivo-data';
import { findDemandByIdOrProtocol, syncDemandToPublicProtocolStore } from '@/lib/demands-store';
import { DEMAND_STATUS_META, normalizeDemandStatus } from '@/lib/whatsapp-service';

const ProtocolParamSchema = z
  .string()
  .trim()
  .min(4)
  .max(32)
  .regex(/^[A-Z0-9-]+$/i, 'Formato de protocolo inválido.');

export async function GET(request, { params }) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`public_demands_get:${ip}`, 35, 60_000);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Muitas consultas. Tente em instantes.' }, { status: 429 });
    }

    const rawProtocol = params?.protocol || '';
    const parsed = ProtocolParamSchema.safeParse(rawProtocol);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Formato de protocolo inválido.' }, { status: 400 });
    }

    const protocol = parsed.data.toUpperCase();

    // 1. Consulta sanitizada no store unificado (PostgreSQL + .cache) — NUNCA expõe whatsappPhone, citizenName ou consentIp
    const unifiedDemand = await findDemandByIdOrProtocol(protocol);
    if (unifiedDemand) {
      syncDemandToPublicProtocolStore(unifiedDemand);
      const status = normalizeDemandStatus(unifiedDemand.status);
      const store = getPublicStore();
      const synced = store.demands.get(unifiedDemand.protocol);
      return NextResponse.json({
        success: true,
        demand: {
          protocol: unifiedDemand.protocol,
          title: unifiedDemand.title,
          category: unifiedDemand.category,
          ra: unifiedDemand.ra || 'Distrito Federal',
          status,
          statusLabel: DEMAND_STATUS_META[status]?.label || status,
          officialDocRef: unifiedDemand.officialDocRef || null,
          publicSteps: synced?.publicSteps || []
        }
      });
    }

    // 2. Fallback para protocolos demonstrativos no store público em memória
    const store = getPublicStore();
    const localDemand = store.demands.get(protocol);
    if (localDemand) {
      return NextResponse.json({
        success: true,
        demand: {
          protocol: localDemand.protocol,
          title: localDemand.title,
          category: localDemand.category,
          ra: localDemand.ra,
          status: localDemand.status,
          publicSteps: localDemand.publicSteps
        }
      });
    }

    return NextResponse.json(
      { error: 'Protocolo não encontrado. Verifique o código digitado (ex: AK-2026-0418).' },
      { status: 404 }
    );
  } catch (error) {
    return NextResponse.json({ error: 'Erro ao consultar protocolo.' }, { status: 500 });
  }
}
