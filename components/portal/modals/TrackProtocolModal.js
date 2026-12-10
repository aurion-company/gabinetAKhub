'use client';

import { useState } from 'react';
import { X, Search, CheckCircle2, Clock, Loader2 } from 'lucide-react';

export default function TrackProtocolModal({ isOpen, onClose }) {
  const [protocolInput, setProtocolInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const lookupProtocol = async (codeToSearch) => {
    const clean = (codeToSearch ?? protocolInput).trim().toUpperCase();
    if (!clean) return;
    setProtocolInput(clean);
    setLoading(true);
    setError('');
    setResult(null);

    try {
      const res = await fetch(`/api/public/demands/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Protocolo não localizado.');
        return;
      }
      setResult(data.demand);
    } catch (e) {
      setError('Erro ao consultar protocolo.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    lookupProtocol(protocolInput);
  };

  return (
    <div className="ak-track-backdrop" onClick={onClose}>
      <style jsx>{`
        .ak-track-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(10, 34, 78, 0.45);
          backdrop-filter: blur(6px);
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
          font-family: var(--font-inter), 'Inter', sans-serif;
        }
        .ak-track-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 24px;
          padding: 2rem;
          width: 100%;
          max-width: 560px;
          max-height: 90vh;
          overflow-y: auto;
          position: relative;
          box-shadow: 0 24px 60px rgba(10, 34, 78, 0.22);
        }
        .ak-close-btn {
          position: absolute;
          top: 18px;
          right: 18px;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 1px solid #E2E8F0;
          background: #F8FAFC;
          color: #475569;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .ak-title {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: 1.35rem;
          font-weight: 800;
          color: #0A224E;
          margin: 0 0 0.35rem;
        }
        .ak-sub {
          font-size: 0.88rem;
          color: #64748B;
          margin: 0 0 1.2rem;
        }
        .ak-search-row {
          display: flex;
          gap: 0.6rem;
        }
        .ak-proto-input {
          flex: 1;
          background: #F8FAFC;
          border: 1.5px solid #DCE4F2;
          border-radius: 12px;
          padding: 0.72rem 1rem;
          font-family: monospace;
          font-size: 0.98rem;
          font-weight: 700;
          color: #0A224E;
          outline: none;
        }
        .ak-proto-input:focus {
          border-color: #0052CC;
          background: #FFFFFF;
        }
        .ak-proto-btn {
          background: #0052CC;
          color: #FFFFFF;
          border: none;
          border-radius: 12px;
          padding: 0 1.25rem;
          font-weight: 700;
          font-size: 0.9rem;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          font-family: inherit;
        }
        .ak-result-box {
          margin-top: 1.25rem;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          padding: 1.25rem;
        }
        .ak-step-row {
          display: flex;
          align-items: flex-start;
          gap: 0.65rem;
          padding: 0.5rem 0;
          font-size: 0.85rem;
          color: #334155;
        }
      `}</style>

      <div className="ak-track-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ak-close-btn" onClick={onClose} aria-label="Fechar">
          <X size={16} />
        </button>

        <h3 className="ak-title">Consultar Protocolo</h3>
        <p className="ak-sub">
          Acompanhe o andamento público da demanda sem exposição de dados pessoais (LGPD).
        </p>

        <form className="ak-search-row" onSubmit={handleSubmit}>
          <input
            type="text"
            className="ak-proto-input"
            placeholder="Ex: AK-2026-0418"
            value={protocolInput}
            onChange={(e) => setProtocolInput(e.target.value)}
          />
          <button type="submit" className="ak-proto-btn" disabled={loading}>
            {loading ? <Loader2 size={16} /> : <Search size={16} />}
            <span>Buscar</span>
          </button>
        </form>

        {!result && !error && (
          <div style={{ marginTop: '0.85rem', fontSize: '0.8rem', color: '#64748B' }}>
            Exemplo para teste rápido:{' '}
            <button
              type="button"
              onClick={() => lookupProtocol('AK-2026-0418')}
              style={{ background: 'none', border: 'none', color: '#0052CC', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
            >
              AK-2026-0418
            </button>
          </div>
        )}

        {error && (
          <div style={{ marginTop: '1rem', padding: '0.75rem 1rem', borderRadius: '12px', background: '#FEF2F2', color: '#B91C1C', fontSize: '0.84rem', fontWeight: 600 }}>
            {error}
          </div>
        )}

        {result && (
          <div className="ak-result-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#0052CC', fontSize: '0.95rem' }}>
                {result.protocol}
              </span>
              <span style={{ background: result.status === 'CONCLUIDO' ? 'rgba(29,185,84,0.15)' : 'rgba(255,214,0,0.3)', color: result.status === 'CONCLUIDO' ? '#15803D' : '#0A224E', padding: '0.25rem 0.7rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 800 }}>
                {result.status.replace('_', ' ')}
              </span>
            </div>
            <div style={{ fontWeight: 700, color: '#0A224E', fontSize: '0.96rem', marginBottom: '0.25rem' }}>
              {result.title}
            </div>
            <div style={{ fontSize: '0.8rem', color: '#64748B', marginBottom: '0.9rem' }}>
              Região Administrativa: <strong>{result.ra || 'Distrito Federal'}</strong> • Categoria: <strong>{result.category}</strong>
            </div>

            <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '0.75rem' }}>
              {(result.publicSteps || []).map((st, idx) => (
                <div key={idx} className="ak-step-row">
                  {st.done ? (
                    <CheckCircle2 size={17} color="#1DB954" style={{ flexShrink: 0, marginTop: 2 }} />
                  ) : (
                    <Clock size={17} color="#0052CC" style={{ flexShrink: 0, marginTop: 2 }} />
                  )}
                  <div>
                    <div style={{ fontWeight: st.done ? 700 : 500, color: st.done ? '#0A224E' : '#64748B' }}>
                      {st.step}
                    </div>
                    <div style={{ fontSize: '0.74rem', color: '#94A3B8' }}>{st.date}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
