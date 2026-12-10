'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  LayoutTemplate,
  MapPin,
  FileText,
  Newspaper,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
  Edit3,
  Upload,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Eye,
  Sparkles,
  ArrowUpRight
} from 'lucide-react';
import { DF_REGIOES_ADMINISTRATIVAS } from '@/lib/mandato-vivo-data';

const AMENDMENT_STAGES = [
  { key: 'PRESENTED', label: 'Apresentada', color: '#3B82F6' },
  { key: 'APPROVED', label: 'Aprovada', color: '#8B5CF6' },
  { key: 'COMMITTED', label: 'Empenhada', color: '#F59E0B' },
  { key: 'LIQUIDATED', label: 'Liquidada', color: '#06B6D4' },
  { key: 'PAID', label: 'Paga', color: '#10B981' }
];

const PROP_STATUSES = [
  { key: 'FILED', label: 'Protocolado' },
  { key: 'IN_COMMITTEE', label: 'Em Comissão' },
  { key: 'APPROVED', label: 'Aprovado' }
];

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  background: '#0B1120',
  color: '#F8FAFC',
  border: '1px solid #334155',
  borderRadius: 10,
  padding: '0.58rem 0.78rem',
  fontSize: '0.84rem',
  fontFamily: 'inherit'
};

const labelStyle = {
  display: 'block',
  fontSize: '0.74rem',
  fontWeight: 700,
  color: '#94A3B8',
  marginBottom: 4
};

export default function GestorConteudoPortal() {
  const [tab, setTab] = useState('emendas'); // emendas | projetos | noticias | textos
  const [cms, setCms] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState('');
  const [toast, setToast] = useState(null);

  // Form Emenda
  const [editingAmdId, setEditingAmdId] = useState(null);
  const [amdForm, setAmdForm] = useState({
    code: 'EM-AK-2026/006',
    scope: 'AK',
    author: 'André Kubitschek',
    isDemo: false,
    ra: 'Ceilândia',
    status: 'PRESENTED',
    amount: 500000,
    title: '',
    description: '',
    agency: 'NOVACAP / GDF',
    sourceUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
  });

  // Form Projeto
  const [editingPropId, setEditingPropId] = useState(null);
  const [propForm, setPropForm] = useState({
    code: 'PL 2026/001',
    statusKey: 'FILED',
    statusLabel: 'Protocolado',
    title: '',
    ementa: '',
    commission: 'CCJ — Comissão de Constituição e Justiça',
    cldfUrl: 'https://www.cl.df.gov.br',
    summary30s: ''
  });

  // Form Notícia Manual
  const [editingNewsId, setEditingNewsId] = useState(null);
  const [newsForm, setNewsForm] = useState({
    title: '',
    summary: '',
    source: 'Assessoria André Kubitschek',
    url: '/portal/mandato-vivo',
    imageUrl: ''
  });

  const newsFileRef = useRef(null);
  const heroFileRef = useRef(null);
  const tribunaFileRef = useRef(null);

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3800);
  };

  const fetchCms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/portal-cms');
      const data = await res.json();
      if (res.ok && data.cms) {
        setCms(data.cms);
      }
    } catch {
      showToast('error', 'Erro ao carregar dados do CMS.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCms();
  }, [fetchCms]);

  const persistCmsPatch = async (patch, successMsg = 'Portal atualizado ao vivo!') => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/portal-cms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      const data = await res.json();
      if (res.ok && data.cms) {
        setCms(data.cms);
        showToast('success', successMsg);
        return true;
      }
      showToast('error', data.error || 'Erro ao salvar.');
      return false;
    } catch {
      showToast('error', 'Erro de conexão ao salvar.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const uploadImageFile = async (file, keyName) => {
    if (!file) return null;
    setUploadingKey(keyName);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/portal-cms/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data.url) {
        showToast('success', 'Imagem enviada com sucesso!');
        return data.url;
      }
      showToast('error', data.error || 'Erro ao enviar imagem.');
      return null;
    } catch {
      showToast('error', 'Erro de conexão no upload.');
      return null;
    } finally {
      setUploadingKey('');
    }
  };

  // === HANDLERS EMENDAS ===
  const resetAmdForm = () => {
    setEditingAmdId(null);
    setAmdForm({
      code: `EM-AK-2026/0${(cms?.amendments?.length || 5) + 1}`,
      scope: 'AK',
      author: 'André Kubitschek',
      isDemo: false,
      ra: 'Ceilândia',
      status: 'PRESENTED',
      amount: 500000,
      title: '',
      description: '',
      agency: 'NOVACAP / GDF',
      sourceUrl: 'https://www.cl.df.gov.br/web/portal-transparencia'
    });
  };

  const handleSaveAmendment = async (e) => {
    e.preventDefault();
    if (!amdForm.title.trim()) return;
    const list = [...(cms?.amendments || [])];
    const nowIso = new Date().toISOString();
    const record = {
      id: editingAmdId || `amd_${Date.now()}`,
      ...amdForm,
      amount: Number(amdForm.amount || 0),
      author: amdForm.scope === 'AK' ? 'André Kubitschek' : amdForm.author || 'CLDF / Bancada DF',
      presentedAt: nowIso
    };
    const nextList = editingAmdId
      ? list.map((item) => (item.id === editingAmdId ? { ...item, ...record } : item))
      : [record, ...list];

    const ok = await persistCmsPatch({ amendments: nextList }, 'Emenda salva e publicada no Mandato Vivo!');
    if (ok) resetAmdForm();
  };

  const handleQuickStageChange = async (amdId, newStatus) => {
    const nextList = (cms?.amendments || []).map((a) =>
      a.id === amdId ? { ...a, status: newStatus } : a
    );
    await persistCmsPatch({ amendments: nextList }, 'Etapa da emenda atualizada!');
  };

  const handleDeleteAmendment = async (amdId) => {
    if (!window.confirm('Excluir esta emenda do portal público?')) return;
    const nextList = (cms?.amendments || []).filter((a) => a.id !== amdId);
    await persistCmsPatch({ amendments: nextList }, 'Emenda removida.');
  };

  // === HANDLERS PROJETOS ===
  const resetPropForm = () => {
    setEditingPropId(null);
    setPropForm({
      code: 'PL 2026/001',
      statusKey: 'FILED',
      statusLabel: 'Protocolado',
      title: '',
      ementa: '',
      commission: 'CCJ — Comissão de Constituição e Justiça',
      cldfUrl: 'https://www.cl.df.gov.br',
      summary30s: ''
    });
  };

  const handleSaveProposition = async (e) => {
    e.preventDefault();
    if (!propForm.title.trim()) return;
    const stObj = PROP_STATUSES.find((s) => s.key === propForm.statusKey) || PROP_STATUSES[0];
    const list = [...(cms?.propositions || [])];
    const record = {
      id: editingPropId || `prop_${Date.now()}`,
      ...propForm,
      statusLabel: stObj.label
    };
    const nextList = editingPropId
      ? list.map((p) => (p.id === editingPropId ? { ...p, ...record } : p))
      : [record, ...list];

    const ok = await persistCmsPatch({ propositions: nextList }, 'Projeto salvo no Mandato Vivo!');
    if (ok) resetPropForm();
  };

  const handleDeleteProposition = async (id) => {
    if (!window.confirm('Excluir este projeto do portal público?')) return;
    const nextList = (cms?.propositions || []).filter((p) => p.id !== id);
    await persistCmsPatch({ propositions: nextList }, 'Projeto removido.');
  };

  // === HANDLERS NOTÍCIAS MANUAIS ===
  const resetNewsForm = () => {
    setEditingNewsId(null);
    setNewsForm({
      title: '',
      summary: '',
      source: 'Assessoria André Kubitschek',
      url: '/portal/mandato-vivo',
      imageUrl: ''
    });
  };

  const handleSaveNews = async (e) => {
    e.preventDefault();
    if (!newsForm.title.trim()) return;
    const list = [...(cms?.manualNews || [])];
    const record = {
      id: editingNewsId || `news_manual_${Date.now()}`,
      ...newsForm,
      publishedAt: new Date().toISOString()
    };
    const nextList = editingNewsId
      ? list.map((n) => (n.id === editingNewsId ? { ...n, ...record } : n))
      : [record, ...list];

    const ok = await persistCmsPatch({ manualNews: nextList }, 'Notícia publicada no topo da Home!');
    if (ok) resetNewsForm();
  };

  const handleDeleteNews = async (id) => {
    if (!window.confirm('Remover esta notícia manual?')) return;
    const nextList = (cms?.manualNews || []).filter((n) => n.id !== id);
    await persistCmsPatch({ manualNews: nextList }, 'Notícia removida.');
  };

  // === HANDLERS TEXTOS & FOTOS ===
  const updateTextsField = (field, value) => {
    setCms((prev) => ({
      ...prev,
      textsAndMedia: { ...(prev?.textsAndMedia || {}), [field]: value }
    }));
  };

  const updateWeeklyField = (field, value) => {
    setCms((prev) => ({
      ...prev,
      weeklySummary: { ...(prev?.weeklySummary || {}), [field]: value }
    }));
  };

  if (loading || !cms) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: '#94A3B8', display: 'flex', justifyContent: 'center', gap: 8 }}>
        <Loader2 size={18} /> Carregando Gestor de Conteúdo do Portal...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', color: '#F8FAFC' }}>
      {/* HEADER */}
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
          <h2 style={{ margin: 0, fontSize: '1.38rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 8 }}>
            <LayoutTemplate color="var(--accent)" /> Gestor do Portal Público (CMS)
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.82rem', color: '#94A3B8' }}>
            Alimente manualmente emendas do André Kubitschek, projetos na CLDF, notícias, fotos e textos — tudo atualiza ao vivo nas páginas públicas.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#1E293B',
              color: '#E2E8F0',
              border: '1px solid #334155',
              borderRadius: 10,
              padding: '0.5rem 0.85rem',
              fontSize: '0.8rem',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            Ver Home <ExternalLink size={13} />
          </a>
          <a
            href="/portal/mandato-vivo"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#2563EB',
              color: '#FFFFFF',
              borderRadius: 10,
              padding: '0.5rem 0.9rem',
              fontSize: '0.8rem',
              fontWeight: 700,
              textDecoration: 'none'
            }}
          >
            Ver Mandato Vivo <ExternalLink size={13} />
          </a>
        </div>
      </div>

      {toast && (
        <div
          style={{
            padding: '0.7rem 1rem',
            borderRadius: 12,
            background: toast.type === 'success' ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
            border: `1px solid ${toast.type === 'success' ? '#10B981' : '#EF4444'}`,
            color: toast.type === 'success' ? '#6EE7B7' : '#FCA5A5',
            fontSize: '0.83rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {toast.message}
        </div>
      )}

      {/* ABAS PRINCIPAIS */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {[
          { id: 'emendas', label: `Emendas AK & CLDF (${cms.amendments?.length || 0})`, icon: MapPin },
          { id: 'projetos', label: `Projetos CLDF (${cms.propositions?.length || 0})`, icon: FileText },
          { id: 'noticias', label: `Notícias do AK (${cms.manualNews?.length || 0})`, icon: Newspaper },
          { id: 'textos', label: 'Textos & Fotos do Portal', icon: ImageIcon }
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                padding: '0.6rem 1.05rem',
                borderRadius: 12,
                border: `1px solid ${active ? '#3B82F6' : '#334155'}`,
                background: active ? '#2563EB' : '#0F172A',
                color: active ? '#FFFFFF' : '#CBD5E1',
                fontSize: '0.83rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Icon size={15} />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* ================= ABA 1: EMENDAS (AK & CLDF) ================= */}
      {tab === 'emendas' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.15rem', alignItems: 'start' }}>
          {/* Formulário Criar / Editar Emenda */}
          <form
            onSubmit={handleSaveAmendment}
            className="section-card liquid-glass"
            style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
                {editingAmdId ? 'Editar Emenda' : 'Nova Emenda Parlamentar'}
              </h3>
              {editingAmdId && (
                <button type="button" onClick={resetAmdForm} style={{ background: '#1E293B', border: 'none', color: '#CBD5E1', borderRadius: 8, padding: '4px 8px', fontSize: 11, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <X size={12} /> Cancelar edição
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>Autoria / Destaque</label>
                <select
                  value={amdForm.scope}
                  onChange={(e) => setAmdForm({ ...amdForm, scope: e.target.value, author: e.target.value === 'AK' ? 'André Kubitschek' : 'CLDF / Bancada DF' })}
                  style={inputStyle}
                >
                  <option value="AK">★ André Kubitschek (Foco Principal)</option>
                  <option value="CLDF">CLDF Geral (Aba Todas da CLDF)</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>Etapa Atual *</label>
                <select
                  value={amdForm.status}
                  onChange={(e) => setAmdForm({ ...amdForm, status: e.target.value })}
                  style={inputStyle}
                >
                  {AMENDMENT_STAGES.map((st) => (
                    <option key={st.key} value={st.key}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>Região Administrativa (RA) *</label>
                <select
                  value={amdForm.ra}
                  onChange={(e) => setAmdForm({ ...amdForm, ra: e.target.value })}
                  style={inputStyle}
                >
                  {DF_REGIOES_ADMINISTRATIVAS.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Valor (R$) *</label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={amdForm.amount}
                  onChange={(e) => setAmdForm({ ...amdForm, amount: e.target.value })}
                  style={inputStyle}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>Código da Emenda</label>
                <input
                  type="text"
                  value={amdForm.code}
                  onChange={(e) => setAmdForm({ ...amdForm, code: e.target.value })}
                  placeholder="EM-AK-2026/001"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Órgão Executor (GDF)</label>
                <input
                  type="text"
                  value={amdForm.agency}
                  onChange={(e) => setAmdForm({ ...amdForm, agency: e.target.value })}
                  placeholder="Ex: NOVACAP / SES-DF"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Título da Emenda *</label>
              <input
                type="text"
                value={amdForm.title}
                onChange={(e) => setAmdForm({ ...amdForm, title: e.target.value })}
                placeholder="Ex: Reforma da UBS e iluminação LED na QNM 18"
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>Descrição / Detalhes</label>
              <textarea
                rows={3}
                value={amdForm.description}
                onChange={(e) => setAmdForm({ ...amdForm, description: e.target.value })}
                placeholder="Descreva o objetivo e o benefício para a comunidade..."
                style={inputStyle}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: '#CBD5E1', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(amdForm.isDemo)}
                onChange={(e) => setAmdForm({ ...amdForm, isDemo: e.target.checked })}
              />
              <span>Exibir selo &quot;Modelo demonstrativo&quot; nesta emenda</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                background: '#16A34A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 10,
                padding: '0.75rem 1rem',
                fontSize: '0.86rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {saving ? <Loader2 size={15} /> : <Save size={15} />}
              {editingAmdId ? 'Salvar Alterações da Emenda' : 'Publicar Emenda no Mandato Vivo'}
            </button>

            {/* PREVIEW AO VIVO NA PÁGINA EXTERNA (EMENDA) */}
            <div style={{ marginTop: 6, background: '#F8FAFC', borderRadius: 16, padding: '0.9rem', border: '1px solid #E2E8F0', color: '#0A224E' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', fontWeight: 800, color: '#0052CC', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                <Eye size={13} /> Preview na Página Externa (Mandato Vivo)
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0052CC', background: 'rgba(0,82,204,0.08)', padding: '2px 8px', borderRadius: 999 }}>
                      📍 {amdForm.ra} • {amdForm.code || 'EM-AK-2026'}
                    </span>
                    <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: amdForm.scope === 'AK' ? '#0A224E' : '#F1F5F9', color: amdForm.scope === 'AK' ? '#FFD600' : '#475569' }}>
                      {amdForm.scope === 'AK' ? '★ André Kubitschek' : 'CLDF'}
                    </span>
                    {amdForm.isDemo && (
                      <span style={{ fontSize: '0.65rem', fontWeight: 700, padding: '2px 6px', borderRadius: 999, background: '#FEF3C7', color: '#92400E' }}>
                        Modelo demonstrativo
                      </span>
                    )}
                  </div>
                  <strong style={{ fontSize: '0.95rem', color: '#0A224E' }}>
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(amdForm.amount || 0))}
                  </strong>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0A224E' }}>
                  {amdForm.title || 'Título da emenda aparecerá aqui...'}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.4 }}>
                  {amdForm.description || 'Descrição da emenda e benefício para a população...'}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                  <strong>Órgão Executor:</strong> {amdForm.agency || 'NOVACAP / GDF'}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 4, marginTop: 4 }}>
                  {AMENDMENT_STAGES.map((st, idx) => {
                    const curIdx = Math.max(0, AMENDMENT_STAGES.findIndex((s) => s.key === amdForm.status));
                    const isDone = idx < curIdx || amdForm.status === 'PAID';
                    const isCur = idx === curIdx && amdForm.status !== 'PAID';
                    return (
                      <div key={st.key} style={{ textAlign: 'center' }}>
                        <div style={{ height: 5, borderRadius: 99, background: isDone ? '#1DB954' : isCur ? '#0052CC' : '#E2E8F0', marginBottom: 3 }} />
                        <span style={{ fontSize: '0.62rem', fontWeight: 700, color: isDone ? '#15803D' : isCur ? '#0052CC' : '#94A3B8' }}>
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </form>

          {/* Lista de Emendas Publicadas */}
          <div className="section-card liquid-glass" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
              Emendas Publicadas ({cms.amendments?.length || 0})
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem', maxHeight: 580, overflowY: 'auto' }}>
              {(cms.amendments || []).map((a) => (
                <div
                  key={a.id}
                  style={{
                    background: '#0F172A',
                    border: a.scope === 'AK' ? '1px solid rgba(255, 214, 0, 0.35)' : '1px solid #1E293B',
                    borderRadius: 12,
                    padding: '0.85rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: a.scope === 'AK' ? '#FFD600' : '#1E293B', color: a.scope === 'AK' ? '#0A224E' : '#CBD5E1' }}>
                        {a.scope === 'AK' ? '★ André Kubitschek' : 'CLDF'}
                      </span>
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#93C5FD' }}>
                        {a.ra} • {a.code}
                      </span>
                      {a.isDemo && (
                        <span style={{ fontSize: '0.67rem', padding: '1px 6px', borderRadius: 999, background: 'rgba(245,158,11,0.18)', color: '#FBBF24' }}>
                          Demo
                        </span>
                      )}
                    </div>
                    <strong style={{ fontSize: '0.84rem', color: '#4ADE80' }}>
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(a.amount || 0))}
                    </strong>
                  </div>

                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#F8FAFC' }}>{a.title}</div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                    <select
                      value={a.status}
                      onChange={(e) => handleQuickStageChange(a.id, e.target.value)}
                      style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 8, padding: '4px 8px', fontSize: '0.75rem', fontWeight: 700 }}
                    >
                      {AMENDMENT_STAGES.map((st) => (
                        <option key={st.key} value={st.key}>
                          Etapa: {st.label}
                        </option>
                      ))}
                    </select>

                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAmdId(a.id);
                          setAmdForm({
                            code: a.code || '',
                            scope: a.scope || 'AK',
                            author: a.author || 'André Kubitschek',
                            isDemo: Boolean(a.isDemo),
                            ra: a.ra || 'Ceilândia',
                            status: a.status || 'PRESENTED',
                            amount: Number(a.amount || 0),
                            title: a.title || '',
                            description: a.description || '',
                            agency: a.agency || '',
                            sourceUrl: a.sourceUrl || ''
                          });
                        }}
                        style={{ background: '#1E293B', color: '#93C5FD', border: '1px solid #334155', borderRadius: 8, padding: '4px 9px', fontSize: '0.74rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <Edit3 size={12} /> Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAmendment(a.id)}
                        style={{ background: 'rgba(239,68,68,0.14)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '4px 8px', cursor: 'pointer' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= ABA 2: PROJETOS CLDF ================= */}
      {tab === 'projetos' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.15rem', alignItems: 'start' }}>
          <form onSubmit={handleSaveProposition} className="section-card liquid-glass" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
                {editingPropId ? 'Editar Projeto de Lei' : 'Novo Projeto na CLDF'}
              </h3>
              {editingPropId && (
                <button type="button" onClick={resetPropForm} style={{ background: '#1E293B', border: 'none', color: '#CBD5E1', borderRadius: 8, padding: '4px 8px', fontSize: 11, cursor: 'pointer' }}>
                  Cancelar
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>Número / Código</label>
                <input type="text" value={propForm.code} onChange={(e) => setPropForm({ ...propForm, code: e.target.value })} style={inputStyle} required />
              </div>
              <div>
                <label style={labelStyle}>Status de Tramitação</label>
                <select value={propForm.statusKey} onChange={(e) => setPropForm({ ...propForm, statusKey: e.target.value })} style={inputStyle}>
                  {PROP_STATUSES.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Título do Projeto *</label>
              <input type="text" value={propForm.title} onChange={(e) => setPropForm({ ...propForm, title: e.target.value })} style={inputStyle} required />
            </div>

            <div>
              <label style={labelStyle}>Ementa / Resumo</label>
              <textarea rows={3} value={propForm.ementa} onChange={(e) => setPropForm({ ...propForm, ementa: e.target.value })} style={inputStyle} />
            </div>

            <div>
              <label style={labelStyle}>Comissão Atual</label>
              <input type="text" value={propForm.commission} onChange={(e) => setPropForm({ ...propForm, commission: e.target.value })} style={inputStyle} />
            </div>

            <div>
              <label style={labelStyle}>Link Oficial no PLE / CLDF</label>
              <input type="url" value={propForm.cldfUrl} onChange={(e) => setPropForm({ ...propForm, cldfUrl: e.target.value })} style={inputStyle} />
            </div>

            <button type="submit" disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, background: '#16A34A', color: '#FFF', border: 'none', borderRadius: 10, padding: '0.75rem', fontWeight: 800, cursor: 'pointer' }}>
              <Save size={15} /> {editingPropId ? 'Salvar Projeto' : 'Publicar Projeto'}
            </button>

            {/* PREVIEW AO VIVO NA PÁGINA EXTERNA (PROJETO CLDF) */}
            <div style={{ marginTop: 6, background: '#F8FAFC', borderRadius: 16, padding: '0.9rem', border: '1px solid #E2E8F0', color: '#0A224E' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', fontWeight: 800, color: '#0052CC', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                <Eye size={13} /> Preview na Página Externa (Projetos na CLDF)
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: '0.95rem', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 800, fontSize: '0.76rem', color: '#0A224E', background: '#F1F5F9', padding: '3px 8px', borderRadius: 7 }}>
                    {propForm.code || 'PL 2026/001'}
                  </span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: propForm.statusKey === 'APPROVED' ? 'rgba(29,185,84,0.14)' : 'rgba(0,82,204,0.1)', color: propForm.statusKey === 'APPROVED' ? '#15803D' : '#0052CC' }}>
                    {(PROP_STATUSES.find((s) => s.key === propForm.statusKey) || PROP_STATUSES[0]).label}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0A224E' }}>
                  {propForm.title || 'Título do Projeto de Lei na CLDF...'}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.45 }}>
                  {propForm.ementa || 'Ementa ou resumo explicativo do projeto para o cidadão...'}
                </div>
                <div style={{ fontSize: '0.72rem', color: '#64748B' }}>
                  <strong>Comissão:</strong> {propForm.commission || 'CCJ'}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTop: '1px solid #F1F5F9' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.72rem', fontWeight: 700, color: '#0052CC', background: 'rgba(0,82,204,0.08)', padding: '4px 10px', borderRadius: 999 }}>
                    <Sparkles size={12} /> Entender em 30 segundos (IA)
                  </span>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#475569' }}>
                    Ficha no PLE/CLDF ↗
                  </span>
                </div>
              </div>
            </div>
          </form>

          <div className="section-card liquid-glass" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Projetos Publicados ({cms.propositions?.length || 0})</h3>
            {(cms.propositions || []).map((p) => (
              <div key={p.id} style={{ background: '#0F172A', border: '1px solid #1E293B', borderRadius: 12, padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#93C5FD' }}>{p.code} • {p.statusLabel}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPropId(p.id);
                        setPropForm({
                          code: p.code || '',
                          statusKey: p.statusKey || 'FILED',
                          statusLabel: p.statusLabel || 'Protocolado',
                          title: p.title || '',
                          ementa: p.ementa || '',
                          commission: p.commission || '',
                          cldfUrl: p.cldfUrl || 'https://www.cl.df.gov.br',
                          summary30s: p.summary30s || ''
                        });
                      }}
                      style={{ background: '#1E293B', color: '#93C5FD', border: '1px solid #334155', borderRadius: 8, padding: '4px 8px', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Editar
                    </button>
                    <button type="button" onClick={() => handleDeleteProposition(p.id)} style={{ background: 'rgba(239,68,68,0.14)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: '4px 7px', cursor: 'pointer' }}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: '0.86rem', fontWeight: 700 }}>{p.title}</div>
                <div style={{ fontSize: '0.76rem', color: '#94A3B8' }}>{p.commission}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= ABA 3: NOTÍCIAS DO AK ================= */}
      {tab === 'noticias' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.15rem', alignItems: 'start' }}>
          <form onSubmit={handleSaveNews} className="section-card liquid-glass" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>
              {editingNewsId ? 'Editar Notícia Manual' : 'Publicar Notícia do André Kubitschek'}
            </h3>
            <p style={{ margin: 0, fontSize: '0.78rem', color: '#94A3B8' }}>
              Notícias adicionadas aqui aparecem automaticamente no topo de <strong>Na Imprensa do DF</strong> na Home.
            </p>

            <div>
              <label style={labelStyle}>Título da Matéria *</label>
              <input type="text" value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} style={inputStyle} required />
            </div>

            <div>
              <label style={labelStyle}>Resumo *</label>
              <textarea rows={3} value={newsForm.summary} onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })} style={inputStyle} required />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={labelStyle}>Fonte / Veículo</label>
                <input type="text" value={newsForm.source} onChange={(e) => setNewsForm({ ...newsForm, source: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Link da Matéria</label>
                <input type="text" value={newsForm.url} onChange={(e) => setNewsForm({ ...newsForm, url: e.target.value })} style={inputStyle} />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Foto / Thumbnail da Notícia</label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="text"
                  value={newsForm.imageUrl}
                  onChange={(e) => setNewsForm({ ...newsForm, imageUrl: e.target.value })}
                  placeholder="URL ou clique em Enviar foto"
                  style={{ ...inputStyle, flex: 1 }}
                />
                <input
                  ref={newsFileRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const url = await uploadImageFile(e.target.files?.[0], 'news');
                    if (url) setNewsForm((prev) => ({ ...prev, imageUrl: url }));
                  }}
                />
                <button
                  type="button"
                  onClick={() => newsFileRef.current?.click()}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, background: '#1E293B', color: '#93C5FD', border: '1px solid #334155', borderRadius: 10, padding: '0.58rem 0.85rem', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}
                >
                  {uploadingKey === 'news' ? <Loader2 size={14} /> : <Upload size={14} />} Enviar foto
                </button>
              </div>
              {newsForm.imageUrl && (
                <img src={newsForm.imageUrl} alt="Prévia" style={{ marginTop: 8, maxHeight: 120, borderRadius: 10, border: '1px solid #334155' }} />
              )}
            </div>

            <button type="submit" disabled={saving} style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7, background: '#16A34A', color: '#FFF', border: 'none', borderRadius: 10, padding: '0.75rem', fontWeight: 800, cursor: 'pointer' }}>
              <Plus size={15} /> {editingNewsId ? 'Salvar Notícia' : 'Publicar na Home'}
            </button>

            {/* PREVIEW AO VIVO NA PÁGINA EXTERNA (CARD DE NOTÍCIA NA HOME) */}
            <div style={{ marginTop: 6, background: '#F8FAFC', borderRadius: 16, padding: '0.9rem', border: '1px solid #E2E8F0', color: '#0A224E' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', fontWeight: 800, color: '#0052CC', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                <Eye size={13} /> Preview na Página Externa (Na Imprensa do DF)
              </div>
              <div style={{ maxWidth: 320, background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 18, overflow: 'hidden' }}>
                <div style={{ position: 'relative', height: 136, background: 'linear-gradient(135deg, #06183D 0%, #0A224E 55%, #0052CC 100%)', overflow: 'hidden' }}>
                  {newsForm.imageUrl ? (
                    <img src={newsForm.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  ) : (
                    <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.75)', fontSize: '0.74rem', fontWeight: 600 }}>
                      Prévia da Thumbnail
                    </div>
                  )}
                  <span style={{ position: 'absolute', left: 10, bottom: 10, background: 'rgba(10, 34, 78, 0.88)', color: '#FFFFFF', fontSize: '0.68rem', fontWeight: 700, padding: '3px 9px', borderRadius: 999 }}>
                    {newsForm.source || 'Assessoria André Kubitschek'}
                  </span>
                </div>
                <div style={{ padding: '0.85rem', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <span style={{ fontSize: '0.68rem', color: '#64748B', fontWeight: 600 }}>Hoje</span>
                  <div style={{ fontWeight: 800, fontSize: '0.86rem', color: '#0A224E', lineHeight: 1.3 }}>
                    {newsForm.title || 'Título da matéria aparecerá aqui...'}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: '#475569', lineHeight: 1.4 }}>
                    {newsForm.summary || 'Resumo da matéria exibido no card da Home...'}
                  </div>
                  <span style={{ marginTop: 4, display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.74rem', fontWeight: 700, color: '#0052CC' }}>
                    Ler matéria completa <ArrowUpRight size={13} />
                  </span>
                </div>
              </div>
            </div>
          </form>

          <div className="section-card liquid-glass" style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800 }}>Notícias Manuais Publicadas ({cms.manualNews?.length || 0})</h3>
            {(cms.manualNews || []).length === 0 ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748B', fontSize: '0.84rem', border: '1px dashed #334155', borderRadius: 12 }}>
                Nenhuma notícia manual publicada ainda. As notícias automáticas dos portais do DF continuam ativas normalmente.
              </div>
            ) : (
              (cms.manualNews || []).map((n) => (
                <div key={n.id} style={{ background: '#0F172A', border: '1px solid #1E293B', borderRadius: 12, padding: '0.85rem', display: 'flex', gap: 10, alignItems: 'center' }}>
                  {n.imageUrl && (
                    <img src={n.imageUrl} alt="" style={{ width: 72, height: 54, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.72rem', color: '#93C5FD', fontWeight: 700 }}>{n.source}</div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700 }}>{n.title}</div>
                  </div>
                  <button type="button" onClick={() => handleDeleteNews(n.id)} style={{ background: 'rgba(239,68,68,0.14)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 8, padding: 6, cursor: 'pointer' }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= ABA 4: TEXTOS & FOTOS DO PORTAL ================= */}
      {tab === 'textos' && (
        <div className="section-card liquid-glass" style={{ padding: '1.35rem', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.15rem' }}>
            {/* Banner Principal */}
            <div style={{ background: '#0F172A', border: '1px solid #1E293B', borderRadius: 14, padding: '1rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#93C5FD' }}>Banner da Home &amp; Barra de IA</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <label style={labelStyle}>Nome — Linha 1</label>
                  <input type="text" value={cms.textsAndMedia?.heroLine1 || ''} onChange={(e) => updateTextsField('heroLine1', e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Nome — Linha 2</label>
                  <input type="text" value={cms.textsAndMedia?.heroLine2 || ''} onChange={(e) => updateTextsField('heroLine2', e.target.value)} style={inputStyle} />
                </div>
              </div>
              <div>
                <label style={labelStyle}>Cargo / Subtítulo do Banner</label>
                <input type="text" value={cms.textsAndMedia?.heroRole || ''} onChange={(e) => updateTextsField('heroRole', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Texto do Botão do Banner</label>
                <input type="text" value={cms.textsAndMedia?.heroButtonText || ''} onChange={(e) => updateTextsField('heroButtonText', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Título da Barra de Pesquisa IA</label>
                <input type="text" value={cms.textsAndMedia?.geminiTitle || ''} onChange={(e) => updateTextsField('geminiTitle', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Foto Recortada do Deputado no Banner</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="text" value={cms.textsAndMedia?.heroPortraitUrl || ''} onChange={(e) => updateTextsField('heroPortraitUrl', e.target.value)} style={{ ...inputStyle, flex: 1 }} />
                  <input
                    ref={heroFileRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const url = await uploadImageFile(e.target.files?.[0], 'hero');
                      if (url) updateTextsField('heroPortraitUrl', url);
                    }}
                  />
                  <button type="button" onClick={() => heroFileRef.current?.click()} style={{ background: '#1E293B', color: '#93C5FD', border: '1px solid #334155', borderRadius: 10, padding: '0 12px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}>
                    {uploadingKey === 'hero' ? '...' : 'Trocar foto'}
                  </button>
                </div>
              </div>
            </div>

            {/* Página Mandato Vivo + Resumo da Semana */}
            <div style={{ background: '#0F172A', border: '1px solid #1E293B', borderRadius: 14, padding: '1rem', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', fontWeight: 800, color: '#93C5FD' }}>Mandato Vivo &amp; Resumo da Semana</h3>
              <div>
                <label style={labelStyle}>Selo Superior</label>
                <input type="text" value={cms.textsAndMedia?.mandatoVivoBadge || ''} onChange={(e) => updateTextsField('mandatoVivoBadge', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Título do Mandato Vivo</label>
                <input type="text" value={cms.textsAndMedia?.mandatoVivoTitle || ''} onChange={(e) => updateTextsField('mandatoVivoTitle', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Subtítulo do Mandato Vivo</label>
                <textarea rows={2} value={cms.textsAndMedia?.mandatoVivoSubtitle || ''} onChange={(e) => updateTextsField('mandatoVivoSubtitle', e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Foto na Tribuna (Mandato Vivo)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="text" value={cms.textsAndMedia?.mandatoVivoTribunaUrl || ''} onChange={(e) => updateTextsField('mandatoVivoTribunaUrl', e.target.value)} style={{ ...inputStyle, flex: 1 }} />
                  <input
                    ref={tribunaFileRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const url = await uploadImageFile(e.target.files?.[0], 'tribuna');
                      if (url) updateTextsField('mandatoVivoTribunaUrl', url);
                    }}
                  />
                  <button type="button" onClick={() => tribunaFileRef.current?.click()} style={{ background: '#1E293B', color: '#93C5FD', border: '1px solid #334155', borderRadius: 10, padding: '0 12px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}>
                    {uploadingKey === 'tribuna' ? '...' : 'Trocar foto'}
                  </button>
                </div>
              </div>
              <div>
                <label style={labelStyle}>Título do Resumo da Semana</label>
                <input type="text" value={cms.weeklySummary?.headline || ''} onChange={(e) => updateWeeklyField('headline', e.target.value)} style={inputStyle} />
              </div>
            </div>
          </div>

          {/* PREVIEW AO VIVO DAS PÁGINAS EXTERNAS (HOME BANNER + BARRA IA + MANDATO VIVO) */}
          <div style={{ background: '#F8FAFC', borderRadius: 18, padding: '1rem', border: '1px solid #E2E8F0', color: '#0A224E', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', fontWeight: 800, color: '#0052CC', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              <Eye size={14} /> Preview em Tempo Real das Páginas Externas
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
              {/* Mini Home Banner + Barra IA */}
              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 16, overflow: 'hidden' }}>
                <div style={{ background: 'linear-gradient(125deg, #06183D 0%, #0A224E 35%, #0047B3 72%, #1C66E0 100%)', padding: '1.25rem 1.35rem 0', display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', alignItems: 'end', minHeight: 185, position: 'relative', overflow: 'hidden' }}>
                  <div style={{ paddingBottom: '1.25rem', zIndex: 2 }}>
                    <div style={{ fontWeight: 900, fontSize: '1.35rem', lineHeight: 1.02, color: '#FFFFFF', textTransform: 'uppercase' }}>
                      <div>{cms.textsAndMedia?.heroLine1 || 'ANDRÉ'}</div>
                      <div>{cms.textsAndMedia?.heroLine2 || 'KUBITSCHEK'}</div>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: '0.72rem', fontWeight: 700, color: '#E2E8F0', letterSpacing: '0.12em' }}>
                      <span style={{ width: 22, height: 3, background: '#FFD600', borderRadius: 99, display: 'inline-block' }} />
                      {cms.textsAndMedia?.heroRole || 'DEPUTADO DISTRITAL'}
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <span style={{ display: 'inline-block', background: 'rgba(255,255,255,0.14)', border: '1px solid rgba(255,255,255,0.28)', color: '#FFF', fontSize: '0.68rem', fontWeight: 600, padding: '4px 10px', borderRadius: 999 }}>
                        {cms.textsAndMedia?.heroButtonText || 'Role para perguntar ao AK ↓'}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-end', height: 175 }}>
                    <img
                      src={cms.textsAndMedia?.heroPortraitUrl || '/assets/ak/andre-sorrindo-cutout.png'}
                      alt="Preview Banner"
                      style={{ maxHeight: 175, width: 'auto', objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                </div>
                <div style={{ padding: '0.85rem 1rem', textAlign: 'center', background: '#F8FAFC' }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0A224E', marginBottom: 6 }}>
                    {cms.textsAndMedia?.geminiTitle || 'O que você quer saber sobre o mandato ou sua cidade hoje?'}
                  </div>
                  <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 999, padding: '0.4rem 0.85rem', fontSize: '0.72rem', color: '#64748B', textAlign: 'left' }}>
                    Pergunte sobre projetos do André Kubitschek...
                  </div>
                </div>
              </div>

              {/* Mini Mandato Vivo Hero + Resumo da Semana */}
              <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 16, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ background: 'linear-gradient(135deg, #0A224E 0%, #0052CC 65%, #2B7DE9 100%)', padding: '1.1rem 0 0 1.25rem', display: 'grid', gridTemplateColumns: '1.15fr 0.85fr', alignItems: 'end', minHeight: 185, overflow: 'hidden' }}>
                  <div style={{ paddingBottom: '1.1rem' }}>
                    <span style={{ display: 'inline-block', background: '#FFD600', color: '#0A224E', fontSize: '0.6rem', fontWeight: 800, padding: '2px 8px', borderRadius: 999, letterSpacing: '0.1em' }}>
                      {cms.textsAndMedia?.mandatoVivoBadge || 'TRANSPARÊNCIA ATIVA'}
                    </span>
                    <div style={{ fontWeight: 800, fontSize: '1.08rem', color: '#FFFFFF', marginTop: 6, lineHeight: 1.15 }}>
                      {cms.textsAndMedia?.mandatoVivoTitle || 'Mandato Vivo'}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.86)', marginTop: 4, lineHeight: 1.35 }}>
                      {cms.textsAndMedia?.mandatoVivoSubtitle || ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-end', height: 175 }}>
                    <img
                      src={cms.textsAndMedia?.mandatoVivoTribunaUrl || '/assets/ak/ak-tribuna.png?v=4k'}
                      alt="Preview Tribuna"
                      style={{ height: 175, width: 'auto', maxWidth: '100%', objectFit: 'contain', objectPosition: 'bottom right', display: 'block' }}
                    />
                  </div>
                </div>
                <div style={{ padding: '0.7rem 1rem', background: '#0A224E', color: '#FFFFFF', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#FFD600' }}>Resumo da Semana:</span>
                  <span style={{ fontSize: '0.74rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {cms.weeklySummary?.headline || 'Entregas e fiscalizações'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() =>
              persistCmsPatch(
                { textsAndMedia: cms.textsAndMedia, weeklySummary: cms.weeklySummary },
                'Textos e fotos do portal atualizados ao vivo!'
              )
            }
            style={{
              alignSelf: 'flex-start',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: '#16A34A',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 10,
              padding: '0.8rem 1.4rem',
              fontSize: '0.88rem',
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            {saving ? <Loader2 size={16} /> : <Save size={16} />}
            Salvar Textos &amp; Fotos no Portal Público
          </button>
        </div>
      )}
    </div>
  );
}
