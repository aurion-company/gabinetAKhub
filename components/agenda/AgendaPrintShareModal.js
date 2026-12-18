'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Copy, MessageCircle, Printer, X } from 'lucide-react';
import CenteredModalPortal from '@/components/ui/CenteredModalPortal';
import TeamRecipientTicker from '@/components/ui/TeamRecipientTicker';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatDateKeyLocal(d) {
  const dt = d instanceof Date ? d : new Date();
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function openCleanPrintWindow({ periodLabel, calendarLabel, events }) {
  const win = window.open('', '_blank', 'width=920,height=700');
  if (!win) {
    window.print();
    return;
  }

  const fmtDate = (iso) =>
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  const fmtTime = (iso) =>
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(iso));

  const rowsHtml =
    events.length === 0
      ? `<tr><td colspan="5" style="text-align:center;padding:24px;color:#64748B;">Nenhum compromisso encontrado neste período.</td></tr>`
      : events
          .map(
            (ev) => `
          <tr>
            <td style="white-space:nowrap;font-weight:600;">${escapeHtml(fmtDate(ev.startDate))}</td>
            <td style="white-space:nowrap;">${escapeHtml(fmtTime(ev.startDate))} – ${escapeHtml(fmtTime(ev.endDate))}</td>
            <td>
              <div style="font-weight:700;color:#0A224E;">${escapeHtml(ev.title)}</div>
              ${ev.commission ? `<div style="font-size:11px;color:#0052CC;">${escapeHtml(ev.commission)}</div>` : ''}
              ${ev.description ? `<div style="font-size:11px;color:#475569;margin-top:2px;">${escapeHtml(ev.description)}</div>` : ''}
            </td>
            <td>${escapeHtml(ev.location || 'Brasília — DF')}</td>
            <td>${escapeHtml(ev.hostName || 'Gabinete AK')}</td>
          </tr>`
          )
          .join('');

  win.document.write(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Agenda do Mandato — ${escapeHtml(periodLabel)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0A224E; margin: 0; padding: 0; }
    .header { display:flex; justify-content:space-between; align-items:flex-end; border-bottom: 3px solid #0052CC; padding-bottom: 12px; margin-bottom: 18px; }
    .title { font-size: 20px; font-weight: 800; margin: 0; color: #0A224E; }
    .sub { font-size: 12px; color: #475569; margin-top: 4px; }
    .badge { font-size: 11px; font-weight: 700; background: #EFF6FF; color: #0052CC; padding: 5px 10px; border-radius: 999px; border: 1px solid #BFDBFE; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { background: #0A224E; color: #fff; text-align: left; padding: 9px 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
    td { padding: 9px 10px; border-bottom: 1px solid #E2E8F0; vertical-align: top; color: #1E293B; }
    tr:nth-child(even) td { background: #F8FAFC; }
    .footer { margin-top: 20px; font-size: 10px; color: #64748B; text-align: right; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">Agenda do Mandato — Deputado André Kubitschek</h1>
      <div class="sub">${escapeHtml(periodLabel)} • Filtro: <strong>${escapeHtml(calendarLabel)}</strong></div>
    </div>
    <div class="badge">${events.length} compromisso(s)</div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Data</th>
        <th>Horário</th>
        <th>Compromisso</th>
        <th>Local / RA</th>
        <th>Recepção / Contato</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="footer">Gabinete do Deputado Distrital André Kubitschek — CLDF • Impresso em ${new Date().toLocaleString('pt-BR')}</div>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`);
  win.document.close();
}

export default function AgendaPrintShareModal({
  open,
  onClose,
  calendars = [],
  selectedDate,
  defaultViewMode = 'Semanal',
  onNotify,
}) {
  const [calendarId, setCalendarId] = useState('all');
  const [whatsappRange, setWhatsappRange] = useState(() =>
    defaultViewMode === 'Diário' ? 'day' : defaultViewMode === 'Mensal' ? 'month' : 'week'
  );
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [selectedRecipients, setSelectedRecipients] = useState([]);
  const [selectedPhones, setSelectedPhones] = useState([]);
  const [loadingAction, setLoadingAction] = useState('');

  const fetchExport = async (range) => {
    const dateKey = formatDateKeyLocal(selectedDate);
    const res = await fetch(
      `/api/agenda/export?calendarId=${encodeURIComponent(calendarId)}&range=${encodeURIComponent(
        range
      )}&date=${encodeURIComponent(dateKey)}`,
      { cache: 'no-store' }
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.success) {
      throw new Error(json?.error || 'Não foi possível gerar os dados da agenda.');
    }
    return json;
  };

  const handlePrint = async (range) => {
    setLoadingAction(`print-${range}`);
    try {
      const data = await fetchExport(range);
      openCleanPrintWindow({
        periodLabel: data.periodLabel,
        calendarLabel: data.calendarLabel,
        events: data.events || [],
      });
    } catch (err) {
      onNotify?.(err?.message || 'Erro ao preparar impressão.');
    } finally {
      setLoadingAction('');
    }
  };

  const handleSendWhatsApp = async () => {
    setLoadingAction('whatsapp');
    try {
      const data = await fetchExport(whatsappRange);

      if (selectedPhones.length === 0) {
        window.open(data.whatsappShareUrl, '_blank', 'noopener,noreferrer');
        onNotify?.(`Resumo (${data.periodLabel}) aberto no WhatsApp!`);
        return;
      }

      if (selectedPhones.length === 1) {
        const targetUrl = `https://wa.me/${selectedPhones[0]}?text=${encodeURIComponent(data.whatsappText)}`;
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
        onNotify?.(
          `Resumo (${data.periodLabel}) aberto no WhatsApp para ${
            selectedRecipients.map((r) => r.nome).join(', ')
          }!`
        );
        return;
      }

      // Múltiplos destinatários: tenta envio direto via API WhatsApp; se não conectada, abre links wa.me
      const sendRes = await fetch('/api/agenda/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phones: selectedPhones, text: data.whatsappText }),
      });
      const sendJson = await sendRes.json().catch(() => ({}));

      if (sendRes.ok && sendJson?.sentDirect) {
        onNotify?.(
          `Agenda (${data.periodLabel}) enviada no WhatsApp para ${sendJson.sentDirectCount} destinatário(s)!`
        );
      } else {
        const deliveries = Array.isArray(sendJson?.deliveries) ? sendJson.deliveries : [];
        deliveries.forEach((d, idx) => {
          setTimeout(() => {
            window.open(d.whatsappUrl, '_blank', 'noopener,noreferrer');
          }, idx * 250);
        });
        onNotify?.(
          `WhatsApp aberto para ${selectedRecipients.length} contato(s) selecionado(s)!`
        );
      }
    } catch (err) {
      onNotify?.(err?.message || 'Erro ao montar texto para WhatsApp.');
    } finally {
      setLoadingAction('');
    }
  };

  const handleCopyText = async () => {
    setLoadingAction('copy');
    try {
      const data = await fetchExport(whatsappRange);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(data.whatsappText);
        onNotify?.('Texto da agenda copiado para a área de transferência!');
      } else {
        onNotify?.('Copie manualmente pelo link do WhatsApp.');
      }
    } catch (err) {
      onNotify?.(err?.message || 'Erro ao copiar texto.');
    } finally {
      setLoadingAction('');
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
              maxWidth: '460px',
              background: '#FFFFFF',
              borderRadius: '26px',
              padding: '28px 24px 24px',
              border: '1px solid rgba(10, 34, 78, 0.10)',
              boxShadow: '0 24px 64px rgba(10, 34, 78, 0.28)',
              position: 'relative',
              textAlign: 'center',
            }}
          >
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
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

            <div
              style={{
                width: '60px',
                height: '60px',
                margin: '0 auto 14px',
                borderRadius: '20px',
                background: '#EFF6FF',
                color: '#0052CC',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Printer size={28} />
            </div>

            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#0A224E' }}>
              Imprimir Agenda
            </h3>
            <p style={{ margin: '6px 0 18px', fontSize: '0.82rem', color: '#64748B' }}>
              Selecione uma das modalidades para imprimir a agenda.
            </p>

            {/* Select de filtro */}
            <div style={{ textAlign: 'left', marginBottom: '16px' }}>
              <label style={{ display: 'block', fontSize: '0.73rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                Filtrar por agenda
              </label>
              <select
                value={calendarId}
                onChange={(e) => setCalendarId(e.target.value)}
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
                <option value="all">Todas as agendas</option>
                {calendars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Botões Dia | Semana | Mês | Fechar */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '18px' }}>
              {[
                { key: 'day', label: 'Dia' },
                { key: 'week', label: 'Semana' },
                { key: 'month', label: 'Mês' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={Boolean(loadingAction)}
                  onClick={() => handlePrint(opt.key)}
                  style={{
                    border: 'none',
                    borderRadius: '12px',
                    padding: '11px 6px',
                    background: '#0052CC',
                    color: '#FFFFFF',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {loadingAction === `print-${opt.key}` ? '...' : opt.label}
                </button>
              ))}
              <button
                type="button"
                onClick={onClose}
                style={{
                  border: '1px solid rgba(10, 34, 78, 0.16)',
                  borderRadius: '12px',
                  padding: '11px 6px',
                  background: '#F8FAFC',
                  color: '#475569',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Fechar
              </button>
            </div>

            {/* Divisor OU */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <span style={{ flex: 1, height: '1px', background: 'rgba(10, 34, 78, 0.12)' }} />
              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748B', letterSpacing: '0.08em' }}>
                OU
              </span>
              <span style={{ flex: 1, height: '1px', background: 'rgba(10, 34, 78, 0.12)' }} />
            </div>

            {/* Seletor rápido do período para WhatsApp */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', marginBottom: '12px' }}>
              {[
                { key: 'day', label: 'Dia' },
                { key: 'week', label: 'Semana' },
                { key: 'month', label: 'Mês' },
              ].map((opt) => {
                const active = whatsappRange === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setWhatsappRange(opt.key)}
                    style={{
                      border: active ? '1.5px solid #16A34A' : '1px solid rgba(10, 34, 78, 0.14)',
                      background: active ? '#ECFDF5' : '#FFFFFF',
                      color: active ? '#15803D' : '#475569',
                      borderRadius: '999px',
                      padding: '4px 12px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div style={{ marginBottom: '12px' }}>
              <TeamRecipientTicker
                mode="multi"
                compact
                selectedIds={selectedUserIds}
                label="Enviar para (opcional — Nome e Setor)"
                onChange={({ selectedIds: nextIds, selectedUsers, phones }) => {
                  setSelectedUserIds(nextIds);
                  setSelectedRecipients(selectedUsers);
                  setSelectedPhones(phones);
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                disabled={Boolean(loadingAction)}
                onClick={handleSendWhatsApp}
                style={{
                  flex: 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '12px 18px',
                  background: 'linear-gradient(135deg, #16A34A 0%, #15803D 100%)',
                  color: '#FFFFFF',
                  fontSize: '0.88rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 8px 20px rgba(22, 163, 74, 0.25)',
                }}
              >
                <MessageCircle size={18} />
                {loadingAction === 'whatsapp'
                  ? 'Gerando...'
                  : selectedRecipients.length === 1
                    ? `Enviar para ${selectedRecipients[0].nome}`
                    : selectedRecipients.length > 1
                      ? `Enviar para ${selectedRecipients.length} selecionados`
                      : 'Enviar via WhatsApp'}
              </button>

              <button
                type="button"
                title="Copiar texto formatado"
                disabled={Boolean(loadingAction)}
                onClick={handleCopyText}
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '999px',
                  border: '1px solid rgba(10, 34, 78, 0.16)',
                  background: '#F8FAFC',
                  color: '#0A224E',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <Copy size={16} />
              </button>
            </div>
          </motion.div>
    </CenteredModalPortal>
  );
}
