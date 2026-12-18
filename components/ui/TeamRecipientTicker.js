'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, Users, X } from 'lucide-react';

function getInitials(name) {
  const parts = String(name || 'AK').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

/**
 * Seletor em formato de Ticker baseado nos usuários cadastrados em Admin > Usuários.
 * Permite filtrar por Setor e selecionar apenas pelo Nome + Setor (sem digitar telefones).
 *
 * Props:
 * - mode: 'multi' | 'single'
 * - selectedIds: string[] (IDs de usuários selecionados)
 * - onChange: ({ selectedIds, selectedUsers, phones }) => void
 * - label?: string
 * - compact?: boolean
 */
export default function TeamRecipientTicker({
  mode = 'multi',
  selectedIds = [],
  onChange,
  label = 'Destinatários para Notificação (Admin > Usuários)',
  compact = false,
  onRecipientsLoaded,
}) {
  const [recipients, setRecipients] = useState([]);
  const [setores, setSetores] = useState([]);
  const [selectedSetores, setSelectedSetores] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch('/api/agenda/team-recipients', { cache: 'no-store' })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        if (json?.success && Array.isArray(json.recipients)) {
          setRecipients(json.recipients);
          setSetores(Array.isArray(json.setores) ? json.setores : []);
          onRecipientsLoaded?.(json.recipients);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onRecipientsLoaded]);

  const filteredRecipients = useMemo(() => {
    if (selectedSetores.length === 0) return recipients;
    return recipients.filter((r) => selectedSetores.includes(r.setor));
  }, [recipients, selectedSetores]);

  const toggleSetor = (setor) => {
    setSelectedSetores((prev) =>
      prev.includes(setor) ? prev.filter((s) => s !== setor) : [...prev, setor]
    );
  };

  const selectedUsers = useMemo(
    () => recipients.filter((r) => selectedIds.includes(r.id)),
    [recipients, selectedIds]
  );

  const emitSelection = (nextIds) => {
    const uniqueIds = Array.from(new Set(nextIds));
    const users = recipients.filter((r) => uniqueIds.includes(r.id));
    const phones = Array.from(
      new Set(users.map((u) => u.phoneE164).filter((p) => Boolean(p && p.length >= 12)))
    );
    onChange?.({ selectedIds: uniqueIds, selectedUsers: users, phones });
  };

  const toggleUser = (user) => {
    if (!user.hasPhone) return;
    if (mode === 'single') {
      if (selectedIds.includes(user.id)) {
        emitSelection([]);
      } else {
        emitSelection([user.id]);
      }
      return;
    }
    if (selectedIds.includes(user.id)) {
      emitSelection(selectedIds.filter((id) => id !== user.id));
    } else {
      emitSelection([...selectedIds, user.id]);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? '8px' : '10px', textAlign: 'left' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
        <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
          <Users size={14} color="#0052CC" />
          {label}
        </label>
      </div>

      {/* Filtro somatório por Setor */}
      {setores.length > 0 && (
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setSelectedSetores([])}
            style={{
              border: selectedSetores.length === 0 ? '1.5px solid #0A224E' : '1px solid rgba(10, 34, 78, 0.14)',
              background: selectedSetores.length === 0 ? '#0A224E' : '#F8FAFC',
              color: selectedSetores.length === 0 ? '#FFFFFF' : '#475569',
              borderRadius: '999px',
              padding: '4px 10px',
              fontSize: '0.7rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Todos os setores
          </button>
          {setores.map((setor) => {
            const active = selectedSetores.includes(setor);
            return (
              <button
                key={setor}
                type="button"
                onClick={() => toggleSetor(setor)}
                style={{
                  border: active ? '1.5px solid #0052CC' : '1px solid rgba(10, 34, 78, 0.14)',
                  background: active ? '#EFF6FF' : '#FFFFFF',
                  color: active ? '#0052CC' : '#475569',
                  borderRadius: '999px',
                  padding: '4px 10px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {setor}
              </button>
            );
          })}
        </div>
      )}

      {/* Ticker clicável de Pessoas (Nome + Setor) */}
      <div
        style={{
          padding: compact ? '9px' : '11px',
          borderRadius: '16px',
          background: '#F8FAFC',
          border: '1px solid rgba(10, 34, 78, 0.10)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '7px',
          maxHeight: compact ? '138px' : '176px',
          overflowY: 'auto',
        }}
      >
        {loading ? (
          <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
            Carregando usuários de Admin &gt; Usuários...
          </span>
        ) : filteredRecipients.length === 0 ? (
          <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
            Nenhum usuário ativo encontrado neste setor.
          </span>
        ) : (
          filteredRecipients.map((u) => {
            const selected = selectedIds.includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                disabled={!u.hasPhone}
                title={
                  u.hasPhone
                    ? `${u.nome} — ${u.setor}`
                    : `${u.nome} não possui WhatsApp cadastrado em Admin > Usuários`
                }
                onClick={() => toggleUser(u)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '5px 10px 5px 5px',
                  borderRadius: '999px',
                  border: selected
                    ? '1.5px solid #0052CC'
                    : '1px solid rgba(10, 34, 78, 0.14)',
                  background: selected ? '#0052CC' : '#FFFFFF',
                  color: selected ? '#FFFFFF' : '#0A224E',
                  opacity: u.hasPhone ? 1 : 0.45,
                  cursor: u.hasPhone ? 'pointer' : 'not-allowed',
                  transition: 'all 0.15s ease',
                  textAlign: 'left',
                }}
              >
                {u.avatarUrl ? (
                  <img
                    src={u.avatarUrl}
                    alt={u.nome}
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '999px',
                      objectFit: 'cover',
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <span
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '999px',
                      background: selected ? 'rgba(255,255,255,0.22)' : '#EFF6FF',
                      color: selected ? '#FFFFFF' : '#0052CC',
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {getInitials(u.nome)}
                  </span>
                )}

                <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 700 }}>{u.nome}</span>
                  <span
                    style={{
                      fontSize: '0.64rem',
                      fontWeight: 500,
                      color: selected ? 'rgba(255,255,255,0.85)' : '#64748B',
                    }}
                  >
                    {u.hasPhone ? u.setor : 'Sem WhatsApp no cadastro'}
                  </span>
                </span>

                {selected && <Check size={13} strokeWidth={3} color="#FFD600" />}
              </button>
            );
          })
        )}
      </div>

      {/* Tickers Selecionados */}
      {selectedUsers.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
          <span style={{ fontSize: '0.69rem', fontWeight: 700, color: '#64748B' }}>
            Selecionados ({selectedUsers.length}):
          </span>
          {selectedUsers.map((u) => (
            <span
              key={u.id}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '3px 8px 3px 10px',
                borderRadius: '999px',
                background: '#EFF6FF',
                border: '1px solid rgba(0, 82, 204, 0.22)',
                color: '#0A224E',
                fontSize: '0.71rem',
                fontWeight: 700,
              }}
            >
              {u.nome}
              <span style={{ color: '#0052CC', fontWeight: 600 }}>• {u.setor}</span>
              <button
                type="button"
                aria-label={`Remover ${u.nome}`}
                onClick={() => toggleUser(u)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: '#475569',
                  display: 'inline-flex',
                  padding: 0,
                  cursor: 'pointer',
                }}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
