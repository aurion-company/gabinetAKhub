'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ExternalLink,
  Newspaper,
  PlayCircle,
  RefreshCw,
  X,
  Clock,
  MapPin
} from 'lucide-react';

function NewsThumbnail({ src, title, mediaType, raName }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <div style={{ position: 'relative', width: '100%', height: 148, overflow: 'hidden', background: '#0A224E' }}>
        <img
          src={src}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            transition: 'transform 0.35s ease'
          }}
        />
        {mediaType === 'VIDEO' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(10, 34, 78, 0.32)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <PlayCircle size={40} color="#FFD600" />
          </div>
        )}
      </div>
    );
  }

  // Fallback elegante na paleta Apple Glass AK
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: 148,
        background:
          mediaType === 'VIDEO'
            ? 'linear-gradient(135deg, #0A224E 0%, #0052CC 65%, #2B7DE9 100%)'
            : 'linear-gradient(135deg, #EFF6FF 0%, #DBEAFE 55%, #FFFFFF 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        padding: '16px',
        textAlign: 'center',
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          position: 'absolute',
          top: -28,
          right: -28,
          width: 110,
          height: 110,
          borderRadius: '50%',
          background: mediaType === 'VIDEO' ? 'rgba(255, 214, 0, 0.16)' : 'rgba(0, 82, 204, 0.08)'
        }}
      />
      {mediaType === 'VIDEO' ? (
        <PlayCircle size={36} color="#FFD600" />
      ) : (
        <Newspaper size={30} color="#0052CC" />
      )}
      <span
        style={{
          fontSize: '0.7rem',
          fontWeight: 800,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
          color: mediaType === 'VIDEO' ? '#FFD600' : '#0A224E',
          opacity: 0.9
        }}
      >
        {raName} • {mediaType === 'VIDEO' ? 'Vídeo DF' : 'Cobertura DF'}
      </span>
    </div>
  );
}

export default function RaLiveNewsModal({ ra, onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fetchedAt, setFetchedAt] = useState(null);
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'NEWS' | 'VIDEO'

  const fetchLive = useCallback(
    async (silent = false) => {
      if (!ra?.name) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetch(`/api/df-radar/ra-live?ra=${encodeURIComponent(ra.name)}`, {
          cache: 'no-store'
        });
        const json = res.ok ? await res.json().catch(() => null) : null;
        if (json?.success) {
          setItems(Array.isArray(json.items) ? json.items : []);
          setFetchedAt(json.fetchedAt || new Date().toISOString());
        }
      } catch {
        // mantém lista atual em caso de oscilação
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [ra?.name]
  );

  // Busca imediata + atualização automática em tempo real a cada 45s
  useEffect(() => {
    if (!ra?.name) return;
    setFilterType('ALL');
    fetchLive(false);
    const interval = setInterval(() => fetchLive(true), 45000);
    return () => clearInterval(interval);
  }, [ra?.name, fetchLive]);

  // Fechar com ESC
  useEffect(() => {
    if (!ra) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ra, onClose]);

  const filteredItems = useMemo(() => {
    if (filterType === 'ALL') return items;
    return items.filter((it) => it.mediaType === filterType);
  }, [items, filterType]);

  return (
    <AnimatePresence>
      {ra && (
        <motion.div
          key="ra-live-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1200,
            background: 'rgba(10, 34, 78, 0.42)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
        >
          <motion.div
            key={`ra-live-modal-${ra.id}`}
            initial={{ opacity: 0, scale: 0.94, y: 26, rotateX: 4 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotateX: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 18 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '920px',
              maxHeight: '86vh',
              background: 'rgba(255, 255, 255, 0.95)',
              backdropFilter: 'blur(28px)',
              WebkitBackdropFilter: 'blur(28px)',
              border: '1px solid rgba(255, 255, 255, 0.95)',
              borderRadius: '30px',
              boxShadow: '0 30px 80px rgba(10, 34, 78, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* CABEÇALHO MOTION GRAPHIC */}
            <div
              style={{
                background: 'linear-gradient(135deg, #0A224E 0%, #0052CC 100%)',
                padding: '22px 26px',
                color: '#FFFFFF',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '14px',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              <motion.div
                animate={{ x: [0, 14, 0], opacity: [0.16, 0.28, 0.16] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                style={{
                  position: 'absolute',
                  top: -40,
                  right: 60,
                  width: 180,
                  height: 180,
                  borderRadius: '50%',
                  background: '#FFD600',
                  filter: 'blur(42px)',
                  pointerEvents: 'none'
                }}
              />

              <div style={{ position: 'relative', zIndex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 10px',
                      borderRadius: '999px',
                      background: 'rgba(255, 214, 0, 0.18)',
                      border: '1px solid rgba(255, 214, 0, 0.45)',
                      color: '#FFD600',
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      letterSpacing: '0.05em'
                    }}
                  >
                    <motion.span
                      animate={{ opacity: [1, 0.25, 1] }}
                      transition={{ duration: 1.4, repeat: Infinity }}
                      style={{ width: 7, height: 7, borderRadius: '50%', background: '#FFD600' }}
                    />
                    ● AO VIVO • TEMPO REAL
                  </span>

                  {fetchedAt && (
                    <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>
                      Atualizado às {new Date(fetchedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  )}
                </div>

                <h2
                  style={{
                    margin: '8px 0 0',
                    fontSize: '1.55rem',
                    fontWeight: 800,
                    letterSpacing: '-0.025em',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <MapPin size={20} color="#FFD600" />
                  {ra.name}
                </h2>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', position: 'relative', zIndex: 1 }}>
                <button
                  type="button"
                  onClick={() => fetchLive(true)}
                  disabled={refreshing}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    border: '1px solid rgba(255,255,255,0.22)',
                    background: 'rgba(255,255,255,0.12)',
                    color: '#FFFFFF',
                    borderRadius: '999px',
                    padding: '8px 13px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <RefreshCw size={13} />
                  {refreshing ? 'Atualizando...' : 'Atualizar'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar janela"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    border: '1px solid rgba(255,255,255,0.24)',
                    background: 'rgba(255,255,255,0.14)',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* BARRA DE FILTRO RÁPIDO */}
            <div
              style={{
                padding: '12px 24px',
                borderBottom: '1px solid rgba(10, 34, 78, 0.07)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                flexWrap: 'wrap',
                background: '#F8FAFC'
              }}
            >
              <div style={{ display: 'inline-flex', gap: '6px' }}>
                {[
                  { id: 'ALL', label: `Tudo (${items.length})` },
                  { id: 'NEWS', label: `Notícias (${items.filter((i) => i.mediaType === 'NEWS').length})` },
                  { id: 'VIDEO', label: `Vídeos (${items.filter((i) => i.mediaType === 'VIDEO').length})` }
                ].map((tab) => {
                  const active = filterType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterType(tab.id)}
                      style={{
                        border: 'none',
                        borderRadius: '999px',
                        padding: '6px 13px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: active ? '#0A224E' : '#FFFFFF',
                        color: active ? '#FFFFFF' : '#475569',
                        boxShadow: active ? '0 4px 12px rgba(10, 34, 78, 0.16)' : 'inset 0 0 0 1px #E2E8F0'
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 600 }}>
                Portais do DF &amp; cobertura hiperlocal
              </span>
            </div>

            {/* FEED DE CARDS COM THUMBNAIL HD */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
              {loading ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '16px' }}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      style={{
                        height: 245,
                        borderRadius: '20px',
                        background: 'linear-gradient(90deg, #F1F5F9 25%, #E2E8F0 50%, #F1F5F9 75%)',
                        opacity: 0.7
                      }}
                    />
                  ))}
                </div>
              ) : filteredItems.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '44px 16px', color: '#64748B', fontSize: '0.88rem' }}>
                  Nenhuma matéria ou vídeo recente encontrado para <strong>{ra.name}</strong> neste momento.
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))', gap: '16px' }}>
                  {filteredItems.map((item, idx) => (
                    <motion.a
                      key={item.id || idx}
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.35) }}
                      whileHover={{ y: -4, boxShadow: '0 16px 32px rgba(10, 34, 78, 0.12)' }}
                      style={{
                        textDecoration: 'none',
                        borderRadius: '20px',
                        overflow: 'hidden',
                        background: '#FFFFFF',
                        border: '1px solid rgba(10, 34, 78, 0.08)',
                        boxShadow: '0 6px 18px rgba(10, 34, 78, 0.045)',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'space-between'
                      }}
                    >
                      <NewsThumbnail
                        src={item.thumbnailUrl}
                        title={item.title}
                        mediaType={item.mediaType}
                        raName={ra.name}
                      />

                      <div style={{ padding: '14px 15px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, justifyContent: 'space-between' }}>
                        <div
                          style={{
                            fontSize: '0.84rem',
                            fontWeight: 700,
                            color: '#0A224E',
                            lineHeight: 1.4,
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                          }}
                        >
                          {item.title}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '6px', borderTop: '1px solid #F1F5F9' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                            <span
                              style={{
                                fontSize: '0.72rem',
                                fontWeight: 800,
                                color: '#0052CC',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis'
                              }}
                            >
                              {item.sourceName}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.68rem', color: '#64748B', fontWeight: 600 }}>
                              <Clock size={11} />
                              {item.relativeTime}
                            </span>
                          </div>

                          <span
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: '50%',
                              background: '#EFF6FF',
                              color: '#0052CC',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}
                          >
                            <ExternalLink size={13} />
                          </span>
                        </div>
                      </div>
                    </motion.a>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
