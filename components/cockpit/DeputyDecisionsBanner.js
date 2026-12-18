'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Lightbulb, MessageSquare, XCircle } from 'lucide-react';

const STATUS_UI = {
  APROVADO: {
    label: 'Aprovado pelo Deputado',
    bg: '#ECFDF5',
    color: '#047857',
    border: '#6EE7B7',
    icon: CheckCircle2
  },
  REPROVADO: {
    label: 'Reprovado',
    bg: '#FEF2F2',
    color: '#B91C1C',
    border: '#FECACA',
    icon: XCircle
  },
  PENSAR_EM_EQUIPE: {
    label: 'Pensar em Equipe',
    bg: '#FEF9C3',
    color: '#713F12',
    border: '#FACC15',
    icon: Lightbulb
  },
  REUNIAO_AGENDADA: {
    label: 'Reunião Agendada',
    bg: '#EFF6FF',
    color: '#0052CC',
    border: '#93C5FD',
    icon: CalendarDays
  }
};

export default function DeputyDecisionsBanner({ scope = 'all' }) {
  const [decisions, setDecisions] = useState([]);

  const loadDecisions = useCallback(async () => {
    try {
      const res = await fetch('/api/cockpit/decisions', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.success && Array.isArray(data.proposals)) {
        const decided = data.proposals.filter(
          (p) =>
            p.decisionStatus &&
            p.decisionStatus !== 'PENDENTE' &&
            (scope === 'all' || !p.targetModule || p.targetModule === scope || p.decisionStatus === 'REUNIAO_AGENDADA')
        );
        setDecisions(decided);
      }
    } catch {}
  }, [scope]);

  useEffect(() => {
    loadDecisions();
    const onUpdated = () => loadDecisions();
    window.addEventListener('ak-team-notifications-updated', onUpdated);
    window.addEventListener('ak-decisions-updated', onUpdated);
    return () => {
      window.removeEventListener('ak-team-notifications-updated', onUpdated);
      window.removeEventListener('ak-decisions-updated', onUpdated);
    };
  }, [loadDecisions]);

  if (decisions.length === 0) return null;

  return (
    <div
      style={{
        background: 'rgba(255, 255, 255, 0.92)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        border: '1px solid rgba(0, 82, 204, 0.16)',
        borderRadius: '20px',
        padding: '14px 18px',
        boxShadow: '0 8px 24px rgba(10, 34, 78, 0.05)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0A224E' }}>
          Despachos Recentes do Deputado André Kubitschek
        </span>
        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0052CC', background: '#EFF6FF', padding: '2px 9px', borderRadius: '999px' }}>
          {decisions.length} atualizado{decisions.length > 1 ? 's' : ''}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
        {decisions.map((item) => {
          const ui = STATUS_UI[item.decisionStatus] || STATUS_UI.APROVADO;
          const Icon = ui.icon;
          return (
            <div
              key={item.proposalId || item.id}
              style={{
                padding: '11px 13px',
                borderRadius: '14px',
                background: '#F8FAFC',
                border: `1px solid ${ui.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: '6px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: ui.bg,
                    color: ui.color,
                    fontSize: '0.68rem',
                    fontWeight: 800
                  }}
                >
                  <Icon size={12} /> {ui.label}
                </span>
                {item.ra && (
                  <span style={{ fontSize: '0.67rem', fontWeight: 700, color: '#64748B' }}>{item.ra}</span>
                )}
              </div>

              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0A224E', lineHeight: 1.35 }}>
                {item.title}
              </div>

              {item.deputyComment && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '5px', fontSize: '0.72rem', color: '#475569' }}>
                  <MessageSquare size={12} color="#0052CC" style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>{item.deputyComment}</span>
                </div>
              )}

              {item.decisionStatus === 'REUNIAO_AGENDADA' && item.meetingDate && (
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0052CC' }}>
                  Reunião:{' '}
                  {new Date(item.meetingDate).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}{' '}
                  • {item.meetingFormat === 'ONLINE' ? 'Online' : 'Presencial'}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
