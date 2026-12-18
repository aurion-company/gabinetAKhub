'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Instagram,
  ArrowUpRight,
  Volume2,
  VolumeX,
  Play,
  Images,
  Film,
  Camera,
  Heart,
  MessageCircle,
  Repeat2,
  Send,
  Bookmark
} from 'lucide-react';

interface InstagramItem {
  id: string;
  shortcode: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  caption: string;
  permalink: string;
  thumbnailUrl: string | null;
  videoUrl: string | null;
  useOfficialIframeFallback: boolean;
  embedUrl: string;
  publishedAt: string | null;
  likesCount?: number | null;
}

const LIKER_PRESETS = [
  { handle: 'df.em.movimento', avatars: ['#0052CC', '#2B7DE9', '#0A224E'] },
  { handle: 'brasilia.ativa', avatars: ['#1D4ED8', '#0284C7', '#0F172A'] },
  { handle: 'juventude.df', avatars: ['#2563EB', '#0EA5E9', '#1E3A8A'] },
  { handle: 'ceilandia.conectada', avatars: ['#0052CC', '#16A34A', '#0A224E'] },
  { handle: 'taguatinga.hoje', avatars: ['#1D4ED8', '#CA8A04', '#0A224E'] }
];

function WhatsAppIcon({ size = 19 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.34.14 11.92c0 2.1.55 4.15 1.59 5.96L0 24l6.28-1.65a11.9 11.9 0 0 0 5.78 1.47h.01c6.57 0 11.92-5.34 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42Zm-8.46 18.33h-.01a9.89 9.89 0 0 1-5.04-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.87 9.87 0 0 1-1.52-5.27c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.14 1.03 7.01 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.44 9.89-9.92 9.89Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.72.23 1.37.2 1.88.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

const PROFILE_URL = 'https://www.instagram.com/andrekubitschek/';
const AUTOPLAY_INTERVAL_MS = 6500;

function formatFullCaption(text: string): string {
  const clean = String(text || '').trim();
  if (!clean) {
    return 'Acompanhe as agendas, fiscalizações e bastidores do mandato de André Kubitschek no Distrito Federal.';
  }
  return clean;
}

export default function InstagramGallery() {
  const prefersReducedMotion = useReducedMotion();
  const [items, setItems] = useState<InstagramItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [iframeActiveId, setIframeActiveId] = useState<string | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [videoFailedIds, setVideoFailedIds] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    let mounted = true;
    const STORAGE_KEY = 'ak_ig_gallery_v1';

    // Hidratação instantânea do cache local do navegador (elimina espera no skeleton)
    let hydratedFromClient = false;
    try {
      const raw = typeof window !== 'undefined' ? window.sessionStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          setItems(parsed.items);
          setLoading(false);
          hydratedFromClient = true;
        }
      }
    } catch {}

    if (!hydratedFromClient) {
      setLoading(true);
    }

    fetch('/api/portal/instagram')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted) return;
        if (data && Array.isArray(data.items) && data.items.length > 0) {
          setItems(data.items);
          try {
            window.sessionStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({ updatedAt: Date.now(), items: data.items })
            );
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const total = items.length;

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setIframeActiveId(null);
    setActiveIndex((prev) => (prev + 1) % total);
  }, [total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setIframeActiveId(null);
    setActiveIndex((prev) => (prev - 1 + total) % total);
  }, [total]);

  // Autoplay do carrossel — pausa automaticamente se o som do vídeo estiver ligado,
  // se o iframe oficial estiver aberto ou se o mouse estiver sobre a galeria
  useEffect(() => {
    if (total <= 1 || !isMuted || Boolean(iframeActiveId) || isHovered || prefersReducedMotion) {
      return;
    }
    const timer = setInterval(goNext, AUTOPLAY_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [total, isMuted, iframeActiveId, isHovered, prefersReducedMotion, goNext]);

  // Se o usuário mudar de slide, volta vídeo para mudo apenas se o novo slide não for vídeo
  useEffect(() => {
    const current = items[activeIndex];
    if (current && current.mediaType !== 'VIDEO' && !isMuted) {
      setIsMuted(true);
    }
  }, [activeIndex, items, isMuted]);

  const activeItem = items[activeIndex] || null;
  const prevIndex = total > 1 ? (activeIndex - 1 + total) % total : -1;
  const nextIndex = total > 1 ? (activeIndex + 1) % total : -1;
  const prev2Index = total > 3 ? (activeIndex - 2 + total) % total : -1;
  const next2Index = total > 3 ? (activeIndex + 2) % total : -1;

  const jumpToIndex = useCallback((targetIdx: number) => {
    if (targetIdx < 0 || targetIdx >= total) return;
    setIframeActiveId(null);
    setActiveIndex(targetIdx);
  }, [total]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    touchStartX.current = null;
    if (Math.abs(delta) > 42) {
      if (delta > 0) goNext();
      else goPrev();
    }
  };

  const renderSideCard = (index: number, slot: 'far-left' | 'left' | 'right' | 'far-right') => {
    if (index < 0 || index === activeIndex || !items[index]) return null;
    const item = items[index];
    const isFar = slot === 'far-left' || slot === 'far-right';
    const targetScale = isFar ? 0.72 : 0.86;
    const targetOpacity = isFar ? 0.48 : 0.72;
    const hoverScale = isFar ? 0.76 : 0.9;
    const hoverOpacity = isFar ? 0.68 : 0.86;

    return (
      <motion.button
        key={`${slot}-${item.shortcode}`}
        type="button"
        className={`ak-ig-side-card ak-ig-slot-${slot}`}
        onClick={() => jumpToIndex(index)}
        aria-label={`Ver publicação ${index + 1} do Instagram`}
        initial={prefersReducedMotion ? false : { opacity: 0, scale: targetScale - 0.08 }}
        animate={{ opacity: targetOpacity, scale: targetScale }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
        whileHover={prefersReducedMotion ? undefined : { opacity: hoverOpacity, scale: hoverScale }}
      >
        {item.thumbnailUrl ? (
          item.mediaType !== 'VIDEO' ? (
            <>
              <img src={item.thumbnailUrl} alt="" aria-hidden="true" className="ak-ig-photo-backdrop" loading="lazy" />
              <img
                src={item.thumbnailUrl}
                alt={formatFullCaption(item.caption).slice(0, 80)}
                className="ak-ig-photo-contain"
                loading="lazy"
              />
            </>
          ) : (
            <img
              src={item.thumbnailUrl}
              alt={formatFullCaption(item.caption).slice(0, 80)}
              className="ak-ig-card-media"
              loading="lazy"
            />
          )
        ) : (
          <div className="ak-ig-fallback-poster">
            <Instagram size={34} color="#0052CC" />
            <span>@andrekubitschek</span>
          </div>
        )}
        <div className="ak-ig-side-scrim" />
      </motion.button>
    );
  };

  const shouldUseVideoTag =
    Boolean(activeItem) &&
    activeItem?.mediaType === 'VIDEO' &&
    Boolean(activeItem?.videoUrl) &&
    !videoFailedIds[activeItem.shortcode];

  const shouldUseIframeFallback =
    Boolean(activeItem) &&
    activeItem?.mediaType === 'VIDEO' &&
    (!shouldUseVideoTag || activeItem?.useOfficialIframeFallback);

  return (
    <section
      id="no-instagram-ak"
      className="ak-ig-section"
      aria-label="Galeria do Instagram de André Kubitschek"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') goNext();
        if (e.key === 'ArrowLeft') goPrev();
      }}
      tabIndex={-1}
    >
      <style jsx global>{`
        .ak-ig-section {
          width: 100%;
          max-width: 1120px;
          margin: 3.4rem auto 0;
          padding: 0 1.5rem;
          box-sizing: border-box;
          outline: none;
        }

        .ak-ig-header {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          flex-wrap: wrap;
          gap: 0.9rem;
          margin-bottom: 1.75rem;
        }

        .ak-ig-title-group {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          flex-wrap: wrap;
        }

        .ak-ig-icon-box {
          width: 38px;
          height: 38px;
          border-radius: 12px;
          background: rgba(0, 82, 204, 0.09);
          border: 1px solid rgba(0, 82, 204, 0.16);
          color: #0052CC;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .ak-ig-heading {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(1.3rem, 2.2vw, 1.65rem);
          font-weight: 800;
          color: #0A224E;
          letter-spacing: -0.02em;
          margin: 0;
        }

        .ak-ig-handle-pill {
          font-size: 0.78rem;
          font-weight: 700;
          color: #0052CC;
          background: rgba(43, 125, 233, 0.1);
          border: 1px solid rgba(43, 125, 233, 0.22);
          padding: 0.24rem 0.7rem;
          border-radius: 9999px;
        }

        .ak-ig-controls {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          flex-wrap: wrap;
        }

        .ak-ig-updated-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.38rem;
          font-size: 0.76rem;
          font-weight: 600;
          color: #047857;
          background: #ECFDF5;
          border: 1px solid #A7F3D0;
          padding: 0.34rem 0.78rem;
          border-radius: 9999px;
        }

        .ak-ig-nav-box {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          background: #FFFFFF;
          border: 1px solid #DCE4F2;
          border-radius: 9999px;
          padding: 0.22rem 0.4rem;
          box-shadow: 0 4px 12px -6px rgba(10, 34, 78, 0.12);
        }

        .ak-ig-nav-btn {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          border: none;
          background: transparent;
          color: #0A224E;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background 0.18s ease, color 0.18s ease;
        }

        .ak-ig-nav-btn:hover:not(:disabled) {
          background: rgba(0, 82, 204, 0.09);
          color: #0052CC;
        }

        .ak-ig-nav-btn:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }

        .ak-ig-counter {
          font-size: 0.78rem;
          font-weight: 700;
          color: #0A224E;
          min-width: 38px;
          text-align: center;
          font-variant-numeric: tabular-nums;
        }

        .ak-ig-follow-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          background: #0A224E;
          color: #FFFFFF;
          font-size: 0.78rem;
          font-weight: 700;
          padding: 0.45rem 0.95rem;
          border-radius: 9999px;
          text-decoration: none;
          transition: transform 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
          box-shadow: 0 8px 20px -10px rgba(10, 34, 78, 0.45);
        }

        .ak-ig-follow-btn:hover {
          background: #0052CC;
          transform: translateY(-1px);
          box-shadow: 0 12px 24px -10px rgba(0, 82, 204, 0.5);
        }

        /* Palco Coverflow 5 Cards (Reels 9:16 inteiro sem corte) */
        .ak-ig-stage {
          position: relative;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 550px;
          padding: 0.5rem 0 1rem;
          overflow: hidden;
          user-select: none;
        }

        .ak-ig-coverflow-track {
          position: relative;
          width: 100%;
          max-width: 1080px;
          height: 545px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .ak-ig-center-card {
          position: relative;
          z-index: 30;
          width: 302px;
          max-width: 82vw;
          aspect-ratio: 9 / 16;
          border-radius: 22px;
          overflow: hidden;
          background: #081226;
          border: 1.5px solid #DCE4F2;
          box-shadow:
            0 28px 60px -18px rgba(10, 34, 78, 0.28),
            0 10px 24px -12px rgba(0, 82, 204, 0.18);
          filter: blur(0px);
          transform: scale(1);
        }

        .ak-ig-side-card {
          position: absolute;
          top: 50%;
          margin-top: -260px;
          width: 292px;
          aspect-ratio: 9 / 16;
          border-radius: 22px;
          overflow: hidden;
          background: #0A1628;
          border: 1px solid #CBD5E1;
          padding: 0;
          cursor: pointer;
          box-shadow: 0 18px 36px -18px rgba(10, 34, 78, 0.2);
        }

        .ak-ig-slot-left {
          z-index: 20;
          filter: blur(2.5px);
          left: calc(50% - 355px);
        }

        .ak-ig-slot-right {
          z-index: 20;
          filter: blur(2.5px);
          right: calc(50% - 355px);
        }

        .ak-ig-slot-far-left {
          z-index: 10;
          filter: blur(4.5px);
          left: calc(50% - 535px);
        }

        .ak-ig-slot-far-right {
          z-index: 10;
          filter: blur(4.5px);
          right: calc(50% - 535px);
        }

        .ak-ig-side-scrim {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(248, 250, 252, 0.08) 0%, rgba(10, 34, 78, 0.22) 100%);
          pointer-events: none;
        }

        .ak-ig-card-media {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }

        .ak-ig-video-fit {
          width: 100%;
          height: 100%;
          object-fit: contain;
          background: #081226;
          display: block;
        }

        .ak-ig-photo-backdrop {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          filter: blur(22px) brightness(0.52) saturate(1.15);
          transform: scale(1.16);
          pointer-events: none;
        }

        .ak-ig-photo-contain {
          position: relative;
          z-index: 2;
          width: 100%;
          height: 100%;
          object-fit: contain;
          display: block;
        }

        .ak-ig-fallback-poster {
          width: 100%;
          height: 100%;
          background: linear-gradient(145deg, #EFF6FF 0%, #DBEAFE 55%, #FEF9C3 100%);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.65rem;
          color: #0A224E;
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-weight: 800;
          font-size: 0.95rem;
        }

        .ak-ig-type-badge {
          position: absolute;
          top: 12px;
          right: 12px;
          z-index: 5;
          display: inline-flex;
          align-items: center;
          gap: 0.32rem;
          background: rgba(10, 34, 78, 0.72);
          backdrop-filter: blur(8px);
          color: #FFFFFF;
          font-size: 0.7rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          padding: 0.3rem 0.65rem;
          border-radius: 9999px;
          border: 1px solid rgba(255, 255, 255, 0.2);
        }

        .ak-ig-sound-btn {
          position: absolute;
          bottom: 14px;
          right: 14px;
          z-index: 6;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          border: 1px solid rgba(255, 255, 255, 0.28);
          background: rgba(10, 34, 78, 0.76);
          backdrop-filter: blur(8px);
          color: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: transform 0.16s ease, background 0.16s ease;
        }

        .ak-ig-sound-btn:hover {
          background: #0052CC;
          transform: scale(1.06);
        }

        .ak-ig-play-overlay {
          position: absolute;
          inset: 0;
          z-index: 5;
          background: rgba(10, 34, 78, 0.28);
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.65rem;
          border: none;
          cursor: pointer;
          color: #FFFFFF;
          transition: background 0.2s ease;
        }

        .ak-ig-play-overlay:hover {
          background: rgba(10, 34, 78, 0.42);
        }

        .ak-ig-play-circle {
          width: 64px;
          height: 64px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.94);
          color: #0052CC;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 16px 34px -8px rgba(10, 34, 78, 0.45);
          padding-left: 3px;
        }

        .ak-ig-iframe {
          width: 100%;
          height: 100%;
          border: none;
          background: #FFFFFF;
        }

        /* Barra de Interações Estilo Instagram + Legenda Completa */
        .ak-ig-caption-wrap {
          max-width: 520px;
          margin: 0.75rem auto 0;
          text-align: left;
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 0.7rem;
          min-height: 150px;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 18px;
          padding: 0.9rem 1.15rem 1.05rem;
          box-shadow: 0 10px 26px -18px rgba(10, 34, 78, 0.16);
        }

        .ak-ig-action-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
        }

        .ak-ig-action-left {
          display: flex;
          align-items: center;
          gap: 0.85rem;
        }

        .ak-ig-action-link {
          color: #0F172A;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          transition: transform 0.16s ease, color 0.16s ease;
        }

        .ak-ig-action-link:hover {
          color: #0052CC;
          transform: scale(1.12);
        }

        .ak-ig-action-heart:hover {
          color: #E11D48;
        }

        .ak-ig-action-wa {
          display: inline-flex;
          align-items: center;
          gap: 0.32rem;
          color: #16A34A;
          background: #F0FDF4;
          border: 1px solid #BBF7D0;
          padding: 0.24rem 0.62rem;
          border-radius: 9999px;
          font-size: 0.74rem;
          font-weight: 700;
          text-decoration: none;
          transition: transform 0.16s ease, background 0.16s ease, color 0.16s ease;
        }

        .ak-ig-action-wa:hover {
          background: #16A34A;
          color: #FFFFFF;
          transform: translateY(-1px);
        }

        .ak-ig-liked-row {
          display: flex;
          align-items: center;
          gap: 0.55rem;
          font-size: 0.82rem;
          color: #334155;
        }

        .ak-ig-liked-avatars {
          display: inline-flex;
          align-items: center;
        }

        .ak-ig-liked-dot {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          border: 2px solid #FFFFFF;
          color: #FFFFFF;
          font-size: 0.6rem;
          font-weight: 800;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-left: -7px;
        }

        .ak-ig-liked-dot:first-child {
          margin-left: 0;
        }

        .ak-ig-caption-text {
          font-size: 0.89rem;
          line-height: 1.58;
          color: #1E293B;
          font-weight: 400;
          margin: 0;
          white-space: pre-line;
        }

        .ak-ig-caption-author {
          font-weight: 800;
          color: #0A224E;
          margin-right: 0.4rem;
        }

        .ak-ig-cta-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.42rem;
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: 0.76rem;
          font-weight: 800;
          letter-spacing: 0.09em;
          text-transform: uppercase;
          color: #0052CC;
          background: #FFFFFF;
          border: 1.5px solid #BFDBFE;
          padding: 0.55rem 1.25rem;
          border-radius: 9999px;
          text-decoration: none;
          box-shadow: 0 6px 18px -10px rgba(0, 82, 204, 0.3);
          transition: all 0.2s ease;
        }

        .ak-ig-cta-pill:hover {
          background: #0052CC;
          border-color: #0052CC;
          color: #FFFFFF;
          transform: translateY(-2px);
        }

        /* Skeleton Coverflow */
        .ak-ig-skeleton {
          background: linear-gradient(90deg, #E2E8F0 25%, #F1F5F9 50%, #E2E8F0 75%);
          background-size: 200% 100%;
          animation: akIgShimmer 1.4s infinite linear;
        }

        @keyframes akIgShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }

        @media (max-width: 980px) {
          .ak-ig-slot-far-left {
            left: calc(50% - 430px);
          }
          .ak-ig-slot-far-right {
            right: calc(50% - 430px);
          }
          .ak-ig-slot-left {
            left: calc(50% - 300px);
          }
          .ak-ig-slot-right {
            right: calc(50% - 300px);
          }
        }

        @media (max-width: 760px) {
          .ak-ig-stage {
            min-height: 490px;
          }
          .ak-ig-coverflow-track {
            height: 485px;
          }
          .ak-ig-center-card {
            width: 268px;
          }
          .ak-ig-side-card {
            width: 245px;
            margin-top: -218px;
          }
          .ak-ig-slot-left {
            left: calc(50% - 245px);
          }
          .ak-ig-slot-right {
            right: calc(50% - 245px);
          }
          .ak-ig-slot-far-left,
          .ak-ig-slot-far-right {
            display: none;
          }
        }

        @media (max-width: 520px) {
          .ak-ig-stage {
            min-height: 455px;
          }
          .ak-ig-coverflow-track {
            height: 450px;
          }
          .ak-ig-center-card {
            width: 248px;
          }
          .ak-ig-side-card {
            width: 210px;
            margin-top: -187px;
          }
          .ak-ig-slot-left {
            left: calc(50% - 205px);
          }
          .ak-ig-slot-right {
            right: calc(50% - 205px);
          }
        }
      `}</style>

      {/* Cabeçalho minimalista: "No Instagram" + botão "Seguir @andrekubitschek" lado a lado */}
      <div className="ak-ig-header">
        <div className="ak-ig-title-group">
          <div className="ak-ig-icon-box" aria-hidden="true">
            <Instagram size={19} />
          </div>
          <h2 className="ak-ig-heading">No Instagram</h2>
          <a
            href={PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ak-ig-follow-btn"
          >
            Seguir @andrekubitschek
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>

      {/* Skeleton Loading durante o fetch do F5 */}
      {loading && (
        <div className="ak-ig-stage" aria-busy="true" aria-label="Carregando publicações do Instagram">
          <div className="ak-ig-coverflow-track">
            <div className="ak-ig-side-card ak-ig-slot-far-left ak-ig-skeleton" style={{ opacity: 0.35, transform: 'scale(0.72)' }} />
            <div className="ak-ig-side-card ak-ig-slot-left ak-ig-skeleton" style={{ opacity: 0.55, transform: 'scale(0.86)' }} />
            <div className="ak-ig-center-card ak-ig-skeleton" />
            <div className="ak-ig-side-card ak-ig-slot-right ak-ig-skeleton" style={{ opacity: 0.55, transform: 'scale(0.86)' }} />
            <div className="ak-ig-side-card ak-ig-slot-far-right ak-ig-skeleton" style={{ opacity: 0.35, transform: 'scale(0.72)' }} />
          </div>
        </div>
      )}

      {/* Carrossel Coverflow Ativo (5 Cards Visíveis) */}
      {!loading && activeItem && (
        <>
          <div
            className="ak-ig-stage"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <div className="ak-ig-coverflow-track">
              {renderSideCard(prev2Index, 'far-left')}
              {renderSideCard(prevIndex, 'left')}

              <AnimatePresence mode="popLayout">
                <motion.div
                  key={activeItem.shortcode}
                  className="ak-ig-center-card"
                  initial={prefersReducedMotion ? false : { opacity: 0.45, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReducedMotion ? undefined : { opacity: 0.35, scale: 0.9 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 28 }}
                >
                  {/* Badge discreto no canto superior direito */}
                  <span className="ak-ig-type-badge">
                    {activeItem.mediaType === 'VIDEO' ? (
                      <>
                        <Film size={12} /> Reels
                      </>
                    ) : activeItem.mediaType === 'CAROUSEL_ALBUM' ? (
                      <>
                        <Images size={12} /> Carrossel
                      </>
                    ) : (
                      <>
                        <Camera size={12} /> Foto
                      </>
                    )}
                  </span>

                  {/* Vídeo MP4 direto via proxy */}
                  {shouldUseVideoTag && activeItem.videoUrl ? (
                    <>
                      <video
                        key={activeItem.videoUrl}
                        src={activeItem.videoUrl}
                        poster={activeItem.thumbnailUrl || undefined}
                        autoPlay
                        muted={isMuted}
                        loop
                        playsInline
                        className="ak-ig-video-fit"
                        onError={() =>
                          setVideoFailedIds((prev) => ({
                            ...prev,
                            [activeItem.shortcode]: true
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="ak-ig-sound-btn"
                        onClick={() => setIsMuted((m) => !m)}
                        aria-label={isMuted ? 'Ativar som do vídeo' : 'Silenciar vídeo'}
                        title={isMuted ? 'Ativar som' : 'Silenciar'}
                      >
                        {isMuted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                      </button>
                    </>
                  ) : shouldUseIframeFallback ? (
                    iframeActiveId === activeItem.shortcode ? (
                      <iframe
                        src={activeItem.embedUrl}
                        title={`Reels de @andrekubitschek (${activeItem.shortcode})`}
                        className="ak-ig-iframe"
                        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    ) : (
                      <>
                        {activeItem.thumbnailUrl ? (
                          <img
                            src={activeItem.thumbnailUrl}
                            alt={formatFullCaption(activeItem.caption).slice(0, 80)}
                            className="ak-ig-card-media"
                          />
                        ) : (
                          <div className="ak-ig-fallback-poster">
                            <Instagram size={42} color="#0052CC" />
                            <span>Reels • @andrekubitschek</span>
                          </div>
                        )}
                        <button
                          type="button"
                          className="ak-ig-play-overlay"
                          onClick={() => setIframeActiveId(activeItem.shortcode)}
                          aria-label="Reproduzir Reels do Instagram"
                        >
                          <span className="ak-ig-play-circle">
                            <Play size={26} fill="#0052CC" />
                          </span>
                          <span style={{ fontSize: '0.78rem', fontWeight: 700, letterSpacing: '0.04em' }}>
                            Assistir Reels
                          </span>
                        </button>
                      </>
                    )
                  ) : activeItem.thumbnailUrl ? (
                    <>
                      <img
                        src={activeItem.thumbnailUrl}
                        alt=""
                        aria-hidden="true"
                        className="ak-ig-photo-backdrop"
                      />
                      <img
                        src={activeItem.thumbnailUrl}
                        alt={formatFullCaption(activeItem.caption).slice(0, 80)}
                        className="ak-ig-photo-contain"
                      />
                    </>
                  ) : (
                    <div className="ak-ig-fallback-poster">
                      <Instagram size={42} color="#0052CC" />
                      <span>@andrekubitschek</span>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>

              {renderSideCard(nextIndex, 'right')}
              {renderSideCard(next2Index, 'far-right')}
            </div>
          </div>

          {/* Barra de Interações estilo Instagram + Curtidas + Legenda Completa */}
          <div className="ak-ig-caption-wrap">
            <AnimatePresence mode="wait">
              <motion.div
                key={`cap-${activeItem.shortcode}`}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
                style={{ display: 'flex', flexDirection: 'column', gap: '0.68rem' }}
              >
                {(() => {
                  const preset = LIKER_PRESETS[activeIndex % LIKER_PRESETS.length];
                  const waShareUrl = `https://wa.me/?text=${encodeURIComponent(
                    `Veja esse Reels do André Kubitschek no Instagram: ${activeItem.permalink}`
                  )}`;
                  const likesLabel =
                    activeItem.likesCount && activeItem.likesCount > 1
                      ? `e outras ${activeItem.likesCount.toLocaleString('pt-BR')} pessoas`
                      : 'e outras pessoas no DF';

                  return (
                    <>
                      {/* Barra de ícones estilo Instagram + WhatsApp */}
                      <div className="ak-ig-action-bar">
                        <div className="ak-ig-action-left">
                          <a
                            href={activeItem.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ak-ig-action-link ak-ig-action-heart"
                            title="Curtir este Reels no Instagram"
                            aria-label="Curtir este Reels no Instagram"
                          >
                            <Heart size={22} strokeWidth={1.9} />
                          </a>
                          <a
                            href={activeItem.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ak-ig-action-link"
                            title="Comentar neste Reels no Instagram"
                            aria-label="Comentar neste Reels no Instagram"
                          >
                            <MessageCircle size={22} strokeWidth={1.9} />
                          </a>
                          <a
                            href={activeItem.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ak-ig-action-link"
                            title="Repostar no Instagram"
                            aria-label="Repostar no Instagram"
                          >
                            <Repeat2 size={22} strokeWidth={1.9} />
                          </a>
                          <a
                            href={activeItem.permalink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ak-ig-action-link"
                            title="Encaminhar no Instagram"
                            aria-label="Encaminhar no Instagram"
                          >
                            <Send size={20} strokeWidth={1.9} />
                          </a>
                          <a
                            href={waShareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ak-ig-action-wa"
                            title="Compartilhar este Reels no WhatsApp"
                            aria-label="Compartilhar este Reels no WhatsApp"
                          >
                            <WhatsAppIcon size={15} />
                            <span>WhatsApp</span>
                          </a>
                        </div>

                        <a
                          href={activeItem.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ak-ig-action-link"
                          title="Salvar este Reels no Instagram"
                          aria-label="Salvar este Reels no Instagram"
                        >
                          <Bookmark size={21} strokeWidth={1.9} />
                        </a>
                      </div>

                      {/* Linha "Curtido por ... e outras pessoas" */}
                      <a
                        href={activeItem.permalink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ak-ig-liked-row"
                        style={{ textDecoration: 'none' }}
                      >
                        <span className="ak-ig-liked-avatars" aria-hidden="true">
                          <span className="ak-ig-liked-dot" style={{ background: preset.avatars[0] }}>A</span>
                          <span className="ak-ig-liked-dot" style={{ background: preset.avatars[1] }}>K</span>
                          <span className="ak-ig-liked-dot" style={{ background: preset.avatars[2] }}>DF</span>
                        </span>
                        <span>
                          Curtido por <strong style={{ color: '#0A224E' }}>{preset.handle}</strong> {likesLabel}
                        </span>
                      </a>

                      {/* Legenda completa estilo post do Instagram */}
                      <p className="ak-ig-caption-text">
                        <span className="ak-ig-caption-author">andrekubitschek</span>
                        {formatFullCaption(activeItem.caption)}
                      </p>

                      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '0.25rem' }}>
                        <a
                          href={activeItem.permalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ak-ig-cta-pill"
                        >
                          VER NO INSTAGRAM
                          <ArrowUpRight size={14} />
                        </a>
                      </div>
                    </>
                  );
                })()}
              </motion.div>
            </AnimatePresence>
          </div>
        </>
      )}

      {/* Fallback limpo caso o feed esteja temporariamente sem itens */}
      {!loading && !activeItem && (
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #DCE4F2',
            borderRadius: '20px',
            padding: '2.25rem 1.5rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.85rem'
          }}
        >
          <Instagram size={32} color="#0052CC" />
          <p style={{ margin: 0, color: '#334155', fontSize: '0.94rem', maxWidth: '460px' }}>
            Acompanhe os vídeos, Reels e bastidores diários do mandato diretamente no perfil oficial de André Kubitschek.
          </p>
          <a
            href={PROFILE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="ak-ig-cta-pill"
          >
            ABRIR @ANDREKUBITSCHEK
            <ArrowUpRight size={14} />
          </a>
        </div>
      )}
    </section>
  );
}
