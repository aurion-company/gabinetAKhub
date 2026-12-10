'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, ShieldAlert, Loader2 } from 'lucide-react';

const ConstrutorFluxos = dynamic(() => import('@/components/modules/ConstrutorFluxos'), {
  ssr: false
});

export default function AdminFluxosPage() {
  const [status, setStatus] = useState('loading'); // loading | allowed | forbidden

  useEffect(() => {
    const checkMaster = async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (!res.ok) {
          window.location.href = '/acessar?error=auth_required';
          return;
        }
        const data = await res.json();
        if (data?.user?.role === 'MASTER') {
          setStatus('allowed');
        } else {
          setStatus('forbidden');
        }
      } catch {
        setStatus('forbidden');
      }
    };
    checkMaster();
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: '#050811', color: '#F8FAFC', padding: '16px 20px', fontFamily: 'Inter, sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link
            href="/painel"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#CBD5E1',
              background: '#0F172A',
              border: '1px solid #1E293B',
              borderRadius: 10,
              padding: '7px 12px',
              fontSize: 12.5,
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            <ArrowLeft size={14} /> Voltar ao Painel
          </Link>
          <h1 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Construtor de Fluxos WhatsApp (Admin Master)
          </h1>
        </div>
      </div>

      {status === 'loading' && (
        <div style={{ padding: '4rem', textAlign: 'center', color: '#94A3B8', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Loader2 size={18} /> Verificando permissão Admin Master...
        </div>
      )}

      {status === 'forbidden' && (
        <div style={{ maxWidth: 520, margin: '4rem auto', padding: '2.2rem', background: '#0F172A', border: '1px solid #1E293B', borderRadius: 18, textAlign: 'center' }}>
          <ShieldAlert size={42} color="#EF4444" style={{ margin: '0 auto 1rem' }} />
          <h2 style={{ margin: '0 0 0.5rem', fontSize: 19, fontWeight: 800 }}>Acesso Negado (403)</h2>
          <p style={{ margin: '0 0 1.25rem', color: '#94A3B8', fontSize: 14 }}>
            Esta área é exclusiva do perfil <strong>Admin Master</strong>. Sua conta atual não possui permissão para editar fluxos de automação.
          </p>
          <Link
            href="/painel"
            style={{
              display: 'inline-block',
              background: '#2563EB',
              color: '#FFF',
              padding: '9px 18px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            Retornar ao Painel do Gabinete
          </Link>
        </div>
      )}

      {status === 'allowed' && <ConstrutorFluxos />}
    </div>
  );
}
