'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, X } from 'lucide-react';

export default function PortalHeader({ onOpenNewDemand, onOpenTrackProtocol }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const isHome = pathname === '/';
  const isMandatoVivo = pathname?.startsWith('/portal/mandato-vivo');

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Bloqueia scroll de fundo quando o menu mobile fullscreen estilo Apple estiver aberto
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const mobileContainerVariants = {
    hidden: { opacity: 0, backdropFilter: 'blur(0px)' },
    visible: {
      opacity: 1,
      backdropFilter: 'blur(24px)',
      transition: {
        duration: 0.28,
        ease: [0.22, 1, 0.36, 1],
        staggerChildren: 0.06,
        delayChildren: 0.05
      }
    },
    exit: {
      opacity: 0,
      transition: { duration: 0.2, ease: 'easeInOut' }
    }
  };

  const mobileItemVariants = {
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] }
    }
  };

  return (
    <>
      <header className={`apple-navbar ${scrolled ? 'is-scrolled' : ''}`}>
        <style jsx>{`
          .apple-navbar {
            position: sticky;
            top: 0;
            z-index: 80;
            width: 100%;
            height: 60px;
            background: rgba(255, 255, 255, 0.75);
            backdrop-filter: saturate(180%) blur(24px);
            -webkit-backdrop-filter: saturate(180%) blur(24px);
            border-bottom: 1px solid rgba(0, 0, 0, 0.05);
            transition: box-shadow 0.3s ease, background-color 0.3s ease;
            font-family: var(--font-inter), -apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Inter', sans-serif;
          }

          .apple-navbar.is-scrolled {
            background: rgba(255, 255, 255, 0.82);
            box-shadow: 0 8px 32px -8px rgba(10, 34, 78, 0.08);
          }

          .apple-navbar-inner {
            max-width: 1200px;
            height: 100%;
            margin: 0 auto;
            padding: 0 1.5rem;
            display: grid;
            grid-template-columns: 1fr auto 1fr;
            align-items: center;
            gap: 1rem;
          }

          /* ESQUERDA: Logo Original Oficial André Kubitschek */
          .apple-brand {
            display: inline-flex;
            align-items: center;
            gap: 0.55rem;
            text-decoration: none;
            justify-self: start;
            transition: opacity 0.2s ease;
          }

          .apple-brand:hover {
            opacity: 0.85;
          }

          .apple-logo-monogram {
            height: 24px;
            width: auto;
            object-fit: contain;
            display: block;
          }

          .apple-logo-wordmark {
            height: 28px;
            width: auto;
            object-fit: contain;
            display: block;
          }

          /* CENTRO: Links Limpos e Sem Sublinhado */
          .apple-nav-center {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 0.35rem;
          }

          .apple-nav-center :global(.apple-nav-item) {
            position: relative;
            display: inline-flex;
            align-items: center;
            gap: 0.4rem;
            padding: 0.42rem 0.95rem;
            border-radius: 9999px;
            font-size: 0.875rem;
            font-weight: 500;
            color: #334155;
            text-decoration: none !important;
            transition: color 0.2s ease, background-color 0.2s ease;
            letter-spacing: -0.01em;
          }

          .apple-nav-center :global(.apple-nav-item:hover) {
            color: #0A224E;
            background: rgba(15, 23, 42, 0.04);
          }

          .apple-nav-center :global(.apple-nav-item.active) {
            color: #0052CC;
            font-weight: 600;
            background: rgba(0, 82, 204, 0.08);
          }

          .active-dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background: #0052CC;
            display: inline-block;
          }

          /* DIREITA: Ações Principais em Formato Pílula */
          .apple-nav-right {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 0.55rem;
            justify-self: end;
          }

          .btn-pill-ghost {
            padding: 0.42rem 0.95rem;
            border-radius: 9999px;
            font-size: 0.8125rem;
            font-weight: 500;
            color: #334155;
            background: rgba(255, 255, 255, 0.6);
            border: 1px solid rgba(15, 23, 42, 0.12);
            cursor: pointer;
            transition: all 0.2s ease;
            font-family: inherit;
            letter-spacing: -0.01em;
            white-space: nowrap;
          }

          .btn-pill-ghost:hover {
            color: #0A224E;
            border-color: rgba(0, 82, 204, 0.35);
            background: #FFFFFF;
          }

          .btn-pill-primary {
            padding: 0.44rem 1.05rem;
            border-radius: 9999px;
            font-size: 0.8125rem;
            font-weight: 600;
            color: #FFFFFF;
            background: #0052CC;
            border: 1px solid transparent;
            cursor: pointer;
            transition: all 0.2s ease;
            font-family: inherit;
            letter-spacing: -0.01em;
            box-shadow: 0 2px 10px rgba(0, 82, 204, 0.2);
            white-space: nowrap;
          }

          .btn-pill-primary:hover {
            background: #071E4A;
            transform: translateY(-0.5px);
            box-shadow: 0 4px 14px rgba(7, 30, 74, 0.25);
          }

          /* Botão Hambúrguer Mobile Estilo Apple */
          .apple-mobile-trigger {
            display: none;
            justify-self: end;
            width: 36px;
            height: 36px;
            border-radius: 9999px;
            border: none;
            background: transparent;
            color: #1E293B;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: background-color 0.2s ease;
          }

          .apple-mobile-trigger:hover {
            background: rgba(15, 23, 42, 0.05);
          }

          @media (max-width: 860px) {
            .apple-navbar-inner {
              grid-template-columns: 1fr auto;
            }
            .apple-nav-center,
            .apple-nav-right {
              display: none;
            }
            .apple-mobile-trigger {
              display: inline-flex;
            }
          }
        `}</style>

        <div className="apple-navbar-inner">
          {/* Espaçador à esquerda para preservar o alinhamento centralizado da barra */}
          <div aria-hidden="true" />

          {/* Centro: Início e Mandato Vivo (Sem sublinhado) */}
          <nav className="apple-nav-center" aria-label="Navegação Principal">
            <Link href="/" className={`apple-nav-item ${isHome ? 'active' : ''}`}>
              {isHome && <span className="active-dot" />}
              <span>Início</span>
            </Link>

            <Link
              href="/portal/mandato-vivo"
              className={`apple-nav-item ${isMandatoVivo ? 'active' : ''}`}
            >
              {isMandatoVivo && <span className="active-dot" />}
              <span>Mandato Vivo</span>
            </Link>
          </nav>

          {/* Direita: Botões Minimalistas em Pílula */}
          <div className="apple-nav-right">
            <button type="button" className="btn-pill-ghost" onClick={onOpenTrackProtocol}>
              Consultar Protocolo
            </button>
            <button type="button" className="btn-pill-primary" onClick={onOpenNewDemand}>
              Registrar Demanda
            </button>
          </div>

          {/* Mobile Hamburger Trigger */}
          <button
            type="button"
            className="apple-mobile-trigger"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </header>

      {/* Painel Suspenso Glassmorphism de Tela Cheia no Mobile (Cascata Stagger Estilo Apple) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="apple-mobile-overlay"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={mobileContainerVariants}
            style={{
              position: 'fixed',
              top: '60px',
              left: 0,
              right: 0,
              bottom: 0,
              zIndex: 79,
              background: 'rgba(255, 255, 255, 0.88)',
              backdropFilter: 'saturate(180%) blur(24px)',
              WebkitBackdropFilter: 'saturate(180%) blur(24px)',
              padding: '2.25rem 1.75rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              fontFamily: "var(--font-inter), -apple-system, BlinkMacSystemFont, 'Inter', sans-serif"
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <motion.div variants={mobileItemVariants}>
                <Link
                  href="/"
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '1.6rem',
                    fontWeight: 700,
                    letterSpacing: '-0.025em',
                    color: isHome ? '#0052CC' : '#0A224E',
                    textDecoration: 'none',
                    padding: '0.35rem 0'
                  }}
                >
                  <span>Início</span>
                  {isHome && (
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: '#0052CC'
                      }}
                    />
                  )}
                </Link>
              </motion.div>

              <motion.div variants={mobileItemVariants}>
                <Link
                  href="/portal/mandato-vivo"
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '1.6rem',
                    fontWeight: 700,
                    letterSpacing: '-0.025em',
                    color: isMandatoVivo ? '#0052CC' : '#0A224E',
                    textDecoration: 'none',
                    padding: '0.35rem 0'
                  }}
                >
                  <span>Mandato Vivo</span>
                  {isMandatoVivo && (
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: '#0052CC'
                      }}
                    />
                  )}
                </Link>
              </motion.div>

              <motion.div
                variants={mobileItemVariants}
                style={{
                  height: 1,
                  background: 'rgba(15, 23, 42, 0.08)',
                  margin: '0.75rem 0'
                }}
              />

              <motion.div variants={mobileItemVariants}>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenNewDemand();
                  }}
                  style={{
                    width: '100%',
                    padding: '0.9rem 1.25rem',
                    borderRadius: '9999px',
                    background: '#0052CC',
                    color: '#FFFFFF',
                    border: 'none',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    boxShadow: '0 8px 20px rgba(0, 82, 204, 0.22)'
                  }}
                >
                  Registrar Demanda
                </button>
              </motion.div>

              <motion.div variants={mobileItemVariants}>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenTrackProtocol();
                  }}
                  style={{
                    width: '100%',
                    padding: '0.88rem 1.25rem',
                    borderRadius: '9999px',
                    background: 'rgba(255, 255, 255, 0.8)',
                    color: '#0A224E',
                    border: '1px solid rgba(15, 23, 42, 0.14)',
                    fontSize: '0.95rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'inherit'
                  }}
                >
                  Consultar Protocolo
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
