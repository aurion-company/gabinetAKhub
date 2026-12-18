'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  Users,
  Search,
  Plus,
  Filter,
  ShieldCheck,
  KeyRound,
  Edit,
  Eye,
  ArrowLeft,
  Save,
  X,
  ToggleLeft,
  ToggleRight,
  GitBranch,
  List,
  Upload,
  CheckCircle2
} from 'lucide-react';
import { SYSTEM_MODULES, ROLE_PRESETS } from '@/lib/users-org-constants';

const OrganogramaUsuarios = dynamic(() => import('./OrganogramaUsuarios'), {
  ssr: false,
  loading: () => (
    <div style={{ padding: '3rem', textAlign: 'center', color: '#94A3B8' }}>
      Carregando Organograma Multinível...
    </div>
  )
});

function getRoleBadgeColors(roleKey) {
  const map = {
    MASTER: { bg: '#FEF9C3', text: '#713F12', border: '#CA8A04', ring: '#D97706' },
    DEPUTADO: { bg: '#DBEAFE', text: '#1E3A8A', border: '#2563EB', ring: '#0052CC' },
    POLITICO: { bg: '#E0F2FE', text: '#075985', border: '#0284C7', ring: '#0284C7' },
    RECEPCAO: { bg: '#D1FAE5', text: '#065F46', border: '#059669', ring: '#059669' },
    COORDENADOR: { bg: '#E2E8F0', text: '#0F172A', border: '#475569', ring: '#334155' },
    ASSESSOR: { bg: '#CFFAFE', text: '#155E75', border: '#0891B2', ring: '#0891B2' },
    OPERADOR: { bg: '#DCFCE7', text: '#166534', border: '#16A34A', ring: '#16A34A' }
  };
  return map[roleKey] || map.ASSESSOR;
}

function buildDefaultPermissions(roleKey = 'ASSESSOR') {
  const preset = ROLE_PRESETS[roleKey] || ROLE_PRESETS.ASSESSOR;
  return JSON.parse(JSON.stringify(preset.permissions));
}

export default function GestaoUsuarios() {
  const [activeTab, setActiveTab] = useState('org'); // 'list' | 'org'
  const [view, setView] = useState('main'); // 'main' | 'create'
  const [editingUserId, setEditingUserId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  // Form de criação / edição
  const [form, setForm] = useState({
    nome: '',
    telefone: '',
    email: '',
    setor: 'Gabinete Central',
    role: 'ASSESSOR',
    parentId: '',
    avatarUrl: '',
    permissions: buildDefaultPermissions('ASSESSOR'),
    advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
  });
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users-org', { cache: 'no-store' });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json?.data?.users)) {
        setUsuarios(json.data.users);
      }
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const persistUsers = useCallback(
    async (nextUsers, successLabel = 'Organograma e permissões salvos com sucesso!') => {
      setSaving(true);
      try {
        const res = await fetch('/api/admin/users-org', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ users: nextUsers })
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(json?.data?.users)) {
          setUsuarios(json.data.users);
          showToast(successLabel);
        } else {
          showToast(json?.error || 'Erro ao salvar alterações.');
        }
      } catch {
        showToast('Falha de rede ao salvar.');
      } finally {
        setSaving(false);
      }
    },
    [showToast]
  );

  const toggleStatus = (id) => {
    const next = usuarios.map((u) => (u.id === id ? { ...u, ativo: !u.ativo } : u));
    setUsuarios(next);
    persistUsers(next, 'Status do usuário atualizado!');
  };

  const openCreateForm = (userToEdit = null) => {
    if (userToEdit) {
      setEditingUserId(userToEdit.id);
      setForm({
        nome: userToEdit.nome || '',
        telefone: userToEdit.telefone || '',
        email: userToEdit.email || '',
        setor: userToEdit.setor || 'Gabinete Central',
        role: userToEdit.role || 'ASSESSOR',
        parentId: userToEdit.parentId || '',
        avatarUrl: userToEdit.avatarUrl || '',
        permissions: userToEdit.permissions || buildDefaultPermissions(userToEdit.role || 'ASSESSOR'),
        advanced: userToEdit.advanced || { exportDatabase: false, financialConfig: false, devSystemConfig: false }
      });
    } else {
      setEditingUserId(null);
      setForm({
        nome: '',
        telefone: '',
        email: '',
        setor: 'Gabinete Central',
        role: 'ASSESSOR',
        parentId: usuarios[0]?.id || '',
        avatarUrl: '',
        permissions: buildDefaultPermissions('ASSESSOR'),
        advanced: { exportDatabase: false, financialConfig: false, devSystemConfig: false }
      });
    }
    setView('create');
  };

  const handleFormAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/portal-cms/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data?.url) {
        setForm((prev) => ({ ...prev, avatarUrl: data.url }));
      }
    } catch {} finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveForm = async () => {
    if (!form.nome.trim() || !form.email.trim()) {
      alert('Preencha pelo menos Nome Completo e E-mail.');
      return;
    }

    let nextUsers;
    if (editingUserId) {
      nextUsers = usuarios.map((u) =>
        u.id === editingUserId
          ? {
              ...u,
              nome: form.nome.trim(),
              telefone: form.telefone.trim(),
              email: form.email.trim(),
              setor: form.setor,
              role: form.role,
              parentId: form.parentId || null,
              avatarUrl: form.avatarUrl || '',
              permissions: form.permissions,
              advanced: form.advanced
            }
          : u
      );
    } else {
      const parentNode = usuarios.find((u) => u.id === form.parentId);
      const basePos = parentNode?.position
        ? { x: parentNode.position.x + (Math.random() > 0.5 ? 180 : -180), y: parentNode.position.y + 190 }
        : { x: 260 + (usuarios.length % 3) * 210, y: 220 };

      const newUser = {
        id: `usr_${Date.now()}`,
        nome: form.nome.trim(),
        telefone: form.telefone.trim(),
        email: form.email.trim(),
        setor: form.setor,
        role: form.role,
        parentId: form.parentId || null,
        avatarUrl: form.avatarUrl || '',
        criadoEm: new Date().toLocaleDateString('pt-BR'),
        ativo: true,
        position: basePos,
        permissions: form.permissions,
        advanced: form.advanced
      };
      nextUsers = [...usuarios, newUser];
    }

    await persistUsers(
      nextUsers,
      editingUserId ? 'Usuário atualizado com sucesso!' : 'Novo usuário adicionado ao sistema e ao organograma!'
    );
    setView('main');
  };

  const markAllPerms = (checked) => {
    const next = Object.fromEntries(
      SYSTEM_MODULES.map((m) => [m.id, { ver: checked, criar: checked, editar: checked, excluir: checked }])
    );
    setForm((prev) => ({ ...prev, permissions: next }));
  };

  const toggleFormPerm = (modId, action) => {
    setForm((prev) => {
      const curr = prev.permissions?.[modId] || { ver: false, criar: false, editar: false, excluir: false };
      return {
        ...prev,
        permissions: {
          ...prev.permissions,
          [modId]: { ...curr, [action]: !curr[action] }
        }
      };
    });
  };

  if (view === 'create') {
    return (
      <div className="section-card liquid-glass" style={{ display: 'flex', flexDirection: 'column', minHeight: '85vh', padding: '1.5rem', gap: '1.5rem' }}>
        {/* HEADER DE CRIAÇÃO / EDIÇÃO */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button onClick={() => setView('main')} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
              <ArrowLeft size={20} />
            </button>
            <h2 style={{ fontSize: '1.45rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
              <ShieldCheck color="var(--accent)" /> {editingUserId ? 'Editar Usuário & Permissões' : 'Novo Usuário'}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button className="btn-primary outline" onClick={() => setView('main')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}>
              <X size={16} /> Cancelar
            </button>
            <button className="btn-primary" onClick={handleSaveForm} disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1.4rem' }}>
              <Save size={16} /> {saving ? 'Salvando...' : 'Salvar Usuário'}
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 1fr) 2fr', gap: '1.75rem' }}>
          {/* DADOS CADASTRAIS */}
          <div className="section-card liquid-glass" style={{ background: 'rgba(0,0,0,0.2)', padding: '1.4rem', height: 'fit-content' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: '700', marginBottom: '1.25rem', color: 'var(--accent)' }}>Dados do Colaborador</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>Foto de Perfil (Bolinha do Organograma)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                  {form.avatarUrl ? (
                    <img src={form.avatarUrl} alt="Avatar" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '2px solid #3B82F6' }} />
                  ) : (
                    <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#1E293B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#94A3B8' }}>
                      {form.nome ? form.nome.slice(0, 2).toUpperCase() : 'AK'}
                    </div>
                  )}
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: '#1E293B', border: '1px solid #334155', padding: '0.45rem 0.85rem', borderRadius: '8px', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', color: '#E2E8F0' }}>
                    <Upload size={14} /> {uploadingAvatar ? 'Enviando...' : 'Enviar Foto'}
                    <input type="file" accept="image/*" onChange={handleFormAvatarUpload} style={{ display: 'none' }} />
                  </label>
                </div>
              </div>

              <div>
                <label style={labelStyle}>Nome Completo *</label>
                <input
                  type="text"
                  placeholder="Ex: Maria Souza"
                  value={form.nome}
                  onChange={(e) => setForm((p) => ({ ...p, nome: e.target.value }))}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Contato (WhatsApp)</label>
                <input
                  type="text"
                  placeholder="(61) 99999-0000"
                  value={form.telefone}
                  onChange={(e) => setForm((p) => ({ ...p, telefone: e.target.value }))}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>E-mail (Login) *</label>
                <input
                  type="email"
                  placeholder="email@gabineteak.com.br"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                  style={inputStyle}
                />
              </div>

              <div>
                <label style={labelStyle}>Setor de Lotação</label>
                <select
                  value={form.setor}
                  onChange={(e) => setForm((p) => ({ ...p, setor: e.target.value }))}
                  style={inputStyle}
                >
                  <option>Gabinete Master</option>
                  <option>Chefia de Gabinete</option>
                  <option>Gabinete Central</option>
                  <option>Comunicação &amp; Digital</option>
                  <option>Articulação &amp; RAs</option>
                  <option>Atendimento / WhatsApp</option>
                  <option>Jurídico</option>
                </select>
              </div>

              <div>
                <label style={labelStyle}>Nível de Permissão</label>
                <select
                  value={form.role}
                  onChange={(e) => {
                    const r = e.target.value;
                    setForm((p) => ({
                      ...p,
                      role: r,
                      permissions: buildDefaultPermissions(r),
                      advanced: { ...(ROLE_PRESETS[r]?.advanced || {}) }
                    }));
                  }}
                  style={inputStyle}
                >
                  {Object.entries(ROLE_PRESETS).map(([key, pr]) => (
                    <option key={key} value={key}>
                      {pr.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>Superior Direto no Organograma</label>
                <select
                  value={form.parentId}
                  onChange={(e) => setForm((p) => ({ ...p, parentId: e.target.value }))}
                  style={inputStyle}
                >
                  <option value="">Nenhum (Topo da Hierarquia)</option>
                  {usuarios
                    .filter((u) => u.id !== editingUserId)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nome} ({ROLE_PRESETS[u.role]?.label || u.role})
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          {/* MATRIZ DE PERMISSÕES */}
          <div className="section-card liquid-glass" style={{ padding: '1.4rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--warning)', margin: 0 }}>Matriz de Permissões</h3>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => markAllPerms(true)}
                  style={{ background: 'rgba(0,240,255,0.1)', color: 'var(--accent)', border: '1px solid var(--accent)', padding: '0.3rem 0.8rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer' }}
                >
                  Marcar Todos
                </button>
                <button
                  type="button"
                  onClick={() => markAllPerms(false)}
                  style={{ background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border)', padding: '0.3rem 0.8rem', borderRadius: '6px', fontSize: '0.75rem', cursor: 'pointer' }}
                >
                  Desmarcar Todos
                </button>
              </div>
            </div>

            <div style={{ border: '1px solid rgba(255,255,255,0.06)', borderRadius: '10px', overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', fontSize: '0.84rem' }}>
                <thead style={{ background: 'rgba(0,0,0,0.3)', color: 'var(--text-muted)' }}>
                  <tr>
                    <th style={{ padding: '0.85rem 1rem', textAlign: 'left' }}>Módulo do Sistema</th>
                    <th style={{ padding: '0.85rem' }}>Ver</th>
                    <th style={{ padding: '0.85rem' }}>Criar</th>
                    <th style={{ padding: '0.85rem' }}>Editar</th>
                    <th style={{ padding: '0.85rem' }}>Excluir</th>
                  </tr>
                </thead>
                <tbody>
                  {SYSTEM_MODULES.map((mod) => {
                    const p = form.permissions?.[mod.id] || { ver: false, criar: false, editar: false, excluir: false };
                    return (
                      <tr key={mod.id} style={{ borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                        <td style={{ padding: '0.8rem 1rem', textAlign: 'left', fontWeight: '600' }}>{mod.label}</td>
                        <td style={{ padding: '0.8rem' }}>
                          <input type="checkbox" checked={Boolean(p.ver)} onChange={() => toggleFormPerm(mod.id, 'ver')} />
                        </td>
                        <td style={{ padding: '0.8rem' }}>
                          <input type="checkbox" checked={Boolean(p.criar)} onChange={() => toggleFormPerm(mod.id, 'criar')} />
                        </td>
                        <td style={{ padding: '0.8rem' }}>
                          <input type="checkbox" checked={Boolean(p.editar)} onChange={() => toggleFormPerm(mod.id, 'editar')} />
                        </td>
                        <td style={{ padding: '0.8rem' }}>
                          <input type="checkbox" checked={Boolean(p.excluir)} onChange={() => toggleFormPerm(mod.id, 'excluir')} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div style={{ marginTop: '1.25rem', padding: '1rem', background: 'rgba(239, 68, 68, 0.05)', border: '1px dashed rgba(239, 68, 68, 0.3)', borderRadius: '10px' }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--danger)', marginBottom: '0.5rem', fontWeight: '700' }}>Permissões Avançadas (Risco)</h4>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={Boolean(form.advanced?.exportDatabase)}
                  onChange={(e) => setForm((p) => ({ ...p, advanced: { ...p.advanced, exportDatabase: e.target.checked } }))}
                />
                Pode exportar banco de dados (Excel/CSV)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={Boolean(form.advanced?.financialConfig)}
                  onChange={(e) => setForm((p) => ({ ...p, advanced: { ...p.advanced, financialConfig: e.target.checked } }))}
                />
                Pode acessar Configurações Financeiras / Asaas
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={Boolean(form.advanced?.devSystemConfig)}
                  onChange={(e) => setForm((p) => ({ ...p, advanced: { ...p.advanced, devSystemConfig: e.target.checked } }))}
                />
                Acesso de Desenvolvedor &amp; Configurações do Sistema (exclusivo Admin Master)
              </label>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filteredList = usuarios.filter((u) => {
    const matchText =
      (u.nome || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (u.email || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchSector = sectorFilter === 'ALL' || u.setor === sectorFilter;
    return matchText && matchSector;
  });

  const uniqueSectors = Array.from(new Set(usuarios.map((u) => u.setor).filter(Boolean)));

  return (
    <div className="section-card liquid-glass" style={{ display: 'flex', flexDirection: 'column', minHeight: '85vh', gap: '1.25rem' }}>
      {/* Toast */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: '1.25rem',
            right: '1.25rem',
            zIndex: 9999,
            background: '#065F46',
            border: '1px solid #10B981',
            color: '#FFFFFF',
            padding: '0.75rem 1.15rem',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.84rem',
            fontWeight: 700,
            boxShadow: '0 14px 30px rgba(0,0,0,0.4)'
          }}
        >
          <CheckCircle2 size={16} />
          <span>{toast}</span>
        </div>
      )}

      {/* HEADER + ABAS */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.45rem', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
            <Users color="var(--accent)" /> Gestão de Usuários
          </h2>

          {/* Seletor de Abas: Organograma Multinível vs Lista */}
          <div style={{ display: 'inline-flex', background: '#EFF6FF', border: '1px solid rgba(0, 82, 204, 0.14)', borderRadius: '999px', padding: '4px', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setActiveTab('org')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.95rem',
                borderRadius: '999px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: activeTab === 'org' ? '#0A224E' : 'transparent',
                color: activeTab === 'org' ? '#FFFFFF' : '#475569'
              }}
            >
              <GitBranch size={15} /> Organograma Multinível
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.45rem 0.95rem',
                borderRadius: '999px',
                border: 'none',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: activeTab === 'list' ? '#0A224E' : 'transparent',
                color: activeTab === 'list' ? '#FFFFFF' : '#475569'
              }}
            >
              <List size={15} /> Lista de Usuários ({usuarios.length})
            </button>
          </div>
        </div>

        <button className="btn-primary" onClick={() => openCreateForm(null)} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.52rem 1.15rem' }}>
          <Plus size={16} /> Adicionar Usuário
        </button>
      </div>

      {/* ABA 1: ORGANOGRAMA MULTINÍVEL */}
      {activeTab === 'org' && (
        loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#94A3B8' }}>Carregando usuários do organograma...</div>
        ) : (
          <OrganogramaUsuarios
            usuarios={usuarios}
            setUsuarios={setUsuarios}
            onSaveAll={() => persistUsers(usuarios)}
            saving={saving}
            onOpenCreateUser={() => openCreateForm(null)}
          />
        )
      )}

      {/* ABA 2: LISTA DE USUÁRIOS */}
      {activeTab === 'list' && (
        <>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <div className="input-group" style={{ flex: 1, minWidth: '220px', margin: 0, position: 'relative' }}>
              <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Pesquisar por nome ou email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ ...inputStyle, paddingLeft: '2.8rem' }}
              />
            </div>
            <select
              value={sectorFilter}
              onChange={(e) => setSectorFilter(e.target.value)}
              style={{ ...inputStyle, width: '210px' }}
            >
              <option value="ALL">Todos os Setores</option>
              {uniqueSectors.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSectorFilter('ALL');
              }}
              style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', color: '#0A224E', padding: '0 1rem', borderRadius: '12px', fontWeight: 700, fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer' }}
            >
              <Filter size={15} color="#0052CC" /> Limpar
            </button>
          </div>

          <div style={{ overflowX: 'auto', background: '#FFFFFF', borderRadius: '18px', border: '1px solid #E2E8F0', boxShadow: '0 8px 24px rgba(10, 34, 78, 0.04)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #E2E8F0', background: '#F8FAFC', color: '#475569', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                  <th style={{ padding: '0.95rem 1.5rem', fontWeight: 700 }}>Colaborador</th>
                  <th style={{ padding: '0.95rem 1rem', fontWeight: 700 }}>E-mail</th>
                  <th style={{ padding: '0.95rem 1rem', fontWeight: 700 }}>Setor</th>
                  <th style={{ padding: '0.95rem 1rem', fontWeight: 700 }}>Nível</th>
                  <th style={{ padding: '0.95rem 1rem', fontWeight: 700 }}>Superior</th>
                  <th style={{ padding: '0.95rem 1rem', fontWeight: 700 }}>Ativo</th>
                  <th style={{ padding: '0.95rem 1.25rem', textAlign: 'right', fontWeight: 700 }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredList.map((user) => {
                  const preset = ROLE_PRESETS[user.role] || ROLE_PRESETS.ASSESSOR;
                  const badge = getRoleBadgeColors(user.role);
                  const parent = usuarios.find((p) => p.id === user.parentId);
                  return (
                    <tr key={user.id} style={{ borderBottom: '1px solid #F1F5F9', background: '#FFFFFF' }}>
                      <td style={{ padding: '0.9rem 1.5rem', fontWeight: '700', color: '#0A224E' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                          {user.avatarUrl ? (
                            <img src={user.avatarUrl} alt={user.nome} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', border: `2px solid ${badge.ring}` }} />
                          ) : (
                            <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#EFF6FF', color: '#0A224E', border: `2px solid ${badge.ring}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.74rem', fontWeight: 800 }}>
                              {user.nome.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <span>{user.nome}</span>
                        </div>
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#475569' }}>{user.email}</td>
                      <td style={{ padding: '0.9rem 1rem', color: '#1E293B', fontWeight: 500 }}>{user.setor}</td>
                      <td style={{ padding: '0.9rem 1rem' }}>
                        <span
                          style={{
                            padding: '0.24rem 0.65rem',
                            borderRadius: '9999px',
                            fontSize: '0.73rem',
                            fontWeight: '800',
                            background: badge.bg,
                            color: badge.text,
                            border: `1px solid ${badge.border}`
                          }}
                        >
                          {preset.label}
                        </span>
                      </td>
                      <td style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.82rem', fontWeight: 600 }}>
                        {parent ? parent.nome : 'Topo'}
                      </td>
                      <td style={{ padding: '0.9rem 1rem' }}>
                        <div style={{ cursor: 'pointer' }} onClick={() => toggleStatus(user.id)}>
                          {user.ativo ? <ToggleRight size={28} color="#16A34A" /> : <ToggleLeft size={28} color="#94A3B8" />}
                        </div>
                      </td>
                      <td style={{ padding: '0.9rem 1.25rem', textAlign: 'right' }}>
                        <button title="Ver no Organograma" style={actionBtnStyle} onClick={() => setActiveTab('org')}>
                          <Eye size={16} />
                        </button>
                        <button title="Editar Usuário e Permissões" style={actionBtnStyle} onClick={() => openCreateForm(user)}>
                          <Edit size={16} />
                        </button>
                        <button title="Redefinir Senha" style={{ ...actionBtnStyle, color: '#D97706' }}>
                          <KeyRound size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '0.8rem',
  fontWeight: '700',
  color: '#0A224E',
  marginBottom: '0.35rem'
};

const inputStyle = {
  width: '100%',
  padding: '0.72rem 0.9rem',
  background: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: '12px',
  color: '#0A224E',
  fontSize: '0.86rem',
  boxSizing: 'border-box',
  outline: 'none'
};

const actionBtnStyle = {
  background: '#F8FAFC',
  border: '1px solid #E2E8F0',
  borderRadius: '8px',
  color: '#334155',
  cursor: 'pointer',
  padding: '0.4rem',
  marginLeft: '0.35rem',
  transition: 'all 0.2s'
};
