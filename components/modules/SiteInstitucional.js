'use client';

import React, { useState, useEffect } from 'react';
import {
  Eye,
  EyeOff,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  ArrowRight
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useReducedMotion
} from 'framer-motion';

export default function SiteInstitucional({ onLogin }) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(true);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Estados de foco interativo para nitidez dos traços da CLDF (blur(2px) opacity 0.20 -> blur(0) opacity 0.40)
  const [isHovered, setIsHovered] = useState(false);
  const [isLoginFocused, setIsLoginFocused] = useState(false);

  // Estados para troca obrigatória de senha no primeiro acesso
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [changePasswordError, setChangePasswordError] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [changePasswordSuccess, setChangePasswordSuccess] = useState(false);

  useEffect(() => {
    const checkViewport = () => setIsDesktop(window.innerWidth >= 1024);
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const isCLDFSharp = isHovered || isLoginFocused || isLoading;

  // =========================================================================
  // PARALLAX 3D SUTIL NO MOUSE (0.3x CLDF | 0.6x Halo | 1x André, sem deslocar para baixo)
  // =========================================================================
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const smoothX = useSpring(mouseX, { stiffness: 110, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 110, damping: 24 });

  const cldfX = useTransform(smoothX, [-0.5, 0.5], [-8, 8]);
  const cldfY = useTransform(smoothY, [-0.5, 0.5], [-5, 5]);

  const haloX = useTransform(smoothX, [-0.5, 0.5], [-14, 14]);

  const andreX = useTransform(smoothX, [-0.5, 0.5], [-18, 18]);
  const andreRotateY = useTransform(smoothX, [-0.5, 0.5], [-3, 3]);
  const andreRotateX = useTransform(smoothY, [-0.5, 0.5], [2, -2]);

  const handleShellMouseMove = (e) => {
    if (!isDesktop || prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const handleShellMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    setIsHovered(false);
  };

  // =========================================================================
  // AUTENTICAÇÃO PRESERVADA 100%
  // =========================================================================
  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoginFocused(true);
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Falha ao autenticar.');
      }

      if (data.mustChangePassword) {
        setShowChangePasswordModal(true);
        return;
      }

      if (onLogin) {
        onLogin();
      } else {
        const params = new URLSearchParams(window.location.search);
        const redirectTarget = params.get('redirect');
        const safeTarget =
          redirectTarget && redirectTarget.startsWith('/') && !redirectTarget.startsWith('//')
            ? redirectTarget
            : '/painel';
        window.location.href = safeTarget;
      }
    } catch (err) {
      setError(err.message || 'Erro ao conectar com o servidor.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveNewPassword = async (e) => {
    e.preventDefault();
    setChangePasswordError('');

    if (newPassword.length < 8) {
      setChangePasswordError('A nova senha deve ter no mínimo 8 caracteres.');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setChangePasswordError('As senhas digitadas não conferem.');
      return;
    }

    setIsChangingPassword(true);

    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          currentPassword: password,
          newPassword
        })
      });

      const data = await res.json();

      if (!res.ok) {
        setChangePasswordError(data.error || 'Erro ao atualizar a senha.');
        setIsChangingPassword(false);
        return;
      }

      setChangePasswordSuccess(true);

      setTimeout(() => {
        setShowChangePasswordModal(false);
        if (onLogin) onLogin();
        else router.push('/painel');
      }, 1200);
    } catch (err) {
      setChangePasswordError('Erro ao conectar com o servidor. Tente novamente.');
      setIsChangingPassword(false);
    }
  };

  const enableParallax = isDesktop && !prefersReducedMotion;

  return (
    <div
      className="ak-login-shell"
      onMouseMove={handleShellMouseMove}
      onMouseLeave={handleShellMouseLeave}
    >
      <style jsx global>{`
        html,
        body {
          background-color: #FFFFFF !important;
          background-image: none !important;
          color: #0A224E !important;
          font-family: var(--font-inter), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
          margin: 0;
          padding: 0;
        }
        @media (min-width: 1024px) {
          html,
          body {
            height: 100vh;
            overflow: hidden !important;
          }
        }
        @keyframes akSpin {
          to {
            transform: rotate(360deg);
          }
        }

        /* ===============================================================
           CONTAINER PRINCIPAL: 100vh x 100vw ZERO SCROLL NO DESKTOP
           =============================================================== */
        .ak-login-shell {
          display: grid;
          grid-template-columns: 30% 70%;
          width: 100vw;
          height: 100vh;
          max-height: 100vh;
          overflow: hidden;
          background: #FFFFFF;
          box-sizing: border-box;
        }

        /* ===============================================================
           LADO ESQUERDO — RELATIVE + ABSOLUTE (SOBREPOSIÇÃO REAL EM CAMADAS)
           =============================================================== */
        .ak-login-shell .ak-stage-left {
          position: relative;
          width: 100%;
          height: 100vh;
          overflow: hidden;
          background: radial-gradient(
            circle at 50% 48%,
            #FFFFFF 0%,
            rgba(239, 246, 255, 0.5) 55%,
            #F8FAFC 100%
          );
          border-right: 1px solid rgba(226, 232, 240, 0.8);
          perspective: 1200px;
          -webkit-perspective: 1200px;
        }

        /* Assinatura Discreta no Topo Esquerdo (z-30) — Bloco da Logo +20% */
        .ak-login-shell .ak-stage-brand {
          position: absolute;
          top: 26px;
          left: 22px;
          right: 18px;
          z-index: 30;
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        .ak-login-shell .ak-brand-monogram {
          height: 36px;
          width: auto;
          object-fit: contain;
          display: block;
          flex-shrink: 0;
        }

        .ak-login-shell .ak-brand-divider {
          width: 1.5px;
          height: 34px;
          background: rgba(10, 34, 78, 0.16);
          flex-shrink: 0;
        }

        .ak-login-shell .ak-brand-meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .ak-login-shell .ak-brand-title {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: 1.05rem;
          font-weight: 800;
          letter-spacing: 0.1em;
          color: #0A224E;
          text-transform: uppercase;
          display: flex;
          align-items: center;
          gap: 0.45rem;
          line-height: 1.15;
        }

        .ak-login-shell .ak-yellow-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #FFD600;
          display: inline-block;
          flex-shrink: 0;
        }

        .ak-login-shell .ak-brand-sub {
          font-size: 0.98rem;
          font-weight: 500;
          color: #64748B;
        }

        /* CAMADA Z-0 (Painel Esquerdo): Foto aérea noturna da CLDF atrás do André com opacidade 20% */
        .ak-login-shell .ak-cldf-photo-layer {
          position: absolute;
          inset: -16px;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
        }

        .ak-login-shell .ak-cldf-photo-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center;
          opacity: 0.2;
          display: block;
          user-select: none;
        }

        /* CAMADA Z-0 (Painel Direito / Modal do Login): Traços da CLDF no blur -> 100% nítido no hover/foco */
        .ak-login-shell .ak-login-cldf-layer {
          position: absolute;
          inset: 0;
          z-index: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          pointer-events: none;
          padding: 1.5rem;
          overflow: hidden;
        }

        .ak-login-shell .ak-cldf-img {
          width: 96%;
          max-width: 920px;
          height: auto;
          max-height: 88vh;
          object-fit: contain;
          mix-blend-mode: multiply;
          user-select: none;
          display: block;
        }

        /* Suavização lateral apenas sobre a camada z-0 (fica em z-1, NUNCA sobre a foto z-20) */
        .ak-login-shell .ak-cldf-side-mask {
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          background: linear-gradient(
            90deg,
            rgba(248, 250, 252, 0.9) 0%,
            rgba(248, 250, 252, 0) 12%,
            rgba(248, 250, 252, 0) 88%,
            rgba(248, 250, 252, 0.9) 100%
          );
        }

        /* CAMADA Z-10: Halo radial suave atrás do André */
        .ak-login-shell .ak-halo-layer {
          position: absolute;
          bottom: 4%;
          left: 50%;
          width: 420px;
          height: 420px;
          margin-left: -210px;
          border-radius: 50%;
          background: radial-gradient(
            circle,
            rgba(43, 125, 233, 0.14) 0%,
            rgba(0, 82, 204, 0.05) 48%,
            rgba(255, 255, 255, 0) 74%
          );
          filter: blur(34px);
          z-index: 10;
          pointer-events: none;
        }

        /* CAMADA Z-20: Foto do André sobreposta na frente dos traços, 100% visível em bottom-0 */
        .ak-login-shell .ak-portrait-anchor {
          position: absolute;
          bottom: 0;
          left: 50%;
          transform: translateX(-50%);
          z-index: 20;
          width: 100%;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          pointer-events: none;
        }

        .ak-login-shell .ak-portrait-img {
          height: 65vh;
          max-height: 600px;
          width: auto;
          max-width: 90%;
          object-fit: contain;
          object-position: bottom center;
          display: block;
          filter: drop-shadow(0 18px 28px rgba(10, 34, 78, 0.14));
          user-select: none;
        }

        /* ===============================================================
           LADO DIREITO — FORMULÁRIO COMPACTO CENTRALIZADO (ZERO SCROLL)
           =============================================================== */
        .ak-login-shell .ak-form-right {
          height: 100vh;
          background: #FFFFFF;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: 1.5rem 2.5rem;
          position: relative;
          box-sizing: border-box;
          overflow: hidden;
        }

        .ak-login-shell .ak-top-nav {
          display: flex;
          justify-content: flex-end;
          align-items: center;
          flex-shrink: 0;
        }

        .ak-login-shell .ak-back-link {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.82rem;
          font-weight: 500;
          color: #64748B;
          text-decoration: none;
          transition: color 0.2s ease;
        }

        .ak-login-shell .ak-back-link:hover {
          color: #0052CC;
        }

        .ak-login-shell .ak-form-container {
          position: relative;
          z-index: 10;
          width: 100%;
          max-width: 410px;
          margin: auto;
          padding: 1.75rem 2rem;
          background: rgba(255, 255, 255, 0.86);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(226, 232, 240, 0.85);
          border-radius: 20px;
          box-shadow: 0 20px 48px -18px rgba(10, 34, 78, 0.1);
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
        }

        .ak-login-shell .ak-form-header {
          margin-bottom: 1.25rem;
        }

        .ak-login-shell .ak-accent-bar {
          width: 28px;
          height: 3px;
          border-radius: 99px;
          background: #FFD600;
          margin-bottom: 0.7rem;
        }

        .ak-login-shell .ak-form-title {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: 1.55rem;
          font-weight: 800;
          letter-spacing: -0.025em;
          color: #0A224E;
          margin: 0 0 0.25rem;
          line-height: 1.15;
        }

        .ak-login-shell .ak-form-subtitle {
          font-size: 0.86rem;
          color: #64748B;
          margin: 0;
          line-height: 1.4;
        }

        .ak-login-shell .ak-form {
          display: flex;
          flex-direction: column;
          gap: 0.8rem;
        }

        .ak-login-shell .ak-error-banner {
          background: #FEF2F2;
          border: 1px solid #FECACA;
          color: #B91C1C;
          padding: 0.6rem 0.85rem;
          border-radius: 10px;
          font-size: 0.8rem;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }

        .ak-login-shell .ak-field {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }

        .ak-login-shell .ak-field-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .ak-login-shell .ak-label {
          font-size: 0.8rem;
          font-weight: 600;
          color: #0A224E;
        }

        .ak-login-shell .ak-hint {
          font-size: 0.74rem;
          color: #94A3B8;
          font-weight: 500;
        }

        .ak-login-shell .ak-input-wrap {
          position: relative;
        }

        .ak-login-shell .ak-input {
          width: 100%;
          height: 42px;
          padding: 0 0.9rem;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 11px;
          color: #0A224E;
          font-size: 0.88rem;
          font-family: inherit;
          outline: none;
          box-sizing: border-box;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .ak-login-shell .ak-input.has-icon {
          padding-right: 2.5rem;
        }

        .ak-login-shell .ak-input::placeholder {
          color: #94A3B8;
        }

        .ak-login-shell .ak-input:focus {
          border-color: #0052CC;
          box-shadow: 0 0 0 3px rgba(0, 82, 204, 0.12);
        }

        .ak-login-shell .ak-eye-btn {
          position: absolute;
          right: 0.65rem;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: #94A3B8;
          cursor: pointer;
          padding: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: color 0.15s ease;
        }

        .ak-login-shell .ak-eye-btn:hover {
          color: #0A224E;
        }

        .ak-login-shell .ak-remember {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.81rem;
          color: #475569;
          cursor: pointer;
          user-select: none;
        }

        .ak-login-shell .ak-submit-btn {
          width: 100%;
          height: 44px;
          margin-top: 0.2rem;
          background: #0052CC;
          color: #FFFFFF;
          border: none;
          border-radius: 11px;
          font-family: var(--font-inter), 'Inter', sans-serif;
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          box-shadow: 0 2px 10px rgba(0, 82, 204, 0.15);
          transition: background-color 0.2s ease, transform 0.15s ease, box-shadow 0.2s ease;
        }

        .ak-login-shell .ak-submit-btn:hover:not(:disabled) {
          background: #0A224E;
          transform: translateY(-1px);
          box-shadow: 0 6px 16px rgba(10, 34, 78, 0.18);
        }

        .ak-login-shell .ak-submit-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .ak-login-shell .ak-spinner {
          width: 17px;
          height: 17px;
          border: 2px solid rgba(255, 255, 255, 0.35);
          border-top-color: #FFFFFF;
          border-radius: 50%;
          animation: akSpin 0.8s linear infinite;
        }

        .ak-login-shell .ak-citizen-footer {
          margin-top: 1.15rem;
          padding-top: 1rem;
          border-top: 1px solid rgba(226, 232, 240, 0.8);
          text-align: center;
        }

        .ak-login-shell .ak-citizen-label {
          font-size: 0.78rem;
          color: #64748B;
          margin: 0 0 0.4rem;
        }

        .ak-login-shell .ak-citizen-links {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-wrap: wrap;
          gap: 0.65rem;
          font-size: 0.81rem;
        }

        .ak-login-shell .ak-citizen-links a {
          color: #0052CC;
          text-decoration: none;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.22rem;
          transition: color 0.15s ease;
        }

        .ak-login-shell .ak-citizen-links a:hover {
          color: #0A224E;
        }

        .ak-login-shell .ak-legal-footer {
          text-align: center;
          flex-shrink: 0;
          font-size: 0.72rem;
          color: #94A3B8;
        }

        .ak-login-shell .ak-legal-footer a {
          color: #64748B;
          text-decoration: underline;
          text-underline-offset: 2px;
        }

        .ak-login-shell .ak-legal-footer a:hover {
          color: #0052CC;
        }

        /* Cabeçalho Mobile Compacto (< 1024px) */
        .ak-login-shell .ak-mobile-hero {
          display: none;
        }

        @media (max-width: 1023px) {
          .ak-login-shell {
            grid-template-columns: 1fr;
            grid-template-rows: auto 1fr;
            height: auto;
            min-height: 100vh;
            max-height: none;
            overflow: auto;
          }
          .ak-login-shell .ak-stage-left {
            display: none;
          }
          .ak-login-shell .ak-mobile-hero {
            display: flex;
            align-items: center;
            justify-content: space-between;
            position: relative;
            overflow: hidden;
            padding: 1rem 1.25rem;
            background: #F8FAFC;
            border-bottom: 1px solid rgba(226, 232, 240, 0.85);
          }
          .ak-login-shell .ak-mobile-cldf-bg {
            position: absolute;
            right: -8px;
            bottom: -4px;
            width: 190px;
            opacity: 0.16;
            mix-blend-mode: multiply;
            pointer-events: none;
          }
          .ak-login-shell .ak-mobile-brand {
            display: flex;
            align-items: center;
            gap: 0.7rem;
            position: relative;
            z-index: 2;
          }
          .ak-login-shell .ak-mobile-avatar {
            width: 42px;
            height: 42px;
            border-radius: 50%;
            object-fit: cover;
            border: 2px solid #FFFFFF;
            box-shadow: 0 4px 12px rgba(10, 34, 78, 0.12);
          }
          .ak-login-shell .ak-form-right {
            height: auto;
            padding: 1.5rem 1.5rem 1.75rem;
            overflow: visible;
          }
          .ak-login-shell .ak-top-nav {
            display: none;
          }
          .ak-login-shell .ak-form-container {
            padding: 0.75rem 0 1.25rem;
          }
        }
      `}</style>

      {/* ================================================================
          CABEÇALHO COMPACTO MOBILE (< 1024px)
          ================================================================ */}
      <div className="ak-mobile-hero">
        <div className="ak-mobile-brand">
          <img
            src="/assets/ak/ak-avatar.png"
            alt="André Kubitschek"
            className="ak-mobile-avatar"
          />
          <div className="ak-brand-meta">
            <span className="ak-brand-title">
              <span className="ak-yellow-dot" />
              GABINETE ANDRÉ KUBITSCHEK
            </span>
            <span className="ak-brand-sub">Distrito Federal</span>
          </div>
        </div>

        <a href="/" className="ak-back-link" style={{ position: 'relative', zIndex: 2 }}>
          <ArrowLeft size={14} /> Site
        </a>

        <img
          src="/assets/ak/tracos-cldf.png"
          alt=""
          className="ak-mobile-cldf-bg"
          aria-hidden="true"
        />
      </div>

      {/* ================================================================
          LADO ESQUERDO — SOBREPOSIÇÃO ABSOLUTA REAL: CLDF (z-0) + ANDRÉ (z-20)
          ================================================================ */}
      <section
        className="ak-stage-left"
        aria-label="Gabinete André Kubitschek - Câmara Legislativa do Distrito Federal"
      >
        {/* Assinatura Discreta no Topo Esquerdo (z-30) */}
        <div className="ak-stage-brand">
          <img
            src="/assets/ak/ak-monograma-blue.png"
            alt="ak"
            className="ak-brand-monogram"
          />
          <span className="ak-brand-divider" />
          <div className="ak-brand-meta">
            <span className="ak-brand-title">
              <span className="ak-yellow-dot" />
              GABINETE ANDRÉ KUBITSCHEK
            </span>
            <span className="ak-brand-sub">Distrito Federal</span>
          </div>
        </div>

        {/* CAMADA Z-0 (Fundo Esquerdo): Foto aérea da CLDF atrás do André com opacidade 20% */}
        <motion.div
          className="ak-cldf-photo-layer"
          style={enableParallax ? { x: cldfX, y: cldfY } : undefined}
          aria-hidden="true"
        >
          <img
            src="/assets/ak/cldf-noite.jpg"
            alt=""
            className="ak-cldf-photo-img"
          />
        </motion.div>

        {/* Suavização nas bordas da foto aérea (z-1, abaixo do André) */}
        <div className="ak-cldf-side-mask" aria-hidden="true" />

        {/* CAMADA Z-10: Halo radial suave atrás do André */}
        <motion.div
          className="ak-halo-layer"
          style={enableParallax ? { x: haloX } : undefined}
          aria-hidden="true"
        />

        {/* CAMADA Z-20 (Frente): Foto do André 100% visível, ancorada em bottom: 0 */}
        <div className="ak-portrait-anchor">
          <motion.div
            style={
              enableParallax
                ? {
                    x: andreX,
                    rotateY: andreRotateY,
                    rotateX: andreRotateX,
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'center',
                    transformOrigin: 'bottom center'
                  }
                : {
                    display: 'flex',
                    alignItems: 'flex-end',
                    justifyContent: 'center'
                  }
            }
          >
            <img
              src="/assets/ak/andre-sorrindo-cutout.png"
              alt="André Kubitschek - Deputado Distrital"
              className="ak-portrait-img"
              fetchPriority="high"
            />
          </motion.div>
        </div>
      </section>

      {/* ================================================================
          LADO DIREITO — FORMULÁRIO COMPACTO CENTRALIZADO (ZERO SCROLL)
          ================================================================ */}
      <section
        className="ak-form-right"
        aria-label="Formulário de Acesso ao Gabinete"
        onFocusCapture={() => setIsLoginFocused(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setIsLoginFocused(false);
          }
        }}
      >
        {/* CAMADA Z-0 (Modal do Login): Traços da CLDF com Blur -> 100% Nítido ao passar o mouse ou clicar nos inputs */}
        <div className="ak-login-cldf-layer" aria-hidden="true">
          <img
            src="/assets/ak/tracos-cldf.png"
            alt=""
            className="ak-cldf-img"
            style={{
              filter: isCLDFSharp ? 'blur(0px)' : 'blur(5px)',
              opacity: isCLDFSharp ? 0.48 : 0.22,
              transform: prefersReducedMotion ? 'none' : isCLDFSharp ? 'scale(1.015)' : 'scale(1)',
              transition: prefersReducedMotion
                ? 'opacity 250ms ease'
                : 'filter 450ms ease-out, opacity 450ms ease-out, transform 450ms ease-out'
            }}
          />
        </div>

        <div className="ak-top-nav" style={{ position: 'relative', zIndex: 10 }}>
          <a href="/" className="ak-back-link">
            <ArrowLeft size={14} />
            <span>Voltar para o site</span>
          </a>
        </div>

        <div className="ak-form-container">
          <div className="ak-form-header">
            <div className="ak-accent-bar" />
            <h1 className="ak-form-title">Gabinete André Kubitschek</h1>
            <p className="ak-form-subtitle">Acesso exclusivo para equipe credenciada.</p>
          </div>

          <form onSubmit={handleLogin} className="ak-form">
            {error && (
              <div className="ak-error-banner" role="alert">
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            )}

            {/* E-mail corporativo */}
            <div className="ak-field">
              <label htmlFor="ak-login-email" className="ak-label">
                E-mail corporativo
              </label>
              <input
                id="ak-login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setIsLoginFocused(true)}
                onClick={() => setIsLoginFocused(true)}
                onMouseEnter={() => setIsHovered(true)}
                onMouseLeave={() => setIsHovered(false)}
                placeholder="nome@gabinete.df.gov.br"
                className="ak-input"
                autoComplete="email"
              />
            </div>

            {/* Senha */}
            <div className="ak-field">
              <div className="ak-field-head">
                <label htmlFor="ak-login-password" className="ak-label">
                  Senha
                </label>
                <span className="ak-hint">Enviada por e-mail</span>
              </div>
              <div className="ak-input-wrap">
                <input
                  id="ak-login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setIsLoginFocused(true)}
                  onClick={() => setIsLoginFocused(true)}
                  onMouseEnter={() => setIsHovered(true)}
                  onMouseLeave={() => setIsHovered(false)}
                  placeholder="Digite sua senha de acesso"
                  className="ak-input has-icon"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="ak-eye-btn"
                  aria-label={showPassword ? 'Ocultar senha' : 'Exibir senha'}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {/* Manter conectado */}
            <label className="ak-remember">
              <input
                type="checkbox"
                defaultChecked
                style={{ width: 15, height: 15, accentColor: '#0052CC', cursor: 'pointer' }}
              />
              <span>Manter conectado no dispositivo</span>
            </label>

            {/* Botão Principal */}
            <button
              type="submit"
              disabled={isLoading}
              onClick={() => setIsLoginFocused(true)}
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
              className="ak-submit-btn"
            >
              {isLoading ? <span className="ak-spinner" /> : 'Entrar no Sistema'}
            </button>

            {/* Acesso Cidadão */}
            <div className="ak-citizen-footer">
              <p className="ak-citizen-label">É cidadão ou eleitor?</p>
              <div className="ak-citizen-links">
                <a href="/">
                  <span>Acessar Portal do Cidadão</span>
                  <ArrowRight size={13} />
                </a>
                <span style={{ color: '#CBD5E1' }}>·</span>
                <a href="/cadastro">Criar Conta Cidadã</a>
              </div>
            </div>
          </form>
        </div>

        <footer className="ak-legal-footer">
          Ambiente criptografado com LGPD. Sujeito aos{' '}
          <a href="/termos-de-uso">Termos de Uso</a>.
        </footer>
      </section>

      {/* ================================================================
          MODAL DE PRIMEIRO ACESSO (TROCA OBRIGATÓRIA DE SENHA — LIGHT MODE)
          ================================================================ */}
      {showChangePasswordModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10, 34, 78, 0.42)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1.5rem'
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '20px',
              maxWidth: '420px',
              width: '100%',
              padding: '1.75rem',
              boxShadow: '0 24px 60px rgba(10, 34, 78, 0.18)',
              color: '#0A224E'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.9rem' }}>
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: 12,
                  background: 'rgba(0, 82, 204, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <KeyRound size={20} color="#0052CC" />
              </div>
              <div>
                <h3
                  style={{
                    fontFamily: "var(--font-jakarta), 'Plus Jakarta Sans', sans-serif",
                    fontSize: '1.15rem',
                    fontWeight: 800,
                    margin: 0,
                    color: '#0A224E'
                  }}
                >
                  Primeiro Acesso
                </h3>
                <span style={{ fontSize: '0.76rem', color: '#0052CC', fontWeight: 600 }}>
                  Definição Obrigatória de Senha
                </span>
              </div>
            </div>

            <p style={{ fontSize: '0.84rem', color: '#64748B', lineHeight: 1.5, marginBottom: '1rem' }}>
              Você entrou com uma senha temporária padrão. Defina uma nova senha pessoal definitiva para continuar.
            </p>

            {changePasswordError && (
              <div className="ak-error-banner" style={{ marginBottom: '0.85rem' }}>
                <AlertCircle size={15} />
                <span>{changePasswordError}</span>
              </div>
            )}

            {changePasswordSuccess ? (
              <div
                style={{
                  background: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  color: '#15803D',
                  padding: '0.9rem',
                  borderRadius: '12px',
                  textAlign: 'center'
                }}
              >
                <CheckCircle2 size={28} style={{ margin: '0 auto 0.35rem', display: 'block' }} />
                <strong>Senha alterada com sucesso!</strong>
                <p style={{ fontSize: '0.78rem', margin: '0.2rem 0 0', color: '#166534' }}>
                  Redirecionando para o painel do gabinete...
                </p>
              </div>
            ) : (
              <form onSubmit={handleSaveNewPassword} className="ak-form">
                <div className="ak-field">
                  <label className="ak-label">Nova Senha Pessoal</label>
                  <div className="ak-input-wrap">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      placeholder="Mínimo de 8 caracteres"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="ak-input has-icon"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="ak-eye-btn"
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="ak-field">
                  <label className="ak-label">Confirmar Nova Senha</label>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    placeholder="Repita a nova senha"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="ak-input"
                  />
                </div>

                <button type="submit" disabled={isChangingPassword} className="ak-submit-btn">
                  {isChangingPassword ? 'Salvando...' : 'Salvar Nova Senha e Acessar'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
