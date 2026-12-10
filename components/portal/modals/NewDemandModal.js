'use client';

import { useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import {
  X,
  CheckCircle2,
  Loader2,
  Camera,
  Trash2,
  Copy,
  Check,
  MessageCircle,
  ExternalLink,
  MapPin,
  PlusCircle
} from 'lucide-react';
import { DF_REGIOES_ADMINISTRATIVAS } from '@/lib/mandato-vivo-data';

const WhatsAppLocationPicker = dynamic(() => import('./WhatsAppLocationPicker'), {
  ssr: false
});

const DEMAND_THEMES = [
  'Infraestrutura & Asfalto',
  'Iluminação',
  'Saúde',
  'Transporte',
  'Segurança',
  'Educação',
  'Outros'
];

export default function NewDemandModal({ isOpen, onClose, defaultRA = 'Ceilândia' }) {
  const [citizenName, setCitizenName] = useState('');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [ra, setRa] = useState(defaultRA);
  const [category, setCategory] = useState(DEMAND_THEMES[0]);
  const [description, setDescription] = useState('');

  const formatPhoneMask = (raw) => {
    const digits = raw.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) return digits;
    if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [location, setLocation] = useState('');
  const [coords, setCoords] = useState(null);
  const [locationMapsUrl, setLocationMapsUrl] = useState('');
  const [isMapPickerOpen, setIsMapPickerOpen] = useState(false);
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [submittingMode, setSubmittingMode] = useState(null); // null | 'whatsapp' | 'only'
  const [error, setError] = useState('');
  const [createdResult, setCreatedResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleLocationConfirmed = ({ address, lat, lng, mapsUrl }) => {
    setLocation(address);
    setCoords({ lat, lng });
    setLocationMapsUrl(mapsUrl);
    setIsMapPickerOpen(false);
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('A imagem deve ter no máximo 8MB.');
      return;
    }
    setError('');
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const clearPhoto = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(null);
    setPhotoPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const submitDemand = async (openWhatsApp = true) => {
    setError('');
    if (!lgpdConsent) {
      setError('É obrigatório marcar o consentimento LGPD para enviar sua demanda.');
      return;
    }
    if (citizenName.trim().length < 2) {
      setError('Informe seu nome para registrarmos a demanda.');
      return;
    }
    const phoneDigits = whatsappPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      setError('Informe um telefone/WhatsApp válido com DDD.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Descreva o problema e o local com pelo menos 10 caracteres.');
      return;
    }

    setSubmittingMode(openWhatsApp ? 'whatsapp' : 'only');
    try {
      const formData = new FormData();
      formData.append('citizenName', citizenName.trim());
      formData.append('whatsappPhone', phoneDigits);
      if (location.trim()) {
        formData.append('location', location.trim());
      }
      if (locationMapsUrl.trim()) {
        formData.append('locationUrl', locationMapsUrl.trim());
      }
      formData.append('ra', ra);
      formData.append('category', category);
      formData.append('description', description.trim());
      formData.append('lgpdConsent', 'true');
      if (photoFile) {
        formData.append('photo', photoFile);
      }

      const res = await fetch('/api/demandas/publica', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Não foi possível registrar sua demanda.');
        return;
      }

      setCreatedResult(data);

      // Passo B: Abre automaticamente o WhatsApp apenas quando clicado em "Enviar e acompanhar no WhatsApp"
      if (openWhatsApp && data.whatsappUrl && typeof window !== 'undefined') {
        try {
          window.open(data.whatsappUrl, '_blank', 'noopener,noreferrer');
        } catch {}
      }
    } catch {
      setError('Erro de conexão ao registrar demanda. Tente novamente.');
    } finally {
      setSubmittingMode(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitDemand(true);
  };

  const handleRegisterAnother = () => {
    clearPhoto();
    setCreatedResult(null);
    setDescription('');
    setLocation('');
    setCoords(null);
    setLocationMapsUrl('');
    setIsMapPickerOpen(false);
    setError('');
    setCopied(false);
  };

  const handleCopyProtocol = async () => {
    if (!createdResult?.protocol) return;
    try {
      await navigator.clipboard.writeText(createdResult.protocol);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {}
  };

  const handleResetAndClose = () => {
    clearPhoto();
    setCreatedResult(null);
    setCitizenName('');
    setWhatsappPhone('');
    setDescription('');
    setLocation('');
    setCoords(null);
    setLocationMapsUrl('');
    setIsMapPickerOpen(false);
    setLgpdConsent(false);
    setError('');
    setCopied(false);
    onClose();
  };

  return (
    <div className="ak-modal-backdrop" onClick={handleResetAndClose}>
      <style jsx>{`
        .ak-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(10, 34, 78, 0.45);
          backdrop-filter: blur(6px);
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
          font-family: var(--font-inter), 'Inter', sans-serif;
        }
        .ak-modal-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 24px;
          padding: 1.85rem;
          width: 100%;
          max-width: 560px;
          max-height: 92vh;
          overflow-y: auto;
          position: relative;
          box-shadow: 0 24px 60px rgba(10, 34, 78, 0.22);
          color: #334155;
        }
        .ak-close-btn {
          position: absolute;
          top: 18px;
          right: 18px;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 1px solid #E2E8F0;
          background: #F8FAFC;
          color: #475569;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .ak-modal-title {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: 1.35rem;
          font-weight: 800;
          color: #0A224E;
          margin: 0 0 0.3rem;
          letter-spacing: -0.02em;
          padding-right: 2rem;
        }
        .ak-modal-sub {
          font-size: 0.87rem;
          color: #64748B;
          margin: 0 0 1.2rem;
          line-height: 1.5;
        }
        .ak-form {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .ak-label {
          display: block;
          font-size: 0.8rem;
          font-weight: 700;
          color: #0A224E;
          margin-bottom: 0.4rem;
        }
        .ak-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.75rem;
        }
        @media (max-width: 520px) {
          .ak-row {
            grid-template-columns: 1fr;
          }
        }
        .ak-input,
        .ak-select,
        .ak-textarea {
          width: 100%;
          background: #F8FAFC;
          border: 1.5px solid #DCE4F2;
          border-radius: 12px;
          padding: 0.72rem 0.9rem;
          font-size: 0.9rem;
          color: #0A224E;
          font-family: inherit;
          outline: none;
          box-sizing: border-box;
        }
        .ak-input:focus,
        .ak-select:focus,
        .ak-textarea:focus {
          border-color: #0052CC;
          background: #FFFFFF;
        }
        .ak-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .ak-chip {
          border: 1.5px solid #DCE4F2;
          background: #F8FAFC;
          color: #334155;
          border-radius: 9999px;
          padding: 0.42rem 0.85rem;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
          font-family: inherit;
        }
        .ak-chip:hover {
          border-color: #0052CC;
          color: #0052CC;
        }
        .ak-chip-active {
          background: #0052CC;
          border-color: #0052CC;
          color: #FFFFFF;
        }
        .ak-chip-active:hover {
          color: #FFFFFF;
        }
        .ak-photo-row {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .ak-photo-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          padding: 0.5rem 0.9rem;
          border-radius: 10px;
          border: 1px dashed #94A3B8;
          background: #F8FAFC;
          color: #475569;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          font-family: inherit;
        }
        .ak-photo-btn:hover {
          border-color: #0052CC;
          color: #0052CC;
          background: #EFF6FF;
        }
        .ak-photo-preview {
          display: inline-flex;
          align-items: center;
          gap: 0.6rem;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 10px;
          padding: 0.3rem 0.55rem 0.3rem 0.35rem;
        }
        .ak-photo-thumb {
          width: 36px;
          height: 36px;
          border-radius: 7px;
          object-fit: cover;
        }
        .ak-lgpd-box {
          display: flex;
          align-items: flex-start;
          gap: 0.65rem;
          padding: 0.85rem;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          font-size: 0.78rem;
          line-height: 1.45;
          color: #475569;
          cursor: pointer;
        }
        .ak-submit-btn {
          background: #16A34A;
          color: #FFFFFF;
          border: none;
          border-radius: 9999px;
          padding: 0.9rem 1.25rem;
          font-size: 0.94rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.55rem;
          transition: background 0.2s, transform 0.15s;
          font-family: inherit;
          text-decoration: none;
        }
        .ak-submit-btn:hover:not(:disabled) {
          background: #15803D;
          transform: translateY(-1px);
        }
        .ak-submit-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }
        .ak-secondary-btn {
          background: #F1F5F9;
          color: #0A224E;
          border: 1px solid #E2E8F0;
          border-radius: 9999px;
          padding: 0.75rem 1.1rem;
          font-size: 0.86rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          font-family: inherit;
        }
        .ak-protocol-box {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.75rem;
          background: #F8FAFC;
          border: 2px dashed #0052CC;
          padding: 0.75rem 1.15rem;
          border-radius: 14px;
          width: 100%;
          box-sizing: border-box;
        }
        .ak-protocol-code {
          font-family: monospace;
          font-size: 1.55rem;
          font-weight: 800;
          color: #0052CC;
          letter-spacing: 0.04em;
        }
        .ak-copy-btn {
          border: 1px solid #CBD5E1;
          background: #FFFFFF;
          color: #0A224E;
          border-radius: 8px;
          padding: 0.4rem 0.65rem;
          font-size: 0.78rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
      `}</style>

      <div className="ak-modal-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="ak-close-btn" onClick={handleResetAndClose} aria-label="Fechar">
          <X size={16} />
        </button>

        {!createdResult ? (
          <>
            <h3 className="ak-modal-title">Registrar Demanda</h3>
            <p className="ak-modal-sub">
              Sem cadastro e sem senha. Registre o problema da sua RA e acompanhe o protocolo diretamente no WhatsApp oficial do André Kubitschek.
            </p>

            {error && (
              <div
                style={{
                  background: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#B91C1C',
                  padding: '0.65rem 0.9rem',
                  borderRadius: '12px',
                  fontSize: '0.82rem',
                  marginBottom: '0.9rem',
                  fontWeight: 600
                }}
              >
                {error}
              </div>
            )}

            <form className="ak-form" onSubmit={handleSubmit}>
              <div className="ak-row">
                <div>
                  <label className="ak-label">Seu Nome *</label>
                  <input
                    type="text"
                    className="ak-input"
                    placeholder="Ex: Maria da Silva"
                    value={citizenName}
                    onChange={(e) => setCitizenName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={120}
                  />
                </div>
                <div>
                  <label className="ak-label">WhatsApp / Telefone *</label>
                  <input
                    type="tel"
                    className="ak-input"
                    placeholder="(61) 99999-9999"
                    value={whatsappPhone}
                    onChange={(e) => setWhatsappPhone(formatPhoneMask(e.target.value))}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="ak-label">Região Administrativa (RA) *</label>
                <select className="ak-select" value={ra} onChange={(e) => setRa(e.target.value)} required>
                  {DF_REGIOES_ADMINISTRATIVAS.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name} ({item.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="ak-label">Tema / Área *</label>
                <div className="ak-chips" role="radiogroup" aria-label="Tema da demanda">
                  {DEMAND_THEMES.map((theme) => {
                    const active = category === theme;
                    return (
                      <button
                        key={theme}
                        type="button"
                        className={`ak-chip ${active ? 'ak-chip-active' : ''}`}
                        onClick={() => setCategory(theme)}
                      >
                        {theme}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="ak-label">Descreva o problema e o local *</label>
                <textarea
                  className="ak-textarea"
                  rows={4}
                  placeholder="Ex: Iluminação queimada na parada de ônibus da QNM 18, em frente ao mercado..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  minLength={10}
                  maxLength={1200}
                />
              </div>

              <div className="ak-photo-row">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  style={{ display: 'none' }}
                />
                {!photoPreview ? (
                  <button
                    type="button"
                    className="ak-photo-btn"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Camera size={15} />
                    <span>Anexar foto do local (opcional)</span>
                  </button>
                ) : (
                  <div className="ak-photo-preview">
                    <img src={photoPreview} alt="Prévia da foto" className="ak-photo-thumb" />
                    <span style={{ fontSize: '0.78rem', color: '#334155', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {photoFile?.name || 'Foto anexada'}
                    </span>
                    <button
                      type="button"
                      onClick={clearPhoto}
                      title="Remover foto"
                      style={{ border: 'none', background: 'transparent', color: '#DC2626', cursor: 'pointer', padding: 4 }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="ak-photo-btn"
                  onClick={() => setIsMapPickerOpen(true)}
                  style={
                    coords
                      ? { borderColor: '#16A34A', color: '#15803D', background: '#F0FDF4' }
                      : undefined
                  }
                >
                  <MapPin size={15} />
                  <span>
                    {coords ? 'Localização marcada no mapa ✓' : 'Inserir localização (opcional)'}
                  </span>
                </button>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                  <label className="ak-label" style={{ marginBottom: 0 }}>
                    Endereço / Ponto de referência
                  </label>
                  {locationMapsUrl && (
                    <a
                      href={locationMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.74rem', fontWeight: 700, color: '#0052CC', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      Ver pino GPS <ExternalLink size={12} />
                    </a>
                  )}
                </div>
                <input
                  type="text"
                  className="ak-input"
                  placeholder="Ex: QNM 18, Conjunto A, em frente ao mercado (ou marque no mapa acima)"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  maxLength={300}
                />
              </div>

              <label className="ak-lgpd-box">
                <input
                  type="checkbox"
                  checked={lgpdConsent}
                  onChange={(e) => setLgpdConsent(e.target.checked)}
                  style={{ marginTop: '3px', accentColor: '#0052CC', width: 16, height: 16, flexShrink: 0 }}
                />
                <span>
                  Concordo com o tratamento institucional desta solicitação pelo Gabinete Parlamentar exclusivamente para encaminhamento de ofício público aos órgãos do GDF e envio de atualizações sobre o andamento, conforme a Lei nº 13.709/2018.
                </span>
              </label>

              <button type="submit" className="ak-submit-btn" disabled={Boolean(submittingMode)}>
                {submittingMode === 'whatsapp' ? <Loader2 size={18} /> : <MessageCircle size={18} />}
                <span>
                  {submittingMode === 'whatsapp' ? 'Registrando protocolo...' : 'Enviar e acompanhar no WhatsApp'}
                </span>
              </button>

              <button
                type="button"
                className="ak-secondary-btn"
                disabled={Boolean(submittingMode)}
                onClick={() => submitDemand(false)}
                style={{ width: '100%', padding: '0.8rem 1.1rem', borderColor: '#CBD5E1' }}
              >
                {submittingMode === 'only' ? <Loader2 size={16} /> : <PlusCircle size={16} />}
                <span>
                  {submittingMode === 'only' ? 'Registrando demanda...' : 'Registrar nova demanda'}
                </span>
              </button>
            </form>
          </>
        ) : (
          <div
            style={{
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.95rem',
              padding: '0.5rem 0'
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                background: 'rgba(22, 163, 74, 0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <CheckCircle2 size={32} color="#16A34A" />
            </div>

            <h3 className="ak-modal-title" style={{ margin: 0, paddingRight: 0 }}>
              Demanda Registrada!
            </h3>
            <p className="ak-modal-sub" style={{ margin: 0, maxWidth: 440 }}>
              Seu protocolo já foi salvo no Gabinete. Clique abaixo (caso o WhatsApp não tenha aberto automaticamente) e <strong>envie a mensagem pronta</strong> para vincular seu número e receber atualizações em tempo real.
            </p>

            <div className="ak-protocol-box">
              <span className="ak-protocol-code">{createdResult.protocol}</span>
              <button type="button" className="ak-copy-btn" onClick={handleCopyProtocol}>
                {copied ? <Check size={14} color="#16A34A" /> : <Copy size={14} />}
                <span>{copied ? 'Copiado' : 'Copiar protocolo'}</span>
              </button>
            </div>

            <a
              href={createdResult.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ak-submit-btn"
              style={{ width: '100%', boxSizing: 'border-box' }}
            >
              <MessageCircle size={18} />
              <span>Abrir WhatsApp e enviar protocolo</span>
              <ExternalLink size={15} />
            </a>

            <button
              type="button"
              className="ak-secondary-btn"
              style={{ width: '100%' }}
              onClick={handleRegisterAnother}
            >
              <PlusCircle size={16} />
              <span>Registrar nova demanda</span>
            </button>

            <button
              type="button"
              className="ak-secondary-btn"
              style={{ width: '100%', background: '#FFFFFF' }}
              onClick={handleResetAndClose}
            >
              Concluir e Voltar ao Portal
            </button>
          </div>
        )}
      </div>

      <WhatsAppLocationPicker
        isOpen={isMapPickerOpen}
        onClose={() => setIsMapPickerOpen(false)}
        onConfirm={handleLocationConfirmed}
        initialCoords={coords}
        initialQuery={ra}
      />
    </div>
  );
}
