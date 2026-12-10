'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  Handle,
  Position,
  MarkerType
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Zap,
  Mic,
  MessageSquare,
  Clock,
  GitBranch,
  Database,
  Plus,
  Save,
  Play,
  Pause,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Sliders,
  Sparkles,
  Phone,
  Send
} from 'lucide-react';

const NODE_CATALOG = [
  {
    type: 'trigger',
    title: 'Gatilho (Trigger)',
    subtitle: 'Palavra-chave, #AK-2026 ou 1ª msg',
    color: '#F59E0B',
    icon: Zap,
    defaultData: {
      label: 'Gatilho WhatsApp',
      triggerType: 'CONTAINS_PREFIX',
      triggerValue: '#AK-2026',
      description: 'Dispara quando a mensagem contém o prefixo'
    }
  },
  {
    type: 'audio',
    title: 'Áudio do André (PTT)',
    subtitle: 'Upload .mp3/.ogg/.wav + delay',
    color: '#10B981',
    icon: Mic,
    defaultData: {
      label: 'Áudio do André (PTT)',
      audioUrl: '',
      audioName: 'Nenhum áudio anexado',
      delaySeconds: 4,
      simulateRecording: true
    }
  },
  {
    type: 'message',
    title: 'Enviar Mensagem',
    subtitle: 'Texto com {{variáveis}} e botões',
    color: '#3B82F6',
    icon: MessageSquare,
    defaultData: {
      label: 'Enviar Mensagem',
      text: 'Olá {{nome}}! Recebemos sua demanda #{{protocolo}} ({{ra}} - {{tema}}).',
      buttons: ['Confirmar', 'Enviar foto']
    }
  },
  {
    type: 'wait_input',
    title: 'Aguardar Resposta',
    subtitle: 'Pausa e salva dado no CRM',
    color: '#8B5CF6',
    icon: Clock,
    defaultData: {
      label: 'Aguardar Resposta',
      saveField: 'citizenName',
      timeoutMinutes: 60,
      promptHint: 'Salva resposta do cidadão no campo selecionado'
    }
  },
  {
    type: 'condition',
    title: 'Condição (SE / SENÃO)',
    subtitle: 'Ramifica por resposta ou timeout',
    color: '#EC4899',
    icon: GitBranch,
    defaultData: {
      label: 'Respondeu no prazo?',
      conditionType: 'HAS_REPLY',
      expectedValue: ''
    }
  },
  {
    type: 'crm_action',
    title: 'Ação CRM / Transbordo',
    subtitle: 'Tags, status e fila da equipe',
    color: '#06B6D4',
    icon: Database,
    defaultData: {
      label: 'CRM: Tags + Transbordo',
      tags: ['Demanda Portal', 'Base Quente - Demanda'],
      newStatus: 'EM_ANALISE',
      handoffQueue: 'Equipe Demandas / Call Center'
    }
  }
];

const VARIABLES = ['{{nome}}', '{{protocolo}}', '{{ra}}', '{{tema}}'];

function NodeShell({ color, icon: Icon, title, badge, selected, children, hasTarget = true, hasSource = true, isCondition = false }) {
  return (
    <div
      style={{
        minWidth: 245,
        maxWidth: 280,
        background: '#0F172A',
        border: `1.5px solid ${selected ? color : '#334155'}`,
        borderRadius: 14,
        boxShadow: selected ? `0 0 0 3px ${color}33, 0 12px 30px rgba(0,0,0,0.45)` : '0 10px 24px rgba(0,0,0,0.35)',
        color: '#F8FAFC',
        fontFamily: 'Inter, sans-serif',
        overflow: 'hidden'
      }}
    >
      {hasTarget && (
        <Handle
          type="target"
          position={Position.Left}
          style={{ width: 11, height: 11, background: color, border: '2px solid #0F172A' }}
        />
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 11px',
          background: `${color}1C`,
          borderBottom: '1px solid #1E293B'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 7,
              background: `${color}2E`,
              color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Icon size={14} />
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {title}
          </span>
        </div>
        {badge && (
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              color,
              background: `${color}22`,
              padding: '2px 6px',
              borderRadius: 999,
              flexShrink: 0
            }}
          >
            {badge}
          </span>
        )}
      </div>

      <div style={{ padding: '10px 11px', fontSize: 11.5, color: '#CBD5E1', lineHeight: 1.45 }}>
        {children}
      </div>

      {hasSource && !isCondition && (
        <Handle
          type="source"
          position={Position.Right}
          style={{ width: 11, height: 11, background: color, border: '2px solid #0F172A' }}
        />
      )}

      {isCondition && (
        <>
          <Handle
            id="true"
            type="source"
            position={Position.Right}
            style={{ top: '38%', width: 11, height: 11, background: '#10B981', border: '2px solid #0F172A' }}
          />
          <Handle
            id="false"
            type="source"
            position={Position.Right}
            style={{ top: '74%', width: 11, height: 11, background: '#EF4444', border: '2px solid #0F172A' }}
          />
        </>
      )}
    </div>
  );
}

function TriggerNode({ data, selected }) {
  return (
    <NodeShell color="#F59E0B" icon={Zap} title={data.label || 'Gatilho'} badge="TRIGGER" selected={selected} hasTarget={false}>
      <div style={{ color: '#FDE68A', fontWeight: 600, marginBottom: 3 }}>
        {data.triggerType === 'FIRST_MESSAGE'
          ? 'Primeira mensagem recebida'
          : data.triggerType === 'BUTTON_CLICK'
          ? `Botão: "${data.triggerValue || ''}"`
          : `Contém: "${data.triggerValue || '#AK-2026'}"`}
      </div>
      <div style={{ fontSize: 10.5, color: '#94A3B8' }}>
        {data.description || 'Inicia o fluxo passivo no WhatsApp'}
      </div>
    </NodeShell>
  );
}

function AudioNode({ data, selected }) {
  return (
    <NodeShell color="#10B981" icon={Mic} title={data.label || 'Áudio do André (PTT)'} badge="PTT" selected={selected}>
      <div style={{ marginBottom: 6, color: data.audioUrl ? '#A7F3D0' : '#94A3B8', fontWeight: 600 }}>
        {data.audioUrl ? `✓ ${data.audioName || 'Áudio anexado'}` : 'Nenhum arquivo anexado ainda'}
      </div>
      {data.audioUrl && (
        <audio
          controls
          src={data.audioUrl}
          style={{ width: '100%', height: 28, marginBottom: 6 }}
          onClick={(e) => e.stopPropagation()}
        />
      )}
      <div style={{ fontSize: 10.5, color: '#94A3B8' }}>
        ⏱ Simular gravando: <strong style={{ color: '#E2E8F0' }}>{data.delaySeconds ?? 4}s</strong>
      </div>
    </NodeShell>
  );
}

function MessageNode({ data, selected }) {
  const buttons = Array.isArray(data.buttons) ? data.buttons.filter(Boolean) : [];
  return (
    <NodeShell color="#3B82F6" icon={MessageSquare} title={data.label || 'Enviar Mensagem'} badge="TEXTO" selected={selected}>
      <div
        style={{
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          color: '#E2E8F0',
          marginBottom: buttons.length ? 6 : 0
        }}
      >
        {data.text || 'Clique para editar a mensagem...'}
      </div>
      {buttons.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
          {buttons.map((b, i) => (
            <span
              key={i}
              style={{
                fontSize: 10,
                background: '#1E3A8A',
                color: '#BFDBFE',
                padding: '2px 6px',
                borderRadius: 6
              }}
            >
              {b}
            </span>
          ))}
        </div>
      )}
    </NodeShell>
  );
}

function WaitInputNode({ data, selected }) {
  const fieldLabels = {
    citizenName: 'Nome do Cidadão',
    citizenEmail: 'E-mail do Cidadão',
    photoUrl: 'Foto do Local',
    description: 'Complemento da Demanda'
  };
  return (
    <NodeShell color="#8B5CF6" icon={Clock} title={data.label || 'Aguardar Resposta'} badge="COLETAR" selected={selected}>
      <div>
        Salvar em:{' '}
        <strong style={{ color: '#DDD6FE' }}>{fieldLabels[data.saveField] || data.saveField || 'citizenName'}</strong>
      </div>
      <div style={{ fontSize: 10.5, color: '#94A3B8', marginTop: 3 }}>
        Timeout: {data.timeoutMinutes || 60} min
      </div>
    </NodeShell>
  );
}

function ConditionNode({ data, selected }) {
  return (
    <NodeShell color="#EC4899" icon={GitBranch} title={data.label || 'Condição (SE / SENÃO)'} badge="IF/ELSE" selected={selected} isCondition>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
        <span style={{ color: '#94A3B8' }}>Regra: {data.conditionType || 'HAS_REPLY'}</span>
        <span style={{ fontSize: 10, color: '#10B981', fontWeight: 700 }}>SIM →</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <span style={{ fontSize: 10, color: '#EF4444', fontWeight: 700 }}>SENÃO →</span>
      </div>
    </NodeShell>
  );
}

function CrmActionNode({ data, selected }) {
  const tags = Array.isArray(data.tags) ? data.tags : [];
  return (
    <NodeShell color="#06B6D4" icon={Database} title={data.label || 'Ação CRM'} badge="CRM" selected={selected}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 5 }}>
        {tags.map((t, i) => (
          <span
            key={i}
            style={{
              fontSize: 10,
              background: '#164E63',
              color: '#A5F3FC',
              padding: '2px 6px',
              borderRadius: 6
            }}
          >
            #{t}
          </span>
        ))}
      </div>
      <div style={{ fontSize: 10.5, color: '#94A3B8' }}>
        Fila: <strong style={{ color: '#E2E8F0' }}>{data.handoffQueue || 'Equipe Demandas'}</strong>
      </div>
    </NodeShell>
  );
}

export default function ConstrutorFluxos() {
  const [flows, setFlows] = useState([]);
  const [activeFlowId, setActiveFlowId] = useState('');
  const [flowName, setFlowName] = useState('');
  const [flowActive, setFlowActive] = useState(true);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedNodeId, setSelectedNodeId] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testTrace, setTestTrace] = useState(null);
  const [toast, setToast] = useState(null);
  const [forbidden, setForbidden] = useState(false);

  // Configuração do número WhatsApp do candidato (teste / produção)
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waTargetPhone, setWaTargetPhone] = useState('5561999531555');
  const [waProviderType, setWaProviderType] = useState('MODO_TESTE_LOCAL');
  const [savingWa, setSavingWa] = useState(false);
  const [simProtocol, setSimProtocol] = useState('');
  const [simPhone, setSimPhone] = useState('');
  const [simName, setSimName] = useState('Bruno (Teste)');
  const [simRunning, setSimRunning] = useState(false);
  const [simResult, setSimResult] = useState(null);

  const audioInputRef = useRef(null);

  const nodeTypes = useMemo(
    () => ({
      trigger: TriggerNode,
      audio: AudioNode,
      message: MessageNode,
      wait_input: WaitInputNode,
      condition: ConditionNode,
      crm_action: CrmActionNode
    }),
    []
  );

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  const loadFlowIntoCanvas = useCallback(
    (flow) => {
      if (!flow) return;
      setActiveFlowId(flow.id);
      setFlowName(flow.name || '');
      setFlowActive(Boolean(flow.isActive));
      setNodes(Array.isArray(flow.nodesJson) ? flow.nodesJson : []);
      setEdges(
        Array.isArray(flow.edgesJson)
          ? flow.edgesJson.map((e) => ({
              ...e,
              markerEnd: { type: MarkerType.ArrowClosed, color: '#64748B' },
              style: { stroke: '#64748B', strokeWidth: 2 }
            }))
          : []
      );
      setSelectedNodeId(null);
    },
    [setNodes, setEdges]
  );

  const fetchFlows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/flows');
      if (res.status === 403 || res.status === 401) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (res.ok && Array.isArray(data.flows)) {
        setFlows(data.flows);
        if (data.flows.length > 0) {
          loadFlowIntoCanvas(data.flows[0]);
        }
      }
    } catch {
      showToast('error', 'Erro ao carregar fluxos.');
    } finally {
      setLoading(false);
    }
  }, [loadFlowIntoCanvas]);

  useEffect(() => {
    fetchFlows();
    fetch('/api/admin/whatsapp-settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings?.targetPhone) setWaTargetPhone(d.settings.targetPhone);
        if (d?.providerType) setWaProviderType(d.providerType);
      })
      .catch(() => {});
  }, [fetchFlows]);

  const handleSaveWhatsAppPhone = async () => {
    setSavingWa(true);
    try {
      const res = await fetch('/api/admin/whatsapp-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPhone: waTargetPhone })
      });
      const data = await res.json();
      if (res.ok && data.settings) {
        setWaTargetPhone(data.settings.targetPhone);
        showToast('success', `WhatsApp receptor atualizado para ${data.settings.targetPhone}!`);
      } else {
        showToast('error', data.error || 'Número inválido.');
      }
    } catch {
      showToast('error', 'Erro ao salvar número.');
    } finally {
      setSavingWa(false);
    }
  };

  const handleSimulateRealWebhook = async () => {
    if (!simProtocol.trim() || !simPhone.trim()) {
      showToast('error', 'Informe o protocolo (ex: AK-2026-4536) e o seu WhatsApp.');
      return;
    }
    setSimRunning(true);
    setSimResult(null);
    try {
      const cleanCode = simProtocol.trim().replace(/^#/, '').toUpperCase();
      const res = await fetch('/api/whatsapp/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: simPhone.trim(),
          profileName: simName.trim() || 'Cidadão Teste',
          text: `Olá André! Acabei de registrar a demanda #${cleanCode}`
        })
      });
      const data = await res.json();
      setSimResult(data);
      if (data.demandLinked) {
        showToast('success', `Protocolo #${cleanCode} vinculado ao WhatsApp e fluxo acionado!`);
      } else {
        showToast('error', `Protocolo #${cleanCode} não encontrado nas demandas salvas.`);
      }
    } catch {
      showToast('error', 'Erro ao simular webhook.');
    } finally {
      setSimRunning(false);
    }
  };

  const onConnect = useCallback(
    (params) => {
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed, color: '#64748B' },
            style: { stroke: '#64748B', strokeWidth: 2 }
          },
          eds
        )
      );
    },
    [setEdges]
  );

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId]
  );

  const updateSelectedNodeData = (patch) => {
    if (!selectedNodeId) return;
    setNodes((nds) =>
      nds.map((n) => (n.id === selectedNodeId ? { ...n, data: { ...n.data, ...patch } } : n))
    );
  };

  const addNodeFromCatalog = (catalogItem) => {
    const id = `node_${catalogItem.type}_${Date.now().toString(36)}`;
    const offset = nodes.length * 40;
    const newNode = {
      id,
      type: catalogItem.type,
      position: { x: 180 + (offset % 520), y: 120 + (offset % 260) },
      data: { ...catalogItem.defaultData }
    };
    setNodes((nds) => [...nds, newNode]);
    setSelectedNodeId(id);
  };

  const deleteSelectedNode = () => {
    if (!selectedNodeId) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedNodeId));
    setEdges((eds) => eds.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
    setSelectedNodeId(null);
  };

  const handleCreateNewFlow = async () => {
    try {
      const res = await fetch('/api/admin/flows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Novo Fluxo WhatsApp ${flows.length + 1}`,
          isActive: false
        })
      });
      const data = await res.json();
      if (res.ok && data.flow) {
        const nextFlows = [...flows, data.flow];
        setFlows(nextFlows);
        loadFlowIntoCanvas(data.flow);
        showToast('success', 'Novo fluxo criado.');
      }
    } catch {
      showToast('error', 'Erro ao criar novo fluxo.');
    }
  };

  const handleSaveFlow = async (overrideActive = null) => {
    if (!activeFlowId) return;
    setSaving(true);
    const nextActive = overrideActive !== null ? overrideActive : flowActive;
    try {
      const res = await fetch(`/api/admin/flows/${activeFlowId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: flowName.trim() || 'Fluxo WhatsApp',
          isActive: nextActive,
          nodesJson: nodes,
          edgesJson: edges.map(({ id, source, target, sourceHandle, targetHandle, label, animated }) => ({
            id,
            source,
            target,
            sourceHandle,
            targetHandle,
            label,
            animated: animated !== false
          }))
        })
      });
      const data = await res.json();
      if (res.ok && data.flow) {
        setFlowActive(data.flow.isActive);
        setFlows((prev) => prev.map((f) => (f.id === data.flow.id ? data.flow : f)));
        showToast('success', 'Fluxo salvo com sucesso!');
      } else {
        showToast('error', data.error || 'Erro ao salvar fluxo.');
      }
    } catch {
      showToast('error', 'Erro de conexão ao salvar fluxo.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestFlow = async () => {
    if (!activeFlowId) return;
    setTesting(true);
    try {
      const res = await fetch(`/api/admin/flows/${activeFlowId}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: flowName,
          nodesJson: nodes,
          edgesJson: edges
        })
      });
      const data = await res.json();
      if (res.ok) {
        setTestTrace(data.trace || []);
      } else {
        showToast('error', data.error || 'Falha ao simular fluxo.');
      }
    } catch {
      showToast('error', 'Erro ao executar simulação.');
    } finally {
      setTesting(false);
    }
  };

  const handleAudioUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    try {
      const formData = new FormData();
      formData.append('audio', file);
      const res = await fetch('/api/admin/flows/upload-audio', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (res.ok && data.url) {
        updateSelectedNodeData({
          audioUrl: data.url,
          audioName: data.filename || file.name
        });
        showToast('success', 'Áudio PTT enviado e anexado ao nó!');
      } else {
        showToast('error', data.error || 'Falha no upload do áudio.');
      }
    } catch {
      showToast('error', 'Erro de conexão ao enviar áudio.');
    } finally {
      setUploadingAudio(false);
      if (audioInputRef.current) audioInputRef.current.value = '';
    }
  };

  if (forbidden) {
    return (
      <div
        style={{
          padding: '3rem 2rem',
          background: '#0B1120',
          border: '1px solid #1E293B',
          borderRadius: 18,
          textAlign: 'center',
          color: '#F8FAFC'
        }}
      >
        <AlertCircle size={40} color="#EF4444" style={{ margin: '0 auto 1rem' }} />
        <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.3rem', fontWeight: 800 }}>
          Acesso Restrito ao Admin Master
        </h2>
        <p style={{ color: '#94A3B8', margin: 0 }}>
          O Construtor de Fluxos WhatsApp (estilo n8n) é exclusivo para administradores com perfil MASTER.
        </p>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: 'calc(100vh - 110px)',
        minHeight: 640,
        background: '#090E1A',
        border: '1px solid #1E293B',
        borderRadius: 18,
        overflow: 'hidden',
        color: '#F8FAFC'
      }}
    >
      {/* Top Toolbar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px 16px',
          background: '#0F172A',
          borderBottom: '1px solid #1E293B',
          flexWrap: 'wrap'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 11,
              fontWeight: 800,
              color: '#F59E0B',
              background: 'rgba(245, 158, 11, 0.14)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              padding: '4px 10px',
              borderRadius: 999
            }}
          >
            <Sparkles size={13} /> MASTER • n8n FLOWS
          </span>

          <select
            value={activeFlowId}
            onChange={(e) => {
              const found = flows.find((f) => f.id === e.target.value);
              if (found) loadFlowIntoCanvas(found);
            }}
            style={{
              background: '#1E293B',
              color: '#F8FAFC',
              border: '1px solid #334155',
              borderRadius: 10,
              padding: '7px 10px',
              fontSize: 13,
              fontWeight: 600
            }}
          >
            {flows.map((f) => (
              <option key={f.id} value={f.id}>
                {f.isActive ? '🟢 ' : '⏸ '} {f.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={flowName}
            onChange={(e) => setFlowName(e.target.value)}
            placeholder="Nome do fluxo"
            style={{
              background: '#0B1120',
              color: '#F8FAFC',
              border: '1px solid #334155',
              borderRadius: 10,
              padding: '7px 12px',
              fontSize: 13,
              minWidth: 230
            }}
          />

          <button
            type="button"
            onClick={handleCreateNewFlow}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#1E293B',
              color: '#E2E8F0',
              border: '1px solid #334155',
              borderRadius: 10,
              padding: '7px 12px',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Plus size={14} /> Novo Fluxo
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setWaModalOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(22, 163, 74, 0.16)',
              color: '#4ADE80',
              border: '1px solid rgba(34, 197, 94, 0.45)',
              borderRadius: 10,
              padding: '7px 12px',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Phone size={14} /> WhatsApp: +{waTargetPhone}
          </button>

          <button
            type="button"
            onClick={() => handleSaveFlow(!flowActive)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: flowActive ? 'rgba(16, 185, 129, 0.16)' : 'rgba(148, 163, 184, 0.14)',
              color: flowActive ? '#34D399' : '#CBD5E1',
              border: `1px solid ${flowActive ? '#10B981' : '#475569'}`,
              borderRadius: 10,
              padding: '7px 12px',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {flowActive ? <Pause size={14} /> : <Play size={14} />}
            {flowActive ? 'Ativo (Pausar)' : 'Pausado (Ativar)'}
          </button>

          <button
            type="button"
            onClick={handleTestFlow}
            disabled={testing}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#1E293B',
              color: '#93C5FD',
              border: '1px solid #3B82F6',
              borderRadius: 10,
              padding: '7px 12px',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {testing ? <Loader2 size={14} /> : <Play size={14} />}
            Testar Fluxo
          </button>

          <button
            type="button"
            onClick={() => handleSaveFlow()}
            disabled={saving}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#2563EB',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 10,
              padding: '8px 14px',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            {saving ? <Loader2 size={14} /> : <Save size={14} />}
            {saving ? 'Salvando...' : 'Salvar Fluxo'}
          </button>
        </div>
      </div>

      {toast && (
        <div
          style={{
            padding: '8px 16px',
            background: toast.type === 'success' ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.16)',
            borderBottom: `1px solid ${toast.type === 'success' ? '#10B981' : '#EF4444'}`,
            color: toast.type === 'success' ? '#6EE7B7' : '#FCA5A5',
            fontSize: 12.5,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 8
          }}
        >
          {toast.type === 'success' ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          {toast.message}
        </div>
      )}

      {/* Main Workspace: Left Palette + Center ReactFlow Canvas + Right Inspector */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, position: 'relative' }}>
        {/* Left Palette */}
        <div
          style={{
            width: 230,
            background: '#0D1424',
            borderRight: '1px solid #1E293B',
            padding: 12,
            overflowY: 'auto',
            flexShrink: 0
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 800, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
            Blocos Disponíveis
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {NODE_CATALOG.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => addNodeFromCatalog(item)}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 9,
                    padding: '9px 10px',
                    background: '#111B2E',
                    border: '1px solid #1E293B',
                    borderRadius: 11,
                    color: '#F8FAFC',
                    textAlign: 'left',
                    cursor: 'pointer'
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      background: `${item.color}22`,
                      color: item.color,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Icon size={15} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#F1F5F9' }}>{item.title}</div>
                    <div style={{ fontSize: 10.5, color: '#94A3B8', marginTop: 2 }}>{item.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Canvas */}
        <div style={{ flex: 1, position: 'relative', background: '#070B14' }}>
          {loading ? (
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8', gap: 8 }}>
              <Loader2 size={18} /> Carregando editor de fluxos...
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeClick={(_, node) => setSelectedNodeId(node.id)}
              onPaneClick={() => setSelectedNodeId(null)}
              fitView
              colorMode="dark"
            >
              <Background color="#1E293B" gap={20} size={1} />
              <Controls />
              <MiniMap
                nodeColor={(n) => NODE_CATALOG.find((c) => c.type === n.type)?.color || '#3B82F6'}
                style={{ background: '#0F172A', border: '1px solid #1E293B' }}
              />
            </ReactFlow>
          )}
        </div>

        {/* Right Inspector */}
        <div
          style={{
            width: 310,
            background: '#0D1424',
            borderLeft: '1px solid #1E293B',
            padding: 14,
            overflowY: 'auto',
            flexShrink: 0
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 800, color: '#CBD5E1', textTransform: 'uppercase' }}>
              <Sliders size={14} /> Inspetor do Nó
            </div>
            {selectedNode && (
              <button
                type="button"
                onClick={deleteSelectedNode}
                title="Remover nó"
                style={{
                  border: '1px solid rgba(239,68,68,0.35)',
                  background: 'rgba(239,68,68,0.12)',
                  color: '#FCA5A5',
                  borderRadius: 8,
                  padding: '4px 8px',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4
                }}
              >
                <Trash2 size={12} /> Remover
              </button>
            )}
          </div>

          {!selectedNode ? (
            <div style={{ fontSize: 12.5, color: '#64748B', lineHeight: 1.55 }}>
              Clique em qualquer nó no canvas para editar suas propriedades, fazer upload de áudio PTT do André, configurar variáveis ou conectar etapas.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                  Título do Nó
                </label>
                <input
                  type="text"
                  value={selectedNode.data?.label || ''}
                  onChange={(e) => updateSelectedNodeData({ label: e.target.value })}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    background: '#111B2E',
                    color: '#F8FAFC',
                    border: '1px solid #334155',
                    borderRadius: 9,
                    padding: '8px 10px',
                    fontSize: 12.5
                  }}
                />
              </div>

              {selectedNode.type === 'trigger' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Tipo de Gatilho
                    </label>
                    <select
                      value={selectedNode.data?.triggerType || 'CONTAINS_PREFIX'}
                      onChange={(e) => updateSelectedNodeData({ triggerType: e.target.value })}
                      style={{ width: '100%', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    >
                      <option value="CONTAINS_PREFIX">Contém Prefixo / Palavra-chave</option>
                      <option value="FIRST_MESSAGE">Primeira Mensagem Recebida</option>
                      <option value="BUTTON_CLICK">Botão Clicado</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Palavra-chave / Prefixo
                    </label>
                    <input
                      type="text"
                      value={selectedNode.data?.triggerValue || ''}
                      onChange={(e) => updateSelectedNodeData({ triggerValue: e.target.value })}
                      placeholder="#AK-2026"
                      style={{ width: '100%', boxSizing: 'border-box', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    />
                  </div>
                </>
              )}

              {selectedNode.type === 'audio' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 6 }}>
                      Arquivo de Áudio do André (PTT .mp3 / .ogg / .wav)
                    </label>
                    <input
                      ref={audioInputRef}
                      type="file"
                      accept=".mp3,.ogg,.wav,.m4a,.opus,audio/*"
                      onChange={handleAudioUpload}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      disabled={uploadingAudio}
                      onClick={() => audioInputRef.current?.click()}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                        padding: '9px 12px',
                        background: 'rgba(16, 185, 129, 0.16)',
                        color: '#34D399',
                        border: '1px dashed #10B981',
                        borderRadius: 10,
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {uploadingAudio ? <Loader2 size={14} /> : <Upload size={14} />}
                      {uploadingAudio ? 'Enviando áudio...' : 'Fazer upload de áudio (.mp3/.ogg/.wav)'}
                    </button>
                  </div>

                  {selectedNode.data?.audioUrl && (
                    <div style={{ background: '#111B2E', border: '1px solid #1E293B', borderRadius: 10, padding: 10 }}>
                      <div style={{ fontSize: 11.5, color: '#6EE7B7', fontWeight: 700, marginBottom: 6 }}>
                        {selectedNode.data.audioName || 'Áudio anexado'}
                      </div>
                      <audio controls src={selectedNode.data.audioUrl} style={{ width: '100%', height: 32 }} />
                    </div>
                  )}

                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Simular &quot;gravando áudio&quot; por (segundos)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={selectedNode.data?.delaySeconds ?? 4}
                      onChange={(e) => updateSelectedNodeData({ delaySeconds: Number(e.target.value) })}
                      style={{ width: '100%', boxSizing: 'border-box', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    />
                  </div>
                </>
              )}

              {selectedNode.type === 'message' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Mensagem WhatsApp
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 6 }}>
                      {VARIABLES.map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() =>
                            updateSelectedNodeData({
                              text: `${selectedNode.data?.text || ''} ${v}`.trim()
                            })
                          }
                          style={{
                            fontSize: 10.5,
                            background: '#1E293B',
                            color: '#93C5FD',
                            border: '1px solid #334155',
                            borderRadius: 6,
                            padding: '2px 6px',
                            cursor: 'pointer'
                          }}
                        >
                          + {v}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={5}
                      value={selectedNode.data?.text || ''}
                      onChange={(e) => updateSelectedNodeData({ text: e.target.value })}
                      style={{ width: '100%', boxSizing: 'border-box', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5, fontFamily: 'inherit' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Botões de resposta rápida (separados por vírgula)
                    </label>
                    <input
                      type="text"
                      value={(selectedNode.data?.buttons || []).join(', ')}
                      onChange={(e) =>
                        updateSelectedNodeData({
                          buttons: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        })
                      }
                      placeholder="Enviar foto agora, Apenas confirmar nome"
                      style={{ width: '100%', boxSizing: 'border-box', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    />
                  </div>
                </>
              )}

              {selectedNode.type === 'wait_input' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Salvar resposta no campo do CRM
                    </label>
                    <select
                      value={selectedNode.data?.saveField || 'citizenName'}
                      onChange={(e) => updateSelectedNodeData({ saveField: e.target.value })}
                      style={{ width: '100%', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    >
                      <option value="citizenName">Nome completo do cidadão</option>
                      <option value="citizenEmail">E-mail do cidadão</option>
                      <option value="photoUrl">Foto do local (anexo)</option>
                      <option value="description">Complemento da descrição</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Timeout (minutos)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={selectedNode.data?.timeoutMinutes ?? 60}
                      onChange={(e) => updateSelectedNodeData({ timeoutMinutes: Number(e.target.value) })}
                      style={{ width: '100%', boxSizing: 'border-box', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    />
                  </div>
                </>
              )}

              {selectedNode.type === 'condition' && (
                <div>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                    Tipo de Condição
                  </label>
                  <select
                    value={selectedNode.data?.conditionType || 'HAS_REPLY'}
                    onChange={(e) => updateSelectedNodeData({ conditionType: e.target.value })}
                    style={{ width: '100%', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                  >
                    <option value="HAS_REPLY">Cidadão respondeu no prazo</option>
                    <option value="HAS_MEDIA">Cidadão enviou foto/mídia</option>
                    <option value="TIMEOUT">Expirou sem resposta</option>
                  </select>
                </div>
              )}

              {selectedNode.type === 'crm_action' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Tags CRM (separadas por vírgula)
                    </label>
                    <input
                      type="text"
                      value={(selectedNode.data?.tags || []).join(', ')}
                      onChange={(e) =>
                        updateSelectedNodeData({
                          tags: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean)
                        })
                      }
                      style={{ width: '100%', boxSizing: 'border-box', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Atualizar Status da Demanda
                    </label>
                    <select
                      value={selectedNode.data?.newStatus || 'EM_ANALISE'}
                      onChange={(e) => updateSelectedNodeData({ newStatus: e.target.value })}
                      style={{ width: '100%', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    >
                      <option value="RECEBIDA">Recebida</option>
                      <option value="EM_ANALISE">Em Análise</option>
                      <option value="OFICIO_GDF">Ofício Protocolado no GDF</option>
                      <option value="EM_EXECUCAO">Em Execução</option>
                      <option value="CONCLUIDA">Concluída</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#94A3B8', marginBottom: 4 }}>
                      Fila / Equipe de Transbordo
                    </label>
                    <input
                      type="text"
                      value={selectedNode.data?.handoffQueue || ''}
                      onChange={(e) => updateSelectedNodeData({ handoffQueue: e.target.value })}
                      placeholder="Equipe Demandas / Call Center"
                      style={{ width: '100%', boxSizing: 'border-box', background: '#111B2E', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                    />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal Configurar WhatsApp do Candidato + Simular Webhook Real */}
      {waModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.72)',
            zIndex: 210,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setWaModalOpen(false)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 560,
              maxHeight: '88vh',
              overflowY: 'auto',
              background: '#0F172A',
              border: '1px solid #334155',
              borderRadius: 18,
              padding: 20,
              color: '#F8FAFC',
              display: 'flex',
              flexDirection: 'column',
              gap: 16
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                  WhatsApp Receptor do Candidato (Teste / Produção)
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: '#94A3B8' }}>
                  Define para qual número o Portal do Cidadão redireciona ao registrar uma demanda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaModalOpen(false)}
                style={{ background: '#1E293B', border: 'none', color: '#CBD5E1', borderRadius: 8, padding: 6, cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ background: '#111B2E', border: '1px solid #1E293B', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: '#CBD5E1' }}>
                Número do WhatsApp (com DDI 55 + DDD, somente números)
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={waTargetPhone}
                  onChange={(e) => setWaTargetPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder="5561999998888"
                  style={{ flex: 1, background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '9px 11px', fontSize: 13.5, fontFamily: 'monospace' }}
                />
                <button
                  type="button"
                  disabled={savingWa}
                  onClick={handleSaveWhatsAppPhone}
                  style={{ background: '#16A34A', color: '#FFF', border: 'none', borderRadius: 9, padding: '0 14px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
                >
                  {savingWa ? 'Salvando...' : 'Salvar Número'}
                </button>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ fontSize: 11.5, color: '#94A3B8' }}>
                  Provedor ativo: <strong style={{ color: '#38BDF8' }}>{waProviderType}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setWaTargetPhone('5561999531555')}
                  style={{ background: 'transparent', border: '1px solid #334155', color: '#93C5FD', borderRadius: 8, padding: '4px 9px', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                >
                  Restaurar Oficial André (5561999531555)
                </button>
              </div>
            </div>

            <div style={{ background: '#111B2E', border: '1px solid #1E293B', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: '#93C5FD' }}>
                Simular recebimento no Webhook (Testar vínculo + fluxo sem API paga)
              </div>
              <p style={{ margin: 0, fontSize: 11.5, color: '#94A3B8', lineHeight: 1.45 }}>
                Cole um protocolo real criado no Portal (ex: <code>AK-2026-4536</code>) e seu número para testar o vínculo automático na aba <strong>Demandas</strong> e a execução do fluxo passivo.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  type="text"
                  value={simProtocol}
                  onChange={(e) => setSimProtocol(e.target.value)}
                  placeholder="Protocolo (ex: AK-2026-4536)"
                  style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                />
                <input
                  type="text"
                  value={simPhone}
                  onChange={(e) => setSimPhone(e.target.value)}
                  placeholder="Seu WhatsApp (55619...)"
                  style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
                />
              </div>
              <input
                type="text"
                value={simName}
                onChange={(e) => setSimName(e.target.value)}
                placeholder="Nome do perfil no WhatsApp"
                style={{ background: '#0B1120', color: '#F8FAFC', border: '1px solid #334155', borderRadius: 9, padding: '8px 10px', fontSize: 12.5 }}
              />
              <button
                type="button"
                disabled={simRunning}
                onClick={handleSimulateRealWebhook}
                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#2563EB', color: '#FFF', border: 'none', borderRadius: 9, padding: '9px 12px', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}
              >
                {simRunning ? <Loader2 size={14} /> : <Send size={14} />}
                {simRunning ? 'Simulando Webhook...' : 'Simular Mensagem Recebida & Vincular Demanda'}
              </button>

              {simResult && (
                <div style={{ background: '#0B1120', border: '1px solid #334155', borderRadius: 9, padding: 10, fontSize: 11.5, color: '#CBD5E1' }}>
                  <div>
                    <strong>Demanda vinculada:</strong> {simResult.demandLinked ? 'Sim ✓' : 'Não encontrada'}
                  </div>
                  <div>
                    <strong>Fluxo executado:</strong> {simResult.flowExecution?.flowName || 'Nenhum fluxo ativo correspondeu'} ({simResult.flowExecution?.trace?.length || 0} etapas)
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Simulação (Testar Fluxo) */}
      {testTrace && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.72)',
            zIndex: 200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setTestTrace(null)}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 620,
              maxHeight: '82vh',
              overflowY: 'auto',
              background: '#0F172A',
              border: '1px solid #334155',
              borderRadius: 18,
              padding: 20,
              color: '#F8FAFC'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>
                  Simulação de Execução — {flowName}
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: 12, color: '#94A3B8' }}>
                  Dry-run com mensagem simulada contendo #AK-2026-0482 (Ceilândia)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTestTrace(null)}
                style={{ background: '#1E293B', border: 'none', color: '#CBD5E1', borderRadius: 8, padding: 6, cursor: 'pointer' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {testTrace.map((step, idx) => (
                <div
                  key={idx}
                  style={{
                    background: '#111B2E',
                    border: '1px solid #1E293B',
                    borderRadius: 12,
                    padding: '10px 12px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, color: '#93C5FD', marginBottom: 4 }}>
                    <span>
                      {idx + 1}. {step.label}
                    </span>
                    <span style={{ textTransform: 'uppercase', fontSize: 10.5, color: '#94A3B8' }}>
                      {step.type}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: '#E2E8F0', lineHeight: 1.5 }}>{step.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
