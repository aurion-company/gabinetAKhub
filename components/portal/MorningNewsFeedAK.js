'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Newspaper, ArrowUpRight, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { INITIAL_CANDIDATE_NEWS } from '@/lib/mandato-vivo-data';

const CARDS_PER_SLIDE = 9; // 3 linhas × 3 blocos por slide
const MAX_NEWS_CARDS = 50; // Até 50 cards distribuídos em slides horizontais

function formatSyncTimeLabel(isoDate, isSyncing) {
  if (!isoDate) {
    return isSyncing ? 'Atualizando notícias do DF…' : 'Atualizado recentemente';
  }
  try {
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return 'Atualizado recentemente';

    const tz = 'America/Sao_Paulo';
    const dayKey = (d) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

    const hm = new Intl.DateTimeFormat('pt-BR', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
    const [hh, mm] = hm.split(':');
    const hourStr = `${hh}h${mm}`;

    const base =
      dayKey(date) === dayKey(new Date())
        ? `Atualizado hoje às ${hourStr}`
        : `Atualizado em ${new Intl.DateTimeFormat('pt-BR', {
            timeZone: tz,
            day: '2-digit',
            month: '2-digit'
          }).format(date)} às ${hourStr}`;

    return isSyncing ? `${base} (sincronizando…)` : base;
  } catch {
    return 'Atualizado recentemente';
  }
}

function isBlockedThumbUrl(url = '') {
  let clean = String(url);
  try {
    clean = decodeURIComponent(clean);
  } catch {}
  return /(?:^|[^a-z])lula(?:[^a-z]|$)|luiz[\s_+-]*in[aá]cio/i.test(clean);
}

function sortAndDedupeClient(items = []) {
  const sorted = [...items]
    .sort((a, b) => (new Date(b?.publishedAt || 0).getTime() || 0) - (new Date(a?.publishedAt || 0).getTime() || 0))
    .slice(0, MAX_NEWS_CARDS);

  const usedUrls = new Set();
  return sorted.map((item) => {
    const blockedByTitle = isBlockedThumbUrl(item.title);
    const candidates = Array.from(
      new Set([item.imageUrl, ...(Array.isArray(item.imageCandidates) ? item.imageCandidates : [])].filter(Boolean))
    ).filter((u) => !isBlockedThumbUrl(u) && (!blockedByTitle || u !== item.imageUrl));
    const chosen = candidates.find((u) => !usedUrls.has(u)) || null;
    if (chosen) usedUrls.add(chosen);
    return { ...item, imageUrl: chosen, _resolvedCandidates: candidates };
  });
}

function chunkIntoSlides(items, perSlide = CARDS_PER_SLIDE) {
  const capped = sortAndDedupeClient(items);
  const slides = [];
  for (let i = 0; i < capped.length; i += perSlide) {
    slides.push(capped.slice(i, i + perSlide));
  }
  return slides;
}

export default function MorningNewsFeedAK() {
  const prefersReducedMotion = useReducedMotion();
  const [articles, setArticles] = useState(INITIAL_CANDIDATE_NEWS.slice(0, MAX_NEWS_CARDS));
  const [scheduleLabel, setScheduleLabel] = useState('Atualizado recentemente');
  const [activeSlide, setActiveSlide] = useState(0);
  const [brokenImages, setBrokenImages] = useState({});
  const touchStartX = useRef(null);

  useEffect(() => {
    let active = true;
    let retryTimer = null;

    const loadNews = (attempt = 0) => {
      fetch('/api/public/news', { cache: 'no-store' })
        .then((r) => r.json())
        .then((data) => {
          if (!active) return;
          if (Array.isArray(data?.articles) && data.articles.length > 0) {
            setArticles(data.articles.slice(0, MAX_NEWS_CARDS));
          }
          if (data?.lastSyncedAt) {
            setScheduleLabel(formatSyncTimeLabel(data.lastSyncedAt, Boolean(data?.syncing)));
          } else if (data?.scheduleLabel) {
            setScheduleLabel(String(data.scheduleLabel).replace(/\s*•\s*Ciclo\s*2h/gi, '').trim());
          }

          if (data?.syncing && attempt < 15) {
            retryTimer = setTimeout(() => loadNews(attempt + 1), 3000);
          }
        })
        .catch(() => {});
    };

    loadNews(0);

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  const slides = chunkIntoSlides(articles, CARDS_PER_SLIDE);
  const totalSlides = Math.max(slides.length, 1);

  useEffect(() => {
    if (activeSlide >= totalSlides) {
      setActiveSlide(0);
    }
  }, [activeSlide, totalSlides]);

  const goPrev = () => setActiveSlide((prev) => (prev > 0 ? prev - 1 : prev));
  const goNext = () => setActiveSlide((prev) => (prev < totalSlides - 1 ? prev + 1 : prev));

  const handleTouchStart = (e) => {
    touchStartX.current = e.changedTouches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX ?? touchStartX.current;
    const delta = touchStartX.current - endX;
    if (delta > 45) goNext();
    if (delta < -45) goPrev();
    touchStartX.current = null;
  };

  const formatDate = (iso) => {
    try {
      return new Date(iso).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return 'Hoje';
    }
  };

  return (
    <section className="ak-news-section" aria-label="Na Imprensa do DF">
      <style jsx global>{`
        .ak-news-section {
          width: 100%;
          max-width: 1120px;
          margin: 4rem auto 0;
          padding: 0 1.5rem;
          box-sizing: border-box;
        }

        .ak-news-header {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.85rem;
          margin-bottom: 1.5rem;
        }

        .ak-news-title-group {
          display: flex;
          align-items: center;
          gap: 0.65rem;
        }

        .ak-news-icon {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: rgba(0, 82, 204, 0.08);
          color: #0052CC;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .ak-news-title {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(1.35rem, 2.2vw, 1.7rem);
          font-weight: 800;
          color: #0A224E;
          letter-spacing: -0.02em;
          margin: 0;
        }

        .ak-header-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 0.75rem;
        }

        .ak-morning-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          padding: 0.38rem 0.85rem;
          border-radius: 9999px;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          font-size: 0.78rem;
          font-weight: 600;
          color: #475569;
        }

        .ak-slide-nav {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          padding: 0.22rem 0.35rem;
          border-radius: 9999px;
        }

        .ak-slide-btn {
          width: 28px;
          height: 28px;
          border-radius: 9999px;
          border: none;
          background: transparent;
          color: #0A224E;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.16s ease;
        }

        .ak-slide-btn:hover:not(:disabled) {
          background: #EEF2FF;
          color: #0052CC;
        }

        .ak-slide-btn:disabled {
          opacity: 0.32;
          cursor: not-allowed;
        }

        .ak-slide-counter {
          font-size: 0.75rem;
          font-weight: 700;
          color: #334155;
          padding: 0 0.35rem;
          font-variant-numeric: tabular-nums;
        }

        /* Viewport e Track do Slide Lateral */
        .ak-carousel-viewport {
          width: 100%;
          overflow: hidden;
          border-radius: 20px;
        }

        .ak-carousel-track {
          display: flex;
          transition: transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
          will-change: transform;
        }

        .ak-carousel-slide {
          flex: 0 0 100%;
          width: 100%;
          box-sizing: border-box;
        }

        .ak-news-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1.15rem;
        }

        .ak-news-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 20px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          transition: all 0.22s ease;
        }

        .ak-news-card:hover {
          border-color: rgba(0, 82, 204, 0.35);
          transform: translateY(-2px);
          box-shadow: 0 14px 32px -12px rgba(10, 34, 78, 0.14);
        }

        .ak-card-thumb-wrap {
          position: relative;
          width: 100%;
          height: 152px;
          background: linear-gradient(135deg, #06183D 0%, #0A224E 55%, #0052CC 100%);
          overflow: hidden;
        }

        .ak-card-thumb-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          transition: transform 0.35s ease;
        }

        .ak-news-card:hover .ak-card-thumb-img {
          transform: scale(1.03);
        }

        .ak-thumb-overlay {
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(6, 24, 61, 0.04) 40%, rgba(6, 24, 61, 0.58) 100%);
          pointer-events: none;
        }

        .ak-thumb-clean-fallback {
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.35rem;
          position: relative;
          background: radial-gradient(circle at 80% 20%, rgba(43, 125, 233, 0.35), transparent 60%),
            linear-gradient(135deg, #06183D 0%, #0A224E 55%, #0052CC 100%);
          color: rgba(255, 255, 255, 0.86);
        }

        .ak-thumb-fallback-watermark {
          position: absolute;
          right: 0.75rem;
          bottom: 0.5rem;
          width: 72px;
          height: auto;
          opacity: 0.14;
          pointer-events: none;
        }

        .ak-source-badge {
          position: absolute;
          left: 0.85rem;
          bottom: 0.75rem;
          font-size: 0.71rem;
          font-weight: 700;
          color: #FFFFFF;
          background: rgba(10, 34, 78, 0.82);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          border: 1px solid rgba(255, 255, 255, 0.2);
          padding: 0.24rem 0.62rem;
          border-radius: 9999px;
          z-index: 2;
          max-width: calc(100% - 1.7rem);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .ak-card-content {
          padding: 1.05rem 1.25rem 1.2rem;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          flex: 1;
          gap: 0.75rem;
        }

        .ak-news-meta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          margin-bottom: 0.45rem;
        }

        .ak-news-date {
          font-size: 0.72rem;
          font-weight: 600;
          color: #64748B;
        }

        .ak-card-headline {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: 0.98rem;
          font-weight: 700;
          line-height: 1.35;
          color: #0A224E;
          margin: 0 0 0.45rem;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .ak-card-summary {
          font-size: 0.83rem;
          line-height: 1.48;
          color: #475569;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 3;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .ak-read-more {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          font-size: 0.8rem;
          font-weight: 700;
          color: #0052CC;
          text-decoration: none;
          margin-top: 0.15rem;
        }

        .ak-read-more:hover {
          color: #0A224E;
          text-decoration: underline;
        }

        .ak-carousel-dots {
          margin-top: 1.35rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
        }

        .ak-dot-btn {
          height: 8px;
          width: 8px;
          border-radius: 9999px;
          border: none;
          background: #CBD5E1;
          cursor: pointer;
          padding: 0;
          transition: all 0.22s ease;
        }

        .ak-dot-btn.active {
          width: 26px;
          background: #0052CC;
        }

        @media (max-width: 940px) {
          .ak-news-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 620px) {
          .ak-news-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <motion.div
        className="ak-news-header"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="ak-news-title-group">
          <div className="ak-news-icon">
            <Newspaper size={18} />
          </div>
          <h2 className="ak-news-title">Na Imprensa do DF</h2>
        </div>

        <div className="ak-header-controls">
          <span className="ak-morning-badge">
            <Clock size={13} color="#1DB954" />
            {scheduleLabel}
          </span>

          {totalSlides > 1 && (
            <div className="ak-slide-nav" aria-label="Navegação de páginas de notícias">
              <button
                type="button"
                className="ak-slide-btn"
                onClick={goPrev}
                disabled={activeSlide === 0}
                aria-label="Slide anterior de notícias"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="ak-slide-counter">
                {activeSlide + 1} / {totalSlides}
              </span>
              <button
                type="button"
                className="ak-slide-btn"
                onClick={goNext}
                disabled={activeSlide >= totalSlides - 1}
                aria-label="Próximo slide de notícias"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          )}
        </div>
      </motion.div>

      <div
        className="ak-carousel-viewport"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div
          className="ak-carousel-track"
          style={{ transform: `translateX(-${activeSlide * 100}%)` }}
        >
          {slides.map((slideItems, slideIndex) => (
            <div key={slideIndex} className="ak-carousel-slide">
              <div className="ak-news-grid">
                {slideItems.map((article, idx) => {
                  const cardKey = article.id || `${slideIndex}_${idx}`;
                  const attemptIdx = brokenImages[cardKey] || 0;
                  const candList = article._resolvedCandidates?.length
                    ? article._resolvedCandidates
                    : article.imageUrl
                      ? [article.imageUrl]
                      : [];
                  const thumbSrc = attemptIdx < candList.length ? candList[attemptIdx] : null;

                  return (
                    <motion.article
                      key={cardKey}
                      className="ak-news-card"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 20, scale: 0.98 }}
                      whileInView={{ opacity: 1, y: 0, scale: 1 }}
                      viewport={{ once: true, amount: 0.1 }}
                      transition={{ duration: 0.42, delay: Math.min(idx, 8) * 0.045, ease: [0.22, 1, 0.36, 1] }}
                      whileHover={prefersReducedMotion ? undefined : { y: -5 }}
                    >
                      <div className="ak-card-thumb-wrap">
                        {thumbSrc ? (
                          <img
                            src={thumbSrc}
                            alt={article.title}
                            className="ak-card-thumb-img"
                            referrerPolicy="no-referrer"
                            loading={slideIndex === 0 ? 'eager' : 'lazy'}
                            onError={() =>
                              setBrokenImages((prev) => {
                                const cur = prev[cardKey] || 0;
                                if (cur >= candList.length) return prev;
                                return { ...prev, [cardKey]: cur + 1 };
                              })
                            }
                          />
                        ) : (
                          <div className="ak-thumb-clean-fallback" aria-hidden="true">
                            <Newspaper size={28} strokeWidth={1.6} />
                            <img
                              src="/assets/ak/ak-monograma-white.png"
                              alt=""
                              className="ak-thumb-fallback-watermark"
                            />
                          </div>
                        )}
                        <div className="ak-thumb-overlay" />
                        <span className="ak-source-badge">{article.source}</span>
                      </div>

                      <div className="ak-card-content">
                        <div>
                          <div className="ak-news-meta">
                            <span className="ak-news-date">{formatDate(article.publishedAt)}</span>
                          </div>
                          <h3 className="ak-card-headline">{article.title}</h3>
                          <p className="ak-card-summary">{article.summary}</p>
                        </div>

                        <a
                          href={article.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ak-read-more"
                        >
                          <span>Ler matéria completa</span>
                          <ArrowUpRight size={15} />
                        </a>
                      </div>
                    </motion.article>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {totalSlides > 1 && (
        <div className="ak-carousel-dots" role="tablist" aria-label="Páginas de notícias">
          {slides.map((_, sIdx) => (
            <button
              key={sIdx}
              type="button"
              role="tab"
              aria-selected={activeSlide === sIdx}
              aria-label={`Ver bloco ${sIdx + 1} de notícias`}
              className={`ak-dot-btn ${activeSlide === sIdx ? 'active' : ''}`}
              onClick={() => setActiveSlide(sIdx)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
