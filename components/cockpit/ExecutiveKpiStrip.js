'use client';

import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarDays,
  ClipboardList,
  FileCheck2,
  Flame,
  ArrowUpRight
} from 'lucide-react';

const cardGlassStyle = {
  background: 'linear-gradient(155deg, rgba(255, 255, 255, 0.94) 0%, rgba(248, 250, 252, 0.84) 100%)',
  backdropFilter: 'blur(26px)',
  WebkitBackdropFilter: 'blur(26px)',
  border: '1px solid rgba(10, 34, 78, 0.08)',
  borderRadius: '26px',
  padding: '19px 21px',
  cursor: 'pointer',
  boxShadow: '0 12px 32px rgba(10, 34, 78, 0.048), inset 0 1px 0 rgba(255, 255, 255, 0.9)',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'space-between',
  gap: '13px',
  position: 'relative',
  overflow: 'hidden'
};

export default function ExecutiveKpiStrip({
  todayAgenda = [],
  demands = [],
  urgentDemandsCount = 0,
  pendingApprovalsCount = 0,
  radar = null,
  onOpenAgenda,
  onOpenDemands,
  onScrollToApprovals,
  onOpenRadar
}) {
  // Próximo compromisso do dia
  const nextEventMeta = useMemo(() => {
    if (!todayAgenda.length) return null;
    const now = Date.now();
    const upcoming = todayAgenda.find(
      (ev) => ev?.startDate && new Date(ev.startDate).getTime() >= now - 15 * 60 * 1000
    );
    const ref = upcoming || todayAgenda[0];
    if (!ref?.startDate) return null;
    const dt = new Date(ref.startDate);
    if (Number.isNaN(dt.getTime())) return null;
    return {
      time: `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`,
      title: ref.title || ''
    };
  }, [todayAgenda]);

  // Distribuição das demandas por status (micro-barra proporcional)
  const demandBuckets = useMemo(() => {
    const counts = { recebida: 0, analise: 0, execucao: 0, concluida: 0 };
    for (const d of demands) {
      const s = String(d?.status || '').toUpperCase();
      if (s.includes('CONCLU')) counts.concluida += 1;
      else if (s.includes('EXECU') || s.includes('OFICIO')) counts.execucao += 1;
      else if (s.includes('ANALIS')) counts.analise += 1;
      else counts.recebida += 1;
    }
    const total = Math.max(1, demands.length);
    return [
      { key: 'recebida', label: 'Recebidas', count: counts.recebida, pct: (counts.recebida / total) * 100, color: '#2B7DE9' },
      { key: 'analise', label: 'Análise', count: counts.analise, pct: (counts.analise / total) * 100, color: '#0052CC' },
      { key: 'execucao', label: 'Andamento', count: counts.execucao, pct: (counts.execucao / total) * 100, color: '#FFD600' },
      { key: 'concluida', label: 'Concluídas', count: counts.concluida, pct: (counts.concluida / total) * 100, color: '#0A224E' }
    ];
  }, [demands]);

  // Termômetro DF (24h): notícias + vídeos + anel radial & sparkline real
  const newsCount = (radar?.news || []).length;
  const videosCount = (radar?.videos || []).length;
  const totalMedia24h = newsCount + videosCount;
  const repercussionScore = Math.min(100, Math.max(18, Math.round((totalMedia24h / 24) * 100)));

  const sparkPoints = useMemo(() => {
    const allItems = [...(radar?.news || []), ...(radar?.videos || [])];
    const now = Date.now();
    const buckets = [0, 0, 0, 0, 0, 0, 0];
    let hasTimed = false;

    for (const item of allItems) {
      const ts = new Date(item?.publishedAt || 0).getTime();
      if (!Number.isNaN(ts) && ts > 0) {
        const hoursAgo = (now - ts) / 3600000;
        if (hoursAgo >= 0 && hoursAgo <= 28) {
          const idx = Math.min(6, Math.max(0, 6 - Math.floor(hoursAgo / 4)));
          buckets[idx] += 1;
          hasTimed = true;
        }
      }
    }

    const base = hasTimed
      ? buckets.map((v, i) => Math.max(12, v * 22 + (i + 1) * 5))
      : [24, 38, 32, 54, 48, 72, Math.max(42, repercussionScore)];

    const w = 84;
    const h = 28;
    const max = Math.max(...base, 80);
    return base
      .map((val, idx) => {
        const x = (idx / (base.length - 1)) * w;
        const y = h - (val / max) * (h - 6) - 3;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [radar, repercussionScore]);

  const radialRadius = 15;
  const radialCircumference = 2 * Math.PI * radialRadius;
  const radialOffset = radialCircumference * (1 - repercussionScore / 100);

  const cardMotion = {
    whileHover: { y: -3, boxShadow: '0 18px 38px rgba(10, 34, 78, 0.095)' },
    transition: { type: 'spring', stiffness: 360, damping: 28 }
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(232px, 1fr))',
        gap: '14px'
      }}
    >
      {/* KPI 1: COMPROMISSOS DE HOJE */}
      <motion.div
        className="ak-crm-glass-card"
        {...cardMotion}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.02 }}
        onClick={onOpenAgenda}
        style={cardGlassStyle}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0A224E', letterSpacing: '-0.015em' }}>Compromissos de Hoje</span>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '12px',
              background: 'rgba(0, 82, 204, 0.08)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <CalendarDays size={17} color="#0052CC" />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '8px' }}>
          <span
            style={{
              fontSize: '2.15rem',
              fontWeight: 800,
              color: '#0A224E',
              lineHeight: 1,
              letterSpacing: '-0.03em',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {todayAgenda.length}
          </span>

          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '4px 10px',
              borderRadius: '999px',
              background: nextEventMeta ? '#0A224E' : '#F1F5F9',
              color: nextEventMeta ? '#FFD600' : '#64748B',
              fontSize: '0.72rem',
              fontWeight: 800,
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: nextEventMeta ? '#FFD600' : '#94A3B8'
              }}
            />
            {nextEventMeta ? `Próximo • ${nextEventMeta.time}` : 'Agenda livre'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.73rem', color: '#0052CC', fontWeight: 700 }}>
          <span>Agenda do AK</span>
          <ArrowUpRight size={14} />
        </div>
      </motion.div>

      {/* KPI 2: DEMANDAS ATIVAS */}
      <motion.div
        className="ak-crm-glass-card"
        {...cardMotion}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.07 }}
        onClick={onOpenDemands}
        style={cardGlassStyle}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0A224E', letterSpacing: '-0.015em' }}>Demandas Ativas</span>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '12px',
              background: 'rgba(43, 125, 233, 0.1)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <ClipboardList size={17} color="#2B7DE9" />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
          <span
            style={{
              fontSize: '2.15rem',
              fontWeight: 800,
              color: '#0A224E',
              lineHeight: 1,
              letterSpacing: '-0.03em',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {demands.length}
          </span>
          {urgentDemandsCount > 0 && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.71rem',
                fontWeight: 800,
                padding: '3px 9px',
                borderRadius: '999px',
                background: 'rgba(220, 38, 38, 0.09)',
                color: '#DC2626',
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#DC2626' }} />
              {urgentDemandsCount} urgente{urgentDemandsCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {/* Micro-barra de distribuição por status */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div
            style={{
              height: 6,
              borderRadius: '999px',
              background: '#E2E8F0',
              overflow: 'hidden',
              display: 'flex',
              gap: '2px'
            }}
          >
            {demandBuckets.map((b) =>
              b.count > 0 ? (
                <motion.div
                  key={b.key}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(6, b.pct)}%` }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  title={`${b.label}: ${b.count}`}
                  style={{ height: '100%', background: b.color, borderRadius: '999px' }}
                />
              ) : null
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.69rem', color: '#64748B', fontWeight: 600 }}>
            <span>Distribuição por status</span>
            <span style={{ color: '#0052CC', fontWeight: 700 }}>Abrir →</span>
          </div>
        </div>
      </motion.div>

      {/* KPI 3: APROVAÇÕES & DECISÕES PENDENTES */}
      <motion.div
        className="ak-crm-glass-card"
        {...cardMotion}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.12 }}
        onClick={onScrollToApprovals}
        style={{
          ...cardGlassStyle,
          background:
            pendingApprovalsCount > 0
              ? 'linear-gradient(145deg, rgba(255,255,255,0.97) 0%, rgba(254, 249, 195, 0.48) 100%)'
              : cardGlassStyle.background,
          border:
            pendingApprovalsCount > 0
              ? '1px solid rgba(255, 214, 0, 0.72)'
              : cardGlassStyle.border
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.96rem', fontWeight: 800, color: '#0A224E', letterSpacing: '-0.015em' }}>Aprovações &amp; Decisões</span>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: '12px',
              background: pendingApprovalsCount > 0 ? '#FFD600' : 'rgba(10, 34, 78, 0.08)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <FileCheck2 size={17} color="#0A224E" />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'baseline', gap: '9px' }}>
          <span
            style={{
              fontSize: '2.15rem',
              fontWeight: 800,
              color: '#0A224E',
              lineHeight: 1,
              letterSpacing: '-0.03em',
              fontVariantNumeric: 'tabular-nums'
            }}
          >
            {pendingApprovalsCount}
          </span>
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569' }}>
            aguardando despacho
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.73rem', color: '#0A224E', fontWeight: 700 }}>
          <span>Analisar e despachar</span>
          <ArrowUpRight size={14} color="#0052CC" />
        </div>
      </motion.div>

      {/* KPI 4: TERMÔMETRO DF (24h) */}
      <motion.div
        {...cardMotion}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, delay: 0.17 }}
        onClick={onOpenRadar}
        style={{
          ...cardGlassStyle,
          background: 'linear-gradient(145deg, #0A224E 0%, #0052CC 100%)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          color: '#FFFFFF',
          boxShadow: '0 16px 34px rgba(10, 34, 78, 0.2)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '0.96rem', fontWeight: 800, color: '#FFFFFF', letterSpacing: '-0.015em' }}>Termômetro DF (24h)</span>

          {/* Mini anel radial Apple Health */}
          <div style={{ position: 'relative', width: 38, height: 38, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="38" height="38" viewBox="0 0 38 38" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="19" cy="19" r={radialRadius} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="3.5" />
              <motion.circle
                cx="19"
                cy="19"
                r={radialRadius}
                fill="none"
                stroke="#FFD600"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={radialCircumference}
                initial={{ strokeDashoffset: radialCircumference }}
                animate={{ strokeDashoffset: radialOffset }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
              />
            </svg>
            <Flame size={14} color="#FFD600" style={{ position: 'absolute' }} />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '10px' }}>
          <div>
            <div
              style={{
                fontSize: '2.15rem',
                fontWeight: 800,
                color: '#FFFFFF',
                lineHeight: 1,
                letterSpacing: '-0.03em',
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              {totalMedia24h}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.78)', fontWeight: 600, marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
              {newsCount} notícias • {videosCount} vídeos
            </div>
          </div>

          {/* Micro-sparkline SVG */}
          <svg width="84" height="30" viewBox="0 0 84 28" style={{ overflow: 'visible', flexShrink: 0 }}>
            <defs>
              <linearGradient id="akSparkGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#93C5FD" />
                <stop offset="100%" stopColor="#FFD600" />
              </linearGradient>
            </defs>
            <motion.polyline
              fill="none"
              stroke="url(#akSparkGrad)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={sparkPoints}
              initial={{ pathLength: 0, opacity: 0.4 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.9, ease: 'easeOut' }}
            />
            <circle
              cx="84"
              cy={sparkPoints.split(' ').pop()?.split(',')[1] || '8'}
              r="3.5"
              fill="#FFD600"
              stroke="#0A224E"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      </motion.div>
    </div>
  );
}
