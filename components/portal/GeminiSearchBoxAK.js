'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Mic,
  MicOff,
  Send,
  Loader2,
  ExternalLink,
  RotateCcw,
  ShieldAlert,
  MessageCircle,
  Briefcase,
  Sparkles,
  HeartPulse,
  MapPin,
  Scale,
  Cpu,
  GraduationCap,
  ShieldCheck,
  FileCheck2,
  Landmark,
  Users,
  BookOpen
} from 'lucide-react';

const ICON_MAP = {
  Briefcase,
  Sparkles,
  HeartPulse,
  MapPin,
  Scale,
  Cpu,
  GraduationCap,
  ShieldCheck,
  FileCheck2,
  Landmark,
  Users,
  BookOpen
};

const DEFAULT_SUGGESTIONS = [
  {
    id: 'emprego-renda',
    title: 'Emprego & Renda',
    prompt: 'Como André Kubitschek atua para gerar emprego, renda e apoiar empreendedores no DF?',
    icon: 'Briefcase'
  },
  {
    id: 'juventude-capacitacao',
    title: 'Juventude & Capacitação',
    prompt: 'Quais são as ações e projetos de André Kubitschek para a juventude e capacitação no DF?',
    icon: 'Sparkles'
  },
  {
    id: 'saude-df',
    title: 'Saúde no DF',
    prompt: 'Qual a atuação e quais emendas de André Kubitschek fortalecem a saúde pública nas RAs do DF?',
    icon: 'HeartPulse'
  },
  {
    id: 'emendas-cidade',
    title: 'Emendas por Cidade',
    prompt: 'Como funcionam as emendas parlamentares de André Kubitschek para as Regiões Administrativas do DF?',
    icon: 'MapPin'
  },
  {
    id: 'projetos-cldf',
    title: 'Projetos na CLDF',
    prompt: 'Quais projetos de lei e proposições André Kubitschek apresentou na CLDF?',
    icon: 'Scale'
  },
  {
    id: 'tecnologia-gdf',
    title: 'Tecnologia & GDF',
    prompt: 'O que André Kubitschek propõe para modernização tecnológica e desburocratização no GDF?',
    icon: 'Cpu'
  },
  {
    id: 'educacao-futuro',
    title: 'Educação & Futuro',
    prompt: 'Quais são as iniciativas de André Kubitschek para a educação pública e qualificação no DF?',
    icon: 'GraduationCap'
  },
  {
    id: 'seguranca-mobilidade',
    title: 'Segurança & Mobilidade',
    prompt: 'Como André Kubitschek atua em segurança urbana, iluminação e mobilidade no Distrito Federal?',
    icon: 'ShieldCheck'
  },
  {
    id: 'transparencia-contas',
    title: 'Transparência & Contas',
    prompt: 'Como funciona a prestação de contas e o papel da CLDF versus o GDF no mandato de André Kubitschek?',
    icon: 'FileCheck2'
  }
];

function renderAnswerWithLinks(text) {
  const str = String(text || '');
  const parts = str.split(/(https?:\/\/[^\s)]+)/g);
  return parts.map((part, idx) => {
    if (/^https?:\/\//i.test(part)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: '#0052CC', fontWeight: 600, textDecoration: 'underline', wordBreak: 'break-all' }}
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function SuggestionIcon({ name }) {
  const IconComp = ICON_MAP[name] || Sparkles;
  return <IconComp size={15} color="#0052CC" style={{ flexShrink: 0 }} />;
}

export default function GeminiSearchBoxAK() {
  const prefersReducedMotion = useReducedMotion();
  const [geminiTitle, setGeminiTitle] = useState('O que você quer saber sobre o mandato ou sua cidade hoje?');
  const [query, setQuery] = useState('');
  const [chatActive, setChatActive] = useState(true);
  const [suggestions, setSuggestions] = useState(DEFAULT_SUGGESTIONS);
  const [whatsappUrl, setWhatsappUrl] = useState('https://wa.me/5561999531555');

  useEffect(() => {
    fetch('/api/public/portal-cms', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.textsAndMedia?.geminiTitle) setGeminiTitle(d.textsAndMedia.geminiTitle);
      })
      .catch(() => {});

    fetch('/api/portal/ai-config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        if (typeof d.active === 'boolean') setChatActive(d.active);
        if (d.whatsapp_url) setWhatsappUrl(d.whatsapp_url);
        if (Array.isArray(d.ui_suggestions) && d.ui_suggestions.length > 0) {
          setSuggestions(d.ui_suggestions);
        }
      })
      .catch(() => {});
  }, []);
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const [loading, setLoading] = useState(false);
  const [conversation, setConversation] = useState(null); // { question, answer, sources, outOfScope, whatsappUrl, showWhatsappCta }
  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
    };
  }, []);

  const toggleVoiceInput = () => {
    setSpeechError('');
    if (typeof window === 'undefined') return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError('Seu navegador não suporta transcrição de voz nativa. Use Chrome, Edge ou Safari.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'pt-BR';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setQuery(transcript);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed') {
          setSpeechError('Permita o acesso ao microfone no navegador para perguntar por voz.');
        } else if (event.error !== 'aborted') {
          setSpeechError('Não foi possível captar o áudio. Tente falar novamente.');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setIsListening(false);
      setSpeechError('Não foi possível iniciar o microfone neste dispositivo.');
    }
  };

  const askAssistant = async (textToAsk) => {
    const trimmed = (textToAsk ?? query).trim();
    if (!trimmed || loading) return;

    setQuery(trimmed);
    setLoading(true);
    setSpeechError('');
    setConversation({
      question: trimmed,
      answer: '',
      sources: [],
      outOfScope: false,
      whatsappUrl,
      showWhatsappCta: false
    });

    try {
      const res = await fetch('/api/portal/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed })
      });

      const data = await res.json();

      if (!res.ok) {
        setConversation({
          question: trimmed,
          answer: data.error || 'Não foi possível consultar o assistente agora. Tente novamente em instantes.',
          sources: [],
          outOfScope: false,
          whatsappUrl,
          showWhatsappCta: false
        });
        return;
      }

      setConversation({
        question: trimmed,
        answer: data.answer,
        sources: Array.isArray(data.sources) ? data.sources : [],
        outOfScope: Boolean(data.outOfScope),
        whatsappUrl: data.whatsappUrl || whatsappUrl,
        showWhatsappCta: Boolean(data.showWhatsappCta)
      });
    } catch (err) {
      setConversation({
        question: trimmed,
        answer: 'Falha temporária de conexão ao consultar a base oficial. Tente novamente.',
        sources: [],
        outOfScope: false,
        whatsappUrl,
        showWhatsappCta: true
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    askAssistant(query);
  };

  return (
    <section id="ia-gemini-ak" className="ak-gemini-section" aria-label="Assistente de IA do Mandato">
      <style jsx global>{`
        .ak-gemini-section {
          width: 100%;
          max-width: 1020px;
          margin: 1.5rem auto 0;
          padding: 0 1.5rem;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .ak-gemini-header {
          text-align: center;
          margin-bottom: 1.35rem;
        }

        .ak-gemini-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #0052CC;
          background: rgba(0, 82, 204, 0.08);
          padding: 0.35rem 0.85rem;
          border-radius: 9999px;
          margin-bottom: 0.6rem;
        }

        .ak-gemini-title {
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: clamp(1.5rem, 2.5vw, 2.05rem);
          font-weight: 800;
          color: #0A224E;
          letter-spacing: -0.02em;
          margin: 0;
        }

        /* Barra Central Estilo Google Gemini */
        .ak-search-shell {
          width: 100%;
          max-width: 780px;
          background: #FFFFFF;
          border: 1.5px solid #DCE4F2;
          border-radius: 28px;
          padding: 0.85rem 1rem 0.85rem 1.15rem;
          box-shadow: 0 14px 36px -12px rgba(10, 34, 78, 0.09);
          transition: all 0.22s ease;
        }

        .ak-search-shell:focus-within {
          border-color: #0052CC;
          box-shadow: 0 0 0 4px rgba(0, 82, 204, 0.16), 0 18px 42px -12px rgba(0, 82, 204, 0.16);
        }

        .ak-search-form {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .ak-avatar-badge {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          object-fit: cover;
          flex-shrink: 0;
          border: 2px solid #FFD600;
        }

        .ak-search-input {
          flex: 1;
          border: none;
          outline: none;
          background: transparent;
          font-size: 1rem;
          font-weight: 500;
          color: #0A224E;
          font-family: var(--font-inter), 'Inter', sans-serif;
          min-width: 0;
        }

        .ak-search-input::placeholder {
          color: #64748B;
          font-weight: 400;
        }

        .ak-actions-group {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-shrink: 0;
        }

        .ak-mic-btn {
          width: 42px;
          height: 42px;
          border-radius: 50%;
          border: 1px solid #E2E8F0;
          background: #F8FAFC;
          color: #0052CC;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s ease;
          position: relative;
        }

        .ak-mic-btn:hover {
          background: rgba(0, 82, 204, 0.08);
          border-color: #0052CC;
        }

        .ak-mic-btn.listening {
          background: #0A224E;
          border-color: #FFD600;
          color: #FFD600;
          box-shadow: 0 0 0 5px rgba(255, 214, 0, 0.25);
        }

        .ak-send-btn {
          height: 42px;
          padding: 0 1.15rem;
          border-radius: 9999px;
          border: none;
          background: #0052CC;
          color: #FFFFFF;
          font-weight: 700;
          font-size: 0.88rem;
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          cursor: pointer;
          transition: background 0.2s ease, transform 0.15s ease;
          font-family: inherit;
        }

        .ak-send-btn:hover:not(:disabled) {
          background: #0A224E;
          transform: translateY(-1px);
        }

        .ak-send-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        /* Animação de Ondas Sonoras (Azul / Amarelo) durante Fala */
        .ak-voice-wave {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
          margin-top: 0.65rem;
          padding-top: 0.55rem;
          border-top: 1px solid #F1F5F9;
          font-size: 0.82rem;
          font-weight: 600;
          color: #0052CC;
        }

        .wave-bar {
          width: 4px;
          height: 14px;
          border-radius: 99px;
          background: #0052CC;
          animation: akWave 0.9s ease-in-out infinite;
        }

        .wave-bar:nth-child(2) { background: #FFD600; animation-delay: 0.15s; height: 20px; }
        .wave-bar:nth-child(3) { background: #0052CC; animation-delay: 0.3s; height: 12px; }
        .wave-bar:nth-child(4) { background: #FFD600; animation-delay: 0.45s; height: 18px; }

        @keyframes akWave {
          0%, 100% { transform: scaleY(0.45); }
          50% { transform: scaleY(1.25); }
        }

        .ak-speech-error {
          margin-top: 0.6rem;
          font-size: 0.8rem;
          color: #B45309;
          background: #FEF3C7;
          padding: 0.45rem 0.9rem;
          border-radius: 12px;
        }

        /* Painel de Resposta IA Inline (Minimalista) */
        .ak-answer-card {
          width: 100%;
          max-width: 780px;
          margin-top: 1.15rem;
          background: #FFFFFF;
          border: 1px solid #DCE4F2;
          border-radius: 24px;
          padding: 1.5rem 1.65rem;
          box-shadow: 0 12px 32px -12px rgba(10, 34, 78, 0.08);
        }

        .ak-answer-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-bottom: 0.85rem;
          padding-bottom: 0.75rem;
          border-bottom: 1px solid #F1F5F9;
        }

        .ak-answer-q {
          font-weight: 700;
          font-size: 0.92rem;
          color: #0A224E;
        }

        .ak-btn-clear {
          background: transparent;
          border: none;
          color: #64748B;
          font-size: 0.78rem;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          cursor: pointer;
        }

        .ak-btn-clear:hover {
          color: #0052CC;
        }

        .ak-answer-body {
          font-size: 0.96rem;
          line-height: 1.68;
          color: #334155;
          white-space: pre-line;
        }

        .ak-answer-source {
          margin-top: 1rem;
          padding-top: 0.75rem;
          border-top: 1px dashed #E2E8F0;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          font-size: 0.78rem;
          font-weight: 600;
          color: #0052CC;
        }

        /* Grid 3x3 Clean das 9 Sugestões Temáticas */
        .ak-suggestions-grid {
          width: 100%;
          margin-top: 1.75rem;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 0.85rem;
        }

        .ak-suggestion-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          padding: 0.9rem 1rem;
          text-align: left;
          cursor: pointer;
          transition: all 0.18s ease;
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
          font-family: inherit;
        }

        .ak-suggestion-card:hover {
          border-color: #0052CC;
          background: #F8FAFC;
          transform: translateY(-2px);
          box-shadow: 0 8px 20px -8px rgba(0, 82, 204, 0.15);
        }

        .ak-suggestion-topic {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          font-family: var(--font-jakarta), 'Plus Jakarta Sans', sans-serif;
          font-size: 0.84rem;
          font-weight: 700;
          color: #0A224E;
        }

        .ak-suggestion-query {
          font-size: 0.8rem;
          line-height: 1.4;
          color: #475569;
        }

        @media (max-width: 860px) {
          .ak-suggestions-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 580px) {
          .ak-search-shell {
            padding: 0.7rem 0.75rem;
            border-radius: 22px;
          }
          .ak-avatar-badge {
            width: 34px;
            height: 34px;
          }
          .ak-send-label {
            display: none;
          }
          .ak-send-btn {
            padding: 0 0.85rem;
          }
          .ak-suggestions-grid {
            display: flex;
            overflow-x: auto;
            padding-bottom: 0.5rem;
            scroll-snap-type: x mandatory;
          }
          .ak-suggestion-card {
            min-width: 250px;
            scroll-snap-align: start;
          }
        }
      `}</style>

      <motion.div
        className="ak-gemini-header"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <h2 className="ak-gemini-title">
          {geminiTitle}
        </h2>
      </motion.div>

      <motion.div
        className="ak-search-shell"
        initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.99 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.52, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
      >
        <form className="ak-search-form" onSubmit={handleSubmit}>
          <img
            src="/assets/ak/ak-avatar.png"
            alt="Avatar André Kubitschek"
            className="ak-avatar-badge"
          />

          <input
            type="text"
            className="ak-search-input"
            placeholder="Pergunte sobre projetos do André Kubitschek, emendas na sua cidade ou dados do DF..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Pergunte à IA do Mandato André Kubitschek"
          />

          <div className="ak-actions-group">
            <button
              type="button"
              className={`ak-mic-btn ${isListening ? 'listening' : ''}`}
              onClick={toggleVoiceInput}
              title={isListening ? 'Parar gravação de voz' : 'Falar com a IA (pt-BR)'}
              aria-label="Falar com a IA pelo microfone"
            >
              {isListening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>

            <button
              type="submit"
              className="ak-send-btn"
              disabled={!query.trim() || loading}
            >
              {loading ? <Loader2 size={16} className="spin" /> : <Send size={15} />}
              <span className="ak-send-label">Perguntar</span>
            </button>
          </div>
        </form>

        {isListening && (
          <div className="ak-voice-wave" role="status">
            <span className="wave-bar" />
            <span className="wave-bar" />
            <span className="wave-bar" />
            <span className="wave-bar" />
            <span>Ouvindo sua pergunta em português (pt-BR)... Fale agora</span>
          </div>
        )}
      </motion.div>

      {speechError && <div className="ak-speech-error">{speechError}</div>}

      {/* Resposta da IA com Guardrail e Fonte Oficial */}
      <AnimatePresence mode="wait">
        {conversation && (
          <motion.div
            key={conversation.question}
            className="ak-answer-card"
            role="region"
            aria-live="polite"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          >
          <div className="ak-answer-top">
            <span className="ak-answer-q">“{conversation.question}”</span>
            <button
              type="button"
              className="ak-btn-clear"
              onClick={() => {
                setConversation(null);
                setQuery('');
              }}
            >
              <RotateCcw size={13} /> Nova pergunta
            </button>
          </div>

          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', color: '#0052CC', fontWeight: 600, padding: '0.75rem 0' }}>
              <Loader2 size={18} />
              <span>Consultando dados públicos do DF, CLDF e acervo do Mandato AK...</span>
            </div>
          ) : (
            <>
              {conversation.outOfScope && (
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: '#FEF3C7', color: '#92400E', padding: '0.3rem 0.75rem', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 700, marginBottom: '0.65rem' }}>
                  <ShieldAlert size={14} /> Escopo exclusivo: André Kubitschek &amp; Distrito Federal
                </div>
              )}
              <div className="ak-answer-body">{renderAnswerWithLinks(conversation.answer)}</div>

              {conversation.showWhatsappCta && (conversation.whatsappUrl || whatsappUrl) && (
                <div style={{ marginTop: '0.9rem', display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                  <a
                    href={conversation.whatsappUrl || whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      background: '#16A34A',
                      color: '#FFFFFF',
                      padding: '0.55rem 1.05rem',
                      borderRadius: '9999px',
                      fontSize: '0.84rem',
                      fontWeight: 700,
                      textDecoration: 'none',
                      boxShadow: '0 6px 16px -6px rgba(22, 163, 74, 0.55)'
                    }}
                  >
                    <MessageCircle size={16} />
                    Falar no WhatsApp Oficial do Gabinete
                    <ExternalLink size={13} />
                  </a>
                </div>
              )}

              {Array.isArray(conversation.sources) && conversation.sources.length > 0 && (
                <div style={{ marginTop: '0.95rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    Fontes Oficiais Consultadas (CLDF / DF)
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                    {conversation.sources.map((src, sIdx) => (
                      <a
                        key={sIdx}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          background: '#F1F5F9',
                          border: '1px solid #DCE4F2',
                          color: '#0A224E',
                          padding: '0.3rem 0.65rem',
                          borderRadius: '9999px',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          textDecoration: 'none',
                          maxWidth: '100%'
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '280px' }}>
                          {src.title}
                        </span>
                        <ExternalLink size={12} color="#0052CC" style={{ flexShrink: 0 }} />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="ak-answer-source">
                <span>📌 Mandato André Kubitschek • CLDF / Distrito Federal</span>
                <a
                  href="/portal/mandato-vivo"
                  style={{ color: '#0052CC', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
                >
                  Explorar no Mandato Vivo <ExternalLink size={13} />
                </a>
              </div>
            </>
          )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sugestões Temáticas Dinâmicas (Grid 3x3) */}
      {chatActive && suggestions.length > 0 && (
        <div className="ak-suggestions-grid">
          {suggestions.map((item, index) => (
            <motion.button
              key={item.id || index}
              type="button"
              className="ak-suggestion-card"
              onClick={() => askAssistant(item.prompt)}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.42, delay: index * 0.045, ease: [0.22, 1, 0.36, 1] }}
              whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.015 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
            >
              <div className="ak-suggestion-topic">
                <SuggestionIcon name={item.icon} />
                <span>{item.title}</span>
              </div>
              <span className="ak-suggestion-query">{item.prompt}</span>
            </motion.button>
          ))}
        </div>
      )}
    </section>
  );
}
