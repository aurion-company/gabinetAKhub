'use client';

import React, { useCallback, useEffect, useState } from 'react';
import ThemeModeSwitcher from '../ui/ThemeModeSwitcher';
import {
  Menu,
  Search,
  Bell,
  MessageCircle,
  Home,
  User,
  ShieldCheck,
  Settings,
  LogOut,
  X
} from 'lucide-react';

const TOP_PILL_TABS = [
  { id: 'deputado_cockpit', label: 'Cockpit AK', match: ['deputado_cockpit', 'plenario_ao_vivo'] },
  { id: 'radar_df', label: 'Radar DF', match: ['radar_df'] },
  { id: 'home', label: 'Visão Geral', match: ['home', 'dashboard'] },
  { id: 'demandas', label: 'Demandas', match: ['demandas', 'crm_demandas', 'crm_assuntos'] },
  { id: 'agenda_wa', label: 'Agenda do AK', match: ['agenda_wa', 'agenda'] },
  { id: 'wa_oficial', label: 'WhatsApp', match: ['wa_oficial', 'whatsapp', 'wa_eleitoral', 'wa_campanha'] },
  { id: 'cadastros', label: 'Base', match: ['cadastros', 'grupos_tags', 'leads'] }
];

export default function CrmTopbarGlass({
  activePage,
  setActivePage,
  isMobileOpen,
  setIsMobileOpen,
  isNotifOpen,
  setIsNotifOpen,
  isUserMenuOpen,
  setIsUserMenuOpen,
  currentUser,
  onLogout,
  onOpenSearch
}) {
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [quickSearchQuery, setQuickSearchQuery] = useState('');
  const [teamNotifs, setTeamNotifs] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch('/api/notifications', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.success && Array.isArray(data.notifications)) {
        setTeamNotifs(data.notifications);
        setUnreadCount(Number(data.unreadCount) || 0);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadNotifications();
    const id = setInterval(loadNotifications, 20000);
    const onUpdated = () => loadNotifications();
    window.addEventListener('ak-team-notifications-updated', onUpdated);
    window.addEventListener('ak-notifications-updated', onUpdated);
    return () => {
      clearInterval(id);
      window.removeEventListener('ak-team-notifications-updated', onUpdated);
      window.removeEventListener('ak-notifications-updated', onUpdated);
    };
  }, [loadNotifications]);

  const markNotifRead = async (notifId = null) => {
    try {
      const res = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: notifId })
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.success) {
          setTeamNotifs(data.notifications || []);
          setUnreadCount(Number(data.unreadCount) || 0);
        }
      }
    } catch {}
  };

  const userName =
    currentUser?.name ||
    currentUser?.nome ||
    (currentUser?.role === 'MASTER' ? 'Bruno Machado' : 'Gabinete AK');
  const userEmail = currentUser?.email || 'gabinete@ak.app.br';
  const roleLabel =
    currentUser?.role === 'MASTER'
      ? 'Admin Master'
      : currentUser?.role === 'DEPUTADO'
      ? 'Deputado Distrital'
      : currentUser?.role === 'POLITICO'
      ? 'Chefe de Gabinete'
      : currentUser?.role === 'RECEPCAO'
      ? 'Recepção / Agenda AK'
      : currentUser?.role || 'Equipe AK';

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.85rem',
        padding: '0.65rem 1rem',
        borderRadius: '9999px',
        background: 'rgba(255, 255, 255, 0.78)',
        backdropFilter: 'blur(24px)',
        WebkitBackdropFilter: 'blur(24px)',
        border: '1px solid rgba(255, 255, 255, 0.92)',
        boxShadow: '0 8px 30px rgba(10, 34, 78, 0.05)',
        position: 'sticky',
        top: '14px',
        zIndex: 90,
        flexWrap: 'wrap'
      }}
    >
      {/* ESQUERDA: Botão Mobile + Marca GABINETE AK */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={() => setIsMobileOpen(!isMobileOpen)}
          style={{
            margin: 0,
            width: '36px',
            height: '36px',
            borderRadius: '50%',
            background: '#FFFFFF',
            border: '1px solid rgba(10, 34, 78, 0.08)',
            color: '#0A224E'
          }}
        >
          <Menu size={18} />
        </button>

        <button
          type="button"
          onClick={() => setActivePage('home')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.55rem',
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            padding: '0.15rem 0.4rem'
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '10px',
              background: '#0A224E',
              color: '#FFFFFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '0.82rem',
              letterSpacing: '-0.03em',
              boxShadow: '0 6px 14px -6px rgba(10, 34, 78, 0.5)'
            }}
          >
            ak
          </div>
          <span
            style={{
              fontFamily: 'var(--font-jakarta), Plus Jakarta Sans, sans-serif',
              fontWeight: 800,
              fontSize: '0.92rem',
              color: '#0A224E',
              letterSpacing: '-0.02em'
            }}
          >
            GABINETE <span style={{ color: '#0052CC' }}>AK</span>
          </span>
        </button>
      </div>

      {/* CENTRO: Navegação Rápida em Pílulas (Ref 2) */}
      <nav
        className="mobile-hide"
        aria-label="Atalhos rápidos"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.25rem',
          background: 'rgba(241, 245, 249, 0.72)',
          border: '1px solid rgba(10, 34, 78, 0.05)',
          borderRadius: '9999px',
          padding: '0.25rem'
        }}
      >
        {TOP_PILL_TABS.map((tab) => {
          const isActive = tab.match.includes(activePage);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActivePage(tab.id)}
              style={{
                padding: '0.42rem 0.92rem',
                borderRadius: '9999px',
                border: 'none',
                fontSize: '0.8rem',
                fontWeight: isActive ? 700 : 600,
                cursor: 'pointer',
                background: isActive ? '#0A224E' : 'transparent',
                color: isActive ? '#FFFFFF' : '#475569',
                boxShadow: isActive ? '0 6px 16px -6px rgba(10, 34, 78, 0.45)' : 'none',
                transition: 'all 0.16s ease'
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* DIREITA: Seletor de Tema + Ações Circulares Brancas (Busca, Mensagens, Notificações, Avatar) */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', position: 'relative' }}>
        <ThemeModeSwitcher compact />
        {quickSearchOpen && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (onOpenSearch) onOpenSearch(quickSearchQuery);
              setQuickSearchOpen(false);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: '#FFFFFF',
              border: '1px solid rgba(0, 82, 204, 0.25)',
              borderRadius: '9999px',
              padding: '0.28rem 0.7rem',
              boxShadow: '0 6px 16px rgba(10, 34, 78, 0.08)'
            }}
          >
            <Search size={14} color="#0052CC" />
            <input
              type="text"
              autoFocus
              placeholder="Ir para módulo ou demanda..."
              value={quickSearchQuery}
              onChange={(e) => {
                setQuickSearchQuery(e.target.value);
                if (onOpenSearch) onOpenSearch(e.target.value);
              }}
              style={{
                border: 'none',
                outline: 'none',
                fontSize: '0.78rem',
                color: '#0A224E',
                width: '155px',
                background: 'transparent'
              }}
            />
            <button
              type="button"
              onClick={() => {
                setQuickSearchOpen(false);
                setQuickSearchQuery('');
                if (onOpenSearch) onOpenSearch('');
              }}
              style={{ background: 'transparent', border: 'none', color: '#64748B', cursor: 'pointer', display: 'flex' }}
            >
              <X size={13} />
            </button>
          </form>
        )}

        <button
          type="button"
          title="Busca Rápida (⌘K)"
          onClick={() => setQuickSearchOpen((v) => !v)}
          style={circleActionBtnStyle}
        >
          <Search size={17} />
        </button>

        <button
          type="button"
          title="Central WhatsApp"
          onClick={() => setActivePage('wa_oficial')}
          style={{ ...circleActionBtnStyle, position: 'relative' }}
        >
          <MessageCircle size={17} />
          <span
            style={{
              position: 'absolute',
              top: '7px',
              right: '7px',
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              background: '#0052CC',
              border: '1.5px solid #FFFFFF'
            }}
          />
        </button>

        {/* Notificações */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            title="Notificações"
            onClick={() => {
              setIsNotifOpen(!isNotifOpen);
              setIsUserMenuOpen(false);
              if (!isNotifOpen) loadNotifications();
            }}
            style={{ ...circleActionBtnStyle, position: 'relative' }}
          >
            <Bell size={17} />
            {unreadCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: '3px',
                  right: '3px',
                  minWidth: '16px',
                  height: '16px',
                  padding: '0 4px',
                  borderRadius: '999px',
                  background: '#FFD600',
                  border: '1.5px solid #0A224E',
                  color: '#0A224E',
                  fontSize: '0.62rem',
                  fontWeight: 900,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontVariantNumeric: 'tabular-nums'
                }}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {isNotifOpen && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 10px)',
                right: 0,
                width: '345px',
                maxHeight: '420px',
                overflowY: 'auto',
                background: 'rgba(255, 255, 255, 0.96)',
                backdropFilter: 'blur(24px)',
                border: '1px solid rgba(10, 34, 78, 0.1)',
                borderRadius: '22px',
                padding: '1rem',
                zIndex: 9999,
                boxShadow: '0 20px 50px rgba(10, 34, 78, 0.16)',
                color: '#0A224E'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '8px' }}>
                <div style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                  Notificações{' '}
                  {unreadCount > 0 && (
                    <span style={{ background: '#EFF6FF', color: '#0052CC', fontSize: '0.7rem', padding: '0.15rem 0.5rem', borderRadius: '9999px', marginLeft: '0.25rem' }}>
                      {unreadCount} {unreadCount === 1 ? 'nova' : 'novas'}
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markNotifRead(null)}
                    style={{ background: 'transparent', border: 'none', color: '#0052CC', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                  >
                    Marcar lidas
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                {teamNotifs.length > 0 ? (
                  teamNotifs.slice(0, 8).map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotifRead(n.id);
                        setActivePage(n.targetModule || 'demandas');
                        setIsNotifOpen(false);
                      }}
                      style={{
                        padding: '0.68rem 0.78rem',
                        borderRadius: '14px',
                        background: n.read ? '#F8FAFC' : n.statusBadge === 'PENSAR_EM_EQUIPE' ? '#FEFCE8' : '#EFF6FF',
                        border: n.read ? '1px solid rgba(10,34,78,0.06)' : '1px solid rgba(0,82,204,0.22)',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0A224E' }}>{n.title}</div>
                        {!n.read && (
                          <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#0052CC', flexShrink: 0 }} />
                        )}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: '#475569', marginTop: '0.2rem', lineHeight: 1.4 }}>
                        {n.message}
                      </div>
                    </div>
                  ))
                ) : (
                  <>
                    <div
                      onClick={() => {
                        setActivePage('demandas');
                        setIsNotifOpen(false);
                      }}
                      style={{ padding: '0.65rem 0.75rem', borderRadius: '14px', background: '#F8FAFC', border: '1px solid rgba(10,34,78,0.06)', cursor: 'pointer' }}
                    >
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0A224E' }}>Central de Demandas</div>
                      <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '0.15rem' }}>Despachos e atualizações do deputado aparecerão aqui em tempo real.</div>
                    </div>
                    <div
                      onClick={() => {
                        setActivePage('agenda_wa');
                        setIsNotifOpen(false);
                      }}
                      style={{ padding: '0.65rem 0.75rem', borderRadius: '14px', background: '#FEFCE8', border: '1px solid #FDE047', cursor: 'pointer' }}
                    >
                      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#0A224E' }}>Agenda do AK</div>
                      <div style={{ fontSize: '0.74rem', color: '#475569', marginTop: '0.15rem' }}>Compromissos na CLDF e Regiões Administrativas hoje.</div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Avatar + Dropdown */}
        <div style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => {
              setIsUserMenuOpen(!isUserMenuOpen);
              setIsNotifOpen(false);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: '#FFFFFF',
              border: '1px solid rgba(10, 34, 78, 0.08)',
              borderRadius: '9999px',
              padding: '0.2rem 0.55rem 0.2rem 0.22rem',
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(10, 34, 78, 0.06)'
            }}
          >
            <img
              src="/assets/ak/ak-avatar.png"
              alt={userName}
              style={{ width: '32px', height: '32px', borderRadius: '50%', objectFit: 'cover', background: '#EFF6FF' }}
            />
            <span className="mobile-hide" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0A224E' }}>
              {userName.split(' ')[0]}
            </span>
          </button>

          {isUserMenuOpen && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 10px)',
                right: 0,
                width: '275px',
                background: 'rgba(255, 255, 255, 0.97)',
                backdropFilter: 'blur(24px)',
                border: '1px solid rgba(10, 34, 78, 0.1)',
                borderRadius: '22px',
                padding: '1rem',
                zIndex: 9999,
                boxShadow: '0 20px 50px rgba(10, 34, 78, 0.16)',
                color: '#0A224E'
              }}
            >
              <div style={{ paddingBottom: '0.75rem', borderBottom: '1px solid rgba(10, 34, 78, 0.08)' }}>
                <div style={{ fontWeight: 800, fontSize: '0.92rem' }}>{userName}</div>
                <div style={{ fontSize: '0.74rem', color: '#64748B' }}>{userEmail}</div>
                <span
                  style={{
                    display: 'inline-block',
                    marginTop: '0.35rem',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    background: '#EFF6FF',
                    color: '#0052CC',
                    padding: '0.16rem 0.55rem',
                    borderRadius: '9999px'
                  }}
                >
                  {roleLabel}
                </span>
              </div>

              <div style={{ paddingTop: '0.65rem', display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
                <a
                  href="/"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.65rem',
                    borderRadius: '12px',
                    background: '#EFF6FF',
                    color: '#0052CC',
                    fontWeight: 700,
                    fontSize: '0.8rem',
                    textDecoration: 'none'
                  }}
                >
                  <Home size={15} /> Ver Portal do Cidadão
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setActivePage('meu_perfil');
                    setIsUserMenuOpen(false);
                  }}
                  style={dropdownBtnStyle}
                >
                  <User size={15} /> Meu Perfil
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePage('master_admin');
                    setIsUserMenuOpen(false);
                  }}
                  style={dropdownBtnStyle}
                >
                  <ShieldCheck size={15} /> Master Admin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePage('ajustes_config');
                    setIsUserMenuOpen(false);
                  }}
                  style={dropdownBtnStyle}
                >
                  <Settings size={15} /> Configurações
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setIsUserMenuOpen(false);
                  }}
                  style={{ ...dropdownBtnStyle, color: '#DC2626' }}
                >
                  <LogOut size={15} /> Sair do Gabinete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

const circleActionBtnStyle = {
  width: '38px',
  height: '38px',
  borderRadius: '50%',
  background: '#FFFFFF',
  border: '1px solid rgba(10, 34, 78, 0.08)',
  color: '#0A224E',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  boxShadow: '0 4px 12px rgba(10, 34, 78, 0.05)',
  transition: 'transform 0.15s ease, background 0.15s ease'
};

const dropdownBtnStyle = {
  display: 'flex',
  alignItems: 'center',
  gap: '0.5rem',
  width: '100%',
  textAlign: 'left',
  background: 'transparent',
  border: 'none',
  color: '#0A224E',
  padding: '0.48rem 0.65rem',
  borderRadius: '10px',
  fontSize: '0.8rem',
  fontWeight: 600,
  cursor: 'pointer'
};
