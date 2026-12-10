'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import {
  MapPin,
  FileText,
  Sparkles,
  AlertTriangle,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  Search,
  Share2,
  Vote,
  Loader2,
  Clock
} from 'lucide-react';
import PortalHeader from './PortalHeader';
import PortalFooter from './PortalFooter';
import DFMapaLudico from './DFMapaLudico';
import NewDemandModal from './modals/NewDemandModal';
import TrackProtocolModal from './modals/TrackProtocolModal';
import {
  DF_REGIOES_ADMINISTRATIVAS,
  INITIAL_AMENDMENTS,
  INITIAL_PROPOSITIONS_CLDF,
  INITIAL_PUBLIC_POLLS,
  WEEKLY_SUMMARY_DATA
} from '@/lib/mandato-vivo-data';

const FIVE_STAGES = [
  { key: 'PRESENTED', label: 'Apresentada' },
  { key: 'APPROVED', label: 'Aprovada' },
  { key: 'COMMITTED', label: 'Empenhada' },
  { key: 'LIQUIDATED', label: 'Liquidada' },
  { key: 'PAID', label: 'Paga' }
];

function getDeviceFingerprint() {
  if (typeof window === 'undefined') return '';
  try {
    const raw = [
      window.screen?.width,
      window.screen?.height,
      window.screen?.colorDepth,
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      navigator.language,
      navigator.hardwareConcurrency,
      navigator.maxTouchPoints,
      navigator.platform
    ].join('|');
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = (hash << 5) - hash + raw.charCodeAt(i);
      hash |= 0;
    }
    return `fp_${Math.abs(hash).toString(36)}`;
  } catch {
    return '';
  }
}

// Coordenadas esquemáticas dentro do quadrilátero do DF (viewBox 0 0 560 320)
const DF_MAP_PINS = [
  { name: 'Plano Piloto', x: 305, y: 155 },
  { name: 'Ceilândia', x: 145, y: 162 },
  { name: 'Taguatinga', x: 192, y: 172 },
  { name: 'Samambaia', x: 168, y: 205 },
  { name: 'Vicente Pires', x: 222, y: 158 },
  { name: 'Águas Claras', x: 215, y: 185 },
  { name: 'Sol Nascente / Pôr do Sol', x: 118, y: 148 },
  { name: 'Guará', x: 256, y: 176 },
  { name: 'Gama', x: 205, y: 268 },
  { name: 'Planaltina', x: 425, y: 78 }
];

export default function MandatoVivoView() {
  const heroRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start']
  });
  const smoothHeroScroll = useSpring(heroScrollProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.0005
  });
  const tribunaScrollY = useTransform(smoothHeroScroll, [0, 1], [0, 20]);
  const tribunaScrollScale = useTransform(smoothHeroScroll, [0, 1], [1, 1.045]);

  const [isNewDemandOpen, setIsNewDemandOpen] = useState(false);
  const [isTrackOpen, setIsTrackOpen] = useState(false);

  // 1. Estado Emendas por RA
  const [selectedRA, setSelectedRA] = useState('Todas');
  const [amendments, setAmendments] = useState(INITIAL_AMENDMENTS);
  const [raSearch, setRaSearch] = useState('');

  // 2. Estado Proposições CLDF + IA 30s
  const [propositions, setPropositions] = useState(INITIAL_PROPOSITIONS_CLDF);
  const [explainingId, setExplainingId] = useState(null);
  const [explainedMap, setExplainedMap] = useState({});

  // 3. Estado Central de Demandas e Protocolo Inline
  const [demRa, setDemRa] = useState('Ceilândia');
  const [demCat, setDemCat] = useState('Infraestrutura & Obras');
  const [demTitle, setDemTitle] = useState('');
  const [demDesc, setDemDesc] = useState('');
  const [demConsent, setDemConsent] = useState(false);
  const [demLoading, setDemLoading] = useState(false);
  const [demResultProtocol, setDemResultProtocol] = useState('');
  const [demError, setDemError] = useState('');

  const [lookupCode, setLookupCode] = useState('AK-2026-0418');
  const [lookupData, setLookupData] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');

  // 4. Estado Enquetes Públicas
  const [polls, setPolls] = useState(
    INITIAL_PUBLIC_POLLS.map((p) => ({
      ...p,
      totalVotes: p.votesA + p.votesB,
      userChoice: null
    }))
  );
  const [votingPollId, setVotingPollId] = useState(null);

  // 5. Resumo da Semana + CMS do Portal + Foco Emendas AK vs Todas da CLDF
  const [weeklySummary, setWeeklySummary] = useState(WEEKLY_SUMMARY_DATA);
  const [whatsappUrl, setWhatsappUrl] = useState('');
  const [amendmentScope, setAmendmentScope] = useState('AK'); // 'AK' (foco André Kubitschek) | 'ALL' (todas CLDF)
  const [stageFilter, setStageFilter] = useState('ALL'); // 'ALL' | PRESENTED | APPROVED | COMMITTED | LIQUIDATED | PAID
  const [cmsMedia, setCmsMedia] = useState({
    mandatoVivoBadge: 'TRANSPARÊNCIA ATIVA • CLDF',
    mandatoVivoTitle: 'Mandato Vivo • André Kubitschek',
    mandatoVivoSubtitle:
      'Fiscalize cada centavo de emenda nas 35 Regiões Administrativas, acompanhe projetos de lei traduzidos por IA, registre demandas do seu bairro e vote antes das decisões.',
    mandatoVivoTribunaUrl: '/assets/ak/ak-tribuna.png?v=4k',
    cldfPortalUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
  });

  useEffect(() => {
    fetch('/api/public/mandato-vivo/amendments?scope=ALL', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.amendments)) setAmendments(d.amendments);
      })
      .catch(() => {});

    fetch('/api/public/portal-cms', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.propositions) && d.propositions.length > 0) {
          setPropositions(d.propositions);
        }
        if (d?.textsAndMedia) {
          setCmsMedia((prev) => ({ ...prev, ...d.textsAndMedia }));
        }
        if (d?.weeklySummary) {
          setWeeklySummary(d.weeklySummary);
        }
      })
      .catch(() => {});

    const fp = getDeviceFingerprint();
    let localVoted = {};
    try {
      localVoted = JSON.parse(localStorage.getItem('ak_mv_voted_polls') || '{}');
    } catch {}

    fetch(`/api/public/mandato-vivo/polls?fp=${encodeURIComponent(fp)}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.polls)) {
          setPolls(
            d.polls.map((p) => ({
              ...p,
              userChoice: p.userChoice || localVoted[p.id] || null,
              locked: Boolean(p.locked || p.userChoice || localVoted[p.id])
            }))
          );
        }
      })
      .catch(() => {});

    fetch('/api/public/mandato-vivo/weekly-summary')
      .then((r) => r.json())
      .then((d) => {
        if (d?.whatsappShareUrl) setWhatsappUrl(d.whatsappShareUrl);
      })
      .catch(() => {});

    // Carrega exemplo inicial de protocolo público sanitizado
    handleProtocolLookup('AK-2026-0418');
  }, []);

  const scopedAmendments =
    amendmentScope === 'AK'
      ? amendments.filter((a) => (a.scope || 'AK') === 'AK')
      : amendments;

  const filteredAmendments = scopedAmendments.filter((a) => {
    const matchesRA = selectedRA === 'Todas' || a.ra.toLowerCase() === selectedRA.toLowerCase();
    const matchesStage = stageFilter === 'ALL' || a.status === stageFilter;
    return matchesRA && matchesStage;
  });

  const akCount = amendments.filter((a) => (a.scope || 'AK') === 'AK').length;
  const totalScopeAmount = filteredAmendments.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const filteredRAs = DF_REGIOES_ADMINISTRATIVAS.filter((ra) =>
    ra.name.toLowerCase().includes(raSearch.toLowerCase())
  );

  const getStageIndex = (statusKey) => {
    const idx = FIVE_STAGES.findIndex((s) => s.key === statusKey);
    return idx === -1 ? 0 : idx;
  };

  const handleExplain30s = async (propId) => {
    if (explainedMap[propId]) {
      setExplainedMap((prev) => {
        const copy = { ...prev };
        delete copy[propId];
        return copy;
      });
      return;
    }

    setExplainingId(propId);
    try {
      const res = await fetch(`/api/public/mandato-vivo/propositions/${propId}/explain`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data?.summary30s) {
        setExplainedMap((prev) => ({ ...prev, [propId]: data.summary30s }));
      }
    } catch (e) {
      const fallback = propositions.find((p) => p.id === propId)?.cachedSummary30s;
      if (fallback) setExplainedMap((prev) => ({ ...prev, [propId]: fallback }));
    } finally {
      setExplainingId(null);
    }
  };

  const handleInlineDemandSubmit = async (e) => {
    e.preventDefault();
    setDemError('');
    if (!demConsent) {
      setDemError('Marque o consentimento LGPD obrigatório para registrar a demanda.');
      return;
    }
    setDemLoading(true);
    try {
      const res = await fetch('/api/public/demands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ra: demRa,
          category: demCat,
          title: demTitle,
          description: demDesc,
          lgpdConsent: true
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setDemError(data.error || 'Erro ao registrar demanda.');
        return;
      }
      setDemResultProtocol(data.protocol);
      setDemTitle('');
      setDemDesc('');
      setDemConsent(false);
      setLookupCode(data.protocol);
      handleProtocolLookup(data.protocol);
    } catch (err) {
      setDemError('Erro de comunicação com o servidor.');
    } finally {
      setDemLoading(false);
    }
  };

  const handleProtocolLookup = async (codeParam) => {
    const clean = (codeParam ?? lookupCode).trim().toUpperCase();
    if (!clean) return;
    setLookupLoading(true);
    setLookupError('');
    try {
      const res = await fetch(`/api/public/demands/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setLookupData(null);
        setLookupError(data.error || 'Protocolo não localizado.');
        return;
      }
      setLookupData(data.demand);
    } catch (e) {
      setLookupError('Erro ao buscar protocolo.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleVote = async (pollId, choice) => {
    const currentPoll = polls.find((p) => p.id === pollId);
    if (currentPoll?.userChoice || currentPoll?.locked) return;

    setVotingPollId(pollId);
    const fp = getDeviceFingerprint();
    try {
      const res = await fetch(`/api/public/mandato-vivo/polls/${pollId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          choice,
          ra: selectedRA !== 'Todas' ? selectedRA : undefined,
          fp
        })
      });
      const data = await res.json();
      if ((res.ok && data.success) || (res.status === 409 && data.alreadyVoted)) {
        try {
          const prevSaved = JSON.parse(localStorage.getItem('ak_mv_voted_polls') || '{}');
          prevSaved[pollId] = data.userChoice || choice;
          localStorage.setItem('ak_mv_voted_polls', JSON.stringify(prevSaved));
        } catch {}

        setPolls((prev) =>
          prev.map((p) =>
            p.id === pollId
              ? {
                  ...p,
                  votesA: data.votesA ?? p.votesA,
                  votesB: data.votesB ?? p.votesB,
                  totalVotes: data.totalVotes ?? p.totalVotes,
                  userChoice: data.userChoice || choice,
                  locked: true
                }
              : p
          )
        );
      }
    } catch (e) {} finally {
      setVotingPollId(null);
    }
  };

  const getStatusBadgeStyle = (statusKey) => {
    switch (statusKey) {
      case 'APPROVED':
        return { dot: '✅', bg: 'rgba(29, 185, 84, 0.14)', color: '#15803D' };
      case 'IN_AGENDA':
        return { dot: '🟢', bg: 'rgba(29, 185, 84, 0.12)', color: '#0F766E' };
      case 'CHANGED_COMMISSION':
        return { dot: '🟡', bg: 'rgba(255, 214, 0, 0.28)', color: '#854D0E' };
      case 'VOTING_SOON':
      default:
        return { dot: '🔵', bg: 'rgba(0, 82, 204, 0.10)', color: '#0052CC' };
    }
  };

  return (
    <div className="mv-root">
      <style jsx global>{`
        body {
          background-color: #F8FAFC !important;
          background-image: none !important;
          color: #334155 !important;
          font-family: var(--font-inter), 'Inter', sans-serif !important;
        }
      `}</style>

      <style jsx global>{`
        .mv-root {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: #F8FAFC;
          color: #334155;
        }

        .mv-container {
          width: 100%;
          max-width: 1160px;
          margin: 0 auto;
          padding: 2rem 1.5rem 0;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          gap: 3.25rem;
        }

        /* Banner institucional Mandato Vivo */
        .mv-hero {
          background: linear-gradient(135deg, #0A224E 0%, #0052CC 65%, #2B7DE9 100%);
          border-radius: 26px;
          padding: 2.25rem 0 0 2.5rem;
          color: #FFFFFF;
          display: grid;
          grid-template-columns: 1.08fr 0.92fr;
          align-items: end;
          gap: 1rem;
          overflow: hidden;
          position: relative;
          box-shadow: 0 20px 44px -16px rgba(10, 34, 78, 0.28);
        }

        .mv-hero-copy {
          padding-bottom: 2.25rem;
          z-index: 2;
        }

        .mv-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          background: #FFD600;
          color: #0A224E;
          padding: 0.32rem 0.85rem;
          border-radius: 9999px;
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          margin-bottom: 0.85rem;
        }

        .mv-h1 {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(1.85rem, 3vw, 2.55rem);
          font-weight: 800;
          letter-spacing: -0.025em;
          margin: 0 0 0.65rem;
          line-height: 1.12;
        }

        .mv-sub {
          font-size: 0.98rem;
          color: rgba(255, 255, 255, 0.88);
          line-height: 1.55;
          margin: 0 0 1.25rem;
          max-width: 580px;
        }

        .mv-anchors {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
        }

        .mv-anchor-chip {
          background: rgba(255, 255, 255, 0.14);
          border: 1px solid rgba(255, 255, 255, 0.24);
          color: #FFFFFF;
          text-decoration: none;
          font-size: 0.8rem;
          font-weight: 600;
          padding: 0.42rem 0.85rem;
          border-radius: 9999px;
          transition: background 0.18s;
        }

        .mv-anchor-chip:hover {
          background: rgba(255, 255, 255, 0.26);
        }

        .mv-tribuna-wrap {
          display: flex;
          align-items: flex-end;
          justify-content: flex-end;
          align-self: end;
          width: 100%;
          margin-right: -4px;
          margin-bottom: -4px;
          z-index: 2;
          will-change: transform;
        }

        .mv-tribuna-img {
          height: 350px;
          width: auto;
          max-width: 100%;
          object-fit: contain;
          object-position: bottom right;
          display: block;
          z-index: 2;
          transform-origin: bottom right;
          cursor: pointer;
          will-change: transform;
          filter: contrast(1.03) saturate(1.05) drop-shadow(0 16px 28px rgba(4, 15, 38, 0.42));
          transition: filter 0.25s ease;
        }

        .mv-tribuna-img:hover {
          filter: contrast(1.06) saturate(1.08) drop-shadow(0 22px 34px rgba(4, 15, 38, 0.55));
        }

        /* Seções Clean */
        .mv-section {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 24px;
          padding: 2rem;
          box-shadow: 0 8px 24px -12px rgba(10, 34, 78, 0.06);
        }

        .mv-section-head {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: 1rem;
          margin-bottom: 1.5rem;
        }

        .mv-kicker {
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #0052CC;
          display: block;
          margin-bottom: 0.3rem;
        }

        .mv-h2 {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: 1.45rem;
          font-weight: 800;
          color: #0A224E;
          letter-spacing: -0.02em;
          margin: 0;
        }

        /* Mapa em largura total (destaque principal) + Barra das 35 RAs logo abaixo */
        .mv-map-layout {
          display: flex;
          flex-direction: column;
          gap: 1.15rem;
          margin-bottom: 1.75rem;
        }

        .mv-svg-box {
          background: linear-gradient(180deg, #F0F6FF 0%, #F8FAFC 100%);
          border: 1px solid #DCE4F2;
          border-radius: 20px;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }

        .mv-ra-selector {
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 20px;
          padding: 1.15rem;
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .mv-ra-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 0.4rem;
          max-height: 215px;
          overflow-y: auto;
          padding-right: 4px;
        }

        .mv-ra-btn {
          padding: 0.35rem 0.7rem;
          border-radius: 9999px;
          border: 1px solid #DCE4F2;
          background: #FFFFFF;
          color: #334155;
          font-size: 0.78rem;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
          transition: all 0.15s;
        }

        .mv-ra-btn:hover {
          border-color: #0052CC;
          color: #0052CC;
        }

        .mv-ra-btn.active {
          background: #0052CC;
          border-color: #0052CC;
          color: #FFFFFF;
          font-weight: 700;
        }

        /* Cards de Emenda com Stepper de 5 etapas */
        .mv-amendments-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1.15rem;
        }

        .mv-amd-card {
          border: 1px solid #E2E8F0;
          border-radius: 18px;
          padding: 1.35rem;
          background: #FFFFFF;
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }

        .mv-stepper {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 6px;
          margin-top: 0.25rem;
        }

        .mv-step-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .mv-step-bar {
          height: 6px;
          border-radius: 99px;
          background: #E2E8F0;
        }

        .mv-step-bar.done {
          background: #1DB954;
        }

        .mv-step-bar.current {
          background: #0052CC;
        }

        .mv-step-label {
          font-size: 0.68rem;
          font-weight: 600;
          color: #64748B;
        }

        .mv-stalled-alert {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.55rem 0.8rem;
          border-radius: 10px;
          background: #FEF9C3;
          border: 1px solid #FDE047;
          color: #0A224E;
          font-size: 0.78rem;
          font-weight: 700;
        }

        /* Grid Proposições CLDF */
        .mv-props-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1.15rem;
        }

        .mv-prop-card {
          border: 1px solid #E2E8F0;
          border-radius: 18px;
          padding: 1.35rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 0.9rem;
        }

        .mv-btn-ia30 {
          background: rgba(0, 82, 204, 0.08);
          color: #0052CC;
          border: 1px solid rgba(0, 82, 204, 0.2);
          border-radius: 9999px;
          padding: 0.48rem 0.95rem;
          font-size: 0.8rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          font-family: inherit;
          transition: all 0.18s;
        }

        .mv-btn-ia30:hover {
          background: #0052CC;
          color: #FFFFFF;
        }

        /* Grid Demandas + Protocolo e Enquetes + Resumo */
        .mv-two-col {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1.5rem;
        }

        .mv-bottom-grid {
          display: grid;
          grid-template-columns: 1.35fr 0.65fr;
          gap: 1.5rem;
          align-items: stretch;
        }

        .mv-bottom-grid > .mv-section {
          display: flex;
          flex-direction: column;
          height: 100%;
          box-sizing: border-box;
        }

        .mv-input, .mv-select, .mv-textarea {
          width: 100%;
          padding: 0.68rem 0.85rem;
          border-radius: 12px;
          border: 1.5px solid #DCE4F2;
          background: #F8FAFC;
          color: #0A224E;
          font-size: 0.88rem;
          font-family: inherit;
          outline: none;
          box-sizing: border-box;
        }

        .mv-input:focus, .mv-select:focus, .mv-textarea:focus {
          border-color: #0052CC;
          background: #FFFFFF;
        }

        .mv-poll-btn {
          width: 100%;
          text-align: left;
          padding: 0.85rem 1rem;
          border-radius: 14px;
          border: 1.5px solid #DCE4F2;
          background: #F8FAFC;
          cursor: pointer;
          position: relative;
          overflow: hidden;
          transition: all 0.2s;
          font-family: inherit;
        }

        .mv-poll-btn:hover {
          border-color: #0052CC;
        }

        .mv-poll-btn.selected {
          border-color: #0052CC;
          background: rgba(0, 82, 204, 0.04);
        }

        .mv-weekly-card {
          background: linear-gradient(160deg, #0A224E 0%, #0052CC 100%);
          color: #FFFFFF;
          border-radius: 24px;
          padding: 1.85rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 1.15rem;
          height: 100%;
          box-sizing: border-box;
          box-shadow: 0 18px 40px -14px rgba(10, 34, 78, 0.35);
        }

        .mv-wa-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          background: #1DB954;
          color: #FFFFFF;
          text-decoration: none;
          font-weight: 800;
          font-size: 0.9rem;
          padding: 0.82rem 1.2rem;
          border-radius: 9999px;
          box-shadow: 0 8px 20px rgba(29, 185, 84, 0.32);
          transition: transform 0.15s;
        }

        .mv-wa-btn:hover {
          transform: translateY(-2px);
        }

        @media (max-width: 920px) {
          .mv-hero {
            grid-template-columns: 1fr;
            padding: 1.75rem 1.5rem 0;
          }
          .mv-map-layout,
          .mv-amendments-grid,
          .mv-props-grid,
          .mv-two-col,
          .mv-bottom-grid {
            grid-template-columns: 1fr;
          }
          .mv-section {
            padding: 1.4rem;
          }
        }
      `}</style>

      <PortalHeader
        onOpenNewDemand={() => setIsNewDemandOpen(true)}
        onOpenTrackProtocol={() => setIsTrackOpen(true)}
      />

      <main className="mv-container">
        {/* Cabeçalho Mandato Vivo com Foto Oficial na Tribuna (+20%, 4K HD + Motion Load/Hover/Scroll) */}
        <section ref={heroRef} className="mv-hero">
          <div className="mv-hero-copy">
            <span className="mv-pill">{cmsMedia.mandatoVivoBadge}</span>
            <h1 className="mv-h1">{cmsMedia.mandatoVivoTitle}</h1>
            <p className="mv-sub">{cmsMedia.mandatoVivoSubtitle}</p>
            <div className="mv-anchors">
              <a href="#opine-decisao" className="mv-anchor-chip">🗳️ Opine Antes da Decisão</a>
              <a href="#resumo-semana" className="mv-anchor-chip">📲 Resumo da Semana</a>
              <a href="#emendas-df" className="mv-anchor-chip">📍 Emendas nas 35 RAs</a>
              <a href="#projetos-cldf" className="mv-anchor-chip">📜 Projetos CLDF (IA 30s)</a>
            </div>
          </div>

          <motion.div
            className="mv-tribuna-wrap"
            style={prefersReducedMotion ? undefined : { y: tribunaScrollY, scale: tribunaScrollScale }}
          >
            <motion.img
              src={cmsMedia.mandatoVivoTribunaUrl || '/assets/ak/ak-tribuna.png'}
              alt="André Kubitschek discursando na tribuna"
              className="mv-tribuna-img"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 38, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              whileHover={prefersReducedMotion ? undefined : { scale: 1.05, y: -6 }}
              transition={{ duration: 0.72, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
            />
          </motion.div>
        </section>

        {/* SUB-BLOCOS 1 & 2 (EM PRIMEIRO NA PÁGINA): OPINE ANTES DA DECISÃO + RESUMO DA SEMANA */}
        <div className="mv-bottom-grid">
          {/* Sub-bloco 1: Consulta Pública A vs B */}
          <section id="opine-decisao" className="mv-section">
            <div className="mv-section-head">
              <div>
                <span className="mv-kicker">Democracia Participativa</span>
                <h2 className="mv-h2">Opine Antes da Decisão</h2>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1.25rem', flex: 1 }}>
              {polls.map((poll) => {
                const total = Math.max(1, poll.totalVotes || poll.votesA + poll.votesB);
                const pctA = Math.round((poll.votesA / total) * 100);
                const pctB = 100 - pctA;
                const hasVoted = Boolean(poll.userChoice);

                return (
                  <div key={poll.id} style={{ border: '1px solid #E2E8F0', borderRadius: '18px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0052CC' }}>
                      📍 Abrangência: {poll.raScope}
                    </div>
                    <h3 style={{ fontFamily: 'var(--font-jakarta), sans-serif', fontSize: '1rem', fontWeight: 700, color: '#0A224E', margin: 0 }}>
                      {poll.question}
                    </h3>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      <button
                        type="button"
                        className={`mv-poll-btn ${poll.userChoice === 'A' ? 'selected' : ''}`}
                        onClick={() => handleVote(poll.id, 'A')}
                        disabled={hasVoted || votingPollId === poll.id}
                        style={hasVoted ? { cursor: 'not-allowed', opacity: poll.userChoice === 'A' ? 1 : 0.72 } : undefined}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', position: 'relative', zIndex: 2 }}>
                          <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0A224E' }}>
                            <strong>Opção A:</strong> {poll.optionALabel}
                          </span>
                          {hasVoted && (
                            <span style={{ fontWeight: 800, color: '#0052CC', fontSize: '0.88rem' }}>{pctA}%</span>
                          )}
                        </div>
                        {hasVoted && (
                          <div style={{ marginTop: '0.45rem', height: 6, background: '#E2E8F0', borderRadius: 99, overflow: 'hidden' }}>
                            <div style={{ width: `${pctA}%`, height: '100%', background: '#0052CC' }} />
                          </div>
                        )}
                      </button>

                      <button
                        type="button"
                        className={`mv-poll-btn ${poll.userChoice === 'B' ? 'selected' : ''}`}
                        onClick={() => handleVote(poll.id, 'B')}
                        disabled={hasVoted || votingPollId === poll.id}
                        style={hasVoted ? { cursor: 'not-allowed', opacity: poll.userChoice === 'B' ? 1 : 0.72 } : undefined}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', position: 'relative', zIndex: 2 }}>
                          <span style={{ fontWeight: 700, fontSize: '0.86rem', color: '#0A224E' }}>
                            <strong>Opção B:</strong> {poll.optionBLabel}
                          </span>
                          {hasVoted && (
                            <span style={{ fontWeight: 800, color: '#15803D', fontSize: '0.88rem' }}>{pctB}%</span>
                          )}
                        </div>
                        {hasVoted && (
                          <div style={{ marginTop: '0.45rem', height: 6, background: '#E2E8F0', borderRadius: 99, overflow: 'hidden' }}>
                            <div style={{ width: `${pctB}%`, height: '100%', background: '#1DB954' }} />
                          </div>
                        )}
                      </button>
                    </div>

                    <div style={{ fontSize: '0.76rem', color: '#64748B', display: 'flex', justifyContent: 'space-between' }}>
                      <span>
                        <Vote size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        {poll.totalVotes} participações verificadas
                      </span>
                      <span>{hasVoted ? '🔒 Voto único registrado neste dispositivo' : 'Clique em A ou B para ver o resultado parcial'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sub-bloco 2: Resumo da Semana Compacto + Compartilhar no WhatsApp */}
          <motion.aside
            id="resumo-semana"
            className="mv-weekly-card"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -4 }}
          >
            <div>
              <span style={{ display: 'inline-block', background: '#FFD600', color: '#0A224E', padding: '0.25rem 0.7rem', borderRadius: '999px', fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
                Resumo da Semana
              </span>
              <h2 style={{ fontFamily: 'var(--font-jakarta), sans-serif', fontSize: '1.3rem', fontWeight: 800, margin: '0 0 0.25rem', lineHeight: 1.2 }}>
                {weeklySummary.headline}
              </h2>
              <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.8)' }}>
                {weeklySummary.weekLabel}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              {(weeklySummary.stats || []).map((st, idx) => (
                <div key={idx} style={{ background: 'rgba(255,255,255,0.12)', borderRadius: '12px', padding: '0.65rem 0.5rem', textAlign: 'center' }}>
                  <div style={{ fontFamily: 'var(--font-jakarta), sans-serif', fontWeight: 800, fontSize: '1.05rem', color: '#FFD600' }}>
                    {st.value}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.88)', lineHeight: 1.25, marginTop: 2 }}>
                    {st.label}
                  </div>
                </div>
              ))}
            </div>

            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.84rem', lineHeight: 1.45, color: 'rgba(255,255,255,0.94)' }}>
              {(weeklySummary.highlights || []).map((item, idx) => (
                <li key={idx} style={{ background: 'rgba(10,34,78,0.35)', padding: '0.65rem 0.8rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.12)' }}>
                  {item}
                </li>
              ))}
            </ul>

            <a
              href={
                whatsappUrl ||
                `https://wa.me/?text=${encodeURIComponent(
                  `📊 Resumo da Semana — André Kubitschek (DF)\n${weeklySummary.highlights.join('\n')}`
                )}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="mv-wa-btn"
            >
              <Share2 size={17} />
              <span>Compartilhar no WhatsApp</span>
            </a>
          </motion.aside>
        </div>

        {/* SUB-BLOCO 3: EMENDAS NO MAPA DO DF (FOCO ANDRÉ KUBITSCHEK + BOTÃO TODAS DA CLDF) */}
        <section id="emendas-df" className="mv-section">
          <div className="mv-section-head">
            <div>
              <span className="mv-kicker">
                {amendmentScope === 'AK'
                  ? 'Foco Exclusivo: Emendas do André Kubitschek'
                  : 'Execução Orçamentária Aberta — Todas as Emendas da CLDF'}
              </span>
              <h2 className="mv-h2">
                {amendmentScope === 'AK'
                  ? 'Emendas do André Kubitschek no DF (35 RAs)'
                  : 'Todas as Emendas da CLDF no Distrito Federal (35 RAs)'}
              </h2>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.55rem', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setAmendmentScope('AK')}
                style={{
                  background: amendmentScope === 'AK' ? '#0052CC' : '#F1F5F9',
                  color: amendmentScope === 'AK' ? '#FFFFFF' : '#0A224E',
                  border: amendmentScope === 'AK' ? '1.5px solid #0052CC' : '1.5px solid #CBD5E1',
                  borderRadius: '999px',
                  padding: '0.48rem 0.95rem',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                ★ Emendas do André Kubitschek ({akCount})
              </button>

              <button
                type="button"
                onClick={() => setAmendmentScope('ALL')}
                style={{
                  background: amendmentScope === 'ALL' ? '#0A224E' : '#FFFFFF',
                  color: amendmentScope === 'ALL' ? '#FFD600' : '#0A224E',
                  border: '1.5px solid #0A224E',
                  borderRadius: '999px',
                  padding: '0.48rem 0.95rem',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                Ver todas as emendas da CLDF ({amendments.length})
              </button>

              <a
                href={cmsMedia.cldfPortalUrl || 'https://www.cl.df.gov.br/web/portal-transparencia'}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#0052CC',
                  textDecoration: 'none',
                  padding: '0.45rem 0.7rem'
                }}
              >
                Portal CLDF <ExternalLink size={13} />
              </a>
            </div>
          </div>

          {/* Filtro rápido pelas 5 etapas da emenda */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.65rem', marginBottom: '1.1rem', padding: '0.7rem 0.95rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '14px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#475569', marginRight: 4 }}>Etapa:</span>
              <button
                type="button"
                onClick={() => setStageFilter('ALL')}
                style={{
                  border: 'none',
                  borderRadius: '999px',
                  padding: '0.3rem 0.7rem',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  background: stageFilter === 'ALL' ? '#0052CC' : '#E2E8F0',
                  color: stageFilter === 'ALL' ? '#FFFFFF' : '#334155'
                }}
              >
                Todas ({scopedAmendments.length})
              </button>
              {FIVE_STAGES.map((st) => {
                const count = scopedAmendments.filter((a) => a.status === st.key).length;
                const active = stageFilter === st.key;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setStageFilter(active ? 'ALL' : st.key)}
                    style={{
                      border: 'none',
                      borderRadius: '999px',
                      padding: '0.3rem 0.7rem',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      background: active ? '#0A224E' : '#FFFFFF',
                      color: active ? '#FFD600' : '#334155',
                      boxShadow: active ? 'none' : 'inset 0 0 0 1px #CBD5E1'
                    }}
                  >
                    {st.label} ({count})
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0A224E' }}>
              Filtro: <span style={{ color: '#0052CC' }}>{selectedRA === 'Todas' ? 'Todo o DF' : selectedRA}</span> •{' '}
              <span style={{ color: '#15803D' }}>
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(totalScopeAmount)}
              </span>
            </div>
          </div>

          <div className="mv-map-layout">
            {/* Mapa 3D Interativo do Distrito Federal (35 RAs clicáveis) */}
            <DFMapaLudico
              selectedRA={selectedRA}
              onSelectRA={(raName) => setSelectedRA(raName)}
              amendments={scopedAmendments}
            />

            {/* Seletor Completo das 35 RAs do DF */}
            <div className="mv-ra-selector">
              <input
                type="text"
                className="mv-input"
                placeholder="Buscar entre as 35 RAs (ex: Ceilândia, Gama, Sobradinho...)"
                value={raSearch}
                onChange={(e) => setRaSearch(e.target.value)}
              />
              <div className="mv-ra-pills">
                <button
                  type="button"
                  className={`mv-ra-btn ${selectedRA === 'Todas' ? 'active' : ''}`}
                  onClick={() => setSelectedRA('Todas')}
                >
                  Todas as 35 RAs
                </button>
                {filteredRAs.map((ra) => (
                  <button
                    key={ra.id}
                    type="button"
                    className={`mv-ra-btn ${selectedRA === ra.name ? 'active' : ''}`}
                    onClick={() => setSelectedRA(ra.name)}
                  >
                    {ra.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredAmendments.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', background: '#F8FAFC', borderRadius: '18px', border: '1px dashed #CBD5E1' }}>
              <p style={{ margin: '0 0 0.85rem', fontWeight: 600, color: '#0A224E' }}>
                Ainda não há emenda individual específica cadastrada neste lote para <strong>{selectedRA}</strong> (a RA é atendida pelas ações estruturantes distritais).
              </p>
              <button
                type="button"
                onClick={() => {
                  setDemRa(selectedRA);
                  setIsNewDemandOpen(true);
                }}
                style={{ background: '#0052CC', color: '#FFF', border: 'none', borderRadius: '999px', padding: '0.6rem 1.2rem', fontWeight: 700, cursor: 'pointer' }}
              >
                Indicar prioridade de emenda para {selectedRA}
              </button>
            </div>
          ) : (
            <div className="mv-amendments-grid">
              {filteredAmendments.map((amd, amdIdx) => {
                const currentIdx = getStageIndex(amd.status);
                return (
                  <motion.article
                    key={amd.id}
                    className="mv-amd-card"
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.42, delay: Math.min(amdIdx, 6) * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    whileHover={{ y: -4 }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.76rem', fontWeight: 800, color: '#0052CC', background: 'rgba(0,82,204,0.08)', padding: '0.25rem 0.65rem', borderRadius: '999px' }}>
                          <MapPin size={13} /> {amd.ra} • {amd.code}
                        </span>
                        <span
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 800,
                            padding: '0.22rem 0.58rem',
                            borderRadius: '999px',
                            background: (amd.scope || 'AK') === 'AK' ? '#0A224E' : '#F1F5F9',
                            color: (amd.scope || 'AK') === 'AK' ? '#FFD600' : '#475569'
                          }}
                        >
                          {(amd.scope || 'AK') === 'AK' ? '★ André Kubitschek' : amd.author || 'CLDF'}
                        </span>
                        {amd.isDemo && (
                          <span style={{ fontSize: '0.67rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '999px', background: '#FEF3C7', color: '#92400E' }}>
                            Modelo demonstrativo
                          </span>
                        )}
                      </div>
                      <span style={{ fontFamily: 'var(--font-jakarta), sans-serif', fontWeight: 800, fontSize: '1.08rem', color: '#0A224E' }}>
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amd.amount)}
                      </span>
                    </div>

                    <h3 style={{ fontFamily: 'var(--font-jakarta), sans-serif', fontSize: '1.02rem', fontWeight: 700, color: '#0A224E', margin: 0 }}>
                      {amd.title}
                    </h3>
                    <p style={{ fontSize: '0.84rem', color: '#475569', margin: 0, lineHeight: 1.45 }}>
                      {amd.description}
                    </p>

                    <div style={{ fontSize: '0.78rem', color: '#64748B' }}>
                      <strong>Órgão Executor:</strong> {amd.agency}
                    </div>

                    {/* Stepper de 5 etapas */}
                    <div className="mv-stepper" aria-label="Progresso da emenda em 5 etapas">
                      {FIVE_STAGES.map((st, idx) => {
                        const isDone = idx < currentIdx || amd.status === 'PAID';
                        const isCurrent = idx === currentIdx && amd.status !== 'PAID';
                        return (
                          <div key={st.key} className="mv-step-item">
                            <div className={`mv-step-bar ${isDone ? 'done' : isCurrent ? 'current' : ''}`} />
                            <span className="mv-step-label" style={{ color: isDone ? '#15803D' : isCurrent ? '#0052CC' : '#94A3B8' }}>
                              {st.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {amd.isStalled && (
                      <div className="mv-stalled-alert">
                        <AlertTriangle size={16} color="#CA8A04" style={{ flexShrink: 0 }} />
                        <span>Em cobrança pelo gabinete: {amd.stalledLabel}</span>
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.35rem', borderTop: '1px solid #F1F5F9', fontSize: '0.76rem' }}>
                      <span style={{ color: '#64748B' }}>Fonte: Portal da Transparência DF / SIAFI</span>
                      <a
                        href={amd.sourceUrl || 'https://www.transparencia.df.gov.br'}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#0052CC', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                      >
                        Verificar fonte <ExternalLink size={12} />
                      </a>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </section>

        {/* SUB-BLOCO 2: PROJETOS NA CLDF EM TEMPO REAL + ENTENDER EM 30s (IA) */}
        <section id="projetos-cldf" className="mv-section">
          <div className="mv-section-head">
            <div>
              <span className="mv-kicker">Produção Legislativa Aberta</span>
              <h2 className="mv-h2">Projetos na CLDF em Tempo Real</h2>
            </div>
            <span style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: 600 }}>
              Sincronizado com dados.cl.df.gov.br (PLE)
            </span>
          </div>

          <div className="mv-props-grid">
            {propositions.map((prop, propIdx) => {
              const badge = getStatusBadgeStyle(prop.statusKey);
              const summaryText = explainedMap[prop.id];
              const isGenerating = explainingId === prop.id;
              return (
                <motion.article
                  key={prop.id}
                  className="mv-prop-card"
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.42, delay: Math.min(propIdx, 6) * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -4 }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.84rem', color: '#0A224E', background: '#F1F5F9', padding: '0.25rem 0.65rem', borderRadius: '8px' }}>
                        {prop.code}
                      </span>
                      <span style={{ background: badge.bg, color: badge.color, padding: '0.28rem 0.75rem', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 700 }}>
                        {badge.dot} {prop.statusLabel}
                      </span>
                    </div>

                    <h3 style={{ fontFamily: 'var(--font-jakarta), sans-serif', fontSize: '1.02rem', fontWeight: 700, color: '#0A224E', margin: 0 }}>
                      {prop.title}
                    </h3>

                    <p style={{ fontSize: '0.84rem', color: '#475569', margin: 0, lineHeight: 1.5 }}>
                      {prop.ementa}
                    </p>

                    <div style={{ fontSize: '0.76rem', color: '#64748B' }}>
                      <strong>Comissão:</strong> {prop.commission}
                    </div>

                    {summaryText && (
                      <div style={{ background: '#F0F6FF', border: '1px solid #BFDBFE', borderRadius: '14px', padding: '0.85rem 1rem', fontSize: '0.85rem', color: '#0A224E', lineHeight: 1.5 }}>
                        <strong style={{ color: '#0052CC', display: 'block', marginBottom: '0.25rem', fontSize: '0.76rem' }}>
                          ✨ Resumo Cidadão em 30 Segundos (IA Gemini):
                        </strong>
                        {summaryText}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.5rem', borderTop: '1px solid #F1F5F9' }}>
                    <button
                      type="button"
                      className="mv-btn-ia30"
                      onClick={() => handleExplain30s(prop.id)}
                      disabled={isGenerating}
                    >
                      {isGenerating ? <Loader2 size={14} /> : <Sparkles size={14} />}
                      <span>{summaryText ? 'Ocultar explicação IA' : 'Entender em 30 segundos (IA)'}</span>
                    </button>

                    <a
                      href={prop.cldfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}
                    >
                      Ficha no PLE/CLDF <ExternalLink size={12} />
                    </a>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>
      </main>

      <PortalFooter />

      <NewDemandModal
        isOpen={isNewDemandOpen}
        onClose={() => setIsNewDemandOpen(false)}
        defaultRA={selectedRA !== 'Todas' ? selectedRA : 'Ceilândia'}
      />
      <TrackProtocolModal
        isOpen={isTrackOpen}
        onClose={() => setIsTrackOpen(false)}
      />
    </div>
  );
}
