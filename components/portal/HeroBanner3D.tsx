'use client';

import React, { useRef, useState, useEffect } from 'react';
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useReducedMotion
} from 'framer-motion';

export default function HeroBanner3D() {
  const containerRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();
  const [heroCms, setHeroCms] = useState({
    heroLine1: 'ANDRÉ',
    heroLine2: 'KUBITSCHEK',
    heroRole: 'DEPUTADO DISTRITAL',
    heroButtonText: 'Role para perguntar ao AK ↓',
    heroPortraitUrl: '/assets/ak/andre-sorrindo-cutout.png'
  });

  useEffect(() => {
    fetch('/api/public/portal-cms', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.textsAndMedia) {
          setHeroCms((prev) => ({
            heroLine1: d.textsAndMedia.heroLine1 || prev.heroLine1,
            heroLine2: d.textsAndMedia.heroLine2 || prev.heroLine2,
            heroRole: d.textsAndMedia.heroRole || prev.heroRole,
            heroButtonText: d.textsAndMedia.heroButtonText || prev.heroButtonText,
            heroPortraitUrl: d.textsAndMedia.heroPortraitUrl || prev.heroPortraitUrl
          }));
        }
      })
      .catch(() => {});
  }, []);

  // Parallax suave atrelado à saída do banner compacto (sem espaço branco sobrando)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end start']
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    restDelta: 0.0005
  });

  const andreScale = useTransform(smoothScroll, [0, 1], [1, 1.06]);
  const textParallaxY = useTransform(smoothScroll, [0, 1], [0, -22]);
  const monumentsParallaxY = useTransform(smoothScroll, [0, 1], [0, -14]);
  const akMonogramParallaxY = useTransform(smoothScroll, [0, 1], [0, -18]);

  const scrollToAISearch = () => {
    const el = document.getElementById('ia-gemini-ak');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      ref={containerRef}
      className={`ak-clean-hero-outer ${prefersReducedMotion ? 'reduced-motion' : ''}`}
      aria-label="André Kubitschek - Deputado Distrital"
    >
      <link rel="preload" as="image" href="/assets/ak/andre-sorrindo-cutout.png" />

      <style jsx global>{`
        /* BANNER COMPACTO (~38% MENOR) PARA SUBIR A PÁGINA E EXIBIR A BARRA DE IA LOGO ABAIXO */
        .ak-clean-hero-outer {
          position: relative;
          width: 100%;
          height: 52vh;
          min-height: 380px;
          max-height: 490px;
          overflow: hidden;
          perspective: 1200px;
          -webkit-perspective: 1200px;
          background: linear-gradient(125deg, #06183D 0%, #0A224E 32%, #0047B3 68%, #1C66E0 100%);
          display: flex;
          align-items: center;
          justify-content: center;
        }

        /* CAMADA Z-2: TRAÇOS DOS MONUMENTOS DE BRASÍLIA EM AMARELO 4K (#FFD600, OPACITY 25%) */
        .ak-clean-hero-outer .ak-niemeyer-layer {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 2;
          pointer-events: none;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          overflow: hidden;
        }

        .ak-clean-hero-outer .ak-niemeyer-img {
          width: 100%;
          min-width: 1120px;
          height: auto;
          max-height: 92%;
          object-fit: contain;
          object-position: bottom center;
          opacity: 0.25;
          transform: translateY(15%);
          display: block;
          user-select: none;
          image-rendering: auto;
        }

        /* CAMADA Z-4: LOGO "ak" MAIS VISÍVEL AO LADO DA FOTO DO ANDRÉ E SOBREPOSTA AO GRAFISMO AMARELO (Z-2) */
        .ak-clean-hero-outer .ak-bg-monogram-wrap {
          position: absolute;
          right: 4%;
          bottom: 4%;
          z-index: 4;
          pointer-events: none;
          user-select: none;
          display: flex;
          align-items: flex-end;
          justify-content: flex-end;
        }

        .ak-clean-hero-outer .ak-bg-monogram {
          width: clamp(310px, 34vw, 520px);
          height: auto;
          opacity: 0.95;
          display: block;
          filter: drop-shadow(0 12px 30px rgba(6, 24, 61, 0.45));
        }

        /* PALCO PRINCIPAL (Z-20, SEMPRE NA FRENTE DO GRAFISMO Z-2 E DO MONOGRAMA Z-4) */
        .ak-clean-hero-outer .ak-clean-stage {
          position: relative;
          z-index: 20;
          isolation: isolate;
          width: 100%;
          max-width: 1220px;
          height: 100%;
          margin: 0 auto;
          padding: 0 2.5rem 0 3.5rem;
          box-sizing: border-box;
          display: grid;
          grid-template-columns: 1fr 1fr;
          align-items: stretch;
        }

        /* 1. IDENTIDADE À ESQUERDA */
        .ak-clean-hero-outer .ak-identity-col {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          justify-content: center;
          padding-bottom: 2.2rem;
          z-index: 6;
        }

        .ak-clean-hero-outer .ak-title-main {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-weight: 800;
          font-size: clamp(2.25rem, 4.1vw, 3.75rem);
          line-height: 1.01;
          letter-spacing: -0.03em;
          color: #FFFFFF;
          margin: 0;
          text-transform: uppercase;
          text-shadow: 0 10px 28px rgba(4, 15, 38, 0.45);
        }

        .ak-clean-hero-outer .ak-title-main span {
          display: block;
        }

        .ak-clean-hero-outer .ak-subtitle-role {
          display: inline-flex;
          align-items: center;
          gap: 0.65rem;
          margin-top: 0.65rem;
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-weight: 700;
          font-size: clamp(0.78rem, 1.05vw, 0.96rem);
          letter-spacing: 0.24em;
          color: rgba(255, 255, 255, 0.95);
          text-transform: uppercase;
        }

        .ak-clean-hero-outer .ak-yellow-bar {
          width: 28px;
          height: 3px;
          border-radius: 99px;
          background: #FFD600;
          display: inline-block;
          flex-shrink: 0;
        }

        .ak-clean-hero-outer .ak-pill-scroll {
          margin-top: 1.15rem;
          display: inline-flex;
          align-items: center;
          padding: 0.52rem 1.15rem;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.14);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(255, 255, 255, 0.26);
          color: #FFFFFF;
          font-family: var(--font-inter), 'Inter', sans-serif;
          font-size: 0.82rem;
          font-weight: 500;
          letter-spacing: -0.01em;
          cursor: pointer;
          transition: all 0.22s ease;
        }

        .ak-clean-hero-outer .ak-pill-scroll:hover {
          background: rgba(255, 255, 255, 0.22);
          border-color: rgba(255, 214, 0, 0.7);
          transform: translateY(-1px);
        }

        /* 2. FOTO DO ANDRÉ À DIREITA (Z-30, PRIORIDADE TOTAL NA FRENTE SEM INTERSEÇÃO 3D) */
        .ak-clean-hero-outer .ak-portrait-col {
          position: relative;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: flex-end;
          justify-content: flex-start;
          padding-left: clamp(0.5rem, 4vw, 3.25rem);
          pointer-events: none;
          z-index: 25;
        }

        .ak-clean-hero-outer .ak-portrait-glow {
          position: absolute;
          bottom: 0;
          left: 2%;
          width: 340px;
          height: 340px;
          border-radius: 50%;
          background: radial-gradient(
            circle,
            rgba(43, 125, 233, 0.36) 0%,
            rgba(43, 125, 233, 0.12) 52%,
            rgba(7, 30, 74, 0) 75%
          );
          filter: blur(48px);
          z-index: 1;
        }

        .ak-clean-hero-outer .ak-portrait-img {
          position: relative;
          bottom: 0;
          height: 94%;
          max-height: 455px;
          width: auto;
          max-width: 85%;
          object-fit: contain;
          object-position: bottom center;
          transform-origin: bottom center;
          will-change: transform;
          filter: drop-shadow(0 18px 34px rgba(4, 15, 38, 0.48));
          user-select: none;
          z-index: 30;
          display: block;
        }

        /* Ponte suave inferior para o fundo #F8FAFC */
        .ak-clean-hero-outer .ak-bottom-fade {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 24px;
          background: linear-gradient(
            180deg,
            rgba(248, 250, 252, 0) 0%,
            #F8FAFC 100%
          );
          z-index: 9;
          pointer-events: none;
        }

        /* Responsividade Mobile (< 768px) */
        @media (max-width: 767px) {
          .ak-clean-hero-outer {
            height: auto;
            min-height: 430px;
            max-height: none;
          }
          .ak-clean-hero-outer .ak-clean-stage {
            grid-template-columns: 1fr;
            grid-template-rows: auto 255px;
            padding: 1.5rem 1.25rem 0;
            text-align: center;
          }
          .ak-clean-hero-outer .ak-identity-col {
            align-items: center;
            padding-bottom: 1rem;
          }
          .ak-clean-hero-outer .ak-title-main {
            font-size: clamp(1.9rem, 8vw, 2.5rem);
          }
          .ak-clean-hero-outer .ak-portrait-col {
            justify-content: flex-start;
            padding-left: 0;
            margin-left: -0.65rem;
          }
          .ak-clean-hero-outer .ak-portrait-img {
            height: 100%;
            max-height: 255px;
            max-width: 64%;
            object-position: bottom left;
          }
          .ak-clean-hero-outer .ak-bg-monogram-wrap {
            right: 4%;
            bottom: 16px;
          }
          .ak-clean-hero-outer .ak-bg-monogram {
            width: 168px;
            opacity: 0.98;
          }
        }
      `}</style>

      {/* CAMADA Z-2: TRAÇOS VETORIAIS EM ALTA DEFINIÇÃO DOS MONUMENTOS DE BRASÍLIA (1º A ENTRAR) */}
      <motion.div
        className="ak-niemeyer-layer"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
        style={prefersReducedMotion ? undefined : { y: monumentsParallaxY }}
        aria-hidden="true"
      >
        <img
          src="/assets/ak/tracos-brasilia-amarelo.svg"
          alt=""
          className="ak-niemeyer-img"
        />
      </motion.div>

      {/* CAMADA Z-4: LOGO "ak" SOBREPOSTA AO GRAFISMO AMARELO (3º A ENTRAR) */}
      <motion.div
        className="ak-bg-monogram-wrap"
        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.65, delay: 0.45, ease: [0.22, 1, 0.36, 1] }}
        style={prefersReducedMotion ? undefined : { y: akMonogramParallaxY }}
        aria-hidden="true"
      >
        <img
          src="/assets/ak/ak-monograma-white.png"
          alt=""
          className="ak-bg-monogram"
        />
      </motion.div>

      {/* PALCO PRINCIPAL */}
      <div className="ak-clean-stage">
        {/* 1. IDENTIDADE À ESQUERDA (2º A ENTRAR EM CASCATA) */}
        <motion.div
          className="ak-identity-col"
          style={prefersReducedMotion ? undefined : { y: textParallaxY }}
        >
          <motion.h1
            className="ak-title-main"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <span>{heroCms.heroLine1}</span>
            <span>{heroCms.heroLine2}</span>
          </motion.h1>

          <motion.div
            className="ak-subtitle-role"
            initial={prefersReducedMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="ak-yellow-bar" />
            <span>{heroCms.heroRole}</span>
          </motion.div>

          <motion.button
            type="button"
            className="ak-pill-scroll"
            onClick={scrollToAISearch}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={prefersReducedMotion ? undefined : { scale: 1.03, y: -2 }}
            whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
            transition={{ duration: 0.5, delay: 0.44, ease: [0.22, 1, 0.36, 1] }}
          >
            {heroCms.heroButtonText}
          </motion.button>
        </motion.div>

        {/* 2. FOTO DO ANDRÉ À DIREITA (ÚLTIMO ELEMENTO A ENTRAR NO BANNER) */}
        <div className="ak-portrait-col">
          <motion.div
            className="ak-portrait-glow"
            aria-hidden="true"
            initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.68, ease: [0.22, 1, 0.36, 1] }}
          />

          <motion.img
            src={heroCms.heroPortraitUrl}
            alt="André Kubitschek - Deputado Distrital"
            className="ak-portrait-img"
            fetchPriority="high"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 46, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.78, delay: 0.74, ease: [0.16, 1, 0.3, 1] }}
            style={
              prefersReducedMotion
                ? undefined
                : {
                    scale: andreScale
                  }
            }
          />
        </div>
      </div>

      <div className="ak-bottom-fade" aria-hidden="true" />
    </section>
  );
}
