'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Check, Move, Send, Settings, X } from 'lucide-react';
import CenteredModalPortal from '@/components/ui/CenteredModalPortal';
import TeamRecipientTicker from '@/components/ui/TeamRecipientTicker';

const NOTIFY_HOURS = Array.from({ length: 15 }, (_, idx) => idx + 6); // 06:00 .. 20:00

export default function AgendaSettingsModal({
  open,
  onClose,
  calendars = [],
  initialSettings,
  onSaved,
  onNotify,
}) {
  const [dailyNotifyEnabled, setDailyNotifyEnabled] = useState(false);
  const [notifyHour, setNotifyHour] = useState(7);
  const [notifyCalendarIds, setNotifyCalendarIds] = useState([]);
  const [notifyPhones, setNotifyPhones] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [allowDragAndDrop, setAllowDragAndDrop] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDailyNotifyEnabled(Boolean(initialSettings?.dailyNotifyEnabled));
    setNotifyHour(
      Number.isFinite(Number(initialSettings?.notifyHour)) ? Number(initialSettings.notifyHour) : 7
    );
    setNotifyCalendarIds(
      Array.isArray(initialSettings?.notifyCalendarIds) ? initialSettings.notifyCalendarIds : []
    );
    setNotifyPhones(
      Array.isArray(initialSettings?.notifyPhones) ? initialSettings.notifyPhones : []
    );
    setAllowDragAndDrop(
      initialSettings?.allowDragAndDrop !== undefined
        ? Boolean(initialSettings.allowDragAndDrop)
        : true
    );
  }, [open, initialSettings]);

  const handleRecipientsLoaded = useCallback(
    (list) => {
      const savedPhones = Array.isArray(initialSettings?.notifyPhones)
        ? initialSettings.notifyPhones
        : [];
      if (savedPhones.length === 0) {
        setSelectedUserIds([]);
        return;
      }
      const matchedIds = list
        .filter((u) => u.hasPhone && savedPhones.includes(u.phoneE164))
        .map((u) => u.id);
      setSelectedUserIds(matchedIds);
    },
    [initialSettings]
  );

  const toggleCalendarId = (calId) => {
    setNotifyCalendarIds((prev) =>
      prev.includes(calId) ? prev.filter((id) => id !== calId) : [...prev, calId]
    );
  };

  const handleTestDailyNotify = async () => {
    if (notifyPhones.length === 0) {
      onNotify?.('Selecione ao menos uma pessoa da equipe no ticker para enviar o teste.');
      return;
    }
    setTesting(true);
    try {
      const res = await fetch('/api/agenda/cron/daily-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testOnly: true,
          notifyPhones,
          notifyCalendarIds,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        const sentDirect = (json.deliveries || []).some((d) => d.status === 'SENT');
        if (sentDirect) {
          onNotify?.(`Resumo diário de teste enviado para ${json.deliveries.length} destinatário(s)!`);
        } else if (json.deliveries?.[0]?.whatsappUrl) {
          window.open(json.deliveries[0].whatsappUrl, '_blank', 'noopener,noreferrer');
          onNotify?.('WhatsApp API não conectada: abrimos o resumo pronto no WhatsApp Web.');
        } else {
          onNotify?.('Resumo diário gerado com sucesso (modo simulação).');
        }
      } else {
        onNotify?.(json?.error || 'Não foi possível testar o envio diário.');
      }
    } catch {
      onNotify?.('Erro de conexão ao testar notificação diária.');
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        dailyNotifyEnabled,
        notifyHour: Number(notifyHour),
        notifyCalendarIds,
        notifyPhones,
        allowDragAndDrop,
      };
      const res = await fetch('/api/agenda/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.settings) {
        onSaved?.(json.settings);
        onNotify?.('Configurações da Agenda salvas com sucesso!');
        onClose?.();
      } else {
        onNotify?.(json?.error || 'Erro ao salvar configurações da Agenda.');
      }
    } catch {
      onNotify?.('Erro de conexão ao salvar configurações.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <CenteredModalPortal open={open} onClose={onClose}>
      <motion.form
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
        style={{
          width: '100%',
          maxWidth: '600px',
          maxHeight: '92vh',
          overflowY: 'auto',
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
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '14px',
                background: '#EFF6FF',
                color: '#0052CC',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Settings size={20} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800, color: '#0A224E' }}>
                Configurações da Agenda
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: '#64748B' }}>
                Notificação diária (&quot;Agenda do dia&quot;), destinatários por nome/setor e arrastar/soltar
              </p>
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
              width: '34px',
              height: '34px',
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

        {/* Notificação diária */}
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '13px 15px',
            borderRadius: '16px',
            background: dailyNotifyEnabled ? '#EFF6FF' : '#F8FAFC',
            border: dailyNotifyEnabled ? '1.5px solid #0052CC' : '1px solid rgba(10, 34, 78, 0.10)',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Bell size={17} color={dailyNotifyEnabled ? '#0052CC' : '#64748B'} />
            <div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0A224E' }}>
                Notificar diariamente (Agenda do dia)
              </div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                Envia automaticamente um resumo diário dos compromissos no WhatsApp
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={dailyNotifyEnabled}
            onChange={(e) => setDailyNotifyEnabled(e.target.checked)}
            style={{ width: '18px', height: '18px', accentColor: '#0052CC', cursor: 'pointer' }}
          />
        </label>

        {/* Horário de Notificação */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', alignItems: 'end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
              Horário de Notificação (Brasília)
            </label>
            <select
              value={notifyHour}
              onChange={(e) => setNotifyHour(Number(e.target.value))}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '12px',
                border: '1px solid rgba(10, 34, 78, 0.18)',
                background: '#FFFFFF',
                color: '#0A224E',
                fontSize: '0.84rem',
                fontWeight: 600,
              }}
            >
              {NOTIFY_HOURS.map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00 ({h} horas)
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleTestDailyNotify}
            disabled={testing}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              padding: '10px 14px',
              borderRadius: '12px',
              border: '1px solid rgba(22, 163, 74, 0.35)',
              background: '#ECFDF5',
              color: '#065F46',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Send size={14} />
            {testing ? 'Enviando teste...' : 'Enviar teste agora'}
          </button>
        </div>

        {/* Multi-select Agendas */}
        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0A224E' }}>
              Agenda a ser notificada
            </label>
            <button
              type="button"
              onClick={() => setNotifyCalendarIds([])}
              style={{
                border: 'none',
                background: 'transparent',
                color: '#0052CC',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {notifyCalendarIds.length === 0 ? 'Todas selecionadas' : 'Selecionar todas'}
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
            {calendars.map((cal) => {
              const selected =
                notifyCalendarIds.length === 0 || notifyCalendarIds.includes(cal.id);
              const explicitlyOn = notifyCalendarIds.includes(cal.id);
              return (
                <button
                  key={cal.id}
                  type="button"
                  onClick={() => toggleCalendarId(cal.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 11px',
                    borderRadius: '999px',
                    border: explicitlyOn
                      ? `1.5px solid ${cal.color || '#0052CC'}`
                      : '1px solid rgba(10, 34, 78, 0.14)',
                    background: explicitlyOn ? '#EFF6FF' : selected ? '#F8FAFC' : '#FFFFFF',
                    color: selected ? '#0A224E' : '#64748B',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      width: '9px',
                      height: '9px',
                      borderRadius: '999px',
                      background: cal.color || '#0052CC',
                    }}
                  />
                  {cal.name}
                  {explicitlyOn && <Check size={12} color="#0052CC" />}
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#64748B', marginTop: '4px' }}>
            Deixe nenhuma marcada para incluir automaticamente todas as agendas no resumo diário.
          </div>
        </div>

        {/* Ticker de Destinatários (Nome + Setor vindo de Admin > Usuários) */}
        <TeamRecipientTicker
          mode="multi"
          selectedIds={selectedUserIds}
          onRecipientsLoaded={handleRecipientsLoaded}
          label="Quem recebe a notificação (Nome e Setor)"
          onChange={({ selectedIds: nextIds, phones }) => {
            setSelectedUserIds(nextIds);
            setNotifyPhones(phones);
          }}
        />

        <hr style={{ border: 'none', borderTop: '1px solid rgba(10, 34, 78, 0.10)', margin: '2px 0' }} />

        {/* Arrastar e soltar */}
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            padding: '12px 14px',
            borderRadius: '14px',
            background: '#F8FAFC',
            border: '1px solid rgba(10, 34, 78, 0.10)',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Move size={17} color="#0052CC" />
            <div>
              <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#0A224E' }}>
                Permitir arrastar e soltar eventos
              </div>
              <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                Reagende compromissos movendo os cards entre horários ou dias
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={allowDragAndDrop}
            onChange={(e) => setAllowDragAndDrop(e.target.checked)}
            style={{ width: '18px', height: '18px', accentColor: '#0052CC', cursor: 'pointer' }}
          />
        </label>

        {/* Footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: '1px solid rgba(10, 34, 78, 0.16)',
              background: '#FFFFFF',
              color: '#475569',
              borderRadius: '999px',
              padding: '10px 20px',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            style={{
              border: 'none',
              background: 'linear-gradient(135deg, #0052CC 0%, #2B7DE9 100%)',
              color: '#FFFFFF',
              borderRadius: '999px',
              padding: '10px 22px',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 8px 20px rgba(0, 82, 204, 0.24)',
            }}
          >
            {saving ? 'Salvando...' : 'Salvar'}
          </button>
        </div>
      </motion.form>
    </CenteredModalPortal>
  );
}
