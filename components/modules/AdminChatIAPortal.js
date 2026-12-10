'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Bot,
  Save,
  RotateCcw,
  Sparkles,
  BookOpen,
  MessageCircle,
  ShieldCheck,
  LayoutGrid,
  Plus,
  X,
  ArrowUp,
  ArrowDown,
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Loader2,
  AlertTriangle
} from 'lucide-react';

const ICON_OPTIONS = [
  'Briefcase',
  'Sparkles',
  'HeartPulse',
  'MapPin',
  'Scale',
  'Cpu',
  'GraduationCap',
  'ShieldCheck',
  'FileCheck2',
  'Landmark',
  'Users',
  'BookOpen'
];

const TABS = [
  { id: 'identidade', label: 'Identidade & Tom de Voz', icon: Sparkles },
  { id: 'fatos', label: 'Fatos Fixos (AK & CLDF)', icon: BookOpen },
  { id: 'whatsapp', label: 'WhatsApp & Críticas', icon: MessageCircle },
  { id: 'tavily', label: 'Funil Tavily (CLDF)', icon: ShieldCheck },
  { id: 'cards', label: 'Cards de Sugestão (9)', icon: LayoutGrid }
];

function TagInput({ label, description, tags, onChange, placeholder }) {
  const [draft, setDraft] = useState('');

  const addTag = () => {
    const clean = draft.trim();
    if (!clean) return;
    if (!tags.includes(clean)) {
      onChange([...tags, clean]);
    }
    setDraft('');
  };

  const removeTag = (tagToRemove) => {
    onChange(tags.filter((t) => t !== tagToRemove));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <label style={{ fontSize: '0.84rem', fontWeight: 700, color: '#E2E8F0' }}>{label}</label>
      {description && <span style={{ fontSize: '0.76rem', color: '#94A3B8' }}>{description}</span>}
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder={placeholder}
          style={{
            flex: 1,
            background: '#0F172A',
            border: '1px solid #334155',
            borderRadius: '10px',
            padding: '0.6rem 0.85rem',
            color: '#F8FAFC',
            fontSize: '0.85rem',
            outline: 'none'
          }}
        />
        <button
          type="button"
          onClick={addTag}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            background: '#2563EB',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: '10px',
            padding: '0 0.95rem',
            fontSize: '0.82rem',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <Plus size={15} /> Adicionar
        </button>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '0.2rem' }}>
        {tags.map((tag) => (
          <span
            key={tag}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              background: '#1E293B',
              border: '1px solid #334155',
              color: '#E2E8F0',
              padding: '0.3rem 0.65rem',
              borderRadius: '9999px',
              fontSize: '0.78rem',
              fontWeight: 600
            }}
          >
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              aria-label={`Remover ${tag}`}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94A3B8',
                cursor: 'pointer',
                display: 'inline-flex',
                padding: 0
              }}
            >
              <X size={13} />
            </button>
          </span>
        ))}
        {tags.length === 0 && (
          <span style={{ fontSize: '0.76rem', color: '#64748B', fontStyle: 'italic' }}>Nenhum item configurado.</span>
        )}
      </div>
    </div>
  );
}

export default function AdminChatIAPortal() {
  const [activeTab, setActiveTab] = useState('identidade');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState(null); // { type: 'success' | 'error', text }

  const [chatActive, setChatActive] = useState(true);
  const [config, setConfig] = useState(null);
  const [meta, setMeta] = useState({ updatedBy: '', updatedAt: '', storageSource: '' });

  // Estado do Testador Rápido Tavily
  const [testQuery, setTestQuery] = useState('Quais projetos de lei de André Kubitschek tramitam na CLDF?');
  const [testingTavily, setTestingTavily] = useState(false);
  const [tavilyTestResult, setTavilyTestResult] = useState(null);

  const showToast = useCallback((type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }, []);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/ai-portal-config', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json.error || 'Sem permissão ou erro ao carregar configuração.');
        return;
      }
      setChatActive(json.data.active !== false);
      setConfig(json.data.config);
      setMeta({
        updatedBy: json.data.updatedBy || 'system',
        updatedAt: json.data.updatedAt || '',
        storageSource: json.data.storageSource || 'prisma'
      });
    } catch {
      setErrorMsg('Falha de rede ao buscar configuração do Chat IA.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSave = async () => {
    if (!config || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/ai-portal-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: chatActive, config })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast('error', json.error || 'Erro ao salvar alterações.');
        return;
      }
      setChatActive(json.data.active !== false);
      setConfig(json.data.config);
      setMeta({
        updatedBy: json.data.updatedBy || 'admin',
        updatedAt: json.data.updatedAt || '',
        storageSource: json.data.storageSource || 'prisma'
      });
      showToast('success', 'Alterações salvas! O Chat IA do Portal foi atualizado em tempo real.');
    } catch {
      showToast('error', 'Falha de conexão ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (resetting) return;
    const confirmed = window.confirm(
      'Restaurar todas as abas (System Prompt, Fatos Fixos, WhatsApp, Tavily e 9 Cards) para o padrão oficial?'
    );
    if (!confirmed) return;

    setResetting(true);
    try {
      const res = await fetch('/api/admin/ai-portal-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast('error', json.error || 'Erro ao restaurar padrão.');
        return;
      }
      setChatActive(json.data.active !== false);
      setConfig(json.data.config);
      setMeta({
        updatedBy: json.data.updatedBy || 'reset',
        updatedAt: json.data.updatedAt || '',
        storageSource: json.data.storageSource || 'prisma'
      });
      showToast('success', 'Configuração padrão restaurada com sucesso!');
    } catch {
      showToast('error', 'Falha de conexão ao restaurar padrão.');
    } finally {
      setResetting(false);
    }
  };

  const handleTestTavily = async () => {
    if (!testQuery.trim() || testingTavily || !config) return;
    setTestingTavily(true);
    setTavilyTestResult(null);
    try {
      const res = await fetch('/api/admin/ai-portal-config/test-tavily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: testQuery.trim(),
          skillConfig: config.skills.tavily_cldf_ak_only
        })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast('error', json.error || 'Erro ao executar teste Tavily.');
        return;
      }
      setTavilyTestResult(json.result);
    } catch {
      showToast('error', 'Falha de conexão ao testar a Skill Tavily.');
    } finally {
      setTestingTavily(false);
    }
  };

  const updateSection = (section, patch) => {
    setConfig((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        ...patch
      }
    }));
  };

  const updateTavily = (patch) => {
    setConfig((prev) => ({
      ...prev,
      skills: {
        ...prev.skills,
        tavily_cldf_ak_only: {
          ...prev.skills.tavily_cldf_ak_only,
          ...patch
        }
      }
    }));
  };

  const updateCard = (idx, patch) => {
    setConfig((prev) => {
      const next = [...prev.ui_suggestions];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, ui_suggestions: next };
    });
  };

  const moveCard = (idx, direction) => {
    setConfig((prev) => {
      const list = [...prev.ui_suggestions];
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= list.length) return prev;
      [list[idx], list[targetIdx]] = [list[targetIdx], list[idx]];
      const reordered = list.map((item, i) => ({ ...item, order: i + 1 }));
      return { ...prev, ui_suggestions: reordered };
    });
  };

  const previewWhatsappUrl = config
    ? `https://wa.me/${String(config.routing_and_guardrails.whatsapp_phone || '').replace(/\D/g, '') || '5561999531555'}`
    : 'https://wa.me/5561999531555';

  if (loading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: '#94A3B8' }}>
        <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', margin: '0 auto 0.75rem' }} />
        <div>Carregando configurações do Chat IA do Portal...</div>
      </div>
    );
  }

  if (errorMsg || !config) {
    return (
      <div
        style={{
          background: '#1E293B',
          border: '1px solid #EF4444',
          borderRadius: '16px',
          padding: '2rem',
          color: '#FCA5A5',
          display: 'flex',
          alignItems: 'center',
          gap: '0.85rem'
        }}
      >
        <AlertTriangle size={24} />
        <div>
          <div style={{ fontWeight: 700, fontSize: '1rem', color: '#FFFFFF' }}>Acesso ou Carregamento Bloqueado</div>
          <div style={{ fontSize: '0.88rem', marginTop: '0.25rem' }}>{errorMsg || 'Configuração indisponível.'}</div>
        </div>
      </div>
    );
  }

  const inputStyle = {
    width: '100%',
    background: '#0F172A',
    border: '1px solid #334155',
    borderRadius: '10px',
    padding: '0.7rem 0.9rem',
    color: '#F8FAFC',
    fontSize: '0.88rem',
    outline: 'none',
    boxSizing: 'border-box',
    fontFamily: 'inherit'
  };

  const cardStyle = {
    background: '#111827',
    border: '1px solid #1F2937',
    borderRadius: '16px',
    padding: '1.35rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.15rem'
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingBottom: '2.5rem' }}>
      {/* Toast fixo */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: '1.25rem',
            right: '1.25rem',
            zIndex: 9999,
            background: toast.type === 'success' ? '#065F46' : '#7F1D1D',
            border: `1px solid ${toast.type === 'success' ? '#10B981' : '#EF4444'}`,
            color: '#FFFFFF',
            padding: '0.85rem 1.2rem',
            borderRadius: '12px',
            boxShadow: '0 14px 32px rgba(0,0,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            gap: '0.55rem',
            fontSize: '0.86rem',
            fontWeight: 600
          }}
        >
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Cabeçalho Fixo */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'rgba(15, 23, 42, 0.95)',
          backdropFilter: 'blur(10px)',
          border: '1px solid #1E293B',
          borderRadius: '16px',
          padding: '1rem 1.35rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #2563EB, #1D4ED8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FFFFFF'
            }}
          >
            <Bot size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <h1 style={{ margin: 0, fontSize: '1.18rem', fontWeight: 800, color: '#F8FAFC' }}>
                Chat IA do Portal do Cidadão
              </h1>
              <span
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  padding: '0.2rem 0.55rem',
                  borderRadius: '9999px',
                  background: chatActive ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)',
                  color: chatActive ? '#34D399' : '#F87171',
                  border: `1px solid ${chatActive ? '#10B981' : '#EF4444'}`
                }}
              >
                {chatActive ? 'ATIVO NO PORTAL' : 'PAUSADO'}
              </span>
            </div>
            <p style={{ margin: '0.2rem 0 0', fontSize: '0.78rem', color: '#94A3B8' }}>
              Edição em tempo real do agente público (Gemini + Skill Tavily Anti-Cruzamento CLDF) • Última atualização:{' '}
              {meta.updatedAt ? new Date(meta.updatedAt).toLocaleString('pt-BR') : 'Padrão'}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting || saving}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: '#1E293B',
              border: '1px solid #334155',
              color: '#CBD5E1',
              padding: '0.62rem 1rem',
              borderRadius: '10px',
              fontSize: '0.84rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {resetting ? <Loader2 size={15} /> : <RotateCcw size={15} />}
            Restaurar Padrão
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || resetting}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              background: '#10B981',
              border: 'none',
              color: '#042F2E',
              padding: '0.62rem 1.25rem',
              borderRadius: '10px',
              fontSize: '0.85rem',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 8px 20px -6px rgba(16, 185, 129, 0.55)'
            }}
          >
            {saving ? <Loader2 size={16} /> : <Save size={16} />}
            {saving ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </div>
      </div>

      {/* Navegação das 5 Abas */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isCurrent = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.65rem 1.05rem',
                borderRadius: '12px',
                border: `1px solid ${isCurrent ? '#3B82F6' : '#1F2937'}`,
                background: isCurrent ? 'rgba(37, 99, 235, 0.2)' : '#111827',
                color: isCurrent ? '#FFFFFF' : '#94A3B8',
                fontSize: '0.84rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ABA 1: IDENTIDADE & TOM DE VOZ */}
      {activeTab === 'identidade' && (
        <div style={cardStyle}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#0F172A',
              border: '1px solid #1E293B',
              borderRadius: '12px',
              padding: '0.9rem 1.1rem'
            }}
          >
            <div>
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#F8FAFC' }}>Ativar Chat IA no Portal</div>
              <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>
                Quando desativado, o chat exibe aviso de manutenção com redirecionamento para o WhatsApp oficial.
              </div>
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={chatActive}
                onChange={(e) => setChatActive(e.target.checked)}
                style={{ width: '20px', height: '20px', accentColor: '#10B981', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: chatActive ? '#34D399' : '#F87171' }}>
                {chatActive ? 'Ativado' : 'Desativado'}
              </span>
            </label>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              System Prompt (Instruções Gerais do Agente)
            </label>
            <textarea
              rows={9}
              value={config.agent_config.system_prompt}
              onChange={(e) => updateSection('agent_config', { system_prompt: e.target.value })}
              style={{ ...inputStyle, lineHeight: 1.55, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
                Temperatura / Criatividade: <strong style={{ color: '#60A5FA' }}>{config.agent_config.temperature.toFixed(2)}</strong>
              </label>
              <span
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  padding: '0.2rem 0.6rem',
                  borderRadius: '9999px',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: '#34D399'
                }}
              >
                Recomendado: 0.20 – 0.30 (precisão máxima)
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={config.agent_config.temperature}
              onChange={(e) => updateSection('agent_config', { temperature: parseFloat(e.target.value) })}
              style={{ width: '100%', accentColor: '#3B82F6', cursor: 'pointer' }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: '#64748B' }}>
              <span>0.0 (Ultra factual)</span>
              <span>0.3 (Equilíbrio ideal)</span>
              <span>1.0 (Mais criativo)</span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              Resposta para Assuntos Fora do Escopo
            </label>
            <textarea
              rows={4}
              value={config.agent_config.out_of_scope_response}
              onChange={(e) => updateSection('agent_config', { out_of_scope_response: e.target.value })}
              style={{ ...inputStyle, lineHeight: 1.5, resize: 'vertical' }}
            />
          </div>
        </div>
      )}

      {/* ABA 2: FATOS FIXOS (AK & CLDF) */}
      {activeTab === 'fatos' && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              Resumo Oficial do André Kubitschek
            </label>
            <textarea
              rows={4}
              value={config.knowledge_base_fixed.ak_summary}
              onChange={(e) => updateSection('knowledge_base_fixed', { ak_summary: e.target.value })}
              style={{ ...inputStyle, lineHeight: 1.55, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              Fatos que a IA Nunca Pode Errar
            </label>
            <span style={{ fontSize: '0.76rem', color: '#94A3B8' }}>
              Ex.: bisneto de Juscelino Kubitschek (nunca neto), Deputado Distrital pela CLDF, papel Legislativo vs. Executivo.
            </span>
            <textarea
              rows={6}
              value={config.knowledge_base_fixed.never_get_wrong_facts}
              onChange={(e) => updateSection('knowledge_base_fixed', { never_get_wrong_facts: e.target.value })}
              style={{ ...inputStyle, lineHeight: 1.55, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              Explicação Padrão sobre a CLDF (Legislativo vs. GDF Executivo)
            </label>
            <textarea
              rows={4}
              value={config.knowledge_base_fixed.cldf_explanation}
              onChange={(e) => updateSection('knowledge_base_fixed', { cldf_explanation: e.target.value })}
              style={{ ...inputStyle, lineHeight: 1.55, resize: 'vertical' }}
            />
          </div>
        </div>
      )}

      {/* ABA 3: WHATSAPP OFICIAL & CRÍTICAS */}
      {activeTab === 'whatsapp' && (
        <div style={cardStyle}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
                Número WhatsApp Oficial (E.164 — somente dígitos)
              </label>
              <input
                type="text"
                value={config.routing_and_guardrails.whatsapp_phone}
                onChange={(e) =>
                  updateSection('routing_and_guardrails', {
                    whatsapp_phone: e.target.value,
                    whatsapp_url: `https://wa.me/${e.target.value.replace(/\D/g, '') || '5561999531555'}`
                  })
                }
                placeholder="5561999531555"
                style={inputStyle}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
                Link Gerado Automaticamente
              </label>
              <div
                style={{
                  ...inputStyle,
                  background: '#0B1220',
                  color: '#34D399',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{previewWhatsappUrl}</span>
                <a
                  href={previewWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: '#60A5FA', display: 'inline-flex' }}
                >
                  <ExternalLink size={15} />
                </a>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              Resposta Tranquila para Críticas / Ataques <code style={{ color: '#60A5FA' }}>{'{{whatsapp_url}}'}</code>
            </label>
            <textarea
              rows={4}
              value={config.routing_and_guardrails.hostility_response}
              onChange={(e) => updateSection('routing_and_guardrails', { hostility_response: e.target.value })}
              style={{ ...inputStyle, lineHeight: 1.5, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              Resposta quando Pedirem para Falar com o Deputado / Equipe{' '}
              <code style={{ color: '#60A5FA' }}>{'{{whatsapp_url}}'}</code>
            </label>
            <textarea
              rows={4}
              value={config.routing_and_guardrails.contact_deputy_response}
              onChange={(e) => updateSection('routing_and_guardrails', { contact_deputy_response: e.target.value })}
              style={{ ...inputStyle, lineHeight: 1.5, resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              Resposta para Pedido de Emprego Individual / Doação / Cesta Básica{' '}
              <code style={{ color: '#60A5FA' }}>{'{{whatsapp_url}}'}</code>
            </label>
            <textarea
              rows={4}
              value={config.routing_and_guardrails.job_or_donation_response}
              onChange={(e) => updateSection('routing_and_guardrails', { job_or_donation_response: e.target.value })}
              style={{ ...inputStyle, lineHeight: 1.5, resize: 'vertical' }}
            />
          </div>

          <TagInput
            label="Palavras-chave de Transbordo para WhatsApp"
            description="Quando o cidadão digitar qualquer um desses termos, a IA responde imediatamente com o link do WhatsApp oficial."
            tags={config.routing_and_guardrails.whatsapp_handoff_keywords || []}
            onChange={(nextTags) => updateSection('routing_and_guardrails', { whatsapp_handoff_keywords: nextTags })}
            placeholder="Ex.: falar com andré, zap, telefone..."
          />
        </div>
      )}

      {/* ABA 4: FUNIL TAVILY (ANTI-CRUZAMENTO CLDF) */}
      {activeTab === 'tavily' && (
        <div style={cardStyle}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: '#0F172A',
              border: '1px solid #1E293B',
              borderRadius: '12px',
              padding: '0.9rem 1.1rem'
            }}
          >
            <div>
              <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#F8FAFC' }}>
                Modo Estrito (Bloquear Cruzamento de Outros Deputados)
              </div>
              <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>
                Descarta automaticamente no backend qualquer link da CLDF/GDF que não contenha menção explícita a
                &quot;André Kubitschek&quot; antes de chamar o Gemini.
              </div>
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={config.skills.tavily_cldf_ak_only.strict_anti_cross_attribution !== false}
                onChange={(e) => updateTavily({ strict_anti_cross_attribution: e.target.checked })}
                style={{ width: '20px', height: '20px', accentColor: '#10B981', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#34D399' }}>
                {config.skills.tavily_cldf_ak_only.strict_anti_cross_attribution !== false ? 'Estrito Ativo' : 'Flexível'}
              </span>
            </label>
          </div>

          <TagInput
            label="Domínios Oficiais Permitidos (include_domains)"
            description="A busca Tavily fica restrita exclusivamente a estes domínios oficiais."
            tags={config.skills.tavily_cldf_ak_only.include_domains || []}
            onChange={(next) => updateTavily({ include_domains: next })}
            placeholder="Ex.: cl.df.gov.br"
          />

          <TagInput
            label="Domínios Bloqueados (exclude_domains)"
            tags={config.skills.tavily_cldf_ak_only.exclude_domains || []}
            onChange={(next) => updateTavily({ exclude_domains: next })}
            placeholder="Ex.: wikipedia.org"
          />

          <div style={{ maxWidth: '280px', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
              Máximo de Resultados por Busca (1 a 10)
            </label>
            <input
              type="number"
              min={1}
              max={10}
              value={config.skills.tavily_cldf_ak_only.max_results}
              onChange={(e) =>
                updateTavily({ max_results: Math.min(10, Math.max(1, Number(e.target.value) || 6)) })
              }
              style={inputStyle}
            />
          </div>

          {/* Caixa de Teste Rápido */}
          <div
            style={{
              marginTop: '0.5rem',
              background: '#0B1220',
              border: '1px solid #1E3A8A',
              borderRadius: '14px',
              padding: '1.15rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9rem'
            }}
          >
            <div>
              <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#93C5FD' }}>
                🔬 Caixa de Teste Rápido — Filtro Anti-Cruzamento Tavily
              </div>
              <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '0.2rem' }}>
                Teste em tempo real quais links oficiais passam pelo filtro e quais são descartados antes do Gemini.
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={testQuery}
                onChange={(e) => setTestQuery(e.target.value)}
                placeholder="Digite uma pergunta de teste (ex.: projetos de lei sobre saúde na CLDF)..."
                style={{ ...inputStyle, flex: 1, minWidth: '240px' }}
              />
              <button
                type="button"
                onClick={handleTestTavily}
                disabled={testingTavily || !testQuery.trim()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  background: '#2563EB',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '10px',
                  padding: '0 1.15rem',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {testingTavily ? <Loader2 size={15} /> : <Search size={15} />}
                {testingTavily ? 'Consultando Tavily...' : 'Testar Filtro Tavily'}
              </button>
            </div>

            {tavilyTestResult && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div
                  style={{
                    fontSize: '0.78rem',
                    color: '#CBD5E1',
                    background: '#111827',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '10px',
                    border: '1px solid #1F2937'
                  }}
                >
                  <div>
                    <strong>Query ancorada enviada:</strong> <code style={{ color: '#93C5FD' }}>{tavilyTestResult.queryBuilt}</code>
                  </div>
                  <div style={{ marginTop: '0.3rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                    <span>Total bruto: <strong>{tavilyTestResult.totalRaw}</strong></span>
                    <span style={{ color: '#34D399' }}>Aprovados: <strong>{tavilyTestResult.passed?.length || 0}</strong></span>
                    <span style={{ color: '#F87171' }}>Descartados: <strong>{tavilyTestResult.discarded?.length || 0}</strong></span>
                    {tavilyTestResult.noVerifiedRecord && (
                      <span style={{ color: '#FBBF24', fontWeight: 700 }}>
                        ⚠ Trava Anti-Alucinação acionada (ofereceria WhatsApp)
                      </span>
                    )}
                  </div>
                  {tavilyTestResult.error && (
                    <div style={{ color: '#F87171', marginTop: '0.35rem' }}>Erro: {tavilyTestResult.error}</div>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
                  {/* Aprovados */}
                  <div style={{ background: '#052E16', border: '1px solid #166534', borderRadius: '12px', padding: '0.85rem' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#4ADE80', marginBottom: '0.55rem' }}>
                      ✅ Links Aprovados ({tavilyTestResult.passed?.length || 0})
                    </div>
                    {(tavilyTestResult.passed || []).length === 0 ? (
                      <div style={{ fontSize: '0.78rem', color: '#86EFAC' }}>Nenhum link aprovado nesta consulta.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                        {tavilyTestResult.passed.map((item, i) => (
                          <div key={i} style={{ background: 'rgba(0,0,0,0.28)', padding: '0.55rem', borderRadius: '8px' }}>
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: '#BBF7D0', fontWeight: 700, fontSize: '0.8rem', textDecoration: 'none' }}
                            >
                              {item.title} ↗
                            </a>
                            <div style={{ fontSize: '0.72rem', color: '#86EFAC', marginTop: '0.2rem', wordBreak: 'break-all' }}>
                              {item.url}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Descartados */}
                  <div style={{ background: '#450A0A', border: '1px solid #991B1B', borderRadius: '12px', padding: '0.85rem' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#FCA5A5', marginBottom: '0.55rem' }}>
                      🚫 Descartados pelo Anti-Cruzamento ({tavilyTestResult.discarded?.length || 0})
                    </div>
                    {(tavilyTestResult.discarded || []).length === 0 ? (
                      <div style={{ fontSize: '0.78rem', color: '#FECACA' }}>Nenhum link descartado.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                        {tavilyTestResult.discarded.map((item, i) => (
                          <div key={i} style={{ background: 'rgba(0,0,0,0.28)', padding: '0.55rem', borderRadius: '8px' }}>
                            <div style={{ color: '#FECACA', fontWeight: 700, fontSize: '0.8rem' }}>{item.title}</div>
                            <div style={{ fontSize: '0.72rem', color: '#FCA5A5', marginTop: '0.15rem', wordBreak: 'break-all' }}>
                              {item.url}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: '#FDE68A', marginTop: '0.2rem' }}>{item.reason}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA 5: CARDS DE SUGESTÃO (9 BOTÕES) */}
      {activeTab === 'cards' && (
        <div style={cardStyle}>
          <div style={{ fontSize: '0.82rem', color: '#94A3B8' }}>
            Edite título, pergunta enviada ao chat, ícone e ordem dos botões exibidos na tela inicial do Portal do Cidadão.
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {(config.ui_suggestions || []).map((card, idx) => (
              <div
                key={card.id || idx}
                style={{
                  background: '#0F172A',
                  border: `1px solid ${card.active !== false ? '#1E293B' : '#334155'}`,
                  opacity: card.active !== false ? 1 : 0.6,
                  borderRadius: '12px',
                  padding: '0.9rem 1rem',
                  display: 'grid',
                  gridTemplateColumns: 'auto 1fr 160px auto',
                  gap: '0.75rem',
                  alignItems: 'center'
                }}
              >
                {/* Reordenação */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                  <button
                    type="button"
                    onClick={() => moveCard(idx, -1)}
                    disabled={idx === 0}
                    title="Mover para cima"
                    style={{
                      background: '#1E293B',
                      border: '1px solid #334155',
                      color: idx === 0 ? '#475569' : '#E2E8F0',
                      borderRadius: '6px',
                      padding: '0.25rem',
                      cursor: idx === 0 ? 'not-allowed' : 'pointer'
                    }}
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCard(idx, 1)}
                    disabled={idx === config.ui_suggestions.length - 1}
                    title="Mover para baixo"
                    style={{
                      background: '#1E293B',
                      border: '1px solid #334155',
                      color: idx === config.ui_suggestions.length - 1 ? '#475569' : '#E2E8F0',
                      borderRadius: '6px',
                      padding: '0.25rem',
                      cursor: idx === config.ui_suggestions.length - 1 ? 'not-allowed' : 'pointer'
                    }}
                  >
                    <ArrowDown size={13} />
                  </button>
                </div>

                {/* Título + Prompt */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <input
                    type="text"
                    value={card.title}
                    onChange={(e) => updateCard(idx, { title: e.target.value })}
                    placeholder="Título do Card"
                    style={{ ...inputStyle, padding: '0.5rem 0.75rem', fontWeight: 700 }}
                  />
                  <input
                    type="text"
                    value={card.prompt}
                    onChange={(e) => updateCard(idx, { prompt: e.target.value })}
                    placeholder="Pergunta enviada ao Chat IA ao clicar"
                    style={{ ...inputStyle, padding: '0.5rem 0.75rem', fontSize: '0.82rem', color: '#CBD5E1' }}
                  />
                </div>

                {/* Ícone */}
                <select
                  value={card.icon || 'Sparkles'}
                  onChange={(e) => updateCard(idx, { icon: e.target.value })}
                  style={{ ...inputStyle, padding: '0.55rem 0.65rem' }}
                >
                  {ICON_OPTIONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>

                {/* Ativo / Inativo */}
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 700, color: card.active !== false ? '#34D399' : '#94A3B8' }}>
                  <input
                    type="checkbox"
                    checked={card.active !== false}
                    onChange={(e) => updateCard(idx, { active: e.target.checked })}
                    style={{ width: '18px', height: '18px', accentColor: '#10B981', cursor: 'pointer' }}
                  />
                  {card.active !== false ? 'Ativo' : 'Oculto'}
                </label>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
