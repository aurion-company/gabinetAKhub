'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Building2,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  FileText,
  Lightbulb,
  MapPin,
  MessageSquare,
  Paperclip,
  User,
  Users,
  Video,
  X,
  XCircle
} from 'lucide-react';

const STATUS_BADGE = {
  PENDENTE: { label: 'Aguardando Despacho', bg: '#F1F5F9', color: '#475569', border: '#CBD5E1' },
  APROVADO: { label: 'Aprovado pelo Deputado', bg: '#ECFDF5', color: '#047857', border: '#6EE7B7' },
  REPROVADO: { label: 'Reprovado', bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA' },
  PENSAR_EM_EQUIPE: { label: 'Em Deliberação Conjunta', bg: '#FEF9C3', color: '#713F12', border: '#FACC15' },
  REUNIAO_AGENDADA: { label: 'Reunião Agendada', bg: '#EFF6FF', color: '#0052CC', border: '#93C5FD' }
};

const TEAM_MEMBERS = [
  { id: 'Fabiana', label: 'Fabiana (Chefia)' },
  { id: 'Jurídico CLDF', label: 'Jurídico' },
  { id: 'Assessor Setorial', label: 'Assessor Setorial' },
  { id: 'Comunicação AK', label: 'Comunicação' },
  { id: 'Articulação Política', label: 'Articulação' }
];

function getTomorrowIsoDate() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function ProposalDecisionDrawer({ proposal, onClose, onSaved, onDecisionSaved }) {
  const [comment, setComment] = useState('');
  const [showMeetingForm, setShowMeetingForm] = useState(false);
  const [meetingDate, setMeetingDate] = useState(getTomorrowIsoDate());
  const [meetingTime, setMeetingTime] = useState('10:30');
  const [meetingFormat, setMeetingFormat] = useState('PRESENCIAL'); // 'PRESENCIAL' | 'ONLINE'
  const [participants, setParticipants] = useState(['Fabiana', 'Jurídico CLDF']);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!proposal) return;
    setComment(proposal.deputyComment || '');
    setShowMeetingForm(false);
    setErrorMsg('');
    setSuccessMsg('');
    if (proposal.meetingDate) {
      const dt = new Date(proposal.meetingDate);
      if (!Number.isNaN(dt.getTime())) {
        setMeetingDate(dt.toISOString().slice(0, 10));
        setMeetingTime(`${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`);
      }
    } else {
      setMeetingDate(getTomorrowIsoDate());
      setMeetingTime('10:30');
    }
    setMeetingFormat(proposal.meetingFormat || 'PRESENCIAL');
    setParticipants(
      Array.isArray(proposal.meetingParticipants) && proposal.meetingParticipants.length > 0
        ? proposal.meetingParticipants
        : ['Fabiana', 'Jurídico CLDF']
    );
  }, [proposal]);

  useEffect(() => {
    if (!proposal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [proposal, onClose]);

  const toggleParticipant = (name) => {
    setParticipants((prev) =>
      prev.includes(name) ? prev.filter((p) => p !== name) : [...prev, name]
    );
  };

  const handleDecision = async (decisionStatus) => {
    if (!proposal) return;
    setErrorMsg('');
    setSuccessMsg('');

    if (decisionStatus === 'REPROVADO' && !comment.trim()) {
      setErrorMsg('Informe uma orientação ou motivo curto para a equipe ajustar ou arquivar.');
      return;
    }

    if (decisionStatus === 'REUNIAO_AGENDADA' && !meetingDate) {
      setErrorMsg('Selecione a data da reunião.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/cockpit/decisions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proposalId: proposal.proposalId || proposal.id,
          proposalMeta: {
            proposalType: proposal.proposalType || proposal.type,
            proposalCode: proposal.proposalCode,
            title: proposal.title,
            ra: proposal.ra,
            sector: proposal.sector,
            authorName: proposal.authorName,
            summary: proposal.summary,
            fullText: proposal.fullText,
            impactNote: proposal.impactNote,
            targetModule: proposal.targetModule
          },
          decisionStatus,
          deputyComment: comment.trim(),
          meeting:
            decisionStatus === 'REUNIAO_AGENDADA'
              ? {
                  date: meetingDate,
                  time: meetingTime,
                  format: meetingFormat,
                  participants: participants.length > 0 ? participants : ['Fabiana']
                }
              : null
        })
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || 'Não foi possível registrar a decisão.');
        return;
      }

      setSuccessMsg(
        decisionStatus === 'REUNIAO_AGENDADA'
          ? 'Reunião agendada na Agenda do Mandato e equipe notificada.'
          : 'Decisão registrada e sincronizada com toda a equipe.'
      );

      // Notifica a Topbar e os painéis da equipe imediatamente
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('ak-team-notifications-updated', { detail: data.notification }));
        window.dispatchEvent(new CustomEvent('ak-decisions-updated', { detail: data.proposal }));
      }

      onSaved?.(data.proposal, data.meetingEvent);
      onDecisionSaved?.(data);
      setTimeout(() => {
        onClose?.();
      }, 650);
    } catch {
      setErrorMsg('Falha de conexão ao salvar decisão.');
    } finally {
      setSubmitting(false);
    }
  };

  const badge = STATUS_BADGE[proposal?.decisionStatus || 'PENDENTE'] || STATUS_BADGE.PENDENTE;

  return (
    <AnimatePresence>
      {proposal && (
        <motion.div
          key="proposal-drawer-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1300,
            background: 'rgba(10, 34, 78, 0.36)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            display: 'flex',
            justifyContent: 'flex-end'
          }}
        >
          <motion.aside
            key="proposal-drawer-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '620px',
              height: '100%',
              background: 'rgba(255, 255, 255, 0.96)',
              backdropFilter: 'blur(26px)',
              WebkitBackdropFilter: 'blur(26px)',
              borderLeft: '1px solid rgba(10, 34, 78, 0.1)',
              boxShadow: '-24px 0 60px rgba(10, 34, 78, 0.2)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            {/* CABEÇALHO DO DRAWER */}
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1px solid rgba(10, 34, 78, 0.08)',
                background: 'linear-gradient(135deg, #0A224E 0%, #0052CC 100%)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '12px'
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      padding: '3px 10px',
                      borderRadius: '999px',
                      background: 'rgba(255, 214, 0, 0.22)',
                      border: '1px solid rgba(255, 214, 0, 0.55)',
                      color: '#FFD600',
                      fontSize: '0.7rem',
                      fontWeight: 800
                    }}
                  >
                    {proposal.proposalType || proposal.type}
                  </span>
                  {proposal.proposalCode && (
                    <span
                      style={{
                        padding: '3px 9px',
                        borderRadius: '999px',
                        background: 'rgba(255, 255, 255, 0.15)',
                        color: '#FFFFFF',
                        fontSize: '0.7rem',
                        fontWeight: 700
                      }}
                    >
                      {proposal.proposalCode}
                    </span>
                  )}
                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: '999px',
                      background: badge.bg,
                      color: badge.color,
                      fontSize: '0.68rem',
                      fontWeight: 800
                    }}
                  >
                    {badge.label}
                  </span>
                </div>

                <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, lineHeight: 1.32, color: '#FFFFFF' }}>
                  {proposal.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                style={{
                  border: '1px solid rgba(255,255,255,0.22)',
                  background: 'rgba(255,255,255,0.12)',
                  color: '#FFFFFF',
                  width: 34,
                  height: 34,
                  borderRadius: '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  flexShrink: 0
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* CORPO ROLÁVEL */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* METADADOS ESTRUTURADOS */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '10px'
                }}
              >
                <div style={{ padding: '11px 13px', borderRadius: '14px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.68rem', fontWeight: 700, color: '#64748B' }}>
                    <MapPin size={12} color="#0052CC" /> Região Administrativa
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0A224E', marginTop: '3px' }}>
                    {proposal.ra || 'Distrito Federal'}
                  </div>
                </div>

                <div style={{ padding: '11px 13px', borderRadius: '14px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.68rem', fontWeight: 700, color: '#64748B' }}>
                    <Building2 size={12} color="#0052CC" /> Setor / Autor
                  </div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0A224E', marginTop: '3px' }}>
                    {proposal.sector || proposal.authorName || 'Gabinete AK'}
                  </div>
                </div>

                <div style={{ padding: '11px 13px', borderRadius: '14px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.68rem', fontWeight: 700, color: '#64748B' }}>
                    <Calendar size={12} color="#0052CC" /> Data
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0A224E', marginTop: '3px', fontVariantNumeric: 'tabular-nums' }}>
                    {proposal.date
                      ? new Date(`${proposal.date}T12:00:00`).toLocaleDateString('pt-BR')
                      : new Date().toLocaleDateString('pt-BR')}
                  </div>
                </div>
              </div>

              {/* RESUMO EXECUTIVO */}
              {proposal.summary && (
                <div
                  style={{
                    padding: '14px 16px',
                    borderRadius: '16px',
                    background: '#EFF6FF',
                    border: '1px solid rgba(0, 82, 204, 0.16)'
                  }}
                >
                  <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0052CC', marginBottom: '5px', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                    Resumo Executivo
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.55, color: '#0A224E', fontWeight: 500 }}>
                    {proposal.summary}
                  </p>
                </div>
              )}

              {/* TEXTO COMPLETO / DETALHES DA PROPOSTA */}
              <div
                style={{
                  padding: '15px 16px',
                  borderRadius: '16px',
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 800, color: '#0A224E' }}>
                    <FileText size={14} color="#0052CC" /> Detalhes &amp; Minuta da Proposta
                  </span>
                  {proposal.authorName && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.7rem', color: '#64748B', fontWeight: 600 }}>
                      <User size={11} /> {proposal.authorName}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontSize: '0.82rem',
                    lineHeight: 1.62,
                    color: '#334155',
                    whiteSpace: 'pre-line'
                  }}
                >
                  {proposal.fullText || proposal.summary || 'Sem texto complementar anexado.'}
                </div>

                {proposal.impactNote && (
                  <div
                    style={{
                      marginTop: '12px',
                      padding: '10px 12px',
                      borderRadius: '12px',
                      background: '#FEFCE8',
                      border: '1px solid #FDE047',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: '#713F12'
                    }}
                  >
                    Impacto &amp; Justificativa: {proposal.impactNote}
                  </div>
                )}

                {proposal.attachmentUrl && (
                  <a
                    href={proposal.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      marginTop: '10px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      color: '#0052CC',
                      textDecoration: 'none'
                    }}
                  >
                    <Paperclip size={13} /> Abrir minuta / anexo completo
                  </a>
                )}
              </div>

              {/* REUNIÃO JÁ AGENDADA (SE EXISTIR) */}
              {proposal.decisionStatus === 'REUNIAO_AGENDADA' && proposal.meetingDate && (
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: '14px',
                    background: '#EFF6FF',
                    border: '1px solid #93C5FD',
                    fontSize: '0.78rem',
                    color: '#0A224E'
                  }}
                >
                  <strong>Reunião agendada na Agenda do AK:</strong>{' '}
                  {new Date(proposal.meetingDate).toLocaleString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}{' '}
                  • {proposal.meetingFormat === 'ONLINE' ? 'Online' : 'Presencial'}
                  {Array.isArray(proposal.meetingParticipants) && proposal.meetingParticipants.length > 0 && (
                    <div style={{ marginTop: '3px', color: '#475569', fontSize: '0.74rem' }}>
                      Participantes: {proposal.meetingParticipants.join(', ')}
                    </div>
                  )}
                </div>
              )}

              {/* CAMPO OPCIONAL DE COMENTÁRIO / ORIENTAÇÃO DO DEPUTADO */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label
                  htmlFor="deputy-comment"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '0.77rem',
                    fontWeight: 800,
                    color: '#0A224E'
                  }}
                >
                  <MessageSquare size={14} color="#0052CC" />
                  Orientação ou Comentário para a Equipe <span style={{ fontWeight: 500, color: '#64748B' }}>(opcional)</span>
                </label>
                <textarea
                  id="deputy-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Ex.: Protocolar hoje com cópia para a Administração Regional, ou ajustar o trecho do prazo..."
                  style={{
                    width: '100%',
                    borderRadius: '14px',
                    border: '1px solid #CBD5E1',
                    padding: '11px 13px',
                    fontSize: '0.82rem',
                    color: '#0A224E',
                    background: '#FFFFFF',
                    resize: 'vertical',
                    outline: 'none',
                    fontFamily: 'inherit'
                  }}
                />
              </div>

              {/* MINI-SELETOR RÁPIDO DE REUNIÃO */}
              <AnimatePresence>
                {showMeetingForm && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{
                      overflow: 'hidden',
                      borderRadius: '18px',
                      background: '#F8FAFC',
                      border: '1.5px solid #2B7DE9',
                      padding: '15px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 800, color: '#0A224E' }}>
                        <CalendarPlus size={15} color="#0052CC" />
                        Agendar Reunião sobre esta Pauta
                      </span>
                      <span style={{ fontSize: '0.69rem', fontWeight: 700, color: '#0052CC' }}>
                        Cria direto na Agenda do AK
                      </span>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                          Data
                        </label>
                        <input
                          type="date"
                          value={meetingDate}
                          onChange={(e) => setMeetingDate(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 10px',
                            borderRadius: '10px',
                            border: '1px solid #CBD5E1',
                            fontSize: '0.8rem',
                            color: '#0A224E',
                            background: '#FFFFFF'
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
                          Horário
                        </label>
                        <input
                          type="time"
                          value={meetingTime}
                          onChange={(e) => setMeetingTime(e.target.value)}
                          style={{
                            width: '100%',
                            padding: '8px 10px',
                            borderRadius: '10px',
                            border: '1px solid #CBD5E1',
                            fontSize: '0.8rem',
                            color: '#0A224E',
                            background: '#FFFFFF'
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <span style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: '5px' }}>
                        Formato
                      </span>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        {[
                          { id: 'PRESENCIAL', label: 'Presencial', icon: MapPin },
                          { id: 'ONLINE', label: 'Online', icon: Video }
                        ].map((fmt) => {
                          const Icon = fmt.icon;
                          const active = meetingFormat === fmt.id;
                          return (
                            <button
                              key={fmt.id}
                              type="button"
                              onClick={() => setMeetingFormat(fmt.id)}
                              style={{
                                flex: 1,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                                padding: '8px 12px',
                                borderRadius: '12px',
                                border: active ? '1.5px solid #0052CC' : '1px solid #CBD5E1',
                                background: active ? '#EFF6FF' : '#FFFFFF',
                                color: active ? '#0052CC' : '#475569',
                                fontSize: '0.76rem',
                                fontWeight: 800,
                                cursor: 'pointer'
                              }}
                            >
                              <Icon size={14} /> {fmt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.7rem', fontWeight: 700, color: '#475569', marginBottom: '6px' }}>
                        <Users size={12} /> Participantes da Equipe
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {TEAM_MEMBERS.map((m) => {
                          const selected = participants.includes(m.id);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => toggleParticipant(m.id)}
                              style={{
                                border: selected ? '1px solid #0A224E' : '1px solid #CBD5E1',
                                background: selected ? '#0A224E' : '#FFFFFF',
                                color: selected ? '#FFD600' : '#475569',
                                borderRadius: '999px',
                                padding: '5px 11px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision('REUNIAO_AGENDADA')}
                      style={{
                        border: 'none',
                        borderRadius: '12px',
                        padding: '10px 14px',
                        background: '#0052CC',
                        color: '#FFFFFF',
                        fontSize: '0.8rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '7px'
                      }}
                    >
                      <Clock size={15} />
                      {submitting ? 'Agendando...' : 'Confirmar Reunião na Agenda do AK'}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              {errorMsg && (
                <div style={{ padding: '10px 13px', borderRadius: '12px', background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', fontSize: '0.77rem', fontWeight: 700 }}>
                  {errorMsg}
                </div>
              )}

              {successMsg && (
                <div style={{ padding: '10px 13px', borderRadius: '12px', background: '#ECFDF5', border: '1px solid #6EE7B7', color: '#047857', fontSize: '0.77rem', fontWeight: 700 }}>
                  {successMsg}
                </div>
              )}
            </div>

            {/* BARRA FIXA INFERIOR — 4 AÇÕES DIRETAS DE DECISÃO DO DEPUTADO */}
            <div
              style={{
                padding: '16px 24px 20px',
                borderTop: '1px solid rgba(10, 34, 78, 0.08)',
                background: 'rgba(248, 250, 252, 0.96)',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '10px'
              }}
            >
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDecision('APROVADO')}
                style={{
                  border: 'none',
                  borderRadius: '14px',
                  padding: '11px 14px',
                  background: 'linear-gradient(135deg, #059669 0%, #0052CC 100%)',
                  color: '#FFFFFF',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px',
                  boxShadow: '0 8px 18px rgba(0, 82, 204, 0.2)'
                }}
              >
                <CheckCircle2 size={16} /> Aprovar
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDecision('REPROVADO')}
                style={{
                  border: '1px solid #FECACA',
                  borderRadius: '14px',
                  padding: '11px 14px',
                  background: '#FEF2F2',
                  color: '#B91C1C',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px'
                }}
              >
                <XCircle size={16} /> Reprovar
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDecision('PENSAR_EM_EQUIPE')}
                style={{
                  border: '1px solid #EAB308',
                  borderRadius: '14px',
                  padding: '11px 14px',
                  background: '#FFD600',
                  color: '#0A224E',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px'
                }}
              >
                <Lightbulb size={16} /> Pensar em Equipe
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowMeetingForm((v) => !v)}
                style={{
                  border: showMeetingForm ? '1.5px solid #0A224E' : '1px solid rgba(0, 82, 204, 0.25)',
                  borderRadius: '14px',
                  padding: '11px 14px',
                  background: showMeetingForm ? '#0A224E' : '#EFF6FF',
                  color: showMeetingForm ? '#FFFFFF' : '#0052CC',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '7px'
                }}
              >
                <CalendarPlus size={16} /> Marcar Reunião
              </button>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
