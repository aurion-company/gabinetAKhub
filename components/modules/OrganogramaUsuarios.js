'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Save,
  Plus,
  Sparkles,
  ShieldCheck,
  Unlink,
  CopyCheck,
  Upload,
  CheckCircle2,
  GitBranch,
  UserCheck,
  UserX,
  Trash2,
  X,
  Move
} from 'lucide-react';
import { SYSTEM_MODULES, ROLE_PRESETS } from '@/lib/users-org-constants';

const ROLE_VISUALS = {
  MASTER: {
    ring: '#D97706',
    badgeBg: '#FEF9C3',
    badgeText: '#713F12',
    badgeBorder: '#CA8A04',
    edge: '#D97706'
  },
  DEPUTADO: {
    ring: '#0052CC',
    badgeBg: '#DBEAFE',
    badgeText: '#1E3A8A',
    badgeBorder: '#2563EB',
    edge: '#0052CC'
  },
  POLITICO: {
    ring: '#0284C7',
    badgeBg: '#E0F2FE',
    badgeText: '#075985',
    badgeBorder: '#0284C7',
    edge: '#0284C7'
  },
  RECEPCAO: {
    ring: '#059669',
    badgeBg: '#D1FAE5',
    badgeText: '#065F46',
    badgeBorder: '#059669',
    edge: '#059669'
  },
  COORDENADOR: {
    ring: '#334155',
    badgeBg: '#E2E8F0',
    badgeText: '#0F172A',
    badgeBorder: '#475569',
    edge: '#475569'
  },
  ASSESSOR: {
    ring: '#0891B2',
    badgeBg: '#CFFAFE',
    badgeText: '#155E75',
    badgeBorder: '#0891B2',
    edge: '#0891B2'
  },
  OPERADOR: {
    ring: '#16A34A',
    badgeBg: '#DCFCE7',
    badgeText: '#166534',
    badgeBorder: '#16A34A',
    edge: '#16A34A'
  }
};

function getRoleVisual(roleKey) {
  return ROLE_VISUALS[roleKey] || ROLE_VISUALS.ASSESSOR;
}

function getInitials(name = '') {
  return (
    String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'AK'
  );
}

function countEnabledModules(permissions = {}) {
  return SYSTEM_MODULES.filter((m) => permissions?.[m.id]?.ver).length;
}

/**
 * Nó customizado estilo "Bolinha com Foto" em Light Mode Clean de Alto Contraste
 */
function UserBubbleNode({ data, selected }) {
  const preset = ROLE_PRESETS[data.role] || ROLE_PRESETS.ASSESSOR;
  const vis = getRoleVisual(data.role);
  const enabledCount = countEnabledModules(data.permissions);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: '188px',
        padding: '0.7rem 0.6rem 0.75rem',
        borderRadius: '20px',
        background: '#FFFFFF',
        border: selected ? `2.5px solid ${vis.ring}` : '1.5px solid #CBD5E1',
        boxShadow: selected
          ? `0 0 0 4px ${vis.ring}26, 0 16px 32px -10px rgba(10, 34, 78, 0.18)`
          : '0 8px 22px -8px rgba(10, 34, 78, 0.10)',
        cursor: 'grab',
        transition: 'box-shadow 0.16s ease, border-color 0.16s ease',
        position: 'relative',
        userSelect: 'none'
      }}
    >
      {/* Handle Superior (Recebe ligação do gestor/superior) */}
      <Handle
        type="target"
        position={Position.Top}
        style={{
          width: 14,
          height: 14,
          background: vis.ring,
          border: '2.5px solid #FFFFFF',
          boxShadow: '0 2px 6px rgba(10, 34, 78, 0.25)',
          top: -7
        }}
      />

      {/* Bolinha com Foto */}
      <div
        style={{
          position: 'relative',
          width: '72px',
          height: '72px',
          borderRadius: '50%',
          padding: '3px',
          background: vis.ring,
          boxShadow: `0 6px 16px -4px ${vis.ring}55`,
          marginBottom: '0.5rem'
        }}
      >
        {data.avatarUrl ? (
          <img
            src={data.avatarUrl}
            alt={data.nome}
            draggable={false}
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              objectFit: 'cover',
              background: '#FFFFFF',
              display: 'block'
            }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              background: '#EFF6FF',
              color: '#0A224E',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem',
              fontWeight: 800,
              letterSpacing: '0.03em'
            }}
          >
            {getInitials(data.nome)}
          </div>
        )}

        {/* Indicador Ativo / Inativo */}
        <span
          title={data.ativo ? 'Usuário Ativo' : 'Usuário Inativo'}
          style={{
            position: 'absolute',
            right: '1px',
            bottom: '1px',
            width: '15px',
            height: '15px',
            borderRadius: '50%',
            background: data.ativo ? '#16A34A' : '#DC2626',
            border: '2.5px solid #FFFFFF'
          }}
        />
      </div>

      {/* Nome e Setor */}
      <div
        style={{
          fontSize: '0.86rem',
          fontWeight: 800,
          color: '#0A224E',
          textAlign: 'center',
          lineHeight: 1.2,
          maxWidth: '168px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}
      >
        {data.nome}
      </div>
      <div
        style={{
          fontSize: '0.71rem',
          color: '#475569',
          fontWeight: 600,
          textAlign: 'center',
          marginTop: '0.15rem',
          maxWidth: '168px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap'
        }}
      >
        {data.setor || 'Gabinete'}
      </div>

      {/* Badge de Cargo + Contador (Alto Contraste) */}
      <div
        style={{
          marginTop: '0.45rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.32rem',
          flexWrap: 'wrap',
          justifyContent: 'center'
        }}
      >
        <span
          style={{
            fontSize: '0.66rem',
            fontWeight: 800,
            padding: '0.16rem 0.52rem',
            borderRadius: '9999px',
            background: vis.badgeBg,
            color: vis.badgeText,
            border: `1px solid ${vis.badgeBorder}`
          }}
        >
          {preset.label}
        </span>
        <span
          style={{
            fontSize: '0.66rem',
            fontWeight: 800,
            padding: '0.16rem 0.44rem',
            borderRadius: '9999px',
            background: '#F1F5F9',
            color: '#0F172A',
            border: '1px solid #CBD5E1',
            fontVariantNumeric: 'tabular-nums'
          }}
        >
          {enabledCount}/{SYSTEM_MODULES.length}
        </span>
      </div>

      {/* Handle Inferior (Arraste daqui para ligar a um subordinado) */}
      <Handle
        type="source"
        position={Position.Bottom}
        style={{
          width: 14,
          height: 14,
          background: vis.ring,
          border: '2.5px solid #FFFFFF',
          boxShadow: '0 2px 6px rgba(10, 34, 78, 0.25)',
          bottom: -7
        }}
      />
    </div>
  );
}

const nodeTypes = { userBubble: UserBubbleNode };

/**
 * Calcula layout automático em níveis hierárquicos (Árvore Multinível)
 */
function computeTreeLayout(users) {
  const byId = new Map(users.map((u) => [u.id, u]));
  const depthCache = new Map();

  const getDepth = (id, visited = new Set()) => {
    if (depthCache.has(id)) return depthCache.get(id);
    if (visited.has(id)) return 0;
    visited.add(id);
    const u = byId.get(id);
    if (!u || !u.parentId || !byId.has(u.parentId)) {
      depthCache.set(id, 0);
      return 0;
    }
    const d = 1 + getDepth(u.parentId, visited);
    depthCache.set(id, d);
    return d;
  };

  const levels = new Map();
  for (const u of users) {
    const d = getDepth(u.id);
    if (!levels.has(d)) levels.set(d, []);
    levels.get(d).push(u.id);
  }

  const posById = new Map();
  const X_GAP = 240;
  const Y_GAP = 205;

  for (const [depth, ids] of levels.entries()) {
    const totalWidth = (ids.length - 1) * X_GAP;
    const startX = 420 - totalWidth / 2;
    ids.forEach((id, idx) => {
      posById.set(id, { x: Math.round(startX + idx * X_GAP), y: 30 + depth * Y_GAP });
    });
  }

  return users.map((u) => ({
    ...u,
    position: posById.get(u.id) || u.position || { x: 200, y: 100 }
  }));
}

export default function OrganogramaUsuarios({
  usuarios,
  setUsuarios,
  onSaveAll,
  saving,
  onOpenCreateUser
}) {
  const [selectedUserId, setSelectedUserId] = useState(usuarios[0]?.id || null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Estado local de nós do React Flow para garantir arraste suave (60fps) preservando `measured` e `dragging`
  const [rfNodes, setRfNodes] = useState(() =>
    usuarios.map((u, idx) => ({
      id: String(u.id),
      type: 'userBubble',
      draggable: true,
      position: u.position || { x: 120 + (idx % 4) * 220, y: 40 + Math.floor(idx / 4) * 200 },
      selected: String(u.id) === String(usuarios[0]?.id || ''),
      data: u
    }))
  );

  // Sincroniza rfNodes quando usuarios ou selectedUserId mudam, preservando estado interno (`measured`, `dragging`)
  useEffect(() => {
    setRfNodes((prevNodes) => {
      const prevMap = new Map(prevNodes.map((n) => [String(n.id), n]));
      return usuarios.map((u, idx) => {
        const existing = prevMap.get(String(u.id));
        const fallbackPos = u.position || {
          x: 120 + (idx % 4) * 220,
          y: 40 + Math.floor(idx / 4) * 200
        };
        if (existing) {
          return {
            ...existing,
            type: 'userBubble',
            draggable: true,
            position: existing.dragging ? existing.position : u.position || existing.position,
            selected: String(u.id) === String(selectedUserId),
            data: u
          };
        }
        return {
          id: String(u.id),
          type: 'userBubble',
          draggable: true,
          position: fallbackPos,
          selected: String(u.id) === String(selectedUserId),
          data: u
        };
      });
    });
  }, [usuarios, selectedUserId]);

  useEffect(() => {
    if (selectedUserId && !usuarios.some((u) => u.id === selectedUserId)) {
      setSelectedUserId(usuarios[0]?.id || null);
    }
  }, [usuarios, selectedUserId]);

  const showNotice = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const edges = useMemo(
    () =>
      usuarios
        .filter((u) => u.parentId && usuarios.some((p) => String(p.id) === String(u.parentId)))
        .map((u) => {
          const parent = usuarios.find((p) => String(p.id) === String(u.parentId));
          const vis = getRoleVisual(parent?.role || 'MASTER');
          return {
            id: `edge-${u.parentId}-${u.id}`,
            source: String(u.parentId),
            target: String(u.id),
            animated: true,
            type: 'smoothstep',
            style: { stroke: vis.edge, strokeWidth: 2.5 },
            markerEnd: { type: MarkerType.ArrowClosed, color: vis.edge }
          };
        }),
    [usuarios]
  );

  // Aplica mudanças de posição, dimensões e seleção diretamente em rfNodes (sem perder dragging/measured)
  const onNodesChange = useCallback((changes) => {
    if (!Array.isArray(changes) || changes.length === 0) return;

    setRfNodes((prev) =>
      prev.map((node) => {
        let next = node;
        for (const ch of changes) {
          if (String(ch.id) !== String(node.id)) continue;
          if (ch.type === 'position') {
            next = {
              ...next,
              ...(ch.position ? { position: ch.position } : {}),
              ...(typeof ch.dragging === 'boolean' ? { dragging: ch.dragging } : {})
            };
          } else if (ch.type === 'dimensions' && ch.dimensions) {
            next = {
              ...next,
              measured: ch.dimensions
            };
          } else if (ch.type === 'select') {
            next = { ...next, selected: Boolean(ch.selected) };
            if (ch.selected) {
              setSelectedUserId(String(ch.id));
            }
          }
        }
        return next;
      })
    );
  }, []);

  // Persiste a nova posição no array `usuarios` ao soltar a bolinha
  const onNodeDragStop = useCallback(
    (_, node) => {
      if (!node?.id || !node?.position) return;
      const snappedPos = {
        x: Math.round(node.position.x),
        y: Math.round(node.position.y)
      };
      setUsuarios((prev) =>
        prev.map((u) => (String(u.id) === String(node.id) ? { ...u, position: snappedPos } : u))
      );
    },
    [setUsuarios]
  );

  // Ao arrastar e ligar uma linha de um nó superior para um subordinado
  const onConnect = useCallback(
    (params) => {
      if (!params?.source || !params?.target || params.source === params.target) return;

      let cursor = params.source;
      const visited = new Set([params.target]);
      while (cursor) {
        if (visited.has(cursor)) {
          showNotice('Ligação bloqueada: não é possível criar um ciclo hierárquico.');
          return;
        }
        visited.add(cursor);
        const found = usuarios.find((u) => String(u.id) === String(cursor));
        cursor = found?.parentId ? String(found.parentId) : null;
      }

      setUsuarios((prev) =>
        prev.map((u) => (String(u.id) === String(params.target) ? { ...u, parentId: params.source } : u))
      );
      setSelectedUserId(params.target);
      showNotice('Ligação hierárquica criada! Clique em "Salvar Organograma" para persistir.');
    },
    [usuarios, setUsuarios]
  );

  const onEdgeClick = useCallback(
    (_, edge) => {
      const targetUser = usuarios.find((u) => String(u.id) === String(edge.target));
      if (!targetUser) return;
      if (window.confirm(`Remover a ligação hierárquica acima de "${targetUser.nome}"?`)) {
        setUsuarios((prev) =>
          prev.map((u) => (String(u.id) === String(edge.target) ? { ...u, parentId: null } : u))
        );
        showNotice(`Ligação removida de ${targetUser.nome}.`);
      }
    },
    [usuarios, setUsuarios]
  );

  const selectedUser = useMemo(
    () => usuarios.find((u) => String(u.id) === String(selectedUserId)) || null,
    [usuarios, selectedUserId]
  );

  const parentUser = useMemo(
    () =>
      selectedUser?.parentId
        ? usuarios.find((u) => String(u.id) === String(selectedUser.parentId)) || null
        : null,
    [usuarios, selectedUser]
  );

  const updateSelected = (patch) => {
    if (!selectedUser) return;
    setUsuarios((prev) =>
      prev.map((u) => (String(u.id) === String(selectedUser.id) ? { ...u, ...patch } : u))
    );
  };

  const applyRolePreset = (roleKey) => {
    const preset = ROLE_PRESETS[roleKey];
    if (!preset || !selectedUser) return;
    updateSelected({
      role: roleKey,
      permissions: JSON.parse(JSON.stringify(preset.permissions)),
      advanced: { ...preset.advanced }
    });
    showNotice(`Permissões padrão de "${preset.label}" aplicadas a ${selectedUser.nome}.`);
  };

  const inheritFromParent = () => {
    if (!selectedUser || !parentUser) return;
    updateSelected({
      permissions: JSON.parse(JSON.stringify(parentUser.permissions || {})),
      advanced: { ...(parentUser.advanced || {}) }
    });
    showNotice(`Permissões herdadas de ${parentUser.nome}!`);
  };

  const toggleModulePerm = (modId, action) => {
    if (!selectedUser) return;
    const current = selectedUser.permissions || {};
    const modPerm = current[modId] || { ver: false, criar: false, editar: false, excluir: false };
    const nextVal = !modPerm[action];
    const nextMod = {
      ...modPerm,
      [action]: nextVal,
      ...(nextVal && action !== 'ver' ? { ver: true } : {}),
      ...(!nextVal && action === 'ver' ? { criar: false, editar: false, excluir: false } : {})
    };
    updateSelected({
      permissions: { ...current, [modId]: nextMod }
    });
  };

  const toggleWholeModule = (modId) => {
    if (!selectedUser) return;
    const current = selectedUser.permissions || {};
    const isEnabled = Boolean(current?.[modId]?.ver);
    updateSelected({
      permissions: {
        ...current,
        [modId]: isEnabled
          ? { ver: false, criar: false, editar: false, excluir: false }
          : { ver: true, criar: true, editar: true, excluir: false }
      }
    });
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedUser) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/admin/portal-cms/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (res.ok && data?.url) {
        updateSelected({ avatarUrl: data.url });
        showNotice('Foto atualizada com sucesso!');
      } else {
        showNotice(data?.error || 'Erro ao enviar foto.');
      }
    } catch {
      showNotice('Falha de conexão ao enviar foto.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAutoAlign = () => {
    setUsuarios((prev) => computeTreeLayout(prev));
    showNotice('Organograma auto-alinhado por níveis!');
  };

  const handleDeleteUser = () => {
    if (!selectedUser) return;
    if (usuarios.length <= 1) {
      showNotice('Não é possível excluir o único usuário do sistema.');
      return;
    }
    if (!window.confirm(`Remover "${selectedUser.nome}" do organograma e desconectar subordinados?`)) return;
    setUsuarios((prev) =>
      prev
        .filter((u) => String(u.id) !== String(selectedUser.id))
        .map((u) => (String(u.parentId) === String(selectedUser.id) ? { ...u, parentId: null } : u))
    );
    showNotice('Usuário removido do organograma.');
  };

  const selectedVis = selectedUser ? getRoleVisual(selectedUser.role) : ROLE_VISUALS.MASTER;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Barra de Ações do Organograma (Clean Light Mode) */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          background: '#FFFFFF',
          border: '1px solid #CBD5E1',
          borderRadius: '18px',
          padding: '0.95rem 1.2rem',
          boxShadow: '0 6px 20px rgba(10, 34, 78, 0.04)'
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <div
            style={{
              fontSize: '0.96rem',
              fontWeight: 800,
              color: '#0A224E',
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem'
            }}
          >
            <GitBranch size={18} color="#0052CC" />
            Organograma Multinível — Arraste as bolinhas e ligue as linhas de permissão
          </div>
          <div style={{ fontSize: '0.77rem', color: '#475569', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Move size={13} color="#0052CC" />
            Arraste qualquer usuário livremente na tela, puxe do ponto inferior até o superior de outro para conectar e clique na bolinha para editar acessos.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleAutoAlign}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: '#F8FAFC',
              border: '1px solid #CBD5E1',
              color: '#0A224E',
              padding: '0.54rem 0.95rem',
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Sparkles size={14} color="#D97706" /> Auto-Alinhar Árvore
          </button>

          <button
            type="button"
            onClick={onOpenCreateUser}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: '#0052CC',
              border: 'none',
              color: '#FFFFFF',
              padding: '0.54rem 1rem',
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 6px 16px rgba(0, 82, 204, 0.22)'
            }}
          >
            <Plus size={15} /> Nova Bolinha / Usuário
          </button>

          <button
            type="button"
            onClick={onSaveAll}
            disabled={saving}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              background: '#059669',
              border: 'none',
              color: '#FFFFFF',
              padding: '0.54rem 1.05rem',
              borderRadius: '999px',
              fontSize: '0.82rem',
              fontWeight: 800,
              cursor: 'pointer',
              boxShadow: '0 6px 16px rgba(5, 150, 105, 0.22)'
            }}
          >
            <Save size={15} /> {saving ? 'Salvando...' : 'Salvar Organograma'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: '#ECFDF5',
            border: '1px solid #6EE7B7',
            color: '#065F46',
            padding: '0.65rem 1rem',
            borderRadius: '12px',
            fontSize: '0.82rem',
            fontWeight: 700
          }}
        >
          <CheckCircle2 size={16} />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Grid Principal: Canvas React Flow (Light Clean) + Painel de Permissões */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: selectedUser ? 'minmax(0, 1fr) 370px' : '1fr',
          gap: '1rem',
          minHeight: '650px'
        }}
      >
        {/* Canvas Interativo Clean */}
        <div
          style={{
            height: '650px',
            borderRadius: '20px',
            overflow: 'hidden',
            border: '1.5px solid #CBD5E1',
            background: '#F8FAFC',
            position: 'relative',
            boxShadow: 'inset 0 2px 10px rgba(10, 34, 78, 0.03)'
          }}
        >
          <ReactFlow
            nodes={rfNodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onNodeDragStop={onNodeDragStop}
            onConnect={onConnect}
            onEdgeClick={onEdgeClick}
            onNodeClick={(_, node) => setSelectedUserId(node.id)}
            nodesDraggable
            nodesConnectable
            elementsSelectable
            panOnDrag
            fitView
            fitViewOptions={{ padding: 0.2 }}
            proOptions={{ hideAttribution: true }}
          >
            <Background color="#CBD5E1" gap={22} size={1.5} />
            <Controls
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '10px',
                boxShadow: '0 4px 12px rgba(10, 34, 78, 0.08)'
              }}
            />
            <MiniMap
              nodeColor={(n) => getRoleVisual(n.data?.role).ring}
              maskColor="rgba(241, 245, 249, 0.72)"
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                borderRadius: '10px',
                boxShadow: '0 4px 12px rgba(10, 34, 78, 0.08)'
              }}
            />
          </ReactFlow>

          {/* Legenda de Cores por Nível (Alto Contraste) */}
          <div
            style={{
              position: 'absolute',
              bottom: '12px',
              left: '56px',
              zIndex: 5,
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.55rem',
              background: 'rgba(255, 255, 255, 0.96)',
              border: '1px solid #CBD5E1',
              padding: '0.45rem 0.85rem',
              borderRadius: '9999px',
              boxShadow: '0 4px 14px rgba(10, 34, 78, 0.08)'
            }}
          >
            {Object.entries(ROLE_PRESETS).map(([key, p]) => {
              const vis = getRoleVisual(key);
              return (
                <span
                  key={key}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.32rem',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    color: '#0F172A'
                  }}
                >
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: vis.ring }} />
                  {p.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Painel Lateral de Permissões da Bolinha Selecionada (Light Clean) */}
        {selectedUser && (
          <div
            style={{
              background: '#FFFFFF',
              border: '1.5px solid #CBD5E1',
              borderRadius: '20px',
              padding: '1.15rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9rem',
              maxHeight: '650px',
              overflowY: 'auto',
              boxShadow: '0 10px 26px rgba(10, 34, 78, 0.06)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  fontWeight: 800,
                  color: '#0A224E',
                  fontSize: '0.95rem'
                }}
              >
                <ShieldCheck size={18} color={selectedVis.ring} />
                Acessos &amp; Permissões
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                style={{
                  background: '#F1F5F9',
                  border: 'none',
                  color: '#475569',
                  width: 28,
                  height: 28,
                  borderRadius: '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer'
                }}
                title="Fechar painel"
              >
                <X size={15} />
              </button>
            </div>

            {/* Perfil + Upload de Foto */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.8rem',
                background: '#F8FAFC',
                padding: '0.8rem',
                borderRadius: '14px',
                border: '1px solid #E2E8F0'
              }}
            >
              {selectedUser.avatarUrl ? (
                <img
                  src={selectedUser.avatarUrl}
                  alt={selectedUser.nome}
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: `2.5px solid ${selectedVis.ring}`
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    background: '#EFF6FF',
                    color: '#0A224E',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 800,
                    border: `2.5px solid ${selectedVis.ring}`
                  }}
                >
                  {getInitials(selectedUser.nome)}
                </div>
              )}

              <div style={{ flex: 1, minWidth: 0 }}>
                <input
                  type="text"
                  value={selectedUser.nome}
                  onChange={(e) => updateSelected({ nome: e.target.value })}
                  style={{
                    width: '100%',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: '1.5px solid #CBD5E1',
                    color: '#0A224E',
                    fontWeight: 800,
                    fontSize: '0.92rem',
                    outline: 'none',
                    paddingBottom: '0.18rem'
                  }}
                />
                <div
                  style={{
                    fontSize: '0.73rem',
                    color: '#475569',
                    marginTop: '0.22rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {selectedUser.email}
                </div>
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    marginTop: '0.4rem',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    color: '#0052CC',
                    cursor: 'pointer'
                  }}
                >
                  <Upload size={12} />
                  {uploadingPhoto ? 'Enviando foto...' : 'Trocar foto da bolinha'}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} style={{ display: 'none' }} />
                </label>
              </div>
            </div>

            {/* Nível de Permissão (Role) + Ativo */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.5rem', alignItems: 'end' }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    color: '#0A224E',
                    marginBottom: '0.28rem'
                  }}
                >
                  Nível / Cargo no Sistema
                </label>
                <select
                  value={selectedUser.role || 'ASSESSOR'}
                  onChange={(e) => applyRolePreset(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#FFFFFF',
                    border: '1.5px solid #CBD5E1',
                    borderRadius: '10px',
                    color: '#0A224E',
                    padding: '0.5rem 0.65rem',
                    fontSize: '0.82rem',
                    fontWeight: 700
                  }}
                >
                  {Object.entries(ROLE_PRESETS).map(([key, p]) => (
                    <option key={key} value={key}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => updateSelected({ ativo: !selectedUser.ativo })}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.32rem',
                  padding: '0.52rem 0.78rem',
                  borderRadius: '10px',
                  border: `1.5px solid ${selectedUser.ativo ? '#16A34A' : '#DC2626'}`,
                  background: selectedUser.ativo ? '#DCFCE7' : '#FEE2E2',
                  color: selectedUser.ativo ? '#166534' : '#991B1B',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {selectedUser.ativo ? <UserCheck size={14} /> : <UserX size={14} />}
                {selectedUser.ativo ? 'Ativo' : 'Bloqueado'}
              </button>
            </div>

            {/* Superior Direto (Hierarquia) */}
            <div
              style={{
                background: '#F8FAFC',
                border: '1px solid #E2E8F0',
                borderRadius: '12px',
                padding: '0.7rem 0.8rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.45rem'
              }}
            >
              <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#0A224E' }}>
                Superior Direto (Linha Hierárquica)
              </div>
              {parentUser ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#1E293B' }}>
                    Ligado a: <strong style={{ color: '#0052CC' }}>{parentUser.nome}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button
                      type="button"
                      onClick={inheritFromParent}
                      title="Copiar permissões do superior"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        background: '#EFF6FF',
                        border: '1px solid #93C5FD',
                        color: '#1E40AF',
                        borderRadius: '8px',
                        padding: '0.28rem 0.5rem',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <CopyCheck size={12} /> Herdar
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSelected({ parentId: null })}
                      title="Desconectar linha"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        background: '#FEF2F2',
                        border: '1px solid #FCA5A5',
                        color: '#B91C1C',
                        borderRadius: '8px',
                        padding: '0.28rem 0.5rem',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <Unlink size={12} /> Soltar
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ fontSize: '0.74rem', color: '#475569' }}>
                  Topo da hierarquia (arraste uma linha de outro nó até o topo desta bolinha para subordinar).
                </div>
              )}
            </div>

            {/* Módulos Liberados (V C E X de Alto Contraste) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0A224E' }}>
                  Módulos Liberados ({countEnabledModules(selectedUser.permissions)}/{SYSTEM_MODULES.length})
                </span>
                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#475569' }}>V • C • E • X</span>
              </div>

              {SYSTEM_MODULES.map((mod) => {
                const p = selectedUser.permissions?.[mod.id] || {
                  ver: false,
                  criar: false,
                  editar: false,
                  excluir: false
                };
                return (
                  <div
                    key={mod.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                      padding: '0.48rem 0.65rem',
                      borderRadius: '10px',
                      background: p.ver ? '#EFF6FF' : '#F8FAFC',
                      border: `1px solid ${p.ver ? '#93C5FD' : '#E2E8F0'}`
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleWholeModule(mod.id)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: p.ver ? '#0A224E' : '#64748B',
                        fontSize: '0.77rem',
                        fontWeight: 700,
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: 0,
                        flex: 1
                      }}
                      title="Clique para ligar/desligar este módulo"
                    >
                      {mod.label}
                    </button>

                    <div style={{ display: 'flex', gap: '0.28rem' }}>
                      {[
                        { key: 'ver', short: 'V', title: 'Ver' },
                        { key: 'criar', short: 'C', title: 'Criar' },
                        { key: 'editar', short: 'E', title: 'Editar' },
                        { key: 'excluir', short: 'X', title: 'Excluir' }
                      ].map((act) => (
                        <button
                          key={act.key}
                          type="button"
                          title={`${act.title} — ${mod.label}`}
                          onClick={() => toggleModulePerm(mod.id, act.key)}
                          style={{
                            width: '23px',
                            height: '23px',
                            borderRadius: '6px',
                            border: p[act.key] ? 'none' : '1px solid #CBD5E1',
                            fontSize: '0.67rem',
                            fontWeight: 800,
                            cursor: 'pointer',
                            background: p[act.key]
                              ? act.key === 'excluir'
                                ? '#DC2626'
                                : '#0052CC'
                              : '#FFFFFF',
                            color: p[act.key] ? '#FFFFFF' : '#475569'
                          }}
                        >
                          {act.short}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleDeleteUser}
              style={{
                marginTop: '0.25rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                background: '#FEF2F2',
                border: '1px solid #FCA5A5',
                color: '#B91C1C',
                borderRadius: '12px',
                padding: '0.55rem',
                fontSize: '0.78rem',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <Trash2 size={14} /> Remover Usuário do Organograma
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
