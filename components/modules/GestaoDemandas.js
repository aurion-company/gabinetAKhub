'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import {
  ClipboardList,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Inbox,
  FileText,
  RefreshCw,
  MessageCircle,
  Send,
  X,
  Image as ImageIcon,
  AlertTriangle,
  MapPin,
  Tag,
  User,
  ExternalLink,
  Loader2,
  Sparkles,
  Edit3,
  Trash2,
  Mail,
  Tags
} from 'lucide-react';
import { DF_REGIOES_ADMINISTRATIVAS } from '@/lib/mandato-vivo-data';
import {
  DEMAND_STATUS_META,
  DEFAULT_STATUS_TEMPLATES,
  interpolateTemplate,
  formatWhatsAppDisplay,
  normalizeDemandStatus
} from '@/lib/whatsapp-service';

const DemandLocationMap = dynamic(() => import('./DemandLocationMap'), { ssr: false });

const STAGE_ORDER = [
  'RECEBIDA',
  'EM_ANALISE',
  'OFICIO_GDF',
  'EM_EXECUCAO',
  'CONCLUIDA',
  'ARQUIVADA'
];

const WHATSAPP_BADGE = {
  SENT: { label: 'Enviado', color: '#10B981', bg: 'rgba(16,185,129,0.16)' },
  SIMULATED: { label: 'Registrado (simulado)', color: '#38BDF8', bg: 'rgba(56,189,248,0.16)' },
  FAILED: { label: 'Falha no envio', color: '#EF4444', bg: 'rgba(239,68,68,0.16)' },
  NO_WHATSAPP: { label: 'Sem WhatsApp vinculado', color: '#94A3B8', bg: 'rgba(148,163,184,0.14)' }
};

const TAG_COLOR_PRESETS = ['#06B6D4', '#10B981', '#3B82F6', '#8B5CF6', '#F59E0B', '#EF4444', '#EC4899'];

function extractGeoFromDemand(demand) {
  const desc = String(demand?.description || '');
  const mapsMatch = desc.match(/https?:\/\/maps\.google\.com\/\?q=(-?\d+\.\d+),(-?\d+\.\d+)/i);
  const addrMatch = desc.match(/Endere[çc]o:\s*([^|\n]+)/i);
  const cleanDescription = desc
    .replace(/\n?Endere[çc]o:.*$/im, '')
    .replace(/\n?Localiza[çc][ãa]o:.*$/im, '')
    .trim();

  if (mapsMatch) {
    const lat = Number(mapsMatch[1]);
    const lng = Number(mapsMatch[2]);
    return {
      lat,
      lng,
      mapsUrl: mapsMatch[0],
      address: addrMatch ? addrMatch[1].trim() : '',
      cleanDescription: cleanDescription || desc
    };
  }
  return {
    lat: null,
    lng: null,
    mapsUrl: '',
    address: addrMatch ? addrMatch[1].trim() : '',
    cleanDescription: cleanDescription || desc
  };
}

export default function GestaoDemandas() {
  const [activeTab, setActiveTab] = useState('demandas'); // 'demandas' | 'tags'
  const [demandas, setDemandas] = useState([]);
  const [tagsCatalog, setTagsCatalog] = useState([]);
  const [attendants, setAttendants] = useState([]);
  const [currentUser, setCurrentUser] = useState({ role: '', canDelete: false });
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState('TODAS');
  const [raFilter, setRaFilter] = useState('TODAS');
  const [tagFilter, setTagFilter] = useState('TODAS');
  const [searchTerm, setSearchTerm] = useState('');

  // Nova Tag (aba Tags)
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState('#3B82F6');
  const [savingTag, setSavingTag] = useState(false);

  // Modal Centralizada da Demanda
  const [selectedDemand, setSelectedDemand] = useState(null);
  const [nextStatus, setNextStatus] = useState('EM_ANALISE');
  const [officialDocRef, setOfficialDocRef] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [citizenPhoneInput, setCitizenPhoneInput] = useState('');
  const [citizenNameInput, setCitizenNameInput] = useState('');
  const [citizenEmailInput, setCitizenEmailInput] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [notifyAuto, setNotifyAuto] = useState(true);
  const [notifyMode, setNotifyMode] = useState('AUTO_1_CLICK'); // AUTO_1_CLICK | MANUAL
  const [manualMessage, setManualMessage] = useState('');
  const [submittingUpdate, setSubmittingUpdate] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [deletingDemand, setDeletingDemand] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Modal Nova Demanda interna
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    ra: 'Ceilândia',
    category: 'Infraestrutura & Asfalto',
    description: '',
    citizenName: '',
    citizenEmail: '',
    whatsappPhone: '',
    assignedTo: ''
  });
  const [creating, setCreating] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [demRes, metaRes] = await Promise.all([fetch('/api/demands'), fetch('/api/demands/meta')]);
      if (demRes.ok) {
        const data = await demRes.json();
        if (Array.isArray(data)) {
          setDemandas(data);
          setSelectedDemand((prev) => {
            if (!prev) return null;
            return data.find((d) => d.id === prev.id || d.protocol === prev.protocol) || null;
          });
        }
      }
      if (metaRes.ok) {
        const meta = await metaRes.json();
        if (Array.isArray(meta.tags)) setTagsCatalog(meta.tags);
        if (Array.isArray(meta.attendants)) setAttendants(meta.attendants);
        if (meta.currentUser) setCurrentUser(meta.currentUser);
      }
    } catch (err) {
      console.error('Erro ao carregar demandas:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const openModal = (demand) => {
    const normalized = normalizeDemandStatus(demand.status);
    setSelectedDemand(demand);
    setNextStatus(normalized);
    setOfficialDocRef(demand.officialDocRef || '');
    setAssignedTo(demand.assignedTo || '');
    setCitizenPhoneInput(demand.whatsappPhone || '');
    setCitizenNameInput(demand.citizenName || '');
    setCitizenEmailInput(demand.citizenEmail || '');
    setSelectedTags(Array.isArray(demand.tags) ? demand.tags : []);
    setNotifyAuto(true);
    setNotifyMode('AUTO_1_CLICK');
    setManualMessage('');
    setFeedback(null);
  };

  const filteredDemandas = useMemo(() => {
    return demandas.filter((d) => {
      const st = normalizeDemandStatus(d.status);
      if (statusFilter !== 'TODAS' && st !== statusFilter) return false;
      if (raFilter !== 'TODAS' && String(d.ra || '').toLowerCase() !== raFilter.toLowerCase()) return false;
      if (tagFilter !== 'TODAS' && !(d.tags || []).includes(tagFilter)) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const hay = `${d.protocol} ${d.title} ${d.description} ${d.ra || ''} ${d.category || ''} ${d.citizenName || ''} ${d.citizenEmail || ''} ${d.whatsappPhone || ''} ${d.assignedTo || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [demandas, statusFilter, raFilter, tagFilter, searchTerm]);

  const kpis = useMemo(() => {
    const total = demandas.length;
    const recebidas = demandas.filter((d) => normalizeDemandStatus(d.status) === 'RECEBIDA').length;
    const emTramite = demandas.filter((d) =>
      ['EM_ANALISE', 'OFICIO_GDF', 'EM_EXECUCAO'].includes(normalizeDemandStatus(d.status))
    ).length;
    const concluidas = demandas.filter((d) => normalizeDemandStatus(d.status) === 'CONCLUIDA').length;
    return { total, recebidas, emTramite, concluidas };
  }, [demandas]);

  const previewAutoMessage = useMemo(() => {
    if (!selectedDemand) return '';
    const tpl = DEFAULT_STATUS_TEMPLATES[nextStatus] || DEFAULT_STATUS_TEMPLATES.EM_ANALISE;
    return interpolateTemplate(tpl, {
      nome: citizenNameInput || selectedDemand.citizenName || 'cidadão(ã)',
      protocolo: selectedDemand.protocol,
      ra: selectedDemand.ra || 'Distrito Federal',
      tema: selectedDemand.category || 'Demanda Cidadã',
      oficio: officialDocRef ? `Ofício ${officialDocRef}` : 'Ofício em tramitação'
    });
  }, [selectedDemand, nextStatus, officialDocRef, citizenNameInput]);

  const selectedGeo = useMemo(() => (selectedDemand ? extractGeoFromDemand(selectedDemand) : null), [selectedDemand]);

  const toggleDemandTag = (tagName) => {
    setSelectedTags((prev) =>
      prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName]
    );
  };

  const handleSubmitUpdate = async () => {
    if (!selectedDemand) return;
    if (notifyMode === 'MANUAL' && !manualMessage.trim()) {
      setFeedback({ type: 'error', text: 'Digite a mensagem manual antes de enviar.' });
      return;
    }

    setSubmittingUpdate(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/demands/${selectedDemand.id}/updates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          mode: notifyMode === 'MANUAL' ? 'MANUAL' : notifyAuto ? 'AUTO_1_CLICK' : 'INTERNAL_ONLY',
          notifyWhatsApp: notifyMode === 'MANUAL' ? true : notifyAuto,
          customMessage: notifyMode === 'MANUAL' ? manualMessage.trim() : undefined,
          officialDocRef: officialDocRef.trim() || null,
          assignedTo: assignedTo.trim() || null,
          whatsappPhone: citizenPhoneInput.trim() || undefined,
          citizenName: citizenNameInput.trim() || undefined,
          citizenEmail: citizenEmailInput.trim() || '',
          tags: selectedTags
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Erro ao atualizar demanda.' });
        return;
      }

      setSelectedDemand(data.demand);
      setCitizenPhoneInput(data.demand?.whatsappPhone || '');
      setCitizenNameInput(data.demand?.citizenName || '');
      setCitizenEmailInput(data.demand?.citizenEmail || '');
      setSelectedTags(data.demand?.tags || []);
      setDemandas((prev) => prev.map((d) => (d.id === data.demand.id ? data.demand : d)));
      if (notifyMode === 'MANUAL') setManualMessage('');

      const waStatus = data.update?.whatsappStatus;
      setFeedback({
        type: 'success',
        directUrl: waStatus === 'SIMULATED' ? data.whatsappDirectUrl : null,
        text:
          waStatus === 'SENT'
            ? 'Andamento salvo e cidadão notificado automaticamente no WhatsApp!'
            : waStatus === 'SIMULATED'
            ? 'Andamento salvo! Enquanto a API do WhatsApp não está conectada, clique abaixo para abrir a mensagem pronta:'
            : 'Andamento atualizado e salvo na auditoria.'
      });
    } catch {
      setFeedback({ type: 'error', text: 'Erro de conexão ao atualizar demanda.' });
    } finally {
      setSubmittingUpdate(false);
    }
  };

  const handleSendEmail = async () => {
    if (!selectedDemand) return;
    if (!citizenEmailInput.trim() || !citizenEmailInput.includes('@')) {
      setFeedback({ type: 'error', text: 'Informe o e-mail do cidadão no campo "E-mail do Cidadão" para enviar.' });
      return;
    }

    setSendingEmail(true);
    setFeedback(null);
    try {
      const msg = notifyMode === 'MANUAL' && manualMessage.trim() ? manualMessage.trim() : previewAutoMessage;
      const res = await fetch(`/api/demands/${selectedDemand.id}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: citizenEmailInput.trim(),
          status: nextStatus,
          citizenName: citizenNameInput.trim() || selectedDemand.citizenName,
          officialDocRef: officialDocRef.trim() || null,
          message: msg
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Falha ao enviar e-mail.' });
        return;
      }

      setSelectedDemand(data.demand);
      setDemandas((prev) => prev.map((d) => (d.id === data.demand.id ? data.demand : d)));
      setFeedback({
        type: 'success',
        mailtoUrl: data.emailStatus !== 'SENT' ? data.mailtoUrl : null,
        text:
          data.emailStatus === 'SENT'
            ? `E-mail enviado com sucesso para ${data.toEmail}!`
            : `E-mail registrado na auditoria para ${data.toEmail} (configure RESEND_API_KEY no .env para disparo automático, ou abra no seu cliente de e-mail abaixo):`
      });
    } catch {
      setFeedback({ type: 'error', text: 'Erro de conexão ao enviar e-mail.' });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleDeleteDemand = async () => {
    if (!selectedDemand || !currentUser?.canDelete) return;
    const confirmed = window.confirm(
      `Tem certeza que deseja EXCLUIR permanentemente a demanda ${selectedDemand.protocol}? Esta ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    setDeletingDemand(true);
    try {
      const res = await fetch(`/api/demands?id=${encodeURIComponent(selectedDemand.id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Sem permissão para excluir.' });
        return;
      }
      setDemandas((prev) => prev.filter((d) => d.id !== selectedDemand.id));
      setSelectedDemand(null);
    } catch {
      setFeedback({ type: 'error', text: 'Erro ao excluir demanda.' });
    } finally {
      setDeletingDemand(false);
    }
  };

  const handleCreateTag = async (e) => {
    e.preventDefault();
    if (newTagName.trim().length < 2) return;
    setSavingTag(true);
    try {
      const res = await fetch('/api/demands/meta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newTagName.trim(), color: newTagColor })
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.tags)) {
        setTagsCatalog(data.tags);
        setNewTagName('');
      }
    } finally {
      setSavingTag(false);
    }
  };

  const handleDeleteTag = async (tagName) => {
    const res = await fetch(`/api/demands/meta?name=${encodeURIComponent(tagName)}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && Array.isArray(data.tags)) {
      setTagsCatalog(data.tags);
    }
  };

  const handleCreateInternalDemand = async (e) => {
    e.preventDefault();
    if (!newForm.description.trim()) return;
    setCreating(true);
    try {
      const res = await fetch('/api/demands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newForm,
          title: newForm.description.slice(0, 90)
        })
      });
      if (res.ok) {
        const created = await res.json();
        setDemandas((prev) => [created, ...prev]);
        setIsCreateOpen(false);
        setNewForm({
          ra: 'Ceilândia',
          category: 'Infraestrutura & Asfalto',
          description: '',
          citizenName: '',
          citizenEmail: '',
          whatsappPhone: '',
          assignedTo: ''
        });
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', color: '#F8FAFC' }}>
      {/* HEADER + ABAS (DEMANDAS | TAGS) */}
      <div
        className="section-card liquid-glass"
        style={{
          padding: '1rem 1.35rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.85rem'
        }}
      >
        <div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.65rem', margin: 0 }}>
            <ClipboardList color="var(--accent)" /> Gestão de Demandas
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#94A3B8' }}>
            Mapa interativo da demanda, atribuição de atendentes, tags e notificação via WhatsApp ou E-mail.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'inline-flex', background: '#0B1120', border: '1px solid #334155', borderRadius: 10, padding: 3 }}>
            <button
              type="button"
              onClick={() => setActiveTab('demandas')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0.42rem 0.85rem',
                borderRadius: 8,
                border: 'none',
                background: activeTab === 'demandas' ? '#2563EB' : 'transparent',
                color: activeTab === 'demandas' ? '#FFF' : '#94A3B8',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <ClipboardList size={14} /> Demandas ({demandas.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tags')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '0.42rem 0.85rem',
                borderRadius: 8,
                border: 'none',
                background: activeTab === 'tags' ? '#2563EB' : 'transparent',
                color: activeTab === 'tags' ? '#FFF' : '#94A3B8',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Tags size={14} /> Tags ({tagsCatalog.length})
            </button>
          </div>

          <button
            type="button"
            onClick={fetchAll}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#1E293B',
              color: '#E2E8F0',
              border: '1px solid #334155',
              borderRadius: 10,
              padding: '0.52rem 0.85rem',
              fontSize: '0.82rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={14} /> Atualizar
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setIsCreateOpen(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
          >
            <Plus size={16} /> Nova Demanda
          </button>
        </div>
      </div>

      {/* ABA TAGS */}
      {activeTab === 'tags' ? (
        <div className="section-card liquid-glass" style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div>
            <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.08rem', fontWeight: 800 }}>Gerenciamento de Tags</h3>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#94A3B8' }}>
              Crie e organize etiquetas para classificar demandas do gabinete. Clique em qualquer tag para filtrar as demandas.
            </p>
          </div>

          <form onSubmit={handleCreateTag} style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Nome da nova tag (ex: Prioridade Alta, Saúde UBS...)"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              style={{
                flex: 1,
                minWidth: 240,
                background: '#0B1120',
                color: '#F8FAFC',
                border: '1px solid #334155',
                borderRadius: 10,
                padding: '0.58rem 0.85rem',
                fontSize: '0.85rem'
              }}
            />
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {TAG_COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewTagColor(c)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    background: c,
                    border: newTagColor === c ? '3px solid #FFFFFF' : '2px solid transparent',
                    cursor: 'pointer'
                  }}
                />
              ))}
            </div>
            <button
              type="submit"
              disabled={savingTag}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: '#2563EB',
                color: '#FFF',
                border: 'none',
                borderRadius: 10,
                padding: '0.58rem 1rem',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Plus size={15} /> {savingTag ? 'Criando...' : 'Criar Tag'}
            </button>
          </form>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: '0.8rem' }}>
            {tagsCatalog.map((t, idx) => (
              <motion.div
                key={t.name}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                whileHover={{ y: -3 }}
                style={{
                  background: '#0F172A',
                  border: '1px solid #1E293B',
                  borderRadius: 12,
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setTagFilter(t.name);
                    setActiveTab('demandas');
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    color: '#F8FAFC'
                  }}
                >
                  <span style={{ width: 12, height: 12, borderRadius: '50%', background: t.color || '#3B82F6', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>#{t.name}</div>
                    <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>{t.count || 0} demanda(s)</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTag(t.name)}
                  title="Remover tag"
                  style={{
                    background: 'rgba(239,68,68,0.12)',
                    border: '1px solid rgba(239,68,68,0.28)',
                    color: '#FCA5A5',
                    borderRadius: 8,
                    padding: 6,
                    cursor: 'pointer'
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* KPI CARDS */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
            {[
              { label: 'Total de Demandas', value: kpis.total, color: '#3B82F6', icon: Inbox },
              { label: 'Recebidas (Triagem)', value: kpis.recebidas, color: '#F59E0B', icon: Clock },
              { label: 'Em Análise / Ofício GDF', value: kpis.emTramite, color: '#8B5CF6', icon: FileText },
              { label: 'Concluídas', value: kpis.concluidas, color: '#10B981', icon: CheckCircle2 }
            ].map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.label}
                  className="section-card liquid-glass"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.36, delay: idx * 0.06, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -3 }}
                  style={{ padding: '1.1rem 1.25rem', borderLeft: `4px solid ${card.color}` }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#94A3B8', fontSize: '0.82rem', fontWeight: 600 }}>
                    <span>{card.label}</span>
                    <Icon size={18} color={card.color} />
                  </div>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, marginTop: 4 }}>{card.value}</div>
                </motion.div>
              );
            })}
          </div>

          {/* FILTROS + TABELA */}
          <div className="section-card liquid-glass" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                {[
                  { id: 'TODAS', label: 'Todas' },
                  { id: 'RECEBIDA', label: 'Recebidas' },
                  { id: 'EM_ANALISE', label: 'Em Análise' },
                  { id: 'OFICIO_GDF', label: 'Ofício GDF' },
                  { id: 'EM_EXECUCAO', label: 'Em Execução' },
                  { id: 'CONCLUIDA', label: 'Concluídas' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    style={{
                      padding: '0.42rem 0.85rem',
                      borderRadius: 999,
                      border: `1px solid ${statusFilter === tab.id ? 'var(--accent)' : '#334155'}`,
                      background: statusFilter === tab.id ? 'var(--accent)' : '#0F172A',
                      color: statusFilter === tab.id ? '#000' : '#CBD5E1',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  style={{
                    background: '#0F172A',
                    color: '#F8FAFC',
                    border: '1px solid #334155',
                    borderRadius: 10,
                    padding: '0.48rem 0.7rem',
                    fontSize: '0.8rem'
                  }}
                >
                  <option value="TODAS">Todas as Tags</option>
                  {tagsCatalog.map((t) => (
                    <option key={t.name} value={t.name}>
                      #{t.name}
                    </option>
                  ))}
                </select>

                <select
                  value={raFilter}
                  onChange={(e) => setRaFilter(e.target.value)}
                  style={{
                    background: '#0F172A',
                    color: '#F8FAFC',
                    border: '1px solid #334155',
                    borderRadius: 10,
                    padding: '0.48rem 0.7rem',
                    fontSize: '0.8rem'
                  }}
                >
                  <option value="TODAS">Todas as RAs</option>
                  {DF_REGIOES_ADMINISTRATIVAS.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>

                <div style={{ position: 'relative' }}>
                  <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#64748B' }} />
                  <input
                    type="text"
                    placeholder="Buscar protocolo, RA, cidadão..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{
                      background: '#0F172A',
                      color: '#F8FAFC',
                      border: '1px solid #334155',
                      borderRadius: 10,
                      padding: '0.48rem 0.8rem 0.48rem 2rem',
                      fontSize: '0.8rem',
                      minWidth: 210
                    }}
                  />
                </div>
              </div>
            </div>

            {/* TABELA */}
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #1E293B', color: '#94A3B8', textAlign: 'left', fontSize: '0.74rem', textTransform: 'uppercase' }}>
                    <th style={{ padding: '0.7rem 0.6rem' }}>Protocolo</th>
                    <th style={{ padding: '0.7rem 0.6rem' }}>RA &amp; Tema</th>
                    <th style={{ padding: '0.7rem 0.6rem' }}>Descrição / Mídia</th>
                    <th style={{ padding: '0.7rem 0.6rem' }}>Cidadão &amp; WhatsApp</th>
                    <th style={{ padding: '0.7rem 0.6rem' }}>Atendente</th>
                    <th style={{ padding: '0.7rem 0.6rem' }}>Status</th>
                    <th style={{ padding: '0.7rem 0.6rem', textAlign: 'right' }}>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} style={{ padding: '2.5rem', textAlign: 'center', color: '#94A3B8' }}>
                        Carregando demandas...
                      </td>
                    </tr>
                  ) : filteredDemandas.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: '2.5rem', textAlign: 'center', color: '#94A3B8' }}>
                        Nenhuma demanda encontrada com os filtros selecionados.
                      </td>
                    </tr>
                  ) : (
                    filteredDemandas.map((d) => {
                      const st = normalizeDemandStatus(d.status);
                      const meta = DEMAND_STATUS_META[st] || DEMAND_STATUS_META.RECEBIDA;
                      const geo = extractGeoFromDemand(d);
                      return (
                        <tr
                          key={d.id}
                          onClick={() => openModal(d)}
                          style={{
                            borderBottom: '1px solid rgba(255,255,255,0.05)',
                            cursor: 'pointer',
                            transition: 'background 0.15s'
                          }}
                        >
                          <td style={{ padding: '0.8rem 0.6rem', fontFamily: 'monospace', fontWeight: 800, color: '#60A5FA' }}>
                            {d.protocol}
                            <div style={{ fontSize: '0.68rem', fontFamily: 'Inter, sans-serif', color: '#64748B', fontWeight: 600 }}>
                              {new Date(d.createdAt).toLocaleDateString('pt-BR')}
                            </div>
                          </td>
                          <td style={{ padding: '0.8rem 0.6rem' }}>
                            <div style={{ fontWeight: 700, color: '#F1F5F9' }}>{d.ra || 'DF'}</div>
                            <div style={{ fontSize: '0.75rem', color: '#94A3B8' }}>{d.category}</div>
                          </td>
                          <td style={{ padding: '0.8rem 0.6rem', maxWidth: 260 }}>
                            <div style={{ color: '#E2E8F0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {d.title || geo.cleanDescription}
                            </div>
                            <div style={{ display: 'flex', gap: 8, marginTop: 3 }}>
                              {d.photoUrl && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.7rem', color: '#38BDF8' }}>
                                  <ImageIcon size={11} /> Foto
                                </span>
                              )}
                              {geo.lat != null && (
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.7rem', color: '#4ADE80' }}>
                                  <MapPin size={11} /> Mapa GPS
                                </span>
                              )}
                            </div>
                          </td>
                          <td style={{ padding: '0.8rem 0.6rem' }}>
                            {d.whatsappPhone ? (
                              <div>
                                <div style={{ fontWeight: 700, color: '#F1F5F9' }}>{d.citizenName || 'Cidadão Vinculado'}</div>
                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.73rem', color: '#34D399' }}>
                                  <MessageCircle size={11} /> {formatWhatsAppDisplay(d.whatsappPhone)}
                                </div>
                              </div>
                            ) : (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  color: '#FBBF24',
                                  background: 'rgba(245, 158, 11, 0.14)',
                                  border: '1px solid rgba(245, 158, 11, 0.3)',
                                  padding: '3px 8px',
                                  borderRadius: 999
                                }}
                              >
                                <AlertTriangle size={12} /> Aguardando WhatsApp
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '0.8rem 0.6rem', fontSize: '0.78rem', color: '#CBD5E1' }}>
                            {d.assignedTo || <span style={{ color: '#64748B' }}>Não atribuído</span>}
                          </td>
                          <td style={{ padding: '0.8rem 0.6rem' }}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '4px 10px',
                                borderRadius: 999,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: meta.color,
                                background: meta.bg
                              }}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td style={{ padding: '0.8rem 0.6rem', textAlign: 'right' }}>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openModal(d);
                              }}
                              style={{
                                background: '#1E293B',
                                color: '#93C5FD',
                                border: '1px solid #334155',
                                borderRadius: 8,
                                padding: '5px 10px',
                                fontSize: '0.76rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              Abrir
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* MODAL CENTRALIZADA DA DEMANDA ESPECÍFICA */}
      {selectedDemand && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.74)',
            backdropFilter: 'blur(5px)',
            zIndex: 180,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
          onClick={() => setSelectedDemand(null)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 1040,
              maxHeight: '92vh',
              background: '#0B1120',
              border: '1px solid #334155',
              borderRadius: 20,
              overflowY: 'auto',
              padding: '1.4rem 1.6rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.15rem',
              boxSizing: 'border-box',
              boxShadow: '0 28px 80px rgba(0,0,0,0.65)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header da Modal Centralizada */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, borderBottom: '1px solid #1E293B', paddingBottom: '0.9rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'monospace', fontSize: '1.3rem', fontWeight: 800, color: '#60A5FA' }}>
                    {selectedDemand.protocol}
                  </span>
                  {(() => {
                    const st = normalizeDemandStatus(selectedDemand.status);
                    const meta = DEMAND_STATUS_META[st] || DEMAND_STATUS_META.RECEBIDA;
                    return (
                      <span style={{ padding: '4px 11px', borderRadius: 999, fontSize: '0.76rem', fontWeight: 700, color: meta.color, background: meta.bg }}>
                        {meta.label}
                      </span>
                    );
                  })()}
                </div>
                <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: 3 }}>
                  Registrada em {new Date(selectedDemand.createdAt).toLocaleString('pt-BR')}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {currentUser?.canDelete && (
                  <button
                    type="button"
                    disabled={deletingDemand}
                    onClick={handleDeleteDemand}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      background: 'rgba(239,68,68,0.14)',
                      color: '#FCA5A5',
                      border: '1px solid rgba(239,68,68,0.4)',
                      borderRadius: 9,
                      padding: '6px 12px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    <Trash2 size={14} /> {deletingDemand ? 'Excluindo...' : 'Excluir Demanda'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedDemand(null)}
                  style={{ background: '#1E293B', border: 'none', color: '#CBD5E1', borderRadius: 9, padding: 8, cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Grid 2 Colunas: Esquerda (Detalhes + Mapa Aberto + Foto + Tags) | Direita (Ações + E-mail + Auditoria) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.2rem', alignItems: 'start' }}>
              {/* COLUNA ESQUERDA */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ background: '#0F172A', border: '1px solid #1E293B', borderRadius: 14, padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', background: '#1E293B', padding: '4px 9px', borderRadius: 8 }}>
                      <MapPin size={13} color="#60A5FA" /> {selectedDemand.ra || 'DF'}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', background: '#1E293B', padding: '4px 9px', borderRadius: 8 }}>
                      <Tag size={13} color="#A78BFA" /> {selectedDemand.category}
                    </span>
                    {selectedDemand.whatsappPhone && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', background: 'rgba(16,185,129,0.16)', color: '#34D399', padding: '4px 9px', borderRadius: 8, fontWeight: 700 }}>
                        <MessageCircle size={13} /> {selectedDemand.citizenName || 'Cidadão'} • {formatWhatsAppDisplay(selectedDemand.whatsappPhone)}
                      </span>
                    )}
                    {selectedDemand.citizenEmail && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem', background: 'rgba(59,130,246,0.16)', color: '#93C5FD', padding: '4px 9px', borderRadius: 8, fontWeight: 700 }}>
                        <Mail size={13} /> {selectedDemand.citizenEmail}
                      </span>
                    )}
                  </div>

                  <div style={{ fontSize: '0.92rem', color: '#F1F5F9', lineHeight: 1.55 }}>
                    {selectedGeo?.cleanDescription || selectedDemand.description}
                  </div>

                  {/* MAPA ABERTO COM A GEOLOCALIZAÇÃO DA DEMANDA */}
                  {selectedGeo?.lat != null && selectedGeo?.lng != null && (
                    <DemandLocationMap
                      lat={selectedGeo.lat}
                      lng={selectedGeo.lng}
                      address={selectedGeo.address}
                      mapsUrl={selectedGeo.mapsUrl}
                    />
                  )}

                  {selectedDemand.photoUrl && (
                    <div>
                      <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94A3B8', marginBottom: 5 }}>
                        FOTO ANEXADA PELO CIDADÃO:
                      </div>
                      <a href={selectedDemand.photoUrl} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-block' }}>
                        <img
                          src={selectedDemand.photoUrl}
                          alt="Foto anexada"
                          style={{ maxHeight: 200, maxWidth: '100%', borderRadius: 10, border: '1px solid #334155', objectFit: 'cover' }}
                        />
                      </a>
                    </div>
                  )}

                  {/* SELETOR DE TAGS NA DEMANDA */}
                  <div>
                    <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#94A3B8', marginBottom: 6 }}>
                      TAGS DA DEMANDA (clique para marcar/desmarcar):
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {tagsCatalog.map((t) => {
                        const active = selectedTags.includes(t.name);
                        return (
                          <button
                            key={t.name}
                            type="button"
                            onClick={() => toggleDemandTag(t.name)}
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '4px 9px',
                              borderRadius: 999,
                              border: `1px solid ${active ? t.color || '#06B6D4' : '#334155'}`,
                              background: active ? `${t.color || '#06B6D4'}2E` : '#0B1120',
                              color: active ? '#FFFFFF' : '#94A3B8',
                              cursor: 'pointer'
                            }}
                          >
                            {active ? '✓ ' : '+ '}#{t.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* COLUNA DIREITA: ATUALIZAR + ATENDENTE + WHATSAPP + E-MAIL + AUDITORIA */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ background: '#0F172A', border: '1px solid #1E3A8A', borderRadius: 14, padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#93C5FD', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Sparkles size={16} /> Atualizar Andamento e Notificar
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        onClick={() => setNotifyMode('AUTO_1_CLICK')}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 8,
                          border: 'none',
                          background: notifyMode === 'AUTO_1_CLICK' ? '#2563EB' : '#1E293B',
                          color: '#FFF',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer'
                        }}
                      >
                        1 Clique (Auto)
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotifyMode('MANUAL')}
                        style={{
                          padding: '4px 10px',
                          borderRadius: 8,
                          border: 'none',
                          background: notifyMode === 'MANUAL' ? '#2563EB' : '#1E293B',
                          color: '#FFF',
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4
                        }}
                      >
                        <Edit3 size={12} /> Mensagem Manual
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                        Nova Etapa / Status
                      </label>
                      <select
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value)}
                        style={{ width: '100%', background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: '0.82rem' }}
                      >
                        {STAGE_ORDER.map((st) => (
                          <option key={st} value={st}>
                            {DEMAND_STATUS_META[st]?.label || st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                        Atendente (Usuário do Gabinete)
                      </label>
                      <select
                        value={assignedTo}
                        onChange={(e) => setAssignedTo(e.target.value)}
                        style={{ width: '100%', background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: '0.82rem' }}
                      >
                        <option value="">Selecionar atendente...</option>
                        {attendants.map((u) => (
                          <option key={u.id} value={u.name}>
                            {u.name}
                          </option>
                        ))}
                        {assignedTo && !attendants.some((u) => u.name === assignedTo) && (
                          <option value={assignedTo}>{assignedTo}</option>
                        )}
                      </select>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                        Nº Ofício / Link GDF (opcional)
                      </label>
                      <input
                        type="text"
                        value={officialDocRef}
                        onChange={(e) => setOfficialDocRef(e.target.value)}
                        placeholder="Ex: OF-CLDF-2026/114"
                        style={{ width: '100%', boxSizing: 'border-box', background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: '0.82rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                        E-mail do Cidadão
                      </label>
                      <input
                        type="email"
                        value={citizenEmailInput}
                        onChange={(e) => setCitizenEmailInput(e.target.value)}
                        placeholder="cidadao@email.com"
                        style={{ width: '100%', boxSizing: 'border-box', background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: '0.82rem' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                        WhatsApp do Cidadão
                      </label>
                      <input
                        type="text"
                        value={citizenPhoneInput}
                        onChange={(e) => setCitizenPhoneInput(e.target.value.replace(/\D/g, ''))}
                        placeholder="5561993001417"
                        style={{ width: '100%', boxSizing: 'border-box', background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: '0.82rem', fontFamily: 'monospace' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                        Nome do Cidadão
                      </label>
                      <input
                        type="text"
                        value={citizenNameInput}
                        onChange={(e) => setCitizenNameInput(e.target.value)}
                        placeholder="Nome do cidadão"
                        style={{ width: '100%', boxSizing: 'border-box', background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: '0.82rem' }}
                      />
                    </div>
                  </div>

                  {notifyMode === 'AUTO_1_CLICK' ? (
                    <>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: '#E2E8F0', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={notifyAuto}
                          onChange={(e) => setNotifyAuto(e.target.checked)}
                          style={{ accentColor: '#10B981', width: 16, height: 16 }}
                        />
                        <span>
                          <strong>Notificar cidadão no WhatsApp automaticamente</strong> (1 Clique)
                        </span>
                      </label>
                      {notifyAuto && (
                        <div style={{ background: '#0B1120', border: '1px dashed #334155', borderRadius: 10, padding: '0.7rem', fontSize: '0.79rem', color: '#CBD5E1', lineHeight: 1.45 }}>
                          <div style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 700, marginBottom: 3 }}>PRÉVIA DA MENSAGEM:</div>
                          {previewAutoMessage}
                        </div>
                      )}
                    </>
                  ) : (
                    <textarea
                      rows={3}
                      value={manualMessage}
                      onChange={(e) => setManualMessage(e.target.value)}
                      placeholder="Escreva a mensagem personalizada para enviar por WhatsApp ou E-mail..."
                      style={{ width: '100%', boxSizing: 'border-box', background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 10, padding: '0.7rem', fontSize: '0.82rem', fontFamily: 'inherit' }}
                    />
                  )}

                  {feedback && (
                    <div
                      style={{
                        padding: '0.65rem 0.8rem',
                        borderRadius: 10,
                        fontSize: '0.79rem',
                        fontWeight: 600,
                        background: feedback.type === 'success' ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
                        color: feedback.type === 'success' ? '#6EE7B7' : '#FCA5A5',
                        border: `1px solid ${feedback.type === 'success' ? '#10B981' : '#EF4444'}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8
                      }}
                    >
                      <div>{feedback.text}</div>
                      {feedback.directUrl && (
                        <a
                          href={feedback.directUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#16A34A', color: '#FFF', padding: '7px 12px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 700, textDecoration: 'none' }}
                        >
                          <MessageCircle size={14} /> Abrir WhatsApp e enviar resposta <ExternalLink size={12} />
                        </a>
                      )}
                      {feedback.mailtoUrl && (
                        <a
                          href={feedback.mailtoUrl}
                          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#2563EB', color: '#FFF', padding: '7px 12px', borderRadius: 8, fontSize: '0.78rem', fontWeight: 700, textDecoration: 'none' }}
                        >
                          <Mail size={14} /> Abrir no aplicativo de E-mail <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                    <button
                      type="button"
                      onClick={handleSubmitUpdate}
                      disabled={submittingUpdate}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                        padding: '0.78rem 0.9rem',
                        borderRadius: 10,
                        border: 'none',
                        background: '#16A34A',
                        color: '#FFFFFF',
                        fontSize: '0.84rem',
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      {submittingUpdate ? <Loader2 size={15} /> : <Send size={15} />}
                      {submittingUpdate ? 'Salvando...' : 'Atualizar e Enviar (WhatsApp)'}
                    </button>

                    <button
                      type="button"
                      onClick={handleSendEmail}
                      disabled={sendingEmail}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        padding: '0.78rem 1rem',
                        borderRadius: 10,
                        border: '1px solid #3B82F6',
                        background: 'rgba(37, 99, 235, 0.2)',
                        color: '#93C5FD',
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      {sendingEmail ? <Loader2 size={15} /> : <Mail size={15} />}
                      {sendingEmail ? 'Enviando...' : 'Enviar por E-mail'}
                    </button>
                  </div>
                </div>

                {/* LINHA DO TEMPO DE AUDITORIA */}
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 7 }}>
                    Linha do Tempo de Auditoria ({selectedDemand.updates?.length || 0})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 240, overflowY: 'auto' }}>
                    {(selectedDemand.updates || []).map((u) => {
                      const badge = WHATSAPP_BADGE[u.whatsappStatus] || WHATSAPP_BADGE.NO_WHATSAPP;
                      return (
                        <div key={u.id} style={{ background: '#0F172A', border: '1px solid #1E293B', borderRadius: 11, padding: '0.7rem 0.85rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#E2E8F0', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <User size={12} color="#60A5FA" /> {u.authorName || 'Sistema'}
                            </span>
                            <span style={{ fontSize: '0.68rem', color: '#64748B' }}>
                              {new Date(u.createdAt).toLocaleString('pt-BR')}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.79rem', color: '#CBD5E1', lineHeight: 1.45, marginBottom: 5 }}>
                            {u.message}
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {u.newStatus && (
                              <span style={{ fontSize: '0.67rem', fontWeight: 700, color: '#93C5FD', background: '#1E293B', padding: '2px 7px', borderRadius: 6 }}>
                                Etapa: {DEMAND_STATUS_META[normalizeDemandStatus(u.newStatus)]?.label || u.newStatus}
                              </span>
                            )}
                            <span style={{ fontSize: '0.67rem', fontWeight: 700, color: badge.color, background: badge.bg, padding: '2px 7px', borderRadius: 6 }}>
                              {u.mode === 'EMAIL' ? 'E-mail' : badge.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NOVA DEMANDA INTERNA */}
      {isCreateOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.72)',
            zIndex: 190,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setIsCreateOpen(false)}
        >
          <div
            style={{ width: '100%', maxWidth: 500, background: '#0F172A', border: '1px solid #334155', borderRadius: 18, padding: 20 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Registrar Demanda Interna</h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} style={{ background: '#1E293B', border: 'none', color: '#CBD5E1', borderRadius: 8, padding: 6, cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateInternalDemand} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <select
                value={newForm.ra}
                onChange={(e) => setNewForm({ ...newForm, ra: e.target.value })}
                style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 13 }}
              >
                {DF_REGIOES_ADMINISTRATIVAS.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
              <select
                value={newForm.category}
                onChange={(e) => setNewForm({ ...newForm, category: e.target.value })}
                style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 13 }}
              >
                <option value="Infraestrutura & Asfalto">Infraestrutura &amp; Asfalto</option>
                <option value="Iluminação">Iluminação</option>
                <option value="Saúde">Saúde</option>
                <option value="Transporte">Transporte</option>
                <option value="Segurança">Segurança</option>
                <option value="Educação">Educação</option>
                <option value="Outros">Outros</option>
              </select>
              <select
                value={newForm.assignedTo}
                onChange={(e) => setNewForm({ ...newForm, assignedTo: e.target.value })}
                style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 13 }}
              >
                <option value="">Selecionar atendente...</option>
                {attendants.map((u) => (
                  <option key={u.id} value={u.name}>
                    {u.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Nome do cidadão (opcional)"
                value={newForm.citizenName}
                onChange={(e) => setNewForm({ ...newForm, citizenName: e.target.value })}
                style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 13 }}
              />
              <input
                type="email"
                placeholder="E-mail do cidadão (opcional)"
                value={newForm.citizenEmail}
                onChange={(e) => setNewForm({ ...newForm, citizenEmail: e.target.value })}
                style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 13 }}
              />
              <input
                type="text"
                placeholder="WhatsApp (ex: 5561999998888 — opcional)"
                value={newForm.whatsappPhone}
                onChange={(e) => setNewForm({ ...newForm, whatsappPhone: e.target.value })}
                style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 13 }}
              />
              <textarea
                rows={4}
                required
                placeholder="Descreva o problema e o local..."
                value={newForm.description}
                onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 13, fontFamily: 'inherit' }}
              />
              <button
                type="submit"
                disabled={creating}
                style={{ background: '#2563EB', color: '#FFF', border: 'none', borderRadius: 10, padding: '10px', fontWeight: 700, cursor: 'pointer' }}
              >
                {creating ? 'Salvando...' : 'Criar Demanda'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
