'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, ExternalLink, RefreshCw, ShieldCheck, Unlink, X } from 'lucide-react';
import CenteredModalPortal from '@/components/ui/CenteredModalPortal';

function GoogleCalendarIcon({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="18" height="17" rx="3" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1" />
      <path d="M3 7C3 5.343 4.343 4 6 4H18C19.657 4 21 5.343 21 7V9H3V7Z" fill="#4285F4" />
      <rect x="6" y="12" width="4" height="3" rx="0.6" fill="#34A853" />
      <rect x="11" y="12" width="4" height="3" rx="0.6" fill="#FBBC05" />
      <rect x="16" y="12" width="2.5" height="3" rx="0.6" fill="#EA4335" />
      <rect x="6" y="16.5" width="4" height="2.5" rx="0.6" fill="#4285F4" />
      <rect x="11" y="16.5" width="7.5" height="2.5" rx="0.6" fill="#34A853" />
    </svg>
  );
}

export default function AgendaGoogleModal({ open, onClose, onStatusChange, onNotify }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/agenda/google/status', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setStatus(json);
        onStatusChange?.(json);
      }
    } catch {} finally {
      setLoading(false);
    }
  }, [onStatusChange]);

  useEffect(() => {
    if (!open) return;
    loadStatus();

    const handleMessage = (ev) => {
      if (ev.origin !== window.location.origin) return;
      if (ev.data?.type === 'AK_GOOGLE_CALENDAR_CONNECTED') {
        if (ev.data.success) {
          onNotify?.('Google Agenda conectado com sucesso (somente ida: Sistema → Google)!');
        } else {
          onNotify?.(ev.data.message || 'Falha ao conectar com o Google Agenda.');
        }
        loadStatus();
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [open, loadStatus, onNotify]);

  const handleConnect = async () => {
    try {
      const res = await fetch('/api/agenda/google/auth?mode=json', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!json?.configured || !json?.authUrl) {
        onNotify?.(
          json?.setupHint ||
            'Credenciais OAuth do Google ainda não configuradas no ambiente (.env / Coolify).'
        );
        return;
      }
      const popup = window.open(
        json.authUrl,
        'google_calendar_oauth',
        'width=520,height=660,left=200,top=80'
      );
      if (!popup) {
        window.location.href = json.authUrl;
      }
    } catch {
      onNotify?.('Erro ao iniciar autenticação com o Google.');
    }
  };

  const handleResync = async () => {
    setSyncing(true);
    try {
      const res = await fetch('/api/agenda/google/status', { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setStatus(json);
        onStatusChange?.(json);
        onNotify?.(`${json.pushedCount || 0} compromisso(s) futuro(s) reenviado(s) ao Google Agenda!`);
      } else {
        onNotify?.(json?.error || 'Erro ao sincronizar eventos futuros.');
      }
    } catch {
      onNotify?.('Erro de conexão ao sincronizar.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm('Deseja desconectar sua conta Google e interromper o envio de novos eventos?')) {
      return;
    }
    setDisconnecting(true);
    try {
      const res = await fetch('/api/agenda/google/disconnect', { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setStatus(json);
        onStatusChange?.(json);
        onNotify?.('Google Agenda desconectado e token revogado.');
      } else {
        onNotify?.(json?.error || 'Erro ao desconectar.');
      }
    } catch {
      onNotify?.('Erro de conexão ao desconectar.');
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <CenteredModalPortal open={open} onClose={onClose}>
      <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '510px',
              background: '#FFFFFF',
              borderRadius: '26px',
              padding: '24px',
              border: '1px solid rgba(10, 34, 78, 0.10)',
              boxShadow: '0 24px 64px rgba(10, 34, 78, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '14px',
                    background: '#F8FAFC',
                    border: '1px solid rgba(10, 34, 78, 0.10)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <GoogleCalendarIcon size={26} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.14rem', fontWeight: 800, color: '#0A224E' }}>
                    Integrar com Google Agenda
                  </h3>
                  <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                    Envio automático para o celular do usuário
                  </div>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={onClose}
                style={{
                  border: 'none',
                  background: '#F1F5F9',
                  color: '#475569',
                  width: '32px',
                  height: '32px',
                  borderRadius: '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Selo Unidirecional LGPD */}
            <div
              style={{
                padding: '13px 14px',
                borderRadius: '16px',
                background: '#EFF6FF',
                border: '1px solid rgba(0, 82, 204, 0.18)',
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-start',
              }}
            >
              <ShieldCheck size={19} color="#0052CC" style={{ flexShrink: 0, marginTop: '1px' }} />
              <div style={{ fontSize: '0.77rem', color: '#0A224E', lineHeight: 1.45 }}>
                <strong>Sincronização estritamente unidirecional (Sistema → Google):</strong>{' '}
                eventos criados, editados ou excluídos no Gabinete AK aparecem em uma agenda dedicada{' '}
                <strong>&quot;Agenda do Mandato — André AK&quot;</strong> no seu celular.{' '}
                <strong>Nenhum evento pessoal do seu Google Agenda é lido ou importado.</strong>
              </div>
            </div>

            {loading && !status ? (
              <div style={{ fontSize: '0.82rem', color: '#64748B', padding: '12px 0' }}>
                Verificando status da integração...
              </div>
            ) : status?.connected ? (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '16px',
                  background: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.86rem', fontWeight: 800, color: '#065F46' }}>
                  <CheckCircle2 size={17} /> Conectado (somente envio)
                </div>
                <div style={{ fontSize: '0.79rem', color: '#064E3B' }}>
                  Conta Google: <strong>{status.googleEmail || 'Vinculada'}</strong>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#065F46' }}>
                  Agenda no celular: <strong>{status.calendarSummary}</strong>
                </div>
                {status.lastPushAt && (
                  <div style={{ fontSize: '0.72rem', color: '#047857' }}>
                    Último envio: {new Date(status.lastPushAt).toLocaleString('pt-BR')}
                  </div>
                )}
                {status.lastPushError && (
                  <div style={{ fontSize: '0.72rem', color: '#DC2626', fontWeight: 600 }}>
                    Aviso: {status.lastPushError}
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  padding: '14px',
                  borderRadius: '16px',
                  background: '#F8FAFC',
                  border: '1px solid rgba(10, 34, 78, 0.10)',
                  fontSize: '0.8rem',
                  color: '#475569',
                  lineHeight: 1.45,
                }}
              >
                Sua conta Google ainda não está conectada. Ao conectar, o sistema criará uma
                agenda exclusiva no seu Google Agenda usando o escopo restrito{' '}
                <code>calendar.app.created</code>.
              </div>
            )}

            {/* Aviso caso OAuth env vars não estejam configuradas */}
            {status && status.configuredEnv === false && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '14px',
                  background: '#FEF9C3',
                  border: '1px solid #FDE047',
                  color: '#0A224E',
                  fontSize: '0.75rem',
                  lineHeight: 1.45,
                }}
              >
                <strong>Configuração pendente no servidor (Coolify / .env):</strong> adicione{' '}
                <code>GOOGLE_CLIENT_ID</code> e <code>GOOGLE_CLIENT_SECRET</code> e autorize o
                redirect URI:<br />
                <code style={{ wordBreak: 'break-all' }}>{status.redirectUri}</code>
              </div>
            )}

            {/* Botões de Ação */}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              {status?.connected ? (
                <>
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={handleResync}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      border: '1px solid rgba(0, 82, 204, 0.25)',
                      background: '#EFF6FF',
                      color: '#0052CC',
                      borderRadius: '999px',
                      padding: '10px 16px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <RefreshCw size={14} />
                    {syncing ? 'Reenviando...' : 'Reenviar eventos futuros'}
                  </button>
                  <button
                    type="button"
                    disabled={disconnecting}
                    onClick={handleDisconnect}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      border: '1px solid rgba(220, 38, 38, 0.28)',
                      background: '#FEF2F2',
                      color: '#DC2626',
                      borderRadius: '999px',
                      padding: '10px 16px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    <Unlink size={14} />
                    {disconnecting ? 'Desconectando...' : 'Desconectar'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onClose}
                    style={{
                      border: '1px solid rgba(10, 34, 78, 0.16)',
                      background: '#FFFFFF',
                      color: '#475569',
                      borderRadius: '999px',
                      padding: '10px 18px',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    onClick={handleConnect}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      border: 'none',
                      borderRadius: '999px',
                      padding: '10px 20px',
                      background: 'linear-gradient(135deg, #0052CC 0%, #2B7DE9 100%)',
                      color: '#FFFFFF',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 8px 20px rgba(0, 82, 204, 0.24)',
                    }}
                  >
                    <ExternalLink size={14} /> Conectar Google Agenda
                  </button>
                </>
              )}
            </div>
          </motion.div>
    </CenteredModalPortal>
  );
}
