'use client';

import React from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  CalendarDays,
  MessageCircle,
  BookOpen,
  Users,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Plus,
  UserCog,
  Sparkles,
  ShieldCheck,
  LogOut,
  X
} from 'lucide-react';

const PRIMARY_ITEMS = [
  { id: 'deputado_cockpit', label: 'Cockpit do Deputado', icon: Sparkles },
  { id: 'radar_df', label: 'Radar DF & RAs', icon: BookOpen },
  { id: 'home', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'demandas', label: 'Demandas', icon: ClipboardList, badgeKey: 'demandas' },
  { id: 'agenda_wa', label: 'Agenda do AK', icon: CalendarDays, badge: '3' },
  { id: 'wa_oficial', label: 'WhatsApp & Chat', icon: MessageCircle },
  { id: 'cadastros', label: 'Base Eleitoral', icon: Users }
];

const INTEGRATIONS = [
  { name: 'WhatsApp Meta API', status: 'Ativa', color: '#10B981' },
  { name: 'Evolution API', status: 'Pronta', color: '#2B7DE9' },
  { name: 'Activepieces', status: 'Motor OK', color: '#10B981' },
  { name: 'Dados CLDF', status: 'Sincronizado', color: '#FFD600' }
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

function getInitials(name = '') {
  return (
    String(name || 'AK')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'AK'
  );
}

export default function CrmSidebarGlass({
  activePage,
  sidebarCollapsed,
  setSidebarCollapsed,
  isMobileOpen,
  setIsMobileOpen,
  searchTerm,
  setSearchTerm,
  menuCategories,
  collapsedCategories,
  toggleCategory,
  currentUser,
  onSelectPage,
  onLogout,
  demandsBadgeCount = 0
}) {
  const userName =
    currentUser?.name ||
    currentUser?.nome ||
    (currentUser?.role === 'MASTER' ? 'Bruno Machado' : 'Gabinete AK');
  const firstName = userName.split(' ')[0];
  const roleLabel =
    currentUser?.role === 'MASTER'
      ? 'Admin Master'
      : currentUser?.role === 'DEPUTADO'
      ? 'Deputado Distrital'
      : currentUser?.role === 'POLITICO'
      ? 'Chefe de Gabinete'
      : currentUser?.role === 'RECEPCAO'
      ? 'Recepção / Agenda AK'
      : currentUser?.role || 'Gabinete AK';

  const isMaster = currentUser?.role === 'MASTER';
  const canMasterOrChefe = ['MASTER', 'POLITICO'].includes(currentUser?.role);

  return (
    <>
      {isMobileOpen && (
        <div
          onClick={() => setIsMobileOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(10, 34, 78, 0.28)',
            backdropFilter: 'blur(4px)',
            zIndex: 115
          }}
        />
      )}

      <aside
        className={`ak-float-sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${
          isMobileOpen ? 'mobile-open' : ''
        }`}
        aria-label="Navegação lateral do Gabinete AK"
      >
        {/* Botão Circular Flutuante de Recolher (< / >) na borda direita */}
        <button
          type="button"
          onClick={() => {
            if (typeof window !== 'undefined' && window.innerWidth <= 960) {
              setIsMobileOpen(false);
            } else {
              setSidebarCollapsed(!sidebarCollapsed);
            }
          }}
          title={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
          style={{
            position: 'absolute',
            right: '-13px',
            top: '30px',
            width: '26px',
            height: '26px',
            borderRadius: '50%',
            background: '#FFFFFF',
            border: '1px solid rgba(10, 34, 78, 0.12)',
            boxShadow: '0 4px 14px rgba(10, 34, 78, 0.12)',
            color: '#0A224E',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            zIndex: 5
          }}
        >
          {isMobileOpen ? (
            <X size={13} />
          ) : sidebarCollapsed ? (
            <ChevronRight size={14} />
          ) : (
            <ChevronLeft size={14} />
          )}
        </button>

        {/* TOPO DA SIDEBAR: Avatar + Saudação + Cargo */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.72rem',
            padding: sidebarCollapsed ? '0.2rem 0 0.35rem' : '0.25rem 0.35rem 0.45rem',
            justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
            width: '100%'
          }}
        >
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #0052CC, #2B7DE9)',
              padding: '2px',
              flexShrink: 0,
              boxShadow: '0 6px 16px -6px rgba(0, 82, 204, 0.45)'
            }}
          >
            <img
              src="/assets/ak/ak-avatar.png"
              alt={userName}
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              style={{
                width: '100%',
                height: '100%',
                borderRadius: '50%',
                objectFit: 'cover',
                background: '#EFF6FF',
                display: 'block'
              }}
            />
          </div>

          {!sidebarCollapsed && (
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#64748B' }}>
                {getGreeting()},
              </div>
              <div
                style={{
                  fontSize: '0.94rem',
                  fontWeight: 800,
                  color: '#0A224E',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  fontFamily: 'var(--font-jakarta), Plus Jakarta Sans, sans-serif'
                }}
              >
                {firstName}
              </div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#0052CC' }}>
                {roleLabel}
              </div>
            </div>
          )}
        </div>

        {/* Busca rápida no menu */}
        {!sidebarCollapsed && (
          <div
            className="ak-sidebar-search"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: 'rgba(241, 245, 249, 0.85)',
              border: '1px solid rgba(10, 34, 78, 0.06)',
              borderRadius: '9999px',
              padding: '0.42rem 0.78rem'
            }}
          >
            <Search size={14} color="#64748B" />
            <input
              type="text"
              className="ak-sidebar-search-input"
              placeholder="Buscar módulo..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value.toLowerCase())}
              style={{
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: '0.79rem',
                color: '#0A224E',
                width: '100%'
              }}
            />
          </div>
        )}

        {/* ÁREA ROLÁVEL: Navegação Principal + Acordeões + Card Branco Conexões */}
        <div className="ak-float-sidebar-scroll">
          {/* Atalhos Principais em Pílulas Azuis AK */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {!sidebarCollapsed && (
              <div
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: '#64748B',
                  padding: '0 0.55rem 0.15rem',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}
              >
                <span>Menu Principal</span>
                <span className="tabular-nums">{PRIMARY_ITEMS.length}</span>
              </div>
            )}

            {PRIMARY_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                activePage === item.id ||
                (item.id === 'wa_oficial' && activePage === 'whatsapp') ||
                (item.id === 'leg_pl' &&
                  ['leg_emendas', 'leg_verbas', 'leg_resultados'].includes(activePage));
              const badgeVal =
                item.badgeKey === 'demandas'
                  ? demandsBadgeCount > 0
                    ? String(demandsBadgeCount)
                    : null
                  : item.badge;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPage({ id: item.id, label: item.label, minPlan: 'basic' })}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`ak-sidebar-pill-btn ${isActive ? 'active' : ''}`}
                >
                  <Icon size={17} style={{ flexShrink: 0 }} />
                  {!sidebarCollapsed && (
                    <>
                      <span
                        style={{
                          flex: 1,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {item.label}
                      </span>
                      {badgeVal && (
                        <span
                          className="tabular-nums"
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            padding: '0.12rem 0.45rem',
                            borderRadius: '9999px',
                            background: isActive ? '#FFD600' : '#EFF6FF',
                            color: '#0A224E'
                          }}
                        >
                          {badgeVal}
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* Grupos em Acordeão Minimalista (fechados por padrão) */}
          {!sidebarCollapsed && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '2px' }}>
              <div
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  color: '#64748B',
                  padding: '0.15rem 0.55rem'
                }}
              >
                Módulos do Gabinete
              </div>

              {menuCategories.map((cat, idx) => {
                const filteredItems = cat.items.filter(
                  (item) =>
                    item.id !== 'logout' &&
                    (!item.masterOnly || isMaster) &&
                    (!item.allowedRoles || item.allowedRoles.includes(currentUser?.role)) &&
                    item.label.toLowerCase().includes(searchTerm)
                );
                if (filteredItems.length === 0) return null;

                const isSearching = searchTerm.trim().length > 0;
                const hasActiveChild = filteredItems.some((i) => i.id === activePage);
                // Fechados por padrão (collapsedCategories[cat] === undefined significa fechado, a menos que tenha filho ativo ou busca)
                const isExpanded =
                  isSearching ||
                  hasActiveChild ||
                  collapsedCategories[cat.category] === false;

                return (
                  <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    <button
                      type="button"
                      className="ak-sidebar-cat-btn"
                      onClick={() => toggleCategory(cat.category)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.45rem 0.65rem',
                        borderRadius: '9999px',
                        border: 'none',
                        background: hasActiveChild ? 'rgba(0, 82, 204, 0.06)' : 'transparent',
                        color: hasActiveChild ? '#0052CC' : '#475569',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {cat.category}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                        <span
                          className="tabular-nums"
                          style={{
                            fontSize: '0.68rem',
                            color: '#64748B',
                            fontWeight: 600
                          }}
                        >
                          {filteredItems.length}
                        </span>
                        {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      </span>
                    </button>

                    {isExpanded && (
                      <div
                        style={{
                          marginLeft: '0.7rem',
                          paddingLeft: '0.55rem',
                          borderLeft: '1.5px solid rgba(10, 34, 78, 0.09)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '2px',
                          marginBottom: '4px'
                        }}
                      >
                        {filteredItems.map((mod) => {
                          const isModActive = activePage === mod.id;
                          return (
                            <button
                              key={mod.id}
                              type="button"
                              className={`ak-sidebar-sub-btn ${isModActive ? 'active' : ''}`}
                              onClick={() => onSelectPage(mod)}
                              style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.42rem 0.65rem',
                                borderRadius: '9999px',
                                border: 'none',
                                background: isModActive ? '#0A224E' : 'transparent',
                                color: isModActive ? '#FFFFFF' : '#475569',
                                fontSize: '0.78rem',
                                fontWeight: isModActive ? 700 : 500,
                                cursor: 'pointer',
                                textAlign: 'left'
                              }}
                            >
                              <span style={{ display: 'inline-flex', flexShrink: 0 }}>
                                {mod.icon}
                              </span>
                              <span
                                style={{
                                  flex: 1,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {mod.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Bloco Interno Branco Arredondado: Conexões Ativas (Ref 3) */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid rgba(10, 34, 78, 0.06)',
              boxShadow: '0 4px 16px rgba(10, 34, 78, 0.04)',
              padding: sidebarCollapsed ? '0.6rem 0.35rem' : '0.78rem 0.85rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
              marginTop: 'auto'
            }}
          >
            {!sidebarCollapsed && (
              <div
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: '#64748B',
                  display: 'flex',
                  justifyContent: 'space-between'
                }}
              >
                <span>Conexões Ativas</span>
                <span className="tabular-nums" style={{ color: '#0052CC' }}>
                  4
                </span>
              </div>
            )}

            {INTEGRATIONS.map((conn) => (
              <div
                key={conn.name}
                title={`${conn.name}: ${conn.status}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: sidebarCollapsed ? 'center' : 'space-between',
                  gap: '0.45rem',
                  padding: '0.2rem 0.15rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.48rem', minWidth: 0 }}>
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: conn.color,
                      boxShadow: `0 0 0 3px ${conn.color}22`,
                      flexShrink: 0
                    }}
                  />
                  {!sidebarCollapsed && (
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: '#0A224E',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {conn.name}
                    </span>
                  )}
                </div>
                {!sidebarCollapsed && (
                  <span style={{ fontSize: '0.66rem', fontWeight: 700, color: '#64748B' }}>
                    {conn.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* RODAPÉ DA SIDEBAR: Ícones rápidos de Sistema + CTA "+ Nova Demanda" */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
          {!sidebarCollapsed && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-around',
                background: '#FFFFFF',
                borderRadius: '16px',
                border: '1px solid rgba(10, 34, 78, 0.06)',
                padding: '0.35rem 0.45rem'
              }}
            >
              <button
                type="button"
                title="Usuários & Organograma RBAC"
                onClick={() => onSelectPage({ id: 'ajustes_usuarios', label: 'Usuários', minPlan: 'basic' })}
                style={footerIconBtnStyle(activePage === 'ajustes_usuarios')}
              >
                <UserCog size={15} />
              </button>
              {canMasterOrChefe && (
                <button
                  type="button"
                  title="Chat IA do Portal"
                  onClick={() => onSelectPage({ id: 'chat_ia_portal', label: 'Chat IA do Portal', minPlan: 'basic' })}
                  style={footerIconBtnStyle(activePage === 'chat_ia_portal')}
                >
                  <Sparkles size={15} />
                </button>
              )}
              <button
                type="button"
                title="Trilha de Auditoria & LGPD"
                onClick={() => onSelectPage({ id: 'logs_auditoria', label: 'Trilha de Auditoria', minPlan: 'pro' })}
                style={footerIconBtnStyle(activePage === 'logs_auditoria')}
              >
                <ShieldCheck size={15} />
              </button>
              <button
                type="button"
                title="Sair do Gabinete"
                onClick={onLogout}
                style={{ ...footerIconBtnStyle(false), color: '#DC2626' }}
              >
                <LogOut size={15} />
              </button>
            </div>
          )}

          {/* CTA Inferior em Destaque (Ref 3) */}
          <button
            type="button"
            onClick={() => onSelectPage({ id: 'demandas', label: 'Demandas', minPlan: 'basic' })}
            title="Abrir / Registrar Demandas"
            style={{
              width: '100%',
              background: '#FFFFFF',
              border: '1px solid rgba(10, 34, 78, 0.07)',
              borderRadius: '20px',
              padding: sidebarCollapsed ? '0.6rem' : '0.68rem 0.85rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.55rem',
              cursor: 'pointer',
              boxShadow: '0 8px 22px -12px rgba(10, 34, 78, 0.14)',
              color: '#0A224E',
              fontWeight: 800,
              fontSize: '0.82rem'
            }}
          >
            <span
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: '#0052CC',
                color: '#FFFFFF',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 14px -4px rgba(0, 82, 204, 0.55)',
                flexShrink: 0
              }}
            >
              <Plus size={17} />
            </span>
            {!sidebarCollapsed && <span>Nova Demanda</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

const footerIconBtnStyle = (active) => ({
  width: '32px',
  height: '32px',
  borderRadius: '10px',
  border: 'none',
  background: active ? '#EFF6FF' : 'transparent',
  color: active ? '#0052CC' : '#64748B',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  transition: 'all 0.15s ease'
});
