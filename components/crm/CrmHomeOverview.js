'use client';

import React, { useState, useEffect } from 'react';
import {
  ArrowUpRight,
  Clock,
  CheckCircle2,
  ClipboardList,
  Download,
  SlidersHorizontal,
  MapPin,
  Users,
  MessageCircle,
  Sparkles,
  CalendarDays
} from 'lucide-react';

const PERIOD_FILTERS = [
  { id: 'HOJE', label: 'Hoje' },
  { id: '7D', label: 'Últimos 7 dias' },
  { id: '30D', label: '30 dias' },
  { id: 'POR_RA', label: 'Por RA' }
];

const PIPELINE_COLUMNS = [
  { key: 'RECEBIDA', label: 'Recebidas', accent: '#0052CC', dot: '#FFD600' },
  { key: 'EM_ANALISE', label: 'Em Análise', accent: '#2B7DE9', dot: '#0052CC' },
  { key: 'OFICIO_GDF', label: 'Ofício GDF', accent: '#0A224E', dot: '#FFD600' },
  { key: 'CONCLUIDA', label: 'Concluídas', accent: '#059669', dot: '#10B981' }
];

const FALLBACK_DEMANDS = [
  { id: 'd1', protocol: 'AK-2026-0482', title: 'Iluminação LED na QNM 18', ra: 'Ceilândia', category: 'Iluminação', status: 'RECEBIDA', citizenName: 'Maria Clara', createdAt: new Date().toISOString() },
  { id: 'd2', protocol: 'AK-2026-0481', title: 'Recapeamento Av. Comercial', ra: 'Taguatinga', category: 'Infraestrutura', status: 'EM_ANALISE', citizenName: 'João Pedro', createdAt: new Date().toISOString() },
  { id: 'd3', protocol: 'AK-2026-0479', title: 'Mutirão Pediátrico UBS 03', ra: 'Samambaia', category: 'Saúde', status: 'OFICIO_GDF', citizenName: 'Ana Paula', createdAt: new Date().toISOString() },
  { id: 'd4', protocol: 'AK-2026-0475', title: 'Abrigo de Ônibus QR 204', ra: 'Santa Maria', category: 'Transporte', status: 'CONCLUIDA', citizenName: 'Carlos Eduardo', createdAt: new Date().toISOString() }
];

const AREA_BREAKDOWN = [
  { label: 'Infraestrutura & Asfalto', pct: 38, color: '#0052CC' },
  { label: 'Saúde & UBSs', pct: 26, color: '#2B7DE9' },
  { label: 'Iluminação & Segurança', pct: 21, color: '#FFD600' },
  { label: 'Educação & Juventude', pct: 15, color: '#0A224E' }
];

function getInitials(name = '') {
  return (
    String(name || 'CI')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'CI'
  );
}

function getElapsedLabel(iso) {
  if (!iso) return 'Agora';
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} min atrás`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h atrás`;
  return `${Math.floor(diffH / 24)}d atrás`;
}

export default function CrmHomeOverview({ setActivePage, onOpenCustomize }) {
  const [period, setPeriod] = useState('7D');
  const [demands, setDemands] = useState(FALLBACK_DEMANDS);

  useEffect(() => {
    fetch('/api/demands', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const list = Array.isArray(d) ? d : Array.isArray(d?.demands) ? d.demands : [];
        if (list.length > 0) {
          setDemands(list);
        }
      })
      .catch(() => {});
  }, []);

  const grouped = PIPELINE_COLUMNS.map((col) => {
    const colItems = demands.filter((item) => {
      if (col.key === 'OFICIO_GDF') {
        return ['OFICIO_GDF', 'EM_EXECUCAO'].includes(item.status);
      }
      return item.status === col.key;
    });
    return { ...col, items: colItems.slice(0, 4), total: colItems.length };
  });

  const totalDemands = demands.length;
  const resolvedCount = demands.filter((d) => d.status === 'CONCLUIDA').length;
  const inProgressCount = demands.filter((d) => ['EM_ANALISE', 'OFICIO_GDF', 'EM_EXECUCAO'].includes(d.status)).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* CABEÇALHO + SUB-FILTROS EM PÍLULAS (Ref 2) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.85rem',
          padding: '0.2rem 0.25rem'
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#0A224E', margin: 0 }}>
            Visão Geral do Gabinete
          </h1>
          <p style={{ margin: '0.18rem 0 0', fontSize: '0.84rem', color: '#64748B' }}>
            Pipelines em tempo real do mandato de André Kubitschek — CLDF / Distrito Federal
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          {PERIOD_FILTERS.map((f) => {
            const active = period === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setPeriod(f.id)}
                style={{
                  padding: '0.45rem 0.95rem',
                  borderRadius: '9999px',
                  border: active ? '1px solid #0A224E' : '1px solid rgba(10, 34, 78, 0.08)',
                  background: active ? '#0A224E' : 'rgba(255, 255, 255, 0.85)',
                  color: active ? '#FFFFFF' : '#475569',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: active ? '0 8px 18px -8px rgba(10, 34, 78, 0.45)' : '0 2px 8px rgba(10, 34, 78, 0.03)'
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* BLOCO PRINCIPAL: PIPELINES EM CÁPSULAS (Ref 2) */}
      <div
        className="ak-crm-glass-card"
        style={{
          padding: '1.25rem 1.35rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0A224E' }}>
              Fluxo Rápido de Demandas
            </h2>
            <span
              className="tabular-nums"
              style={{
                fontSize: '0.74rem',
                fontWeight: 800,
                background: '#EFF6FF',
                color: '#0052CC',
                padding: '0.2rem 0.6rem',
                borderRadius: '9999px'
              }}
            >
              {totalDemands} ativas
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <button
              type="button"
              onClick={() => setActivePage('demandas')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                background: '#0052CC',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '9999px',
                padding: '0.42rem 0.95rem',
                fontSize: '0.76rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Abrir Painel de Demandas <ArrowUpRight size={14} />
            </button>
            <button
              type="button"
              title="Personalizar Painel"
              onClick={onOpenCustomize}
              style={iconCircleBtnStyle}
            >
              <SlidersHorizontal size={15} />
            </button>
          </div>
        </div>

        {/* 4 Colunas em Cápsulas */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))',
            gap: '0.9rem'
          }}
        >
          {grouped.map((col) => (
            <div
              key={col.key}
              style={{
                background: 'rgba(248, 250, 252, 0.85)',
                border: '1px solid rgba(10, 34, 78, 0.06)',
                borderRadius: '22px',
                padding: '0.75rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.6rem'
              }}
            >
              {/* Cabeçalho em pílula da coluna */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#FFFFFF',
                  border: '1px solid rgba(10, 34, 78, 0.06)',
                  borderRadius: '9999px',
                  padding: '0.38rem 0.78rem'
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.42rem', fontSize: '0.76rem', fontWeight: 800, color: '#0A224E' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: col.accent }} />
                  {col.label}
                </span>
                <span className="tabular-nums" style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748B' }}>
                  {col.total}
                </span>
              </div>

              {/* Cards Cápsula da Coluna */}
              {col.items.length === 0 ? (
                <div style={{ padding: '1rem 0.5rem', textAlign: 'center', fontSize: '0.74rem', color: '#94A3B8' }}>
                  Nenhuma demanda nesta etapa
                </div>
              ) : (
                col.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActivePage('demandas')}
                    style={{
                      width: '100%',
                      background: '#FFFFFF',
                      border: '1px solid rgba(10, 34, 78, 0.06)',
                      borderRadius: '9999px',
                      padding: '0.48rem 0.72rem 0.48rem 0.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.58rem',
                      cursor: 'pointer',
                      textAlign: 'left',
                      boxShadow: '0 4px 12px rgba(10, 34, 78, 0.04)',
                      transition: 'transform 0.15s ease'
                    }}
                  >
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        background: '#EFF6FF',
                        color: '#0052CC',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        border: '1.5px solid #FFFFFF',
                        boxShadow: '0 2px 6px rgba(0,82,204,0.15)'
                      }}
                    >
                      {getInitials(item.citizenName || item.ra)}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          color: '#0A224E',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis'
                        }}
                      >
                        {item.title}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: '#64748B', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span>{item.ra || 'DF'}</span>
                        <span>•</span>
                        <span>{getElapsedLabel(item.createdAt)}</span>
                      </div>
                    </div>

                    <span
                      style={{
                        width: '9px',
                        height: '9px',
                        borderRadius: '50%',
                        background: col.dot,
                        flexShrink: 0
                      }}
                      title={col.label}
                    />
                  </button>
                ))
              )}
            </div>
          ))}
        </div>
      </div>

      {/* BLOCOS INFERIORES LADO A LADO (Ref 2): Métricas & Distribuição em Azul e Amarelo AK */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: '1.15rem'
        }}
      >
        {/* Bloco Esquerdo: Principais Áreas Demandadas */}
        <div className="ak-crm-glass-card" style={{ padding: '1.25rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0A224E' }}>
                Principais Frentes no DF
              </h3>
              <span style={{ fontSize: '0.74rem', color: '#64748B' }}>Distribuição por área temática ({period})</span>
            </div>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
              <button type="button" onClick={() => setActivePage('rel_demandas')} title="Exportar Relatório" style={iconCircleBtnStyle}>
                <Download size={14} />
              </button>
              <button type="button" onClick={() => setActivePage('geomapeamento')} title="Ver no Mapa" style={iconCircleBtnStyle}>
                <MapPin size={14} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.72rem' }}>
            {AREA_BREAKDOWN.map((area) => (
              <div key={area.label} style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, color: '#0A224E' }}>
                  <span>{area.label}</span>
                  <span className="tabular-nums">{area.pct}%</span>
                </div>
                <div style={{ width: '100%', height: '8px', borderRadius: '9999px', background: '#EFF6FF', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${area.pct}%`,
                      height: '100%',
                      borderRadius: '9999px',
                      background: area.color
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bloco Direito: Indicadores Operacionais & Atalhos */}
        <div className="ak-crm-glass-card" style={{ padding: '1.25rem 1.35rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0A224E' }}>
                Métricas do Mandato
              </h3>
              <span style={{ fontSize: '0.74rem', color: '#64748B' }}>SLA de atendimento &amp; conexões rápidas</span>
            </div>
            <button type="button" onClick={() => setActivePage('agenda_wa')} title="Agenda do AK" style={iconCircleBtnStyle}>
              <CalendarDays size={14} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
            <div style={metricTileStyle}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B' }}>Em Trâmite</span>
              <strong className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0052CC' }}>
                {inProgressCount}
              </strong>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#2B7DE9' }}>Ofícios GDF</span>
            </div>

            <div style={metricTileStyle}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748B' }}>Concluídas</span>
              <strong className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0A224E' }}>
                {resolvedCount}
              </strong>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#059669' }}>Entregues</span>
            </div>

            <div style={{ ...metricTileStyle, background: '#FEFCE8', borderColor: '#FDE047' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0A224E' }}>Respostas WA</span>
              <strong className="tabular-nums" style={{ fontSize: '1.45rem', fontWeight: 800, color: '#0A224E' }}>
                98,4%
              </strong>
              <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#B45309' }}>Ativo 24h</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: 'auto' }}>
            {[
              { id: 'demandas', label: 'Demandas', icon: ClipboardList },
              { id: 'agenda_wa', label: 'Agenda AK', icon: CalendarDays },
              { id: 'wa_oficial', label: 'WhatsApp', icon: MessageCircle },
              { id: 'cadastros', label: 'Base Eleitoral', icon: Users },
              { id: 'chat_ia_portal', label: 'Chat IA Portal', icon: Sparkles }
            ].map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.id}
                  type="button"
                  onClick={() => setActivePage(qa.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.38rem',
                    background: '#EFF6FF',
                    color: '#0052CC',
                    border: '1px solid rgba(0, 82, 204, 0.14)',
                    borderRadius: '9999px',
                    padding: '0.4rem 0.78rem',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Icon size={13} />
                  {qa.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

const iconCircleBtnStyle = {
  width: '34px',
  height: '34px',
  borderRadius: '50%',
  background: '#FFFFFF',
  border: '1px solid rgba(10, 34, 78, 0.08)',
  color: '#0A224E',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer'
};

const metricTileStyle = {
  background: '#F8FAFC',
  border: '1px solid rgba(10, 34, 78, 0.06)',
  borderRadius: '18px',
  padding: '0.75rem 0.85rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.18rem'
};
