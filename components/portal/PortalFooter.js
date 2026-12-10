'use client';

import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';

export default function PortalFooter() {
  const prefersReducedMotion = useReducedMotion();
  return (
    <footer className="ak-footer">
      <style jsx global>{`
        .ak-footer {
          width: 100%;
          border-top: 1px solid #E2E8F0;
          background: #FFFFFF;
          padding: 2.25rem 1.5rem;
          margin-top: 4rem;
          font-family: var(--font-inter), 'Inter', sans-serif;
        }
        .ak-footer-inner {
          max-width: 1120px;
          margin: 0 auto;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 1.25rem;
        }
        .ak-footer-left {
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }
        .ak-footer-brand {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-weight: 800;
          font-size: 1rem;
          color: #0A224E;
          letter-spacing: -0.02em;
        }
        .ak-footer-lgpd {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.8rem;
          color: #64748B;
        }
        .ak-footer-links {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 1.2rem;
          font-size: 0.82rem;
        }
        .ak-footer-links a {
          color: #475569;
          text-decoration: none;
          font-weight: 500;
          transition: color 0.15s;
        }
        .ak-footer-links a:hover {
          color: #0052CC;
        }
      `}</style>
      <motion.div
        className="ak-footer-inner"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="ak-footer-left">
          <span className="ak-footer-brand">ak • André Kubitschek — Distrito Federal</span>
          <span className="ak-footer-lgpd">
            <ShieldCheck size={14} color="#1DB954" />
            Portal 100% público e transparente em conformidade com a LGPD (Lei nº 13.709/2018) e Dados Abertos CLDF/GDF.
          </span>
        </div>
        <div className="ak-footer-links">
          <Link href="/portal/mandato-vivo">Mandato Vivo</Link>
          <Link href="/lgpd">Conformidade LGPD</Link>
          <Link href="/politica-de-privacidade">Privacidade</Link>
          <Link href="/termos-de-uso">Termos de Uso</Link>
          <Link href="/acessar">Acesso Gabinete</Link>
        </div>
      </motion.div>
    </footer>
  );
}
