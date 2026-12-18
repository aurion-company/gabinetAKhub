'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Clock,
  ExternalLink,
  FileText,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  Settings2,
  Sparkles,
  X
} from 'lucide-react';
import { DF_REGIOES_ADMINISTRATIVAS } from '@/lib/mandato-vivo-data';
import ExecutiveKpiStrip from '@/components/cockpit/ExecutiveKpiStrip';
import ExecutiveChartsPanel from '@/components/cockpit/ExecutiveChartsPanel';
import RaLiveNewsModal from '@/components/cockpit/RaLiveNewsModal';
import ProposalDecisionDrawer from '@/components/cockpit/ProposalDecisionDrawer';

const DECISION_BADGE_MAP = {
  PENDENTE: { label: 'Analisar', bg: '#0052CC', color: '#FFFFFF', rowBg: '#F8FAFC', rowBorder: '#E2E8F0' },
  APROVADO: { label: 'Aprovado ✓', bg: '#ECFDF5', color: '#047857', rowBg: 'rgba(236, 253, 245, 0.55)', rowBorder: '#A7F3D0' },
  REPROVADO: { label: 'Reprovado', bg: '#FEF2F2', color: '#B91C1C', rowBg: 'rgba(254, 242, 242, 0.5)', rowBorder: '#FECACA' },
  PENSAR_EM_EQUIPE: { label: 'Pensar em Equipe', bg: '#FFD600', color: '#0A224E', rowBg: 'rgba(254, 249, 195, 0.45)', rowBorder: '#FACC15' },
  REUNIAO_AGENDADA: { label: 'Reunião Agendada', bg: '#EFF6FF', color: '#0052CC', rowBg: 'rgba(239, 246, 255, 0.65)', rowBorder: '#93C5FD' }
};

function formatTimer(sec = 0) {
  const s = Math.max(0, Number(sec) || 0);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function DeputadoCockpit({ setActivePage, currentUser }) {
  const [activeSubTab, setActiveSubTab] = useState('cockpit'); // 'cockpit' | 'plenario'
  const [radar, setRadar] = useState(null);
  const [plenary, setPlenary] = useState(null);
  const [agendaEvents, setAgendaEvents] = useState([]);
  const [demands, setDemands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRa, setSelectedRa] = useState(null);
  const [raSearch, setRaSearch] = useState('');
  const [selectedProposal, setSelectedProposal] = useState(null);
  const [onlyAkVotes, setOnlyAkVotes] = useState(false);
  const approvalsSectionRef = useRef(null);

  const [approvals, setApprovals] = useState([]);

  const isMaster = String(currentUser?.role || '').toUpperCase() === 'MASTER';

  const loadAll = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    try {
      const [radarRes, plenaryRes, agendaRes, demandsRes, decisionsRes] = await Promise.all([
        fetch(`/api/df-radar${force ? '?refresh=1' : ''}`, { cache: 'no-store' }),
        fetch('/api/plenary/live', { cache: 'no-store' }),
        fetch('/api/agenda-ak', { cache: 'no-store' }),
        fetch('/api/demands', { cache: 'no-store' }),
        fetch('/api/cockpit/decisions', { cache: 'no-store' })
      ]);

      const [radarJson, plenaryJson, agendaJson, demandsJson, decisionsJson] = await Promise.all([
        radarRes.ok ? radarRes.json().catch(() => null) : null,
        plenaryRes.ok ? plenaryRes.json().catch(() => null) : null,
        agendaRes.ok ? agendaRes.json().catch(() => null) : null,
        demandsRes.ok ? demandsRes.json().catch(() => null) : null,
        decisionsRes.ok ? decisionsRes.json().catch(() => null) : null
      ]);

      if (radarJson?.success) setRadar(radarJson);
      if (plenaryJson?.success) setPlenary(plenaryJson);
      if (agendaJson?.success && Array.isArray(agendaJson.events)) setAgendaEvents(agendaJson.events);
      const dList = Array.isArray(demandsJson)
        ? demandsJson
        : Array.isArray(demandsJson?.demands)
        ? demandsJson.demands
        : [];
      setDemands(dList);
      if (decisionsJson?.success && Array.isArray(decisionsJson.proposals)) {
        setApprovals(decisionsJson.proposals);
      }
    } catch {} finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll(false);
  }, [loadAll]);

  // Polling automático quando Plenário ao Vivo estiver conectado
  useEffect(() => {
    if (!plenary?.config?.enabled || !plenary?.config?.mirrorUrl) return;
    const sec = Math.max(10, Number(plenary.config.pollingIntervalSec) || 15);
    const id = setInterval(() => {
      fetch('/api/plenary/live', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j?.success) setPlenary(j);
        })
        .catch(() => {});
    }, sec * 1000);
    return () => clearInterval(id);
  }, [plenary?.config?.enabled, plenary?.config?.mirrorUrl, plenary?.config?.pollingIntervalSec]);

  const todayAgenda = useMemo(() => {
    const today = new Date();
    const list = agendaEvents.filter((e) => e?.startDate && isSameDay(new Date(e.startDate), today));
    return (list.length > 0 ? list : agendaEvents.slice(0, 4)).sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    );
  }, [agendaEvents]);

  const urgentDemandsCount = useMemo(
    () =>
      demands.filter((d) =>
        String(d.priority || d.urgencia || d.status || '')
          .toUpperCase()
          .match(/URGENT|ALTA|CRITIC/)
      ).length,
    [demands]
  );

  // Todas as 35 RAs do DF — apenas nome + indicador luminoso discreto quando há notícia recente
  const allRasWithActivity = useMemo(() => {
    const news = radar?.news || [];
    const videos = radar?.videos || [];
    const norm = (str = '') =>
      String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    return DF_REGIOES_ADMINISTRATIVAS.map((ra) => {
      const key = norm(ra.name).split('/')[0].trim();
      const hasRecentNews = news.some((n) => norm(`${n.ra || ''} ${n.title || ''}`).includes(key));
      const hasRecentVideo = videos.some((v) => norm(`${v.ra || ''} ${v.title || ''}`).includes(key));
      return {
        ...ra,
        hasFresh: hasRecentNews || hasRecentVideo,
        hasVideo: hasRecentVideo
      };
    });
  }, [radar]);

  const filteredRas = useMemo(() => {
    const q = raSearch
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (!q) return allRasWithActivity;
    return allRasWithActivity.filter((ra) =>
      ra.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .includes(q)
    );
  }, [allRasWithActivity, raSearch]);

  const handleDecisionSaved = useCallback((proposal, meetingEvent) => {
    if (proposal) {
      setApprovals((prev) =>
        prev.map((item) =>
          (item.proposalId || item.id) === (proposal.proposalId || proposal.id)
            ? { ...item, ...proposal }
            : item
        )
      );
    }
    if (meetingEvent) {
      setAgendaEvents((prev) => [...prev.filter((e) => e.id !== meetingEvent.id), meetingEvent]);
    }
  }, []);

  const pendingApprovalsCount = useMemo(
    () => approvals.filter((a) => !a.approved && (!a.decisionStatus || a.decisionStatus === 'PENDENTE')).length,
    [approvals]
  );

  const scrollToApprovals = useCallback(() => {
    setActiveSubTab('cockpit');
    setTimeout(() => {
      approvalsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }, []);

  const snapshot = plenary?.snapshot;
  const isLivePlenary = snapshot?.sourceMode === 'LIVE';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* HEADER EXECUTIVO APPLE GLASS (MINIMALISTA & CLEAN) */}
      <div
        style={{
          background: 'rgba(255, 255, 255, 0.88)',
          backdropFilter: 'blur(24px)',
          WebkitBackdropFilter: 'blur(24px)',
          border: '1px solid rgba(10, 34, 78, 0.08)',
          borderRadius: '26px',
          padding: '18px 24px',
          boxShadow: '0 10px 30px rgba(10, 34, 78, 0.045)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '14px'
        }}
      >
        <div>
          <h1
            style={{
              margin: 0,
              fontFamily: 'var(--font-jakarta), sans-serif',
              fontSize: '1.52rem',
              fontWeight: 800,
              color: '#0A224E',
              letterSpacing: '-0.025em'
            }}
          >
            Cockpit do Deputado <span style={{ color: '#0052CC' }}>André Kubitschek</span>
          </h1>
          <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: '#64748B', fontWeight: 500 }}>
            Panorama visual do mandato, agenda, decisões e pulso do Distrito Federal.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Sub-tabs Cockpit vs Plenário ao Vivo (discreto) */}
          <div
            style={{
              display: 'inline-flex',
              padding: '4px',
              borderRadius: '999px',
              background: '#F1F5F9',
              border: '1px solid rgba(10, 34, 78, 0.06)'
            }}
          >
            <button
              type="button"
              onClick={() => setActiveSubTab('cockpit')}
              style={{
                border: 'none',
                borderRadius: '999px',
                padding: '7px 15px',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: activeSubTab === 'cockpit' ? '#0A224E' : 'transparent',
                color: activeSubTab === 'cockpit' ? '#FFFFFF' : '#475569',
                transition: 'all 0.16s ease'
              }}
            >
              Visão do Dia
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('plenario')}
              style={{
                border: 'none',
                borderRadius: '999px',
                padding: '7px 15px',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: activeSubTab === 'plenario' ? '#0052CC' : 'transparent',
                color: activeSubTab === 'plenario' ? '#FFFFFF' : '#64748B',
                transition: 'all 0.16s ease'
              }}
            >
              {isLivePlenary && (
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#10B981' }} />
              )}
              <Radio size={13} />
              Plenário ao Vivo (CLDF)
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadAll(true)}
            disabled={refreshing}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: '1px solid rgba(10, 34, 78, 0.1)',
              background: '#FFFFFF',
              color: '#0A224E',
              borderRadius: '999px',
              padding: '8px 14px',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} />
            {refreshing ? 'Atualizando...' : 'Atualizar'}
          </button>

          {isMaster && setActivePage && (
            <button
              type="button"
              onClick={() => setActivePage('plenario_admin')}
              title="Configurações do Plenário e RAs"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                border: '1px solid rgba(0, 82, 204, 0.18)',
                background: '#EFF6FF',
                color: '#0052CC',
                borderRadius: '999px',
                padding: '8px 13px',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Settings2 size={14} /> Configurar
            </button>
          )}
        </div>
      </div>

      {/* NOVA FAIXA DE 4 KPIs EXECUTIVOS (SEM "AGUARDANDO LINK CLDF") */}
      <ExecutiveKpiStrip
        todayAgenda={todayAgenda}
        demands={demands}
        urgentDemandsCount={urgentDemandsCount}
        pendingApprovalsCount={pendingApprovalsCount}
        radar={radar}
        onOpenAgenda={() => setActivePage?.('agenda_wa')}
        onOpenDemands={() => setActivePage?.('demandas')}
        onScrollToApprovals={scrollToApprovals}
        onOpenRadar={() => setActivePage?.('radar_df')}
      />

      {activeSubTab === 'cockpit' ? (
        <>
          {/* BLOCO VISUAL DE GRÁFICOS EXECUTIVOS */}
          <ExecutiveChartsPanel demands={demands} approvals={approvals} radar={radar} />
          {/* RESUMO MATINAL EM 3 LINHAS + ALERTAS DE REPERCUSSÃO */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            <div
              style={{
                background: 'linear-gradient(135deg, #0A224E 0%, #10326E 100%)',
                borderRadius: '24px',
                padding: '20px 22px',
                color: '#FFFFFF',
                boxShadow: '0 14px 30px rgba(10, 34, 78, 0.16)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.9rem', fontWeight: 800 }}>
                  <Sparkles size={16} color="#FFD600" />
                  Resumo Matinal em 3 Linhas
                </span>
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    padding: '3px 9px',
                    borderRadius: '999px',
                    background: 'rgba(255, 214, 0, 0.20)',
                    color: '#FFD600'
                  }}
                >
                  Briefing Executivo
                </span>
              </div>
              {loading ? (
                <div style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.75)' }}>Consolidando resumo da manhã...</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                  {(radar?.morningSummary3Lines || []).map((line, i) => (
                    <div
                      key={i}
                      style={{
                        fontSize: '0.84rem',
                        lineHeight: 1.48,
                        color: 'rgba(255,255,255,0.94)',
                        padding: '8px 11px',
                        borderRadius: '12px',
                        background: 'rgba(255,255,255,0.08)'
                      }}
                    >
                      {line}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* DESTAQUES DE REPERCUSSÃO NO DF */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.88)',
                backdropFilter: 'blur(22px)',
                WebkitBackdropFilter: 'blur(22px)',
                border: '1px solid rgba(10, 34, 78, 0.08)',
                borderRadius: '24px',
                padding: '20px 22px',
                boxShadow: '0 10px 28px rgba(10, 34, 78, 0.045)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.92rem', fontWeight: 800, color: '#0A224E' }}>
                  <AlertTriangle size={16} color="#0052CC" />
                  Destaques de Repercussão no DF
                </span>
                <button
                  type="button"
                  onClick={() => setActivePage?.('radar_df')}
                  style={{ border: 'none', background: '#EFF6FF', color: '#0052CC', borderRadius: '999px', padding: '5px 11px', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  Ver tudo
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {(radar?.alerts || []).slice(0, 4).map((al) => (
                  <a
                    key={al.id}
                    href={al.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '10px',
                      textDecoration: 'none',
                      padding: '10px 12px',
                      borderRadius: '14px',
                      background: al.severity === 'HIGH' ? 'rgba(254, 242, 242, 0.72)' : '#F8FAFC',
                      border: `1px solid ${al.severity === 'HIGH' ? '#FECACA' : '#E2E8F0'}`
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '3px' }}>
                        <span
                          style={{
                            fontSize: '0.67rem',
                            fontWeight: 800,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: '#EFF6FF',
                            color: '#0052CC'
                          }}
                        >
                          {al.ra}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 600 }}>{al.sourceName}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0A224E', lineHeight: 1.35 }}>
                        {al.title}
                      </div>
                    </div>
                    <ExternalLink size={14} color="#0052CC" style={{ flexShrink: 0, marginTop: '3px' }} />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* AGENDA DO DIA + APROVAÇÕES PENDENTES DO DEPUTADO */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderRadius: '24px',
                padding: '20px 22px',
                boxShadow: '0 8px 24px rgba(10, 34, 78, 0.04)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.92rem', fontWeight: 800, color: '#0A224E' }}>
                  <Clock size={16} color="#0052CC" /> Agenda do Dia (Agenda do AK)
                </span>
                <button
                  type="button"
                  onClick={() => setActivePage?.('agenda_wa')}
                  style={{ border: 'none', background: '#EFF6FF', color: '#0052CC', borderRadius: '999px', padding: '5px 11px', fontSize: '0.73rem', fontWeight: 700, cursor: 'pointer' }}
                >
                  Agenda Completa →
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                {todayAgenda.map((ev) => {
                  const dt = new Date(ev.startDate);
                  const hh = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
                  return (
                    <div
                      key={ev.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        padding: '10px 12px',
                        borderRadius: '14px',
                        background: '#F8FAFC',
                        border: '1px solid #E2E8F0'
                      }}
                    >
                      <span
                        style={{
                          padding: '5px 10px',
                          borderRadius: '10px',
                          background: '#0A224E',
                          color: '#FFD600',
                          fontSize: '0.76rem',
                          fontWeight: 800,
                          fontVariantNumeric: 'tabular-nums'
                        }}
                      >
                        {hh}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0A224E' }}>{ev.title}</div>
                        <div style={{ fontSize: '0.73rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <MapPin size={12} color="#0052CC" /> {ev.location || 'Brasília — DF'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Aprovações / Itens Pendentes */}
            <div
              ref={approvalsSectionRef}
              style={{
                background: 'rgba(255, 255, 255, 0.88)',
                backdropFilter: 'blur(22px)',
                WebkitBackdropFilter: 'blur(22px)',
                border: '1px solid rgba(10, 34, 78, 0.08)',
                borderRadius: '24px',
                padding: '20px 22px',
                boxShadow: '0 10px 28px rgba(10, 34, 78, 0.045)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', fontSize: '0.92rem', fontWeight: 800, color: '#0A224E' }}>
                  <FileText size={16} color="#0052CC" /> Aprovações &amp; Decisões do Deputado
                </span>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569', fontVariantNumeric: 'tabular-nums' }}>
                  {pendingApprovalsCount} pendente{pendingApprovalsCount === 1 ? '' : 's'}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
                {approvals.map((ap) => {
                  const statusKey = ap.decisionStatus || 'PENDENTE';
                  const badgeStyle = DECISION_BADGE_MAP[statusKey] || DECISION_BADGE_MAP.PENDENTE;
                  return (
                    <motion.button
                      key={ap.proposalId || ap.id}
                      type="button"
                      whileHover={{ y: -1 }}
                      onClick={() => setSelectedProposal(ap)}
                      style={{
                        textAlign: 'left',
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '12px',
                        padding: '11px 13px',
                        borderRadius: '16px',
                        background: badgeStyle.rowBg,
                        border: `1px solid ${badgeStyle.rowBorder}`,
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', gap: '6px', marginBottom: '4px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#EFF6FF', color: '#0052CC' }}>
                            {ap.proposalType || ap.type}
                          </span>
                          {ap.ra && (
                            <span style={{ fontSize: '0.66rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: '#FEF9C3', color: '#713F12' }}>
                              {ap.ra}
                            </span>
                          )}
                          {ap.sector && (
                            <span style={{ fontSize: '0.66rem', fontWeight: 600, color: '#64748B', padding: '2px 4px' }}>
                              {ap.sector}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.81rem', fontWeight: 700, color: '#0A224E', lineHeight: 1.35 }}>
                          {ap.title}
                        </div>
                        {ap.decisionStatus === 'REUNIAO_AGENDADA' && ap.meetingDate && (
                          <div style={{ fontSize: '0.7rem', color: '#0052CC', fontWeight: 700, marginTop: '3px' }}>
                            Reunião:{' '}
                            {new Date(ap.meetingDate).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}{' '}
                            ({ap.meetingFormat === 'ONLINE' ? 'Online' : 'Presencial'})
                          </div>
                        )}
                        {ap.deputyComment && (
                          <div style={{ fontSize: '0.71rem', color: '#475569', marginTop: '3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            “{ap.deputyComment}”
                          </div>
                        )}
                      </div>
                      <span
                        style={{
                          borderRadius: '999px',
                          padding: '6px 12px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          background: badgeStyle.bg,
                          color: badgeStyle.color,
                          whiteSpace: 'nowrap',
                          flexShrink: 0
                        }}
                      >
                        {badgeStyle.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RADAR TERRITORIAL DO DF — TODAS AS 35 RAs (CLEAN: APENAS NOME + JANELA MOTION GRAPHIC AO VIVO) */}
          <div
            style={{
              background: 'rgba(255, 255, 255, 0.88)',
              backdropFilter: 'blur(22px)',
              WebkitBackdropFilter: 'blur(22px)',
              border: '1px solid rgba(10, 34, 78, 0.08)',
              borderRadius: '26px',
              padding: '22px',
              boxShadow: '0 12px 32px rgba(10, 34, 78, 0.05)'
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0A224E', letterSpacing: '-0.015em' }}>
                  Radar Territorial do DF
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: '0.77rem', color: '#64748B' }}>
                  Toque em qualquer Região Administrativa para abrir as notícias e vídeos em tempo real.
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#F8FAFC',
                  border: '1px solid rgba(10, 34, 78, 0.1)',
                  borderRadius: '999px',
                  padding: '6px 13px',
                  minWidth: '220px'
                }}
              >
                <Search size={14} color="#64748B" />
                <input
                  type="text"
                  value={raSearch}
                  onChange={(e) => setRaSearch(e.target.value)}
                  placeholder="Filtrar RA por nome..."
                  style={{
                    border: 'none',
                    outline: 'none',
                    background: 'transparent',
                    fontSize: '0.78rem',
                    color: '#0A224E',
                    fontWeight: 600,
                    width: '100%'
                  }}
                />
                {raSearch && (
                  <button
                    type="button"
                    onClick={() => setRaSearch('')}
                    style={{ border: 'none', background: 'transparent', color: '#64748B', cursor: 'pointer', display: 'flex', padding: 0 }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(172px, 1fr))',
                gap: '10px'
              }}
            >
              {filteredRas.map((ra) => (
                <motion.button
                  key={ra.id}
                  type="button"
                  layoutId={`ra-chip-${ra.id}`}
                  whileHover={{ y: -2, scale: 1.015 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedRa(ra)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    padding: '12px 15px',
                    borderRadius: '16px',
                    background: 'rgba(248, 250, 252, 0.85)',
                    backdropFilter: 'blur(12px)',
                    border: ra.hasFresh
                      ? '1px solid rgba(0, 82, 204, 0.22)'
                      : '1px solid rgba(10, 34, 78, 0.08)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    boxShadow: '0 4px 14px rgba(10, 34, 78, 0.03)',
                    transition: 'border-color 0.18s ease, background 0.18s ease'
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      color: '#0A224E',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis'
                    }}
                  >
                    {ra.name}
                  </span>

                  {ra.hasFresh && (
                    <span
                      title="Notícia recente nas últimas horas"
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        flexShrink: 0,
                        background: ra.hasVideo ? '#FFD600' : '#2B7DE9',
                        boxShadow: ra.hasVideo
                          ? '0 0 0 3px rgba(255, 214, 0, 0.28)'
                          : '0 0 0 3px rgba(43, 125, 233, 0.22)'
                      }}
                    />
                  )}
                </motion.button>
              ))}
            </div>

            {filteredRas.length === 0 && (
              <div style={{ padding: '18px 0', textAlign: 'center', fontSize: '0.8rem', color: '#64748B' }}>
                Nenhuma Região Administrativa encontrada para &ldquo;{raSearch}&rdquo;.
              </div>
            )}
          </div>
        </>
      ) : (
        /* SUBABA: PLENÁRIO AO VIVO (CLDF) */
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '26px',
            padding: '22px',
            boxShadow: '0 10px 28px rgba(10, 34, 78, 0.05)',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px'
          }}
        >
          {/* Banner de Status (Aguardando Conexão Oficial vs Ao Vivo) */}
          <div
            style={{
              padding: '14px 16px',
              borderRadius: '16px',
              background: isLivePlenary ? '#ECFDF5' : '#FEF9C3',
              border: `1px solid ${isLivePlenary ? '#6EE7B7' : '#EAB308'}`,
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Radio size={18} color={isLivePlenary ? '#059669' : '#B45309'} />
              <div>
                <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0A224E' }}>
                  {isLivePlenary ? 'Espelhamento Oficial CLDF — AO VIVO' : 'Aguardando Link Oficial de Espelhamento da CLDF'}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#334155' }}>
                  {snapshot?.statusMessage || 'Estrutura pronta para receber os dados em tempo real assim que a URL for inserida.'}
                </div>
              </div>
            </div>
            {isMaster && setActivePage && (
              <button
                type="button"
                onClick={() => setActivePage('plenario_admin')}
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '8px 14px',
                  background: '#0A224E',
                  color: '#FFFFFF',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Plugar URL da CLDF →
              </button>
            )}
          </div>

          {/* Informações Gerais da Sessão, Quórum, Cronômetro e Ata */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
            <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Sessão / Fase Atual</div>
              <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#0A224E', marginTop: '4px' }}>
                {snapshot?.sessionCode || 'CLDF'}
              </div>
              <div style={{ fontSize: '0.76rem', color: '#0052CC', fontWeight: 700, marginTop: '2px' }}>
                {snapshot?.currentPhase || 'Aguardando conexão'}
              </div>
            </div>

            <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Tempo da Fase (Cronômetro)</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0A224E', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
                {formatTimer(snapshot?.phaseRemainingSec)}
              </div>
            </div>

            <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Presença / Quórum</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0A224E', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
                {snapshot?.quorumPresent ?? 0} / {snapshot?.quorumTotal ?? 24}
              </div>
            </div>

            <div style={{ background: '#F8FAFC', borderRadius: '16px', padding: '14px', border: '1px solid #E2E8F0' }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>Ata da Sessão</div>
              <div style={{ fontSize: '0.76rem', color: '#334155', marginTop: '4px', lineHeight: 1.4 }}>
                {snapshot?.ataSummary || 'Aguardando sincronização'}
              </div>
              {snapshot?.ataUrl && (
                <a href={snapshot.ataUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.73rem', fontWeight: 700, color: '#0052CC' }}>
                  Abrir Ata Oficial ↗
                </a>
              )}
            </div>
          </div>

          {/* PLs em Pauta + Votos Nominais com Filtro Rápido do Dep. André Kubitschek */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: '16px' }}>
            <div style={{ background: '#F8FAFC', borderRadius: '18px', padding: '16px', border: '1px solid #E2E8F0' }}>
              <h3 style={{ margin: '0 0 10px', fontSize: '0.92rem', fontWeight: 800, color: '#0A224E' }}>
                PLs &amp; Proposições em Pauta
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {(snapshot?.billsOnAgenda || []).map((b, idx) => (
                  <div key={idx} style={{ background: '#FFFFFF', padding: '10px 12px', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                      <strong style={{ fontSize: '0.8rem', color: '#0052CC' }}>{b.code}</strong>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '2px 7px', borderRadius: '999px', background: '#EFF6FF', color: '#0A224E' }}>
                        {b.phase} • {formatTimer(b.phaseTimeSec)}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#1E293B', fontWeight: 600 }}>{b.title}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ background: '#F8FAFC', borderRadius: '18px', padding: '16px', border: '1px solid #E2E8F0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: '#0A224E' }}>
                  Votos Nominais &amp; Histórico do AK
                </h3>
                <button
                  type="button"
                  onClick={() => setOnlyAkVotes((v) => !v)}
                  style={{
                    border: 'none',
                    borderRadius: '999px',
                    padding: '5px 11px',
                    fontSize: '0.72rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    background: onlyAkVotes ? '#FFD600' : '#0A224E',
                    color: onlyAkVotes ? '#0A224E' : '#FFFFFF'
                  }}
                >
                  {onlyAkVotes ? 'Mostrando: Só Votos do André ✓' : 'Filtrar Votos do André Kubitschek'}
                </button>
              </div>

              {onlyAkVotes ? (
                (snapshot?.akVotingHistory || []).length === 0 ? (
                  <div style={{ fontSize: '0.78rem', color: '#64748B', padding: '10px 0' }}>
                    Nenhum voto nominal do Dep. André Kubitschek sincronizado ainda (aguardando link oficial da CLDF).
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {snapshot.akVotingHistory.map((v, i) => (
                      <div key={i} style={{ background: '#FFFFFF', padding: '10px 12px', borderRadius: '12px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0A224E' }}>{v.billCode} — {v.billTitle}</div>
                          <div style={{ fontSize: '0.7rem', color: '#64748B' }}>{new Date(v.votedAt).toLocaleString('pt-BR')}</div>
                        </div>
                        <span style={{ padding: '4px 10px', borderRadius: '999px', background: '#DBEAFE', color: '#1E3A8A', fontSize: '0.74rem', fontWeight: 800 }}>
                          {v.vote}
                        </span>
                      </div>
                    ))}
                  </div>
                )
              ) : (snapshot?.nominalVotes || []).length === 0 ? (
                <div style={{ fontSize: '0.78rem', color: '#64748B', padding: '10px 0' }}>
                  Os votos nominais (deputado, partido, voto e PL) aparecerão em tempo real assim que o espelhamento da CLDF for conectado.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '260px', overflowY: 'auto' }}>
                  {snapshot.nominalVotes.map((v, i) => (
                    <div key={i} style={{ background: '#FFFFFF', padding: '8px 11px', borderRadius: '10px', border: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
                      <span>
                        <strong style={{ color: '#0A224E' }}>{v.deputy}</strong> ({v.party}) • {v.billCode}
                      </span>
                      <span style={{ fontWeight: 800, color: v.vote === 'SIM' ? '#059669' : v.vote === 'NAO' ? '#DC2626' : '#D97706' }}>
                        {v.vote}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* JANELA MOTION GRAPHIC — NOTÍCIAS E VÍDEOS EM TEMPO REAL POR RA */}
      <RaLiveNewsModal ra={selectedRa} onClose={() => setSelectedRa(null)} />

      {/* DRAWER COMPLETO DE ANÁLISE & DECISÃO DO DEPUTADO */}
      <ProposalDecisionDrawer
        proposal={selectedProposal}
        onClose={() => setSelectedProposal(null)}
        onDecisionSaved={handleDecisionSaved}
      />
    </div>
  );
}
