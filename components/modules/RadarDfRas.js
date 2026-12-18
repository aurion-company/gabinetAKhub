'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Flame,
  Newspaper,
  PlayCircle,
  RefreshCw,
  Search,
  Sparkles,
  Video
} from 'lucide-react';

const TOPICS = [
  'ALL',
  'Política / CLDF',
  'Saúde',
  'Educação',
  'Mobilidade & Obras',
  'Segurança',
  'Emprego & Renda',
  'Cidades & DF'
];

export default function RadarDfRas() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('news'); // 'news' | 'videos'
  const [raFilter, setRaFilter] = useState('ALL');
  const [topicFilter, setTopicFilter] = useState('ALL');
  const [query, setQuery] = useState('');

  const loadRadar = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await fetch(`/api/df-radar${force ? '?refresh=1' : ''}`, { cache: 'no-store' });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setData(json);
      }
    } catch {} finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadRadar(false);
  }, [loadRadar]);

  const raOptions = useMemo(() => {
    const list = data?.raPriorities || [];
    return list;
  }, [data]);

  const filteredNews = useMemo(() => {
    return (data?.news || []).filter((item) => {
      const matchRa = raFilter === 'ALL' || item.ra === raFilter;
      const matchTopic = topicFilter === 'ALL' || item.topic === topicFilter;
      const matchQ =
        !query.trim() ||
        `${item.title} ${item.summary} ${item.sourceName} ${item.ra}`
          .toLowerCase()
          .includes(query.toLowerCase());
      return matchRa && matchTopic && matchQ;
    });
  }, [data, raFilter, topicFilter, query]);

  const filteredVideos = useMemo(() => {
    return (data?.videos || []).filter((item) => {
      const matchRa = raFilter === 'ALL' || item.ra === raFilter;
      const matchTopic = topicFilter === 'ALL' || item.topic === topicFilter;
      const matchQ =
        !query.trim() ||
        `${item.title} ${item.sourceName} ${item.ra}`
          .toLowerCase()
          .includes(query.toLowerCase());
      return matchRa && matchTopic && matchQ;
    });
  }, [data, raFilter, topicFilter, query]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header Clean */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '26px',
          padding: '20px 24px',
          boxShadow: '0 10px 28px rgba(10, 34, 78, 0.05)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '14px'
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.55rem', fontWeight: 800, color: '#0A224E', letterSpacing: '-0.02em' }}>
            Radar DF &amp; RAs — Manhã &amp; Vídeos 24h
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.83rem', color: '#475569' }}>
            Notícias matinais dos portais do DF/hiperlocais e vídeos que mais viralizaram nas últimas 24h, ordenados pelas RAs prioritárias.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', padding: '4px', borderRadius: '999px', background: '#EFF6FF', border: '1px solid rgba(0, 82, 204, 0.14)' }}>
            <button
              type="button"
              onClick={() => setTab('news')}
              style={{
                border: 'none',
                borderRadius: '999px',
                padding: '8px 16px',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: tab === 'news' ? '#0A224E' : 'transparent',
                color: tab === 'news' ? '#FFFFFF' : '#475569'
              }}
            >
              <Newspaper size={14} /> Notícias da Manhã ({filteredNews.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('videos')}
              style={{
                border: 'none',
                borderRadius: '999px',
                padding: '8px 16px',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: tab === 'videos' ? '#0052CC' : 'transparent',
                color: tab === 'videos' ? '#FFFFFF' : '#475569'
              }}
            >
              <Video size={14} /> Vídeos 24h ({filteredVideos.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => loadRadar(true)}
            disabled={refreshing}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: '1px solid #CBD5E1',
              background: '#FFFFFF',
              color: '#0A224E',
              borderRadius: '999px',
              padding: '8px 14px',
              fontSize: '0.79rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} /> {refreshing ? 'Coletando...' : 'Atualizar'}
          </button>
        </div>
      </div>

      {/* Resumo em 3 Linhas */}
      {data?.morningSummary3Lines?.length > 0 && (
        <div
          style={{
            background: 'linear-gradient(135deg, #0A224E 0%, #10326E 100%)',
            borderRadius: '22px',
            padding: '16px 20px',
            color: '#FFFFFF'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.84rem', fontWeight: 800, marginBottom: '8px', color: '#FFD600' }}>
            <Sparkles size={15} /> Resumo Matinal em 3 Linhas
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '10px' }}>
            {data.morningSummary3Lines.map((line, i) => (
              <div key={i} style={{ fontSize: '0.8rem', lineHeight: 1.45, background: 'rgba(255,255,255,0.08)', padding: '9px 12px', borderRadius: '12px' }}>
                {line}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtros por RA, Tema e Busca */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '20px',
          padding: '14px 16px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          alignItems: 'center'
        }}
      >
        <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
          <Search size={16} color="#64748B" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar notícia, vídeo, portal ou bairro do DF..."
            style={{
              width: '100%',
              padding: '9px 12px 9px 36px',
              borderRadius: '12px',
              border: '1px solid #CBD5E1',
              fontSize: '0.83rem',
              color: '#0A224E',
              background: '#FFFFFF'
            }}
          />
        </div>

        <select
          value={raFilter}
          onChange={(e) => setRaFilter(e.target.value)}
          style={{ padding: '9px 12px', borderRadius: '12px', border: '1px solid #CBD5E1', fontSize: '0.82rem', fontWeight: 700, color: '#0A224E', background: '#FFFFFF' }}
        >
          <option value="ALL">Todas as RAs (Tier 1 &amp; 2 no topo)</option>
          {raOptions.map((r) => (
            <option key={r.id} value={r.raName}>
              {r.tier === 1 ? '★ ' : r.tier === 2 ? '◆ ' : ''}{r.raName} ({r.historicalVotes.toLocaleString('pt-BR')} votos)
            </option>
          ))}
          <option value="Distrito Federal">Distrito Federal (Geral)</option>
        </select>

        <select
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          style={{ padding: '9px 12px', borderRadius: '12px', border: '1px solid #CBD5E1', fontSize: '0.82rem', fontWeight: 700, color: '#0A224E', background: '#FFFFFF' }}
        >
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {t === 'ALL' ? 'Todos os Temas' : t}
            </option>
          ))}
        </select>
      </div>

      {/* LISTA DE NOTÍCIAS OU VÍDEOS */}
      {loading ? (
        <div style={{ padding: '40px', textAlign: 'center', color: '#64748B', background: '#FFFFFF', borderRadius: '20px', border: '1px solid #E2E8F0' }}>
          Carregando notícias matinais e vídeos em alta do DF...
        </div>
      ) : tab === 'news' ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '14px' }}>
          {filteredNews.map((item) => (
            <a
              key={item.id}
              className="ak-crm-glass-card"
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                textDecoration: 'none',
                background: '#FFFFFF',
                border: item.raTier === 1 ? '1.5px solid #EAB308' : '1px solid #E2E8F0',
                borderRadius: '20px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px',
                boxShadow: '0 8px 22px rgba(10, 34, 78, 0.04)'
              }}
            >
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: '999px',
                      background: item.raTier === 1 ? '#FFD600' : item.raTier === 2 ? '#DBEAFE' : '#F1F5F9',
                      color: item.raTier === 1 ? '#0A224E' : item.raTier === 2 ? '#1E3A8A' : '#334155'
                    }}
                  >
                    {item.ra}{item.raTier === 1 ? ' • Base Prioritária' : ''}
                  </span>
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '3px 8px', borderRadius: '999px', background: '#EFF6FF', color: '#0052CC' }}>
                    {item.topic}
                  </span>
                  {item.mentionsAk && (
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '3px 8px', borderRadius: '999px', background: '#FEF2F2', color: '#DC2626' }}>
                      Menção AK
                    </span>
                  )}
                </div>
                <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: '#0A224E', lineHeight: 1.35 }}>
                  {item.title}
                </h3>
                {item.summary && (
                  <p style={{ margin: '6px 0 0', fontSize: '0.78rem', color: '#475569', lineHeight: 1.45 }}>
                    {item.summary}
                  </p>
                )}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#64748B', paddingTop: '8px', borderTop: '1px solid #F1F5F9' }}>
                <strong style={{ color: '#0A224E' }}>{item.sourceName}</strong>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#0052CC', fontWeight: 700 }}>
                  Ler matéria <ExternalLink size={12} />
                </span>
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '14px' }}>
          {filteredVideos.map((vid) => (
            <a
              key={vid.id}
              className="ak-crm-glass-card"
              href={vid.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                textDecoration: 'none',
                background: '#FFFFFF',
                border: vid.raTier === 1 ? '1.5px solid #EAB308' : '1px solid #E2E8F0',
                borderRadius: '20px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '12px',
                boxShadow: '0 8px 22px rgba(10, 34, 78, 0.04)'
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span
                    style={{
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      padding: '3px 8px',
                      borderRadius: '999px',
                      background: vid.raTier === 1 ? '#FFD600' : '#DBEAFE',
                      color: '#0A224E'
                    }}
                  >
                    {vid.ra} {vid.raTier === 1 ? '• Tier 1' : ''}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', fontWeight: 800, color: '#DC2626' }}>
                    <Flame size={13} /> Score {vid.engagementScore}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <div style={{ width: '40px', height: '40px', minWidth: '40px', borderRadius: '12px', background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <PlayCircle size={22} color="#0052CC" />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0A224E', lineHeight: 1.35 }}>
                      {vid.title}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '4px' }}>
                      {vid.platform} • {vid.topic} • {vid.sourceName}
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: '0.74rem', fontWeight: 700, color: '#0052CC' }}>
                Abrir vídeo ↗
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
