'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import CenteredModalPortal from '@/components/ui/CenteredModalPortal';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function AgendaBulkDeleteModal({ open, onClose, calendars = [], onDeleted, onNotify }) {
  const [startDate, setStartDate] = useState(todayKey);
  const [endDate, setEndDate] = useState(todayKey);
  const [calendarId, setCalendarId] = useState('all');
  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConfirmed(false);
    setPreview(null);
  }, [open]);

  useEffect(() => {
    if (!open || !startDate || !endDate || startDate > endDate) {
      setPreview(null);
      return;
    }

    let cancelled = false;
    setLoadingPreview(true);
    fetch(
      `/api/agenda/events/bulk-delete?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(
        endDate
      )}&calendarId=${encodeURIComponent(calendarId)}`,
      { cache: 'no-store' }
    )
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json?.success) {
          setPreview(json);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, startDate, endDate, calendarId]);

  const handleDelete = async (e) => {
    e.preventDefault();
    if (!confirmed || !preview || preview.count === 0) return;

    setDeleting(true);
    try {
      const res = await fetch('/api/agenda/events/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate,
          endDate,
          calendarId,
          confirm: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        onNotify?.(`${json.deletedCount} compromisso(s) excluído(s) do período selecionado.`);
        onDeleted?.();
        onClose?.();
      } else {
        onNotify?.(json?.error || 'Não foi possível excluir os eventos.');
      }
    } catch {
      onNotify?.('Erro de conexão ao excluir eventos.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <CenteredModalPortal open={open} onClose={onClose}>
      <motion.form
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleDelete}
            style={{
              width: '100%',
              maxWidth: '480px',
              background: '#FFFFFF',
              borderRadius: '26px',
              padding: '24px',
              border: '1px solid rgba(220, 38, 38, 0.22)',
              boxShadow: '0 24px 64px rgba(10, 34, 78, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              gap: '15px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '14px',
                    background: '#FEF2F2',
                    color: '#DC2626',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Trash2 size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: '#991B1B' }}>
                    Excluir Eventos por Período
                  </h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748B' }}>
                    Ação irreversível no banco e no Google Agenda vinculado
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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                  Data Inicial
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setConfirmed(false);
                  }}
                  style={{
                    width: '100%',
                    padding: '9px 11px',
                    borderRadius: '12px',
                    border: '1px solid rgba(10, 34, 78, 0.18)',
                    color: '#0A224E',
                    fontSize: '0.83rem',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                  Data Final
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setConfirmed(false);
                  }}
                  style={{
                    width: '100%',
                    padding: '9px 11px',
                    borderRadius: '12px',
                    border: '1px solid rgba(10, 34, 78, 0.18)',
                    color: '#0A224E',
                    fontSize: '0.83rem',
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#0A224E', marginBottom: '4px' }}>
                Agenda
              </label>
              <select
                value={calendarId}
                onChange={(e) => {
                  setCalendarId(e.target.value);
                  setConfirmed(false);
                }}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '12px',
                  border: '1px solid rgba(10, 34, 78, 0.18)',
                  background: '#FFFFFF',
                  color: '#0A224E',
                  fontSize: '0.83rem',
                  fontWeight: 600,
                }}
              >
                <option value="all">Todas as agendas</option>
                {calendars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Prévia */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: '14px',
                background: startDate > endDate || (preview && preview.count > 0) ? '#FEF2F2' : '#F8FAFC',
                border:
                  startDate > endDate || (preview && preview.count > 0)
                    ? '1px solid rgba(220, 38, 38, 0.25)'
                    : '1px solid rgba(10, 34, 78, 0.10)',
                fontSize: '0.79rem',
                color: '#1E293B',
              }}
            >
              {startDate > endDate ? (
                <div style={{ color: '#DC2626', fontWeight: 700 }}>
                  A data inicial deve ser anterior ou igual à data final.
                </div>
              ) : loadingPreview ? (
                <div style={{ color: '#64748B' }}>Calculando compromissos no período...</div>
              ) : preview ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 800, color: preview.count > 0 ? '#991B1B' : '#475569' }}>
                    {preview.count > 0 && <AlertTriangle size={15} color="#DC2626" />}
                    {preview.count === 0
                      ? 'Nenhum compromisso encontrado neste período.'
                      : `${preview.count} compromisso(s) serão removidos permanentemente.`}
                  </div>
                  {Array.isArray(preview.sample) && preview.sample.length > 0 && (
                    <ul style={{ margin: '8px 0 0', paddingLeft: '18px', color: '#475569', fontSize: '0.74rem' }}>
                      {preview.sample.map((item) => (
                        <li key={item.id}>
                          <strong>{item.title}</strong> ({item.calendarName})
                        </li>
                      ))}
                      {preview.count > preview.sample.length && (
                        <li>... e mais {preview.count - preview.sample.length} evento(s).</li>
                      )}
                    </ul>
                  )}
                </>
              ) : null}
            </div>

            {preview && preview.count > 0 && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '0.77rem',
                  fontWeight: 600,
                  color: '#991B1B',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: '#DC2626' }}
                />
                Confirmo a exclusão permanente dos {preview.count} compromisso(s) e sua remoção no Google Agenda.
              </label>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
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
                Cancelar
              </button>
              <button
                type="submit"
                disabled={deleting || !confirmed || !preview || preview.count === 0}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '10px 20px',
                  background:
                    !confirmed || !preview || preview.count === 0 ? '#FCA5A5' : '#DC2626',
                  color: '#FFFFFF',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor:
                    !confirmed || !preview || preview.count === 0 ? 'not-allowed' : 'pointer',
                }}
              >
                <Trash2 size={14} />
                {deleting ? 'Excluindo...' : 'Excluir Eventos'}
              </button>
            </div>
          </motion.form>
    </CenteredModalPortal>
  );
}
