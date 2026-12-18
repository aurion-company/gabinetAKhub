'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Plus,
  Radio,
  RotateCcw,
  Save,
  TestTube2,
  Trash2
} from 'lucide-react';

export default function PlenarioConfigAdmin() {
  const [subTab, setSubTab] = useState('plenario'); // 'plenario' | 'ra_priority'
  const [config, setConfig] = useState({
    enabled: false,
    mirrorUrl: '',
    pollingIntervalSec: 15,
    authHeaderName: '',
    authToken: '',
    lastStatus: 'AWAITING_URL',
    lastSyncedAt: null
  });
  const [raItems, setRaItems] = useState([]);
  const [newRa, setNewRa] = useState({ raName: '', tier: 2, historicalVotes: 0, weight: 65 });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [toast, setToast] = useState('');

  const showMsg = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadData = useCallback(async () => {
    try {
      const [pRes, rRes] = await Promise.all([
        fetch('/api/admin/plenary-config', { cache: 'no-store' }),
        fetch('/api/admin/ra-priority', { cache: 'no-store' })
      ]);
      const pJson = pRes.ok ? await pRes.json().catch(() => null) : null;
      const rJson = rRes.ok ? await rRes.json().catch(() => null) : null;
      if (pJson?.config) setConfig((prev) => ({ ...prev, ...pJson.config }));
      if (Array.isArray(rJson?.items)) setRaItems(rJson.items);
    } catch {}
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSavePlenary = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/plenary-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.config) {
        setConfig((prev) => ({ ...prev, ...json.config }));
        showMsg('Configuração de espelhamento do Plenário salva com sucesso!');
      } else {
        showMsg(json?.error || 'Erro ao salvar configuração.');
      }
    } catch {
      showMsg('Falha de rede ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestPlenary = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/admin/plenary-config/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mirrorUrl: config.mirrorUrl,
          authHeaderName: config.authHeaderName,
          authToken: config.authToken
        })
      });
      const json = await res.json().catch(() => ({}));
      setTestResult(json);
    } catch {
      setTestResult({ ok: false, error: 'Erro de conexão ao testar endpoint.' });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveRaPriorities = async (itemsToSave = raItems) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/ra-priority', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: itemsToSave })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json?.items)) {
        setRaItems(json.items);
        showMsg('Priorização territorial das RAs atualizada!');
      } else {
        showMsg(json?.error || 'Erro ao salvar prioridades.');
      }
    } catch {
      showMsg('Falha de rede.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetRaDefault = async () => {
    if (!window.confirm('Restaurar o ranking padrão baseado na votação histórica TSE/DF?')) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/ra-priority', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetDefault: true })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json?.items)) {
        setRaItems(json.items);
        showMsg('Base eleitoral TSE/DF restaurada!');
      }
    } catch {} finally {
      setSaving(false);
    }
  };

  const handleAddRa = (e) => {
    e.preventDefault();
    if (!newRa.raName.trim()) return;
    const tier = Number(newRa.tier) || 3;
    const next = [
      ...raItems,
      {
        id: `ra-custom-${Date.now()}`,
        raName: newRa.raName.trim(),
        tier,
        tierLabel: tier === 1 ? 'Base Prioritária' : tier === 2 ? 'Polo Estratégico' : 'Padrão',
        historicalVotes: Number(newRa.historicalVotes) || 0,
        weight: Number(newRa.weight) || (tier === 1 ? 90 : tier === 2 ? 65 : 35),
        subLocations: [],
        active: true
      }
    ];
    setRaItems(next);
    setNewRa({ raName: '', tier: 2, historicalVotes: 0, weight: 65 });
    handleSaveRaPriorities(next);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '26px',
          padding: '20px 24px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '12px',
          boxShadow: '0 8px 24px rgba(10, 34, 78, 0.05)'
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 800, color: '#0A224E' }}>
            Administração — Plenário ao Vivo &amp; Prioridade Territorial
          </h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#475569' }}>
            Configure o link plug-and-play da CLDF e ajuste o peso eleitoral das RAs do Distrito Federal.
          </p>
        </div>

        <div style={{ display: 'inline-flex', padding: '4px', borderRadius: '999px', background: '#EFF6FF', border: '1px solid rgba(0, 82, 204, 0.14)' }}>
          <button
            type="button"
            onClick={() => setSubTab('plenario')}
            style={{
              border: 'none',
              borderRadius: '999px',
              padding: '8px 16px',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: subTab === 'plenario' ? '#0A224E' : 'transparent',
              color: subTab === 'plenario' ? '#FFFFFF' : '#475569'
            }}
          >
            <Radio size={14} /> Plenário ao Vivo (CLDF)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ra_priority')}
            style={{
              border: 'none',
              borderRadius: '999px',
              padding: '8px 16px',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: subTab === 'ra_priority' ? '#0052CC' : 'transparent',
              color: subTab === 'ra_priority' ? '#FFFFFF' : '#475569'
            }}
          >
            <MapPin size={14} /> Prioridade Territorial (RAs)
          </button>
        </div>
      </div>

      {toast && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', borderRadius: '14px', background: '#ECFDF5', border: '1px solid #6EE7B7', color: '#065F46', fontWeight: 700, fontSize: '0.84rem' }}>
          <CheckCircle2 size={16} /> {toast}
        </div>
      )}

      {subTab === 'plenario' ? (
        <form
          onSubmit={handleSavePlenary}
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '24px',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 8px 24px rgba(10, 34, 78, 0.04)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', padding: '12px 14px', borderRadius: '14px', background: '#F8FAFC', border: '1px solid #E2E8F0' }}>
            <div>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0A224E' }}>
                Ativar Espelhamento do Plenário ao Vivo
              </div>
              <div style={{ fontSize: '0.75rem', color: '#475569' }}>
                Status atual: <strong>{config.lastStatus || 'AWAITING_URL'}</strong>
              </div>
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 800, fontSize: '0.82rem', color: '#0A224E', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(config.enabled)}
                onChange={(e) => setConfig((p) => ({ ...p, enabled: e.target.checked }))}
              />
              {config.enabled ? 'Ativado' : 'Pausado'}
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                URL de Espelhamento da CLDF (Endpoint JSON)
              </label>
              <input
                type="url"
                value={config.mirrorUrl || ''}
                onChange={(e) => setConfig((p) => ({ ...p, mirrorUrl: e.target.value }))}
                placeholder="https://dados.cl.df.gov.br/api/plenario/ao-vivo"
                style={{ width: '100%', padding: '10px 12px', borderRadius: '12px', border: '1px solid #CBD5E1', fontSize: '0.85rem', color: '#0A224E' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                Intervalo de Atualização (segundos)
              </label>
              <input
                type="number"
                min={5}
                max={300}
                value={config.pollingIntervalSec || 15}
                onChange={(e) => setConfig((p) => ({ ...p, pollingIntervalSec: Number(e.target.value) }))}
                style={{ width: '100%', padding: '10px 12px', borderRadius: '12px', border: '1px solid #CBD5E1', fontSize: '0.85rem', color: '#0A224E' }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                Nome do Header de Auth (opcional)
              </label>
              <input
                type="text"
                value={config.authHeaderName || ''}
                onChange={(e) => setConfig((p) => ({ ...p, authHeaderName: e.target.value }))}
                placeholder="Ex: X-API-Key ou Authorization"
                style={{ width: '100%', padding: '10px 12px', borderRadius: '12px', border: '1px solid #CBD5E1', fontSize: '0.84rem', color: '#0A224E' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: '#0A224E', marginBottom: '5px' }}>
                Chave / Token (opcional)
              </label>
              <input
                type="password"
                value={config.authToken || ''}
                onChange={(e) => setConfig((p) => ({ ...p, authToken: e.target.value }))}
                placeholder="Token fornecido pela CLDF"
                style={{ width: '100%', padding: '10px 12px', borderRadius: '12px', border: '1px solid #CBD5E1', fontSize: '0.84rem', color: '#0A224E' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleTestPlenary}
              disabled={testing || !config.mirrorUrl}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                border: '1px solid #0052CC',
                background: '#EFF6FF',
                color: '#0052CC',
                borderRadius: '999px',
                padding: '10px 16px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <TestTube2 size={15} /> {testing ? 'Testando...' : 'Testar Conexão / Preview do JSON'}
            </button>

            <button
              type="submit"
              disabled={saving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                border: 'none',
                background: 'linear-gradient(135deg, #0052CC 0%, #2B7DE9 100%)',
                color: '#FFFFFF',
                borderRadius: '999px',
                padding: '10px 20px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Save size={15} /> {saving ? 'Salvando...' : 'Salvar Configuração'}
            </button>
          </div>

          {testResult && (
            <div
              style={{
                padding: '14px',
                borderRadius: '14px',
                background: testResult.ok ? '#ECFDF5' : '#FEF2F2',
                border: `1px solid ${testResult.ok ? '#6EE7B7' : '#FCA5A5'}`,
                fontSize: '0.8rem',
                color: '#0A224E'
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: '6px' }}>
                {testResult.ok
                  ? `Conexão OK (HTTP ${testResult.httpStatus} em ${testResult.latencyMs}ms)`
                  : `Falha na conexão: ${testResult.error || 'Erro desconhecido'}`}
              </div>
              {testResult.normalizedPreview && (
                <pre
                  style={{
                    margin: 0,
                    maxHeight: '220px',
                    overflow: 'auto',
                    background: '#FFFFFF',
                    padding: '10px',
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    fontSize: '0.72rem'
                  }}
                >
                  {JSON.stringify(testResult.normalizedPreview, null, 2)}
                </pre>
              )}
            </div>
          )}
        </form>
      ) : (
        /* SUBABA: PRIORIDADE TERRITORIAL (RAs) */
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '24px',
            padding: '22px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 8px 24px rgba(10, 34, 78, 0.04)'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#0A224E' }}>
              Ranking de Importância Territorial ({raItems.length} Regiões)
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={handleResetRaDefault}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#0A224E', borderRadius: '999px', padding: '8px 14px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
              >
                <RotateCcw size={14} /> Restaurar Base TSE/DF
              </button>
              <button
                type="button"
                onClick={() => handleSaveRaPriorities(raItems)}
                disabled={saving}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', border: 'none', background: '#059669', color: '#FFFFFF', borderRadius: '999px', padding: '8px 16px', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}
              >
                <Save size={14} /> {saving ? 'Salvando...' : 'Salvar Prioridades'}
              </button>
            </div>
          </div>

          {/* Adicionar nova RA/Bairro */}
          <form onSubmit={handleAddRa} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr auto', gap: '8px', alignItems: 'end', background: '#F8FAFC', padding: '12px', borderRadius: '14px', border: '1px solid #E2E8F0' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.71rem', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>Nova RA / Localidade</label>
              <input
                type="text"
                value={newRa.raName}
                onChange={(e) => setNewRa((p) => ({ ...p, raName: e.target.value }))}
                placeholder="Ex: Jardim Botânico / Vicente Pires"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.8rem', color: '#0A224E' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.71rem', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>Tier</label>
              <select
                value={newRa.tier}
                onChange={(e) => setNewRa((p) => ({ ...p, tier: Number(e.target.value) }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.8rem', color: '#0A224E', background: '#FFFFFF' }}
              >
                <option value={1}>Tier 1 (Máxima)</option>
                <option value={2}>Tier 2 (Alta)</option>
                <option value={3}>Tier 3 (Padrão)</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.71rem', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>Votos</label>
              <input
                type="number"
                value={newRa.historicalVotes}
                onChange={(e) => setNewRa((p) => ({ ...p, historicalVotes: Number(e.target.value) }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.8rem', color: '#0A224E' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.71rem', fontWeight: 700, color: '#475569', marginBottom: '3px' }}>Peso (1–100)</label>
              <input
                type="number"
                min={1}
                max={100}
                value={newRa.weight}
                onChange={(e) => setNewRa((p) => ({ ...p, weight: Number(e.target.value) }))}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '0.8rem', color: '#0A224E' }}
              />
            </div>
            <button
              type="submit"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', border: 'none', background: '#0052CC', color: '#FFFFFF', borderRadius: '10px', padding: '9px 14px', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
            >
              <Plus size={14} /> Adicionar
            </button>
          </form>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.84rem' }}>
              <thead>
                <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0', color: '#475569' }}>
                  <th style={{ padding: '10px 12px' }}>Região Administrativa</th>
                  <th style={{ padding: '10px 12px' }}>Tier</th>
                  <th style={{ padding: '10px 12px' }}>Votos Históricos</th>
                  <th style={{ padding: '10px 12px' }}>Peso</th>
                  <th style={{ padding: '10px 12px', textAlign: 'right' }}>Ação</th>
                </tr>
              </thead>
              <tbody>
                {raItems.map((item) => (
                  <tr key={item.id} style={{ borderBottom: '1px solid #F1F5F9' }}>
                    <td style={{ padding: '9px 12px', fontWeight: 700, color: '#0A224E' }}>{item.raName}</td>
                    <td style={{ padding: '9px 12px' }}>
                      <select
                        value={item.tier}
                        onChange={(e) => {
                          const t = Number(e.target.value);
                          setRaItems((prev) =>
                            prev.map((x) =>
                              x.id === item.id
                                ? { ...x, tier: t, tierLabel: t === 1 ? 'Base Prioritária' : t === 2 ? 'Polo Estratégico' : 'Padrão' }
                                : x
                            )
                          );
                        }}
                        style={{ padding: '5px 8px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.78rem', fontWeight: 700, color: '#0A224E' }}
                      >
                        <option value={1}>Tier 1 — Base Prioritária</option>
                        <option value={2}>Tier 2 — Polo Estratégico</option>
                        <option value={3}>Tier 3 — Padrão</option>
                      </select>
                    </td>
                    <td style={{ padding: '9px 12px' }}>
                      <input
                        type="number"
                        value={item.historicalVotes}
                        onChange={(e) =>
                          setRaItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, historicalVotes: Number(e.target.value) } : x))
                          )
                        }
                        style={{ width: '95px', padding: '5px 8px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', color: '#0A224E' }}
                      />
                    </td>
                    <td style={{ padding: '9px 12px' }}>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={item.weight}
                        onChange={(e) =>
                          setRaItems((prev) =>
                            prev.map((x) => (x.id === item.id ? { ...x, weight: Number(e.target.value) } : x))
                          )
                        }
                        style={{ width: '70px', padding: '5px 8px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.8rem', color: '#0A224E' }}
                      />
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'right' }}>
                      <button
                        type="button"
                        onClick={() => setRaItems((prev) => prev.filter((x) => x.id !== item.id))}
                        style={{ border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#DC2626', borderRadius: '8px', padding: '5px 8px', cursor: 'pointer' }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
