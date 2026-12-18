'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Moon, Contrast } from 'lucide-react';

const MODES = [
  { id: 'light', label: 'Claro', title: 'Modo Claro', icon: Sun },
  { id: 'dark', label: 'Escuro', title: 'Modo Escuro', icon: Moon },
  { id: 'high-contrast', label: 'Contraste', title: 'Modo Alto Contraste (Acessibilidade)', icon: Contrast }
];

export default function ThemeModeSwitcher({ compact = false }) {
  const [mode, setMode] = useState('light');

  useEffect(() => {
    try {
      const current =
        document.documentElement.getAttribute('data-theme') ||
        localStorage.getItem('ak_theme_mode') ||
        'light';
      if (['light', 'dark', 'high-contrast'].includes(current)) {
        setMode(current);
      }
    } catch {}

    const syncHandler = (e) => {
      const next = e?.detail || document.documentElement.getAttribute('data-theme');
      if (['light', 'dark', 'high-contrast'].includes(next)) {
        setMode(next);
      }
    };
    window.addEventListener('ak-theme-changed', syncHandler);
    return () => window.removeEventListener('ak-theme-changed', syncHandler);
  }, []);

  const applyMode = (nextMode) => {
    setMode(nextMode);
    try {
      document.documentElement.setAttribute('data-theme', nextMode);
      localStorage.setItem('ak_theme_mode', nextMode);
      window.dispatchEvent(new CustomEvent('ak-theme-changed', { detail: nextMode }));
    } catch {}
  };

  return (
    <div
      className="ak-theme-switcher"
      role="radiogroup"
      aria-label="Selecionar modo de visualização"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '2px',
        padding: '3px',
        borderRadius: '9999px',
        background:
          mode === 'high-contrast'
            ? '#000000'
            : mode === 'dark'
            ? 'rgba(15, 30, 58, 0.92)'
            : 'rgba(241, 245, 249, 0.9)',
        border:
          mode === 'high-contrast'
            ? '2px solid #FFFFFF'
            : mode === 'dark'
            ? '1px solid rgba(148, 163, 184, 0.25)'
            : '1px solid rgba(10, 34, 78, 0.10)',
        flexShrink: 0
      }}
    >
      {MODES.map((m) => {
        const Icon = m.icon;
        const active = mode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={active}
            title={m.title}
            onClick={() => applyMode(m.id)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '4px',
              border: 'none',
              borderRadius: '9999px',
              padding: compact ? '5px 8px' : '5px 10px',
              fontSize: '0.72rem',
              fontWeight: 700,
              cursor: 'pointer',
              background: active
                ? mode === 'high-contrast'
                  ? '#FFFFFF'
                  : mode === 'dark'
                  ? '#2B7DE9'
                  : '#0A224E'
                : 'transparent',
              color: active
                ? mode === 'high-contrast'
                  ? '#000000'
                  : '#FFFFFF'
                : mode === 'high-contrast'
                ? '#FFFFFF'
                : mode === 'dark'
                ? '#CBD5E1'
                : '#475569',
              transition: 'all 0.16s ease'
            }}
          >
            <Icon size={13} />
            {!compact && <span>{m.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
