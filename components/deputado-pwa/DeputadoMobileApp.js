'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  motion,
  AnimatePresence,
  animate,
  useMotionValue,
  useMotionValueEvent,
  useTransform
} from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  FileSignature,
  Heart,
  Home,
  Lock,
  LogOut,
  Map,
  Plus,
  RefreshCw,
  Search,
  Share,
  Star,
  Volume1,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import { triggerWheelTacTac, primeWheelAudio, playWheelPreviewTick } from '@/lib/wheelFeedback';
import uiSpec from './iphone-ui-spec.json';

const WHEEL_ITEMS = uiSpec.screen1_radialSelector.items;
const WHEEL_CFG = uiSpec.screen1_radialSelector.wheel;
const SCROLL_CFG = uiSpec.screen1_radialSelector.scrollbar;
const DECK_CFG = uiSpec.screen2_cardStack;
const THEME = uiSpec.theme;
const DEVICE = uiSpec.deviceFrame;
const ANIM = uiSpec.animations;

const fadeContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: ANIM.staggerChildren,
      delayChildren: 0.04
    }
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.2, ease: ANIM.easeOutExpo }
  }
};

const fadeUpVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: ANIM.fadeInDuration,
      ease: ANIM.easeOutExpo
    }
  }
};

const fadeRightVariants = {
  hidden: { opacity: 0, x: 12 },
  visible: {
    opacity: 1,
    x: 0,
    transition: {
      duration: ANIM.fadeInDuration,
      ease: ANIM.easeOutExpo
    }
  }
};

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatTime(iso) {
  if (!iso) return '10:00';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function interpolateOpacity(absOffset) {
  const table = WHEEL_CFG.opacityFalloff;
  if (absOffset >= table.length - 1) {
    const extra = absOffset - (table.length - 1);
    return Math.max(0, table[table.length - 1] * (1 - extra * 1.4));
  }
  const low = Math.floor(absOffset);
  const high = Math.min(table.length - 1, low + 1);
  const t = absOffset - low;
  return table[low] * (1 - t) + table[high] * t;
}

function getActiveFontSize(label) {
  const len = (label || '').length;
  if (len <= 6) return '2.52rem';
  if (len <= 7) return '2.38rem';
  if (len <= 8) return '2.16rem';
  return '1.92rem';
}

function getInactiveFontSize(absOffset) {
  const idx = Math.min(
    WHEEL_CFG.inactiveFontSizes.length - 1,
    Math.max(1, Math.round(absOffset))
  );
  return WHEEL_CFG.inactiveFontSizes[idx];
}

/**
 * Moldura realista de iPhone Touchscreen no Desktop + Fullscreen PWA nativo no iPhone real
 */
function IphoneTouchViewport({ children, onHomeBarTap }) {
  const [isDesktopSim, setIsDesktopSim] = useState(false);
  const [frameScale, setFrameScale] = useState(1);
  const [clockText, setClockText] = useState(DEVICE.statusBar.defaultTime);
  const [touchRipple, setTouchRipple] = useState(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const checkViewport = () => {
      const standalone =
        window.matchMedia?.('(display-mode: standalone)').matches ||
        window.navigator?.standalone === true;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const desktop = !standalone && w >= DEVICE.desktopSimulatorMinWidth;
      setIsDesktopSim(desktop);

      if (desktop) {
        const totalOuterH = DEVICE.screenHeight + DEVICE.bezelPadding * 2 + 28;
        const totalOuterW = DEVICE.screenWidth + DEVICE.bezelPadding * 2 + 24;
        const s = Math.min(1, (h - 24) / totalOuterH, (w - 24) / totalOuterW);
        setFrameScale(Math.max(0.68, Number(s.toFixed(3))));
      } else {
        setFrameScale(1);
      }
    };

    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const triggerTouchFeedback = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = frameScale || 1;
    const x = (e.clientX - rect.left) / scale;
    const y = (e.clientY - rect.top) / scale;
    setTouchRipple({ id: Date.now(), x, y });
  }, [frameScale]);

  if (!isDesktopSim) {
    return (
      <div
        style={{
          width: '100%',
          minHeight: '100dvh',
          height: '100dvh',
          background: THEME.screenGradient,
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          userSelect: 'none'
        }}
      >
        {children}
      </div>
    );
  }

  const outerWidth = DEVICE.screenWidth + DEVICE.bezelPadding * 2;
  const outerHeight = DEVICE.screenHeight + DEVICE.bezelPadding * 2;

  return (
    <div
      style={{
        minHeight: '100dvh',
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: THEME.studioBackdrop,
        overflow: 'hidden',
        padding: '12px'
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: frameScale * 0.96, y: 18 }}
        animate={{ opacity: 1, scale: frameScale, y: 0 }}
        transition={{ duration: 0.55, ease: ANIM.easeOutExpo }}
        style={{
          width: `${outerWidth}px`,
          height: `${outerHeight}px`,
          borderRadius: `${DEVICE.outerRadius}px`,
          padding: `${DEVICE.bezelPadding}px`,
          background:
            'linear-gradient(145deg, #475569 0%, #0F172A 32%, #1E293B 68%, #64748B 100%)',
          boxShadow:
            '0 40px 100px rgba(0, 0, 0, 0.72), 0 0 0 1.5px rgba(255, 255, 255, 0.22), inset 0 0 4px rgba(255, 255, 255, 0.35)',
          position: 'relative',
          flexShrink: 0,
          transformOrigin: 'center center'
        }}
      >
        {/* Botões físicos laterais do iPhone (Titânio) */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-3px',
            top: '124px',
            width: '3px',
            height: '28px',
            borderRadius: '3px 0 0 3px',
            background: '#64748B'
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-3px',
            top: '176px',
            width: '3px',
            height: '56px',
            borderRadius: '3px 0 0 3px',
            background: '#64748B'
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '-3px',
            top: '246px',
            width: '3px',
            height: '56px',
            borderRadius: '3px 0 0 3px',
            background: '#64748B'
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: '-3px',
            top: '198px',
            width: '3px',
            height: '86px',
            borderRadius: '0 3px 3px 0',
            background: '#64748B'
          }}
        />

        {/* Tela Touchscreen Interna do iPhone */}
        <div
          onPointerDownCapture={triggerTouchFeedback}
          style={{
            width: `${DEVICE.screenWidth}px`,
            height: `${DEVICE.screenHeight}px`,
            borderRadius: `${DEVICE.screenRadius}px`,
            background: THEME.screenGradient,
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.08)',
            userSelect: 'none',
            WebkitUserSelect: 'none'
          }}
        >
          {/* Feedback visual sutil de toque (Touch Screen Ripple) */}
          <AnimatePresence>
            {touchRipple && (
              <motion.span
                key={touchRipple.id}
                initial={{ opacity: 0.42, scale: 0.3 }}
                animate={{ opacity: 0, scale: 1.55 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.42, ease: 'easeOut' }}
                onAnimationComplete={() => {
                  setTouchRipple((cur) => (cur?.id === touchRipple.id ? null : cur));
                }}
                style={{
                  position: 'absolute',
                  left: touchRipple.x - 20,
                  top: touchRipple.y - 20,
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  background: 'radial-gradient(circle, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 72%)',
                  border: '1px solid rgba(255,255,255,0.35)',
                  pointerEvents: 'none',
                  zIndex: 200
                }}
              />
            )}
          </AnimatePresence>

          {/* Barra de Status iOS + Dynamic Island */}
          <div
            style={{
              height: `${DEVICE.statusBar.height}px`,
              padding: `12px ${DEVICE.statusBar.paddingX}px 0`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              position: 'relative',
              zIndex: 90,
              flexShrink: 0
            }}
          >
            <span
              style={{
                fontSize: '0.88rem',
                fontWeight: 700,
                letterSpacing: '-0.01em',
                color: '#FFFFFF'
              }}
            >
              {clockText}
            </span>

            {/* Dynamic Island */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '50%',
                top: `${DEVICE.dynamicIsland.top}px`,
                transform: 'translateX(-50%)',
                width: `${DEVICE.dynamicIsland.width}px`,
                height: `${DEVICE.dynamicIsland.height}px`,
                borderRadius: `${DEVICE.dynamicIsland.radius}px`,
                background: '#000000',
                boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                paddingRight: '11px'
              }}
            >
              <span
                style={{
                  width: '11px',
                  height: '11px',
                  borderRadius: '50%',
                  background: 'radial-gradient(circle at 35% 35%, #1E3A8A 0%, #090D16 70%)'
                }}
              />
            </div>

            {/* Ícones iOS: Sinal Celular, Wi-Fi e Bateria */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <svg width="16" height="11" viewBox="0 0 16 11" fill="none">
                <rect x="0.5" y="7" width="2.5" height="3.5" rx="0.8" fill="#FFFFFF" />
                <rect x="4.5" y="5" width="2.5" height="5.5" rx="0.8" fill="#FFFFFF" />
                <rect x="8.5" y="2.8" width="2.5" height="7.7" rx="0.8" fill="#FFFFFF" />
                <rect x="12.5" y="0.5" width="2.5" height="10" rx="0.8" fill="#FFFFFF" />
              </svg>
              <svg width="15" height="11" viewBox="0 0 15 11" fill="none">
                <path
                  d="M7.5 8.6C8.16 8.6 8.7 9.14 8.7 9.8C8.7 10.46 8.16 11 7.5 11C6.84 11 6.3 10.46 6.3 9.8C6.3 9.14 6.84 8.6 7.5 8.6ZM3.7 6.5C5.85 4.65 9.15 4.65 11.3 6.5L10.1 7.7C8.6 6.4 6.4 6.4 4.9 7.7L3.7 6.5ZM1 3.7C4.7 0.45 10.3 0.45 14 3.7L12.8 4.95C9.75 2.3 5.25 2.3 2.2 4.95L1 3.7Z"
                  fill="#FFFFFF"
                />
              </svg>
              <svg width="24" height="12" viewBox="0 0 24 12" fill="none">
                <rect
                  x="0.75"
                  y="1"
                  width="19.5"
                  height="10"
                  rx="3"
                  stroke="#FFFFFF"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                />
                <rect x="2.3" y="2.5" width="16.4" height="7" rx="1.6" fill="#FFFFFF" />
                <path d="M21.8 4.2C22.5 4.5 23 5.15 23 6C23 6.85 22.5 7.5 21.8 7.8V4.2Z" fill="#FFFFFF" fillOpacity="0.55" />
              </svg>
            </div>
          </div>

          {/* Conteúdo do App */}
          <div style={{ flex: 1, position: 'relative', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {children}
          </div>

          {/* Home Indicator iOS inferior */}
          <div
            onClick={onHomeBarTap}
            title="Início"
            style={{
              height: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              cursor: 'pointer',
              zIndex: 90
            }}
          >
            <div
              style={{
                width: `${DEVICE.homeIndicator.width}px`,
                height: `${DEVICE.homeIndicator.height}px`,
                borderRadius: '999px',
                background: DEVICE.homeIndicator.color
              }}
            />
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function DeputadoMobileApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('andre@gabineteak.com.br');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Estado contínuo da Roda Radial (inicia no índice padrão do JSON: 3 -> COCKPIT)
  const wheelMotion = useMotionValue(WHEEL_CFG.defaultIndex);
  const [renderWheelPos, setRenderWheelPos] = useState(WHEEL_CFG.defaultIndex);
  const [soundMuted, setSoundMuted] = useState(false);
  const [soundVolume, setSoundVolume] = useState(70);
  const soundMutedRef = useRef(false);
  const soundVolumeRef = useRef(70);
  const lastTickVirtualIdxRef = useRef(WHEEL_CFG.defaultIndex);

  useEffect(() => {
    try {
      const savedVol = localStorage.getItem('ak_deputado_wheel_volume');
      const savedMute = localStorage.getItem('ak_deputado_wheel_muted');
      if (savedVol !== null) {
        const parsed = Math.min(100, Math.max(0, Number(savedVol)));
        if (!Number.isNaN(parsed)) {
          setSoundVolume(parsed);
          soundVolumeRef.current = parsed;
        }
      }
      if (savedMute !== null) {
        const isMuted = savedMute === 'true';
        setSoundMuted(isMuted);
        soundMutedRef.current = isMuted;
      }
    } catch {}
  }, []);

  useEffect(() => {
    soundMutedRef.current = soundMuted;
    try {
      localStorage.setItem('ak_deputado_wheel_muted', String(soundMuted));
    } catch {}
  }, [soundMuted]);

  useEffect(() => {
    soundVolumeRef.current = soundVolume;
    try {
      localStorage.setItem('ak_deputado_wheel_volume', String(soundVolume));
    } catch {}
  }, [soundVolume]);

  useMotionValueEvent(wheelMotion, 'change', (latest) => {
    setRenderWheelPos(latest);
    const virtualIdx = Math.round(latest);
    if (virtualIdx !== lastTickVirtualIdxRef.current) {
      lastTickVirtualIdxRef.current = virtualIdx;
      const vol = soundVolumeRef.current;
      triggerWheelTacTac(virtualIdx, {
        muted: soundMutedRef.current || vol <= 0,
        haptic: true,
        volume: vol / 100
      });
    }
  });

  // Navegação: null = Screen 1 (Radial Selector), objeto = Screen 2 (Card Stack)
  const [activeWheelItem, setActiveWheelItem] = useState(null);
  const [openSection, setOpenSection] = useState(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [approvalFilter, setApprovalFilter] = useState('Todos');
  const [radarFilter, setRadarFilter] = useState('Notícias');
  const [likedIds, setLikedIds] = useState({});

  // Dados em tempo real do Cockpit do André
  const [radar, setRadar] = useState(null);
  const [agendaEvents, setAgendaEvents] = useState([]);
  const [demands, setDemands] = useState([]);
  const [plenary, setPlenary] = useState(null);
  const [approvals, setApprovals] = useState([]);
  const [signingId, setSigningId] = useState(null);

  // Modais e notificações dentro da tela do iPhone
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [docModalCard, setDocModalCard] = useState(null);
  const [toast, setToast] = useState('');

  // Refs de interação contínua (Touch / Mouse / Scrollbar / Wheel)
  const wheelAnimRef = useRef(null);
  const wheelDragRef = useRef({
    active: false,
    pointerId: null,
    startY: 0,
    startWheelPos: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    movedPx: 0
  });
  const trackRef = useRef(null);
  const thumbDragRef = useRef(false);
  const wheelSnapTimeoutRef = useRef(null);

  // Swipe horizontal no card frontal com inclinação orgânica
  const cardDragX = useMotionValue(0);
  const cardRotate = useTransform(cardDragX, [-170, 0, 170], [-7.5, 0, 7.5]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3100);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw-deputado.js').catch(() => {});
    }
  }, []);

  const stopWheelAnim = useCallback(() => {
    if (wheelAnimRef.current) {
      wheelAnimRef.current.stop();
      wheelAnimRef.current = null;
    }
  }, []);

  const snapWheelTo = useCallback(
    (targetFloat) => {
      stopWheelAnim();
      const snapped = Math.round(targetFloat);
      wheelAnimRef.current = animate(wheelMotion, snapped, {
        type: 'spring',
        stiffness: ANIM.wheelSpring.stiffness,
        damping: ANIM.wheelSpring.damping,
        mass: ANIM.wheelSpring.mass
      });
    },
    [stopWheelAnim, wheelMotion]
  );

  const stepWheel = useCallback(
    (delta) => {
      primeWheelAudio();
      const currentTarget = Math.round(wheelMotion.get());
      snapWheelTo(currentTarget + delta);
    },
    [snapWheelTo, wheelMotion]
  );

  // Índice normalizado (0 .. N-1) do item atualmente no centro da roda
  const normalizedActiveIdx = useMemo(() => {
    const n = WHEEL_ITEMS.length;
    return ((Math.round(renderWheelPos) % n) + n) % n;
  }, [renderWheelPos]);

  // Posição contínua da pílula branca < || > na barra vertical direita (0% .. 100%)
  const scrollbarRatio = useMemo(() => {
    const n = WHEEL_ITEMS.length;
    const wrapped = ((renderWheelPos % n) + n) % n;
    // Mapeia suavemente de 0 a n-1
    const clamped = Math.min(n - 1, Math.max(0, wrapped));
    return n > 1 ? clamped / (n - 1) : 0;
  }, [renderWheelPos]);

  const openWheelDestination = useCallback((wheelItem) => {
    if (!wheelItem) return;
    setActiveWheelItem(wheelItem);
    setOpenSection(wheelItem.targetSection);
    setCardIndex(0);

    if (wheelItem.targetSection === 'APROVACAO') {
      setApprovalFilter(wheelItem.initialFilter || 'Todos');
    } else if (wheelItem.targetSection === 'RADAR_DF') {
      setRadarFilter(wheelItem.initialFilter === 'Vídeos 24h' ? 'Vídeos 24h' : 'Notícias');
    } else if (wheelItem.id === 'PLENARIO') {
      // Ao abrir direto pelo item Plenário da roda, posiciona no card do Plenário
      setCardIndex(999);
    }
  }, []);

  // Suporte a setas do teclado para testar também pelo teclado no desktop
  useEffect(() => {
    const onKeyDown = (e) => {
      if (searchOpen || profileOpen || docModalCard || !user) return;
      if (!openSection) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          stepWheel(1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          stepWheel(-1);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          openWheelDestination(WHEEL_ITEMS[normalizedActiveIdx]);
        }
      } else if (e.key === 'Escape') {
        setOpenSection(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    docModalCard,
    normalizedActiveIdx,
    openSection,
    openWheelDestination,
    profileOpen,
    searchOpen,
    stepWheel,
    user
  ]);

  const loadAllData = useCallback(async () => {
    try {
      const [radRes, agRes, demRes, plRes, aprRes] = await Promise.all([
        fetch('/api/df-radar', { cache: 'no-store' }),
        fetch('/api/agenda-ak', { cache: 'no-store' }),
        fetch('/api/demands', { cache: 'no-store' }),
        fetch('/api/plenary/live', { cache: 'no-store' }),
        fetch('/api/deputado/approvals', { cache: 'no-store' })
      ]);

      const [radJ, agJ, demJ, plJ, aprJ] = await Promise.all([
        radRes.ok ? radRes.json().catch(() => null) : null,
        agRes.ok ? agRes.json().catch(() => null) : null,
        demRes.ok ? demRes.json().catch(() => null) : null,
        plRes.ok ? plRes.json().catch(() => null) : null,
        aprRes.ok ? aprRes.json().catch(() => null) : null
      ]);

      if (radJ?.success) setRadar(radJ);
      if (agJ?.success && Array.isArray(agJ.events)) setAgendaEvents(agJ.events);
      const dList = Array.isArray(demJ)
        ? demJ
        : Array.isArray(demJ?.demands)
        ? demJ.demands
        : [];
      setDemands(dList);
      if (plJ?.success) setPlenary(plJ);
      if (aprJ?.success && Array.isArray(aprJ.items)) setApprovals(aprJ.items);
    } catch {}
  }, []);

  useEffect(() => {
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.authenticated && j?.user) {
          setUser(j.user);
          loadAllData();
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, [loadAllData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.success) {
        setUser(json.user);
        loadAllData();
      } else {
        setLoginError(json?.error || 'Credenciais inválidas.');
      }
    } catch {
      setLoginError('Erro de conexão ao autenticar.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth', { method: 'DELETE' }).catch(() => {});
    setUser(null);
    setProfileOpen(false);
    setOpenSection(null);
  };

  // Handlers de Arraste Touchscreen na Roda Radial
  const handleWheelPointerDown = (e) => {
    // Não captura se clicou na barra lateral direita
    if (trackRef.current && trackRef.current.contains(e.target)) return;
    primeWheelAudio();
    stopWheelAnim();
    wheelDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      startWheelPos: wheelMotion.get(),
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      movedPx: 0
    };
  };

  const handleWheelPointerMove = (e) => {
    const st = wheelDragRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    const now = performance.now();
    const dyFromStart = st.startY - e.clientY;
    const dt = Math.max(1, now - st.lastTime);
    const instantVel = (st.lastY - e.clientY) / dt; // px/ms (+ = arrastando p/ cima)

    st.movedPx = Math.max(st.movedPx, Math.abs(dyFromStart));
    st.velocityY = st.velocityY * 0.65 + instantVel * 0.35;
    st.lastY = e.clientY;
    st.lastTime = now;

    if (st.movedPx > 4) {
      const nextPos = st.startWheelPos + dyFromStart / WHEEL_CFG.dragPixelsPerStep;
      wheelMotion.set(nextPos);
    }
  };

  const handleWheelPointerEnd = (e) => {
    const st = wheelDragRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    st.active = false;

    if (st.movedPx > 5) {
      const momentumItems = (st.velocityY * 135) / WHEEL_CFG.dragPixelsPerStep;
      const clampedMomentum = Math.max(-2.5, Math.min(2.5, momentumItems));
      snapWheelTo(wheelMotion.get() + clampedMomentum);
    }
  };

  // Handler de Scroll Mouse / Trackpad suave
  const handleWheelScroll = (e) => {
    e.preventDefault();
    stopWheelAnim();
    const stepDelta = e.deltaY / 95;
    const clampedDelta = Math.max(-1.1, Math.min(1.1, stepDelta));
    wheelMotion.set(wheelMotion.get() + clampedDelta);

    if (wheelSnapTimeoutRef.current) clearTimeout(wheelSnapTimeoutRef.current);
    wheelSnapTimeoutRef.current = setTimeout(() => {
      snapWheelTo(wheelMotion.get());
    }, 110);
  };

  // Handlers de Arraste Contínuo na Barra Vertical Direita < || >
  const updateWheelFromTrackY = useCallback(
    (clientY, smoothSnap = false) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      if (rect.height <= 0) return;
      const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const targetIndexInCycle = ratio * (WHEEL_ITEMS.length - 1);

      // Mantém no ciclo atual da roda para não girar várias voltas desnecessárias
      const n = WHEEL_ITEMS.length;
      const current = wheelMotion.get();
      const cycleBase = Math.floor(((current % n) + n) % n === current ? 0 : current / n) * n;
      const candidateA = cycleBase + targetIndexInCycle;
      const candidateB = candidateA + n;
      const candidateC = candidateA - n;
      const best = [candidateA, candidateB, candidateC].reduce((prev, cur) =>
        Math.abs(cur - current) < Math.abs(prev - current) ? cur : prev
      );

      stopWheelAnim();
      if (smoothSnap) {
        snapWheelTo(best);
      } else {
        wheelMotion.set(best);
      }
    },
    [snapWheelTo, stopWheelAnim, wheelMotion]
  );

  const handleTrackPointerDown = (e) => {
    e.stopPropagation();
    primeWheelAudio();
    // Se clicou especificamente nas setinhas ˄ ou ˅ dentro do thumb, deixa o onClick delas agir
    if (e.target.closest?.('[data-thumb-step]')) return;
    thumbDragRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateWheelFromTrackY(e.clientY, false);
  };

  const handleTrackPointerMove = (e) => {
    if (!thumbDragRef.current) return;
    e.stopPropagation();
    updateWheelFromTrackY(e.clientY, false);
  };

  const handleTrackPointerUp = (e) => {
    if (!thumbDragRef.current) return;
    e.stopPropagation();
    thumbDragRef.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    snapWheelTo(wheelMotion.get());
  };

  const handleApproveAction = async (itemId, action = 'APPROVE') => {
    setSigningId(itemId);
    try {
      const res = await fetch('/api/deputado/approvals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: itemId, action })
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(json?.items)) {
        setApprovals(json.items);
        if (docModalCard?.rawId === itemId && json.item) {
          setDocModalCard((prev) =>
            prev
              ? {
                  ...prev,
                  status: json.item.status,
                  isDone:
                    json.item.status === 'APROVADO' || json.item.status === 'ASSINADO',
                  signatureHash: json.item.signatureHash,
                  signedAt: json.item.signedAt,
                  signedBy: json.item.signedBy
                }
              : null
          );
        }
        showToast(
          action === 'APPROVE'
            ? `Assinado digitalmente (${json.item?.signatureHash || 'OK'})`
            : 'Status atualizado'
        );
      } else {
        showToast(json?.error || 'Permissão insuficiente para assinar.');
      }
    } catch {
      showToast('Erro de rede ao assinar.');
    } finally {
      setSigningId(null);
    }
  };

  const pendingApprovalsCount = useMemo(
    () => approvals.filter((a) => a.status === 'PENDENTE').length,
    [approvals]
  );

  // Construção dos Cards Empilhados (Screen 2) replicando os dados reais do Cockpit
  const sectionCards = useMemo(() => {
    if (openSection === 'COCKPIT') {
      const today = new Date();
      const todayAg = agendaEvents.filter(
        (e) => e?.startDate && isSameDay(new Date(e.startDate), today)
      );
      const summaryLines = radar?.morningSummary3Lines || [
        '1. Panorama Matinal DF ativo com monitoramento das RAs prioritárias.',
        '2. Demandas concentradas em Ceilândia, Taguatinga, Plano Piloto e Samambaia.',
        '3. Plenário CLDF e despachos executivos prontos para aprovação em 1 toque.'
      ];
      const topRAs = (radar?.raPriorities || []).slice(0, 6);
      const snap = plenary?.snapshot;

      const cards = [
        {
          id: 'cockpit-resumo',
          ratingBadge: '5.0 • Hoje',
          heroKicker: 'Resumo Executivo • 3 Linhas',
          heroTitle: 'Pulso do Mandato AK',
          heroMetric: `${demands.length} demandas • ${pendingApprovalsCount} despachos`,
          heroGradient: 'linear-gradient(140deg, #05113D 0%, #0E2F8A 55%, #1E4ED8 100%)',
          title: `Panorama do Dia & Prioridades do Gabinete`,
          pillRight: `${todayAg.length} Hoje`,
          body: summaryLines.join(' '),
          primaryLabel: 'Disponível',
          primaryGreen: true,
          secondaryLabel: 'Abrir Briefing',
          docText: summaryLines.join('\n\n'),
          code: 'COCKPIT-AK'
        },
        ...topRAs.slice(0, 5).map((ra, idx) => ({
          id: `cockpit-ra-${ra.id}`,
          ratingBadge: `Tier ${ra.tier} • #${idx + 1}`,
          heroKicker: ra.tier === 1 ? 'Base Prioritária TSE/DF' : 'Polo Estratégico DF',
          heroTitle: ra.raName,
          heroMetric: `${ra.historicalVotes.toLocaleString('pt-BR')} votos registrados`,
          heroGradient: 'linear-gradient(140deg, #040E36 0%, #0C2878 58%, #2563EB 100%)',
          title: `${ra.raName} — Monitoramento Territorial`,
          pillRight: `${ra.historicalVotes.toLocaleString('pt-BR')}`,
          body: `${ra.proportionalRank || 'Reduto prioritário do mandato no DF'}. Acompanhe notícias matinais, vídeos virais 24h e demandas abertas nesta Região Administrativa.`,
          primaryLabel: ra.tier === 1 ? 'Base Tier 1' : 'Polo Tier 2',
          primaryGreen: true,
          secondaryLabel: 'Ver Território',
          docText: `Região Administrativa: ${ra.raName}\nVotação histórica (TSE/DF): ${ra.historicalVotes.toLocaleString('pt-BR')} votos\nClassificação: ${ra.tierLabel}\nNotícias hoje: ${(radar?.news || []).filter((n) => n.ra === ra.raName).length}`,
          code: ra.raName.toUpperCase()
        })),
        {
          id: 'cockpit-plenario',
          ratingBadge: snap?.sourceMode === 'LIVE' ? 'AO VIVO' : 'CLDF',
          heroKicker: 'Espelhamento Câmara Legislativa',
          heroTitle: 'Plenário da CLDF',
          heroMetric: `Quórum ${snap?.quorumPresent ?? 0}/${snap?.quorumTotal ?? 24} parlamentares`,
          heroGradient: 'linear-gradient(140deg, #040B2B 0%, #0A224E 58%, #0052CC 100%)',
          title: snap?.sessionTitle || 'Sessão Ordinária — Plenário CLDF',
          pillRight: `${snap?.quorumPresent ?? 0}/${snap?.quorumTotal ?? 24}`,
          body:
            snap?.statusMessage ||
            'Estrutura conectada para espelhar ata, presença, cronômetro de fases, PLs em votação e histórico nominal do Deputado André Kubitschek.',
          primaryLabel: snap?.sourceMode === 'LIVE' ? 'Ao Vivo' : 'Pronto',
          primaryGreen: true,
          secondaryLabel: 'Ver Plenário',
          docText: `${snap?.ataSummary || 'Aguardando início da transmissão/espelhamento oficial da CLDF.'}\n\nVotos registrados do AK: ${(snap?.akVotingHistory || []).length}`,
          code: snap?.sessionCode || 'CLDF'
        }
      ];
      return cards;
    }

    if (openSection === 'RADAR_DF') {
      const list = radarFilter === 'Vídeos 24h' ? radar?.videos || [] : radar?.news || [];
      if (list.length === 0) {
        return [
          {
            id: 'radar-empty',
            ratingBadge: 'DF • 24h',
            heroKicker: 'Radar Matinal DF & RAs',
            heroTitle: 'Sincronizando Radar',
            heroMetric: 'Portais do DF e veículos regionais',
            heroGradient: 'linear-gradient(140deg, #061448 0%, #153599 100%)',
            title: 'Nenhum item filtrado neste momento',
            pillRight: 'Radar',
            body: 'Toque para atualizar o coletor de notícias matinais e vídeos em alta nas últimas 24h.',
            primaryLabel: 'Ativo',
            primaryGreen: true,
            secondaryLabel: 'Atualizar',
            onSecondary: loadAllData
          }
        ];
      }
      return list.slice(0, 16).map((item, idx) => ({
        id: item.id || `rad-${idx}`,
        ratingBadge: item.mentionsAk
          ? '4.9 • AK'
          : `${((item.engagementScore || 88) / 20).toFixed(1)}`,
        heroKicker: `${item.ra || 'Distrito Federal'}${item.raTier === 1 ? ' • Base Tier 1' : ''}`,
        heroTitle: item.sourceName || 'Imprensa DF',
        heroMetric: item.topic || 'Notícias do DF',
        imageUrl: item.thumbnailUrl || item.imageUrl || null,
        heroGradient: item.mentionsAk
          ? 'linear-gradient(140deg, #050E36 0%, #1D4ED8 60%, #2563EB 100%)'
          : 'linear-gradient(140deg, #04103B 0%, #0E2B80 65%, #1E40AF 100%)',
        title: item.title,
        pillRight: item.ra && item.ra !== 'Distrito Federal' ? item.ra : item.topic || 'DF',
        body:
          item.summary ||
          `Monitoramento em tempo real via ${item.sourceName} com impacto em ${item.ra || 'Brasília / DF'}.`,
        primaryLabel: item.mentionsAk ? 'Menção AK' : 'Verificado',
        primaryGreen: true,
        secondaryLabel: 'Ler Matéria',
        externalUrl: item.sourceUrl,
        docText: `${item.title}\n\nVeículo: ${item.sourceName}\nRegião: ${item.ra}\nTema: ${item.topic}\n\n${item.summary || ''}`,
        code: item.sourceName
      }));
    }

    if (openSection === 'APROVACAO') {
      const list = approvals.filter(
        (a) => approvalFilter === 'Todos' || a.category === approvalFilter
      );
      if (list.length === 0) {
        return [
          {
            id: 'apr-empty',
            ratingBadge: 'Em dia',
            heroKicker: 'Despacho & Assinador Digital',
            heroTitle: 'Fila Zerada',
            heroMetric: 'Nenhum item pendente neste filtro',
            heroGradient: 'linear-gradient(140deg, #061448 0%, #153599 100%)',
            title: 'Todos os documentos desta categoria foram despachados',
            pillRight: '0 itens',
            body: 'Toque em Ver Todos para revisar ofícios, emendas, demandas e assinaturas realizadas.',
            primaryLabel: 'Em dia',
            primaryGreen: true,
            secondaryLabel: 'Ver Todos',
            onSecondary: () => setApprovalFilter('Todos')
          }
        ];
      }
      return list.map((ap) => {
        const isDone = ap.status === 'APROVADO' || ap.status === 'ASSINADO';
        return {
          id: ap.id,
          rawId: ap.id,
          ratingBadge: isDone ? 'Assinado' : ap.priority || 'Prioritário',
          heroKicker: `${ap.category} • ${ap.ra}`,
          heroTitle: ap.code,
          heroMetric: isDone
            ? `Autenticado: ${ap.signatureHash || 'OK'}`
            : 'Pronto para assinatura digital AK',
          heroGradient: isDone
            ? 'linear-gradient(140deg, #064E3B 0%, #059669 100%)'
            : 'linear-gradient(140deg, #050E36 0%, #0D2578 58%, #1E4ED8 100%)',
          title: ap.title,
          pillRight: ap.valueLabel || ap.status,
          body: ap.signatureHash
            ? `${ap.summary} • Hash: ${ap.signatureHash}.`
            : ap.summary,
          primaryLabel: isDone
            ? 'Assinado ✓'
            : ap.category === 'Assinador Digital'
            ? 'Assinar'
            : 'Aprovar',
          primaryGreen: true,
          isApprovalCard: true,
          isDone,
          secondaryLabel: 'Ver Minuta',
          docText: ap.documentPreview || ap.summary,
          code: ap.code,
          status: ap.status,
          signatureHash: ap.signatureHash,
          signedAt: ap.signedAt,
          signedBy: ap.signedBy
        };
      });
    }

    if (openSection === 'AGENDA') {
      const sorted = [...agendaEvents].sort(
        (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      );
      if (sorted.length === 0) {
        return [
          {
            id: 'ag-empty',
            ratingBadge: 'Livre',
            heroKicker: 'Agenda do AK',
            heroTitle: 'Sem Compromissos',
            heroMetric: 'Sincronizado com a Recepção',
            heroGradient: 'linear-gradient(140deg, #050E36 0%, #153599 100%)',
            title: 'Nenhum compromisso agendado para exibição',
            pillRight: 'Hoje',
            body: 'Novos compromissos lançados pela Recepção (Bruna) ou Chefia de Gabinete aparecem aqui automaticamente.',
            primaryLabel: 'Livre',
            primaryGreen: true,
            secondaryLabel: 'Sincronizar',
            onSecondary: loadAllData
          }
        ];
      }
      return sorted.slice(0, 16).map((ev) => {
        const dt = new Date(ev.startDate);
        const dateBr = dt.toLocaleDateString('pt-BR', {
          weekday: 'short',
          day: '2-digit',
          month: 'short'
        });
        return {
          id: ev.id,
          ratingBadge: dateBr,
          heroKicker: ev.status || 'AGENDA DO AK',
          heroTitle: `${formatTime(ev.startDate)} – ${formatTime(ev.endDate)}`,
          heroMetric: ev.location || 'Brasília — DF',
          heroGradient: 'linear-gradient(140deg, #050E36 0%, #0A224E 55%, #0052CC 100%)',
          title: ev.title,
          pillRight: formatTime(ev.startDate),
          body: `${ev.location || 'Câmara Legislativa / DF'}${ev.hostName ? ` • Recepção local: ${ev.hostName}` : ''}. ${ev.description || ''}`,
          primaryLabel: 'Confirmado',
          primaryGreen: true,
          secondaryLabel: 'Ver no Mapa',
          docText: `Compromisso: ${ev.title}\nData: ${dateBr} (${formatTime(ev.startDate)} às ${formatTime(ev.endDate)})\nLocal: ${ev.location || 'DF'}\nResponsável por receber: ${ev.hostName || 'Equipe Gabinete AK'}\n\n${ev.description || ''}`,
          code: ev.status || 'AGENDA'
        };
      });
    }

    return [];
  }, [
    agendaEvents,
    approvalFilter,
    approvals,
    demands.length,
    loadAllData,
    openSection,
    pendingApprovalsCount,
    plenary,
    radar,
    radarFilter
  ]);

  const safeCardIndex = useMemo(() => {
    if (sectionCards.length === 0) return 0;
    if (cardIndex >= 900) return sectionCards.length - 1;
    return ((cardIndex % sectionCards.length) + sectionCards.length) % sectionCards.length;
  }, [cardIndex, sectionCards.length]);

  const activeCard = sectionCards[safeCardIndex] || null;

  const nextCard = useCallback(() => {
    if (sectionCards.length <= 1) return;
    setCardIndex((p) => ((p >= 900 ? sectionCards.length - 1 : p) + 1) % sectionCards.length);
  }, [sectionCards.length]);

  const prevCard = useCallback(() => {
    if (sectionCards.length <= 1) return;
    setCardIndex(
      (p) =>
        ((p >= 900 ? sectionCards.length - 1 : p) - 1 + sectionCards.length) %
        sectionCards.length
    );
  }, [sectionCards.length]);

  // Busca global rápida
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];
    for (const ap of approvals) {
      if (`${ap.title} ${ap.ra} ${ap.category} ${ap.code}`.toLowerCase().includes(q)) {
        results.push({
          type: ap.category,
          title: ap.title,
          wheelItem: WHEEL_ITEMS.find((w) => w.id === 'APROVACAO')
        });
      }
    }
    for (const n of radar?.news || []) {
      if (`${n.title} ${n.ra} ${n.sourceName}`.toLowerCase().includes(q)) {
        results.push({
          type: `Radar (${n.ra})`,
          title: n.title,
          wheelItem: WHEEL_ITEMS.find((w) => w.id === 'RADAR_DF')
        });
      }
    }
    for (const ev of agendaEvents) {
      if (`${ev.title} ${ev.location}`.toLowerCase().includes(q)) {
        results.push({
          type: 'Agenda',
          title: ev.title,
          wheelItem: WHEEL_ITEMS.find((w) => w.id === 'AGENDA')
        });
      }
    }
    return results.slice(0, 12);
  }, [agendaEvents, approvals, radar, searchQuery]);

  // Slots visíveis calculados em coordenadas polares contínuas a partir do JSON
  const radialSlots = useMemo(() => {
    const baseIdx = Math.round(renderWheelPos);
    const n = WHEEL_ITEMS.length;

    return WHEEL_CFG.visibleOffsets.map((k) => {
      const virtualIdx = baseIdx + k;
      const itemIdx = ((virtualIdx % n) + n) % n;
      const item = WHEEL_ITEMS[itemIdx];
      const fractionalOffset = virtualIdx - renderWheelPos;
      const absOff = Math.abs(fractionalOffset);
      const angleDeg = fractionalOffset * WHEEL_CFG.angleStepDeg;
      const angleRad = (angleDeg * Math.PI) / 180;

      const x = WHEEL_CFG.centerX + WHEEL_CFG.labelRadius * Math.cos(angleRad);
      const y = WHEEL_CFG.labelRadius * Math.sin(angleRad);
      const isCenter = absOff < 0.42;
      const opacity = interpolateOpacity(absOff);

      return {
        virtualIdx,
        item,
        fractionalOffset,
        absOff,
        angleDeg,
        x,
        y,
        isCenter,
        opacity
      };
    });
  }, [renderWheelPos]);

  const screen2Title = useMemo(() => {
    if (activeWheelItem?.activeLabel) return activeWheelItem.activeLabel;
    const found = WHEEL_ITEMS.find((w) => w.targetSection === openSection);
    return found?.activeLabel || openSection || 'COCKPIT';
  }, [activeWheelItem, openSection]);

  return (
    <IphoneTouchViewport onHomeBarTap={() => setOpenSection(null)}>
      {/* Toast Flutuante dentro do iPhone */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.94 }}
            transition={{ duration: 0.25, ease: ANIM.easeOutExpo }}
            style={{
              position: 'absolute',
              top: '12px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 160,
              background: '#FFFFFF',
              color: '#050E36',
              padding: '8px 16px',
              borderRadius: '999px',
              fontSize: '0.76rem',
              fontWeight: 700,
              boxShadow: '0 14px 32px rgba(0, 0, 0, 0.42)',
              whiteSpace: 'nowrap'
            }}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* CARREGAMENTO INICIAL COM FADE-IN SUAVE */}
      {!authChecked ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '14px'
          }}
        >
          <motion.img
            src="/assets/ak/ak-avatar.png"
            alt="André Kubitschek"
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.5, ease: ANIM.easeOutExpo }}
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              border: '2px solid rgba(255,255,255,0.45)',
              objectFit: 'cover'
            }}
          />
          <motion.span
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12, duration: 0.4 }}
            style={{ fontSize: '0.86rem', fontWeight: 400, color: THEME.textSecondary }}
          >
            Iniciando Cockpit André AK...
          </motion.span>
        </motion.div>
      ) : !user ? (
        /* TELA DE LOGIN NO IPHONE COM STAGGERED FADE-IN */
        <motion.div
          variants={fadeContainerVariants}
          initial="hidden"
          animate="visible"
          style={{
            flex: 1,
            padding: '22px 26px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between'
          }}
        >
          <motion.div variants={fadeUpVariants}>
            <div style={{ fontSize: '0.78rem', color: THEME.textSecondary, marginBottom: '6px' }}>
              Gabinete AK • Acesso Executivo
            </div>
            <h1
              style={{
                margin: 0,
                fontSize: '2.05rem',
                fontWeight: 700,
                lineHeight: 1.1,
                letterSpacing: '-0.025em'
              }}
            >
              André
              <br />
              Kubitschek
            </h1>
          </motion.div>

          <motion.form
            variants={fadeUpVariants}
            onSubmit={handleLogin}
            style={{
              background: 'rgba(255, 255, 255, 0.09)',
              backdropFilter: 'blur(22px)',
              WebkitBackdropFilter: 'blur(22px)',
              border: '1px solid rgba(255, 255, 255, 0.18)',
              borderRadius: '28px',
              padding: '22px',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              boxShadow: '0 24px 56px rgba(2, 6, 24, 0.48)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <img
                src="/assets/ak/ak-avatar.png"
                alt="André Kubitschek"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: `2px solid ${THEME.accentGold}`
                }}
              />
              <div>
                <div style={{ fontSize: '1rem', fontWeight: 700 }}>Cockpit Executivo</div>
                <div style={{ fontSize: '0.76rem', color: THEME.textSecondary }}>
                  Deputado Distrital • CLDF
                </div>
              </div>
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.74rem',
                  color: 'rgba(255,255,255,0.75)',
                  marginBottom: '5px'
                }}
              >
                E-mail
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(4, 11, 43, 0.58)',
                  color: '#FFFFFF',
                  fontSize: '0.9rem',
                  outline: 'none'
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.74rem',
                  color: 'rgba(255,255,255,0.75)',
                  marginBottom: '5px'
                }}
              >
                Senha
              </label>
              <input
                type="password"
                required
                placeholder="Digite sua senha"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '14px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(4, 11, 43, 0.58)',
                  color: '#FFFFFF',
                  fontSize: '0.9rem',
                  outline: 'none'
                }}
              />
            </div>

            {loginError && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: '12px',
                  background: 'rgba(239, 68, 68, 0.24)',
                  border: '1px solid rgba(252, 165, 165, 0.35)',
                  fontSize: '0.78rem',
                  color: '#FECACA'
                }}
              >
                {loginError}
              </div>
            )}

            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              disabled={loggingIn}
              style={{
                marginTop: '4px',
                border: 'none',
                borderRadius: '999px',
                padding: '13px 18px',
                background: '#FFFFFF',
                color: '#050E36',
                fontSize: '0.92rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              <Lock size={15} />
              {loggingIn ? 'Autenticando...' : 'Entrar no iPhone'}
            </motion.button>
          </motion.form>

          <motion.div
            variants={fadeUpVariants}
            style={{ textAlign: 'center', fontSize: '0.73rem', color: THEME.textMuted }}
          >
            Interface Touchscreen • PWA Oficial André AK
          </motion.div>
        </motion.div>
      ) : (
        /* TRANSIÇÃO ANIMADA ENTRE SCREEN 1 (RADIAL WHEEL) E SCREEN 2 (CARD STACK) */
        <AnimatePresence mode="wait">
          {!openSection ? (
            /* =================================================================
               SCREEN 1: SELETOR RADIAL IDÊNTICO À REFERÊNCIA + JSON SPEC
               ================================================================= */
            <motion.div
              key="screen-1-radial"
              variants={fadeContainerVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '14px 26px 18px',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              {/* Topo: Eyebrow + Título em 2 linhas + Lupa Minimalista */}
              <motion.div
                variants={fadeUpVariants}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div
                    style={{
                      fontSize: uiSpec.screen1_radialSelector.header.eyebrowSize,
                      fontWeight: 400,
                      color: THEME.textSecondary,
                      marginBottom: '7px',
                      letterSpacing: '0.01em'
                    }}
                  >
                    {uiSpec.screen1_radialSelector.header.eyebrow}
                  </div>
                  <h1
                    style={{
                      margin: 0,
                      fontSize: uiSpec.screen1_radialSelector.header.titleSize,
                      fontWeight: 700,
                      lineHeight: 1.08,
                      letterSpacing: '-0.025em',
                      color: THEME.textPrimary
                    }}
                  >
                    {uiSpec.screen1_radialSelector.header.titleLine1}
                    <br />
                    {uiSpec.screen1_radialSelector.header.titleLine2}
                  </h1>
                </div>

                <motion.button
                  whileTap={{ scale: 0.88 }}
                  type="button"
                  aria-label="Buscar"
                  onClick={() => setSearchOpen(true)}
                  style={{
                    width: 36,
                    height: 36,
                    border: 'none',
                    background: 'transparent',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0,
                    marginTop: '-2px'
                  }}
                >
                  <Search size={20} strokeWidth={1.75} />
                </motion.button>
              </motion.div>

              {/* Área Central: Arco Semicircular + Itens Radiais Arrastáveis + Barra Direita < || > */}
              <div
                onWheel={handleWheelScroll}
                onPointerDown={handleWheelPointerDown}
                onPointerMove={handleWheelPointerMove}
                onPointerUp={handleWheelPointerEnd}
                onPointerCancel={handleWheelPointerEnd}
                style={{
                  position: 'relative',
                  flex: 1,
                  margin: '6px -26px',
                  overflow: 'hidden',
                  touchAction: 'none',
                  cursor: 'grab'
                }}
              >
                {/* Semicírculo Esquerdo Centralizado com o Eixo Polar (50%) */}
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: `${WHEEL_CFG.centerX - WHEEL_CFG.arcRadius - 6}px`,
                    top: `calc(50% - ${WHEEL_CFG.arcRadius + 6}px)`,
                    width: `${WHEEL_CFG.arcRadius * 2 + 12}px`,
                    height: `${WHEEL_CFG.arcRadius * 2 + 12}px`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    pointerEvents: 'none'
                  }}
                >
                  <motion.svg
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.6, ease: ANIM.easeOutExpo }}
                    width={WHEEL_CFG.arcRadius * 2 + 12}
                    height={WHEEL_CFG.arcRadius * 2 + 12}
                    viewBox={`0 0 ${WHEEL_CFG.arcRadius * 2 + 12} ${WHEEL_CFG.arcRadius * 2 + 12}`}
                    style={{ display: 'block', overflow: 'visible' }}
                  >
                    <defs>
                      <linearGradient id="akRadialArcGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.04" />
                        <stop offset="20%" stopColor="#FFFFFF" stopOpacity="0.26" />
                        <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.58" />
                        <stop offset="80%" stopColor="#FFFFFF" stopOpacity="0.26" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
                      </linearGradient>
                    </defs>
                    <circle
                      cx={WHEEL_CFG.arcRadius + 6}
                      cy={WHEEL_CFG.arcRadius + 6}
                      r={WHEEL_CFG.arcRadius}
                      fill="none"
                      stroke="url(#akRadialArcGrad)"
                      strokeWidth="1.4"
                    />
                  </motion.svg>
                </div>

                {/* Itens Dispostos Radialmente em Coordenadas Polares */}
                <div style={{ position: 'absolute', inset: 0 }}>
                  {radialSlots.map((slot, slotOrder) => {
                    const { virtualIdx, item, fractionalOffset, absOff, angleDeg, x, y, isCenter, opacity } = slot;
                    if (opacity <= 0.015) return null;

                    const displayLabel = isCenter ? item.activeLabel : item.wheelLabel;
                    const fontSize = isCenter
                      ? getActiveFontSize(displayLabel)
                      : getInactiveFontSize(absOff);

                    return (
                      <motion.button
                        key={virtualIdx}
                        type="button"
                        initial={{ opacity: 0 }}
                        animate={{ opacity }}
                        transition={{
                          opacity: {
                            duration: 0.36,
                            delay: Math.min(0.28, slotOrder * 0.03),
                            ease: ANIM.easeOutExpo
                          }
                        }}
                        onClick={() => {
                          // Ignora clique se houve arraste contínuo
                          if (wheelDragRef.current.movedPx > 6) return;
                          if (isCenter) {
                            openWheelDestination(item);
                          } else {
                            snapWheelTo(Math.round(renderWheelPos + fractionalOffset));
                          }
                        }}
                        style={{
                          position: 'absolute',
                          left: 0,
                          top: '50%',
                          transform: `translate3d(${x.toFixed(2)}px, calc(-50% + ${y.toFixed(2)}px), 0) rotate(${angleDeg.toFixed(2)}deg)`,
                          transformOrigin: 'left center',
                          background: 'transparent',
                          border: 'none',
                          outline: 'none',
                          boxShadow: 'none',
                          padding: isCenter ? '8px 4px 8px 0' : '5px 4px 5px 0',
                          margin: 0,
                          textAlign: 'left',
                          cursor: 'pointer',
                          color: '#FFFFFF',
                          zIndex: isCenter ? 20 : Math.max(1, 10 - Math.round(absOff)),
                          willChange: 'transform, opacity'
                        }}
                      >
                        <div
                          style={{
                            fontSize,
                            fontWeight: isCenter ? 700 : 300,
                            letterSpacing: isCenter ? '-0.035em' : '-0.01em',
                            lineHeight: 1.02,
                            whiteSpace: 'nowrap',
                            textShadow: isCenter ? '0 8px 28px rgba(0, 0, 0, 0.28)' : 'none',
                            transition: 'font-size 0.18s ease, font-weight 0.18s ease'
                          }}
                        >
                          {displayLabel}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>

                {/* Trilha Vertical Direita + Pílula Branca Arrastável < || > */}
                <motion.div
                  ref={trackRef}
                  variants={fadeRightVariants}
                  onPointerDown={handleTrackPointerDown}
                  onPointerMove={handleTrackPointerMove}
                  onPointerUp={handleTrackPointerUp}
                  onPointerCancel={handleTrackPointerUp}
                  style={{
                    position: 'absolute',
                    right: `${SCROLL_CFG.right}px`,
                    top: `${SCROLL_CFG.topPercent}%`,
                    bottom: `${SCROLL_CFG.bottomPercent}%`,
                    width: '26px',
                    display: 'flex',
                    justifyContent: 'center',
                    cursor: 'ns-resize',
                    touchAction: 'none',
                    zIndex: 35
                  }}
                >
                  {/* Linha vertical fina da barra */}
                  <div
                    style={{
                      width: `${SCROLL_CFG.trackWidth}px`,
                      height: '100%',
                      borderRadius: '999px',
                      background: SCROLL_CFG.trackColor
                    }}
                  />

                  {/* Pílula Branca < = > idêntica à referência */}
                  <div
                    style={{
                      position: 'absolute',
                      top: `calc(${(scrollbarRatio * 100).toFixed(2)}% - ${(
                        scrollbarRatio * SCROLL_CFG.thumbHeight
                      ).toFixed(2)}px)`,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      width: `${SCROLL_CFG.thumbWidth}px`,
                      height: `${SCROLL_CFG.thumbHeight}px`,
                      borderRadius: '999px',
                      background: SCROLL_CFG.thumbBg,
                      color: SCROLL_CFG.thumbIconColor,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '6px 0',
                      boxShadow: '0 8px 20px rgba(0, 0, 0, 0.36)',
                      cursor: 'grab'
                    }}
                  >
                    <button
                      type="button"
                      data-thumb-step="-1"
                      aria-label="Item anterior"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        stepWheel(-1);
                      }}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: SCROLL_CFG.thumbIconColor,
                        padding: 0,
                        cursor: 'pointer',
                        display: 'flex'
                      }}
                    >
                      <ChevronUp size={12} strokeWidth={2.5} />
                    </button>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5px' }}>
                      <span
                        style={{
                          width: '7px',
                          height: '1.5px',
                          borderRadius: '99px',
                          background: SCROLL_CFG.thumbIconColor,
                          opacity: 0.45
                        }}
                      />
                      <span
                        style={{
                          width: '7px',
                          height: '1.5px',
                          borderRadius: '99px',
                          background: SCROLL_CFG.thumbIconColor,
                          opacity: 0.45
                        }}
                      />
                    </div>

                    <button
                      type="button"
                      data-thumb-step="1"
                      aria-label="Próximo item"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        stepWheel(1);
                      }}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: SCROLL_CFG.thumbIconColor,
                        padding: 0,
                        cursor: 'pointer',
                        display: 'flex'
                      }}
                    >
                      <ChevronDown size={12} strokeWidth={2.5} />
                    </button>
                  </div>
                </motion.div>
              </div>

              {/* Dock Inferior Flutuante (Idêntico ao Print 1) */}
              <motion.div
                variants={fadeUpVariants}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  paddingTop: '4px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    type="button"
                    aria-label="Abrir módulo selecionado"
                    onClick={() => openWheelDestination(WHEEL_ITEMS[normalizedActiveIdx])}
                    style={{
                      width: `${uiSpec.screen1_radialSelector.dock.buttonSize}px`,
                      height: `${uiSpec.screen1_radialSelector.dock.buttonSize}px`,
                      borderRadius: '50%',
                      border: 'none',
                      background: '#FFFFFF',
                      color: '#050E36',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      boxShadow: '0 12px 26px rgba(0, 0, 0, 0.30)'
                    }}
                  >
                    <Home size={20} strokeWidth={2} />
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    type="button"
                    aria-label="Para Aprovação"
                    onClick={() =>
                      openWheelDestination(WHEEL_ITEMS.find((w) => w.id === 'APROVACAO'))
                    }
                    style={{
                      width: `${uiSpec.screen1_radialSelector.dock.buttonSize}px`,
                      height: `${uiSpec.screen1_radialSelector.dock.buttonSize}px`,
                      borderRadius: '50%',
                      border: `1px solid ${THEME.glassBorder}`,
                      background: THEME.glassSurface,
                      backdropFilter: 'blur(16px)',
                      WebkitBackdropFilter: 'blur(16px)',
                      color: '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      position: 'relative'
                    }}
                  >
                    <span
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: '6px',
                        border: '1.5px solid rgba(255,255,255,0.85)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Plus size={12} strokeWidth={2.5} />
                    </span>

                    {pendingApprovalsCount > 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '-2px',
                          right: '-2px',
                          minWidth: '19px',
                          height: '19px',
                          padding: '0 4px',
                          borderRadius: '999px',
                          background: THEME.accentGold,
                          color: '#050E36',
                          fontSize: '0.66rem',
                          fontWeight: 900,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        {pendingApprovalsCount}
                      </span>
                    )}
                  </motion.button>
                </div>

                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  style={{
                    flex: 1,
                    maxWidth: `${uiSpec.screen1_radialSelector.dock.profileMaxWidth}px`,
                    height: `${uiSpec.screen1_radialSelector.dock.buttonSize}px`,
                    borderRadius: '999px',
                    border: `1px solid ${THEME.glassBorder}`,
                    background: THEME.glassSurface,
                    backdropFilter: 'blur(16px)',
                    WebkitBackdropFilter: 'blur(16px)',
                    color: '#FFFFFF',
                    padding: '5px 16px 5px 6px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '11px',
                    cursor: 'pointer'
                  }}
                >
                  <img
                    src="/assets/ak/ak-avatar.png"
                    alt="André AK"
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      flexShrink: 0
                    }}
                  />
                  <span style={{ fontSize: '0.84rem', fontWeight: 500, whiteSpace: 'nowrap' }}>
                    André AK
                  </span>
                </motion.button>
              </motion.div>
            </motion.div>
          ) : (
            /* =================================================================
               SCREEN 2: PILHA DE CARDS INTERATIVA IDÊNTICA À REFERÊNCIA 2
               ================================================================= */
            <motion.div
              key={`screen-2-${openSection}`}
              variants={fadeContainerVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                padding: '10px 22px 18px',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              {/* Barra Superior Minimalista: ← | Seu Painel | 🔍 */}
              <motion.div
                variants={fadeUpVariants}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <motion.button
                  whileTap={{ scale: 0.88 }}
                  type="button"
                  aria-label="Voltar"
                  onClick={() => setOpenSection(null)}
                  style={{
                    width: 36,
                    height: 36,
                    border: 'none',
                    background: 'transparent',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  <ArrowLeft size={20} strokeWidth={1.8} />
                </motion.button>

                <span
                  style={{
                    fontSize: '0.77rem',
                    fontWeight: 400,
                    color: 'rgba(255, 255, 255, 0.76)',
                    letterSpacing: '0.01em'
                  }}
                >
                  {DECK_CFG.headerSubtitle}
                </span>

                <motion.button
                  whileTap={{ scale: 0.88 }}
                  type="button"
                  aria-label="Buscar"
                  onClick={() => setSearchOpen(true)}
                  style={{
                    width: 36,
                    height: 36,
                    border: 'none',
                    background: 'transparent',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  <Search size={20} strokeWidth={1.8} />
                </motion.button>
              </motion.div>

              {/* Título Gigante Centralizado + Subfiltros */}
              <motion.div variants={fadeUpVariants} style={{ textAlign: 'center', marginTop: '2px' }}>
                <h1
                  style={{
                    margin: 0,
                    fontSize:
                      screen2Title.length > 8 ? '2.15rem' : DECK_CFG.titleFontSize,
                    fontWeight: 700,
                    letterSpacing: '-0.035em',
                    lineHeight: 1.02,
                    color: '#FFFFFF',
                    textTransform: 'uppercase'
                  }}
                >
                  {screen2Title}
                </h1>

                {openSection === 'APROVACAO' && (
                  <div
                    className="ak-deputado-no-scrollbar"
                    style={{
                      display: 'flex',
                      gap: '6px',
                      overflowX: 'auto',
                      justifyContent: 'center',
                      marginTop: '10px'
                    }}
                  >
                    {['Todos', 'Demandas', 'Ofícios', 'Emendas', 'Assinador Digital'].map((f) => {
                      const active = approvalFilter === f;
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => {
                            setApprovalFilter(f);
                            setCardIndex(0);
                          }}
                          style={{
                            border: 'none',
                            borderRadius: '999px',
                            padding: '4px 10px',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            cursor: 'pointer',
                            background: active ? '#FFFFFF' : 'rgba(255,255,255,0.12)',
                            color: active ? '#050E36' : 'rgba(255,255,255,0.85)',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          {f}
                        </button>
                      );
                    })}
                  </div>
                )}

                {openSection === 'RADAR_DF' && (
                  <div style={{ display: 'inline-flex', gap: '6px', marginTop: '10px' }}>
                    {['Notícias', 'Vídeos 24h'].map((f) => {
                      const active = radarFilter === f;
                      return (
                        <button
                          key={f}
                          type="button"
                          onClick={() => {
                            setRadarFilter(f);
                            setCardIndex(0);
                          }}
                          style={{
                            border: 'none',
                            borderRadius: '999px',
                            padding: '4px 13px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            background: active ? '#FFFFFF' : 'rgba(255,255,255,0.12)',
                            color: active ? '#050E36' : 'rgba(255,255,255,0.85)',
                            transition: 'all 0.2s ease'
                          }}
                        >
                          {f}
                        </button>
                      );
                    })}
                  </div>
                )}
              </motion.div>

              {/* Pilha de 3 Cards com Inclinação Orgânica + Swipe Touchscreen */}
              <motion.div
                variants={fadeUpVariants}
                style={{
                  position: 'relative',
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: '24px',
                  marginBottom: '12px'
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '100%',
                    height: `${DECK_CFG.deckHeight}px`
                  }}
                >
                  {/* Back Card #2 (inclinado igual à referência) */}
                  <motion.div
                    aria-hidden="true"
                    initial={{ opacity: 0, y: 12, scale: 0.8 }}
                    animate={{
                      opacity: 1,
                      y: DECK_CFG.backCard2.translateY,
                      scale: DECK_CFG.backCard2.scale,
                      rotate: DECK_CFG.backCard2.rotateDeg
                    }}
                    transition={{ duration: 0.5, delay: 0.08, ease: ANIM.easeOutExpo }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      transformOrigin: 'top center',
                      borderRadius: `${DECK_CFG.backCard2.borderRadius}px`,
                      background: DECK_CFG.backCard2.background
                    }}
                  />

                  {/* Back Card #1 (inclinado suave igual à referência) */}
                  <motion.div
                    aria-hidden="true"
                    initial={{ opacity: 0, y: 8, scale: 0.86 }}
                    animate={{
                      opacity: 1,
                      y: DECK_CFG.backCard1.translateY,
                      scale: DECK_CFG.backCard1.scale,
                      rotate: DECK_CFG.backCard1.rotateDeg
                    }}
                    transition={{ duration: 0.5, delay: 0.12, ease: ANIM.easeOutExpo }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      transformOrigin: 'top center',
                      borderRadius: `${DECK_CFG.backCard1.borderRadius}px`,
                      background: DECK_CFG.backCard1.background
                    }}
                  />

                  {/* Card Frontal Branco Puro Arrastável */}
                  <AnimatePresence mode="wait">
                    {activeCard && (
                      <motion.div
                        key={activeCard.id}
                        style={{
                          x: cardDragX,
                          rotate: cardRotate,
                          position: 'absolute',
                          inset: 0,
                          background: THEME.cardSurface,
                          borderRadius: `${DECK_CFG.frontCard.borderRadius}px`,
                          padding: `${DECK_CFG.frontCard.padding}px`,
                          boxShadow: '0 26px 56px rgba(2, 6, 23, 0.52)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          cursor: 'grab',
                          overflow: 'hidden',
                          touchAction: 'pan-y'
                        }}
                        drag="x"
                        dragConstraints={{ left: 0, right: 0 }}
                        dragElastic={0.55}
                        onDragEnd={(_, info) => {
                          if (info.offset.x < -DECK_CFG.swipeThresholdPx) nextCard();
                          else if (info.offset.x > DECK_CFG.swipeThresholdPx) prevCard();
                        }}
                        initial={{ opacity: 0, scale: 0.94, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94, y: -10 }}
                        transition={{
                          type: 'spring',
                          stiffness: ANIM.cardSpring.stiffness,
                          damping: ANIM.cardSpring.damping,
                          mass: ANIM.cardSpring.mass
                        }}
                      >
                        {/* Bloco Visual Superior do Card */}
                        <div
                          style={{
                            height: `${DECK_CFG.frontCard.heroHeight}px`,
                            borderRadius: `${DECK_CFG.frontCard.heroRadius}px`,
                            background: activeCard.heroGradient,
                            padding: '14px 15px',
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between',
                            position: 'relative',
                            overflow: 'hidden'
                          }}
                        >
                          {activeCard.imageUrl && (
                            <img
                              src={activeCard.imageUrl}
                              alt=""
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                opacity: 0.42
                              }}
                            />
                          )}

                          {/* Brilho arquitetônico sutil */}
                          <div
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              right: '-30px',
                              bottom: '-45px',
                              width: '170px',
                              height: '170px',
                              borderRadius: '50%',
                              background:
                                'radial-gradient(circle, rgba(255,214,0,0.22) 0%, rgba(255,255,255,0) 70%)',
                              pointerEvents: 'none'
                            }}
                          />

                          {/* Pílula Superior Esquerda ★ 4.5 + Contador */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              position: 'relative',
                              zIndex: 2
                            }}
                          >
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                padding: '5px 11px',
                                borderRadius: '999px',
                                background: 'rgba(10, 18, 42, 0.56)',
                                backdropFilter: 'blur(10px)',
                                WebkitBackdropFilter: 'blur(10px)',
                                color: '#FFFFFF',
                                fontSize: '0.73rem',
                                fontWeight: 700
                              }}
                            >
                              <Star size={12} fill="#FFD600" color="#FFD600" />
                              {activeCard.ratingBadge}
                            </span>

                            <span
                              style={{
                                padding: '4px 9px',
                                borderRadius: '999px',
                                background: 'rgba(255, 255, 255, 0.14)',
                                color: '#FFFFFF',
                                fontSize: '0.68rem',
                                fontWeight: 700
                              }}
                            >
                              {safeCardIndex + 1}/{sectionCards.length}
                            </span>
                          </div>

                          {/* Título Visual dentro da Imagem/Hero */}
                          <div style={{ position: 'relative', zIndex: 2 }}>
                            <div
                              style={{
                                fontSize: '0.71rem',
                                fontWeight: 500,
                                color: 'rgba(255, 255, 255, 0.76)',
                                marginBottom: '3px'
                              }}
                            >
                              {activeCard.heroKicker}
                            </div>
                            <div
                              style={{
                                fontSize: '1.42rem',
                                fontWeight: 900,
                                color: '#FFFFFF',
                                lineHeight: 1.12,
                                letterSpacing: '-0.02em',
                                display: '-webkit-box',
                                WebkitLineClamp: 2,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden'
                              }}
                            >
                              {activeCard.heroTitle}
                            </div>
                            {activeCard.heroMetric && (
                              <div
                                style={{
                                  marginTop: '4px',
                                  fontSize: '0.72rem',
                                  fontWeight: 500,
                                  color: 'rgba(255, 255, 255, 0.84)'
                                }}
                              >
                                {activeCard.heroMetric}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Corpo Inferior Branco (Título + Pill Cinza Clara à Direita + Resumo) */}
                        <div
                          style={{
                            padding: '13px 10px 8px',
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'space-between'
                          }}
                        >
                          <div>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                justifyContent: 'space-between',
                                gap: '10px',
                                marginBottom: '7px'
                              }}
                            >
                              <h2
                                style={{
                                  margin: 0,
                                  fontSize: '1.02rem',
                                  fontWeight: 700,
                                  color: THEME.cardTitleColor,
                                  lineHeight: 1.24,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden'
                                }}
                              >
                                {activeCard.title}
                              </h2>

                              <span
                                style={{
                                  flexShrink: 0,
                                  padding: '5px 12px',
                                  borderRadius: '999px',
                                  background: THEME.cardPricePillBg,
                                  color: THEME.cardPricePillText,
                                  fontSize: '0.76rem',
                                  fontWeight: 800
                                }}
                              >
                                {activeCard.pillRight}
                              </span>
                            </div>

                            <p
                              style={{
                                margin: 0,
                                fontSize: '0.78rem',
                                lineHeight: 1.46,
                                color: THEME.cardBodyColor,
                                display: '-webkit-box',
                                WebkitLineClamp: 3,
                                WebkitBoxOrient: 'vertical',
                                overflow: 'hidden'
                              }}
                            >
                              {activeCard.body}
                            </p>
                          </div>

                          {/* Indicadores discretos de swipe dos cards */}
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '5px',
                              marginTop: '6px'
                            }}
                          >
                            {sectionCards.slice(0, 7).map((c, dotIdx) => {
                              const isDotActive = dotIdx === safeCardIndex % 7;
                              return (
                                <button
                                  key={c.id}
                                  type="button"
                                  aria-label={`Card ${dotIdx + 1}`}
                                  onClick={() => setCardIndex(dotIdx)}
                                  style={{
                                    width: isDotActive ? 16 : 5,
                                    height: 5,
                                    borderRadius: '999px',
                                    border: 'none',
                                    padding: 0,
                                    background: isDotActive ? '#0052CC' : '#CBD5E1',
                                    transition: 'all 0.22s ease',
                                    cursor: 'pointer'
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>

              {/* Barra Inferior de 3 Pílulas Idêntica ao Print 2: [Available] [(map) See on Map] [♡] */}
              {activeCard && (
                <motion.div
                  variants={fadeUpVariants}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '9px'
                  }}
                >
                  {/* Pílula Esquerda Esmeralda (Available / Aprovar / Assinar) */}
                  <motion.button
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    disabled={signingId === activeCard.rawId}
                    onClick={() => {
                      if (activeCard.isApprovalCard && !activeCard.isDone) {
                        handleApproveAction(activeCard.rawId, 'APPROVE');
                      } else if (activeCard.onSecondary) {
                        activeCard.onSecondary();
                      } else {
                        setDocModalCard(activeCard);
                      }
                    }}
                    style={{
                      height: `${DECK_CFG.bottomBar.height}px`,
                      padding: '0 18px',
                      borderRadius: '999px',
                      border: `1px solid ${THEME.emeraldPillBorder}`,
                      background: THEME.emeraldPillBg,
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                      color: THEME.emeraldPillText,
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {signingId === activeCard.rawId ? 'Assinando...' : activeCard.primaryLabel}
                  </motion.button>

                  {/* Pílula Central com Círculo Interno à Esquerda ((map) See on Map) */}
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    onClick={() => {
                      if (activeCard.externalUrl) {
                        window.open(activeCard.externalUrl, '_blank', 'noopener,noreferrer');
                      } else if (activeCard.onSecondary) {
                        activeCard.onSecondary();
                      } else {
                        setDocModalCard(activeCard);
                      }
                    }}
                    style={{
                      flex: 1,
                      height: `${DECK_CFG.bottomBar.height}px`,
                      borderRadius: '999px',
                      border: `1px solid ${THEME.glassBorder}`,
                      background: THEME.glassSurface,
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                      color: '#FFFFFF',
                      padding: '6px 14px 6px 6px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '9px',
                      cursor: 'pointer',
                      overflow: 'hidden'
                    }}
                  >
                    <span
                      style={{
                        width: `${DECK_CFG.bottomBar.innerIconCircle}px`,
                        height: `${DECK_CFG.bottomBar.innerIconCircle}px`,
                        borderRadius: '50%',
                        background: 'rgba(255, 255, 255, 0.11)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      {activeCard.isApprovalCard ? (
                        <FileSignature size={16} />
                      ) : (
                        <Map size={16} />
                      )}
                    </span>
                    <span
                      style={{
                        fontSize: '0.8rem',
                        fontWeight: 500,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                    >
                      {activeCard.secondaryLabel}
                    </span>
                  </motion.button>

                  {/* Botão Circular Direito (Destaque / Próximo Card) */}
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    type="button"
                    aria-label="Destacar e avançar"
                    onClick={() => {
                      setLikedIds((prev) => ({
                        ...prev,
                        [activeCard.id]: !prev[activeCard.id]
                      }));
                      nextCard();
                    }}
                    style={{
                      width: `${DECK_CFG.bottomBar.height}px`,
                      height: `${DECK_CFG.bottomBar.height}px`,
                      borderRadius: '50%',
                      border: `1px solid ${THEME.glassBorder}`,
                      background: THEME.glassSurface,
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                      color: '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0
                    }}
                  >
                    <Heart
                      size={18}
                      fill={likedIds[activeCard.id] ? '#FFD600' : 'none'}
                      color={likedIds[activeCard.id] ? '#FFD600' : '#FFFFFF'}
                    />
                  </motion.button>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* =====================================================================
          SHEET INTERNO: VISUALIZAÇÃO DE DOCUMENTO & ASSINADOR DIGITAL AK
         ===================================================================== */}
      <AnimatePresence>
        {docModalCard && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setDocModalCard(null)}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 140,
              background: 'rgba(2, 6, 24, 0.72)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'flex-end'
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                background: '#FFFFFF',
                color: '#0A1E46',
                borderTopLeftRadius: '28px',
                borderTopRightRadius: '28px',
                padding: '20px 20px 26px',
                maxHeight: '80%',
                overflowY: 'auto'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '12px'
                }}
              >
                <span
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: '#EFF6FF',
                    color: '#0052CC'
                  }}
                >
                  {docModalCard.code || 'GABINETE AK'}
                </span>
                <button
                  type="button"
                  onClick={() => setDocModalCard(null)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    border: 'none',
                    background: '#F1F5F9',
                    color: '#334155',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              <h3 style={{ margin: '0 0 10px', fontSize: '1.05rem', fontWeight: 700 }}>
                {docModalCard.title}
              </h3>

              <div
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '16px',
                  padding: '14px',
                  fontSize: '0.84rem',
                  lineHeight: 1.54,
                  color: '#1E293B',
                  whiteSpace: 'pre-line'
                }}
              >
                {docModalCard.docText || docModalCard.body}
              </div>

              {docModalCard.signatureHash && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    background: '#ECFDF5',
                    border: '1px solid #6EE7B7',
                    fontSize: '0.75rem',
                    color: '#065F46',
                    fontWeight: 700
                  }}
                >
                  Assinado Digitalmente: {docModalCard.signatureHash}
                </div>
              )}

              {docModalCard.isApprovalCard && !docModalCard.isDone && (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  disabled={signingId === docModalCard.rawId}
                  onClick={() => handleApproveAction(docModalCard.rawId, 'APPROVE')}
                  style={{
                    marginTop: '14px',
                    width: '100%',
                    border: 'none',
                    borderRadius: '999px',
                    padding: '13px',
                    background: 'linear-gradient(135deg, #050E36 0%, #0052CC 100%)',
                    color: '#FFFFFF',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {signingId === docModalCard.rawId
                    ? 'Autenticando Assinatura...'
                    : 'Assinar & Aprovar Agora'}
                </motion.button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          MODAL INTERNO: BUSCA RÁPIDA NO IPHONE
         ===================================================================== */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSearchOpen(false)}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 145,
              background: 'rgba(2, 6, 24, 0.78)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              padding: '16px'
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: -14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.96 }}
              transition={{ duration: 0.25, ease: ANIM.easeOutExpo }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                background: '#091A58',
                border: '1px solid rgba(255,255,255,0.22)',
                borderRadius: '24px',
                padding: '15px',
                color: '#FFFFFF',
                boxShadow: '0 24px 48px rgba(0,0,0,0.45)'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '10px'
                }}
              >
                <Search size={17} color="#FFD600" />
                <input
                  autoFocus
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar RA, notícia, ofício, agenda..."
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: '#FFFFFF',
                    fontSize: '0.88rem'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#FFFFFF',
                    cursor: 'pointer',
                    display: 'flex'
                  }}
                >
                  <X size={17} />
                </button>
              </div>

              <div
                className="ak-deputado-no-scrollbar"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '7px',
                  maxHeight: '340px',
                  overflowY: 'auto'
                }}
              >
                {searchResults.map((res, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      if (res.wheelItem) openWheelDestination(res.wheelItem);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '10px 12px',
                      borderRadius: '14px',
                      border: '1px solid rgba(255,255,255,0.12)',
                      background: 'rgba(255,255,255,0.08)',
                      color: '#FFFFFF',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ fontSize: '0.67rem', color: '#FFD600', fontWeight: 700 }}>
                      {res.type}
                    </div>
                    <div style={{ fontSize: '0.82rem', fontWeight: 500, marginTop: '2px' }}>
                      {res.title}
                    </div>
                  </button>
                ))}
                {searchQuery.trim() && searchResults.length === 0 && (
                  <div style={{ fontSize: '0.78rem', color: THEME.textSecondary, padding: '8px 0' }}>
                    Nenhum item encontrado.
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          SHEET INTERNO: PERFIL DO DEPUTADO & GUIA PWA IPHONE
         ===================================================================== */}
      <AnimatePresence>
        {profileOpen && user && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setProfileOpen(false)}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 145,
              background: 'rgba(2, 6, 24, 0.72)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'flex-end'
            }}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                background: 'linear-gradient(155deg, #050E36 0%, #0E2B80 100%)',
                borderTop: '1px solid rgba(255,255,255,0.22)',
                borderTopLeftRadius: '28px',
                borderTopRightRadius: '28px',
                padding: '20px 20px 26px',
                color: '#FFFFFF',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <img
                    src="/assets/ak/ak-avatar.png"
                    alt="André AK"
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '2px solid #FFD600'
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '1rem', fontWeight: 700 }}>
                      {user.name || 'André Kubitschek'}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: THEME.textSecondary }}>
                      {user.email}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileOpen(false)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    border: 'none',
                    background: 'rgba(255,255,255,0.12)',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <X size={16} />
                </button>
              </div>

              <div
                style={{
                  padding: '13px',
                  borderRadius: '18px',
                  background: 'rgba(255,255,255,0.10)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  fontSize: '0.78rem',
                  lineHeight: 1.45
                }}
              >
                <div
                  style={{
                    fontWeight: 700,
                    color: '#FFD600',
                    marginBottom: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Share size={14} /> Instalar no iPhone (PWA)
                </div>
                No Safari, toque em <strong>Compartilhar</strong> e selecione{' '}
                <strong>Adicionar à Tela de Início</strong> para abrir em tela cheia nativa.
              </div>

              <div
                style={{
                  width: '100%',
                  border: '1px solid rgba(255,255,255,0.16)',
                  background: 'rgba(255,255,255,0.08)',
                  color: '#FFFFFF',
                  borderRadius: '18px',
                  padding: '12px 14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 600 }}>
                    {soundMuted || soundVolume === 0 ? (
                      <VolumeX size={15} color="#94A3B8" />
                    ) : soundVolume < 50 ? (
                      <Volume1 size={15} color="#FFD600" />
                    ) : (
                      <Volume2 size={15} color="#FFD600" />
                    )}
                    Som da roda (Tac-Tac)
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      const nextMuted = !soundMuted;
                      setSoundMuted(nextMuted);
                      if (!nextMuted) {
                        const targetVol = soundVolume <= 0 ? 70 : soundVolume;
                        if (soundVolume <= 0) setSoundVolume(70);
                        primeWheelAudio();
                        playWheelPreviewTick(targetVol / 100);
                      }
                    }}
                    style={{
                      border: 'none',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '4px 10px',
                      borderRadius: '999px',
                      cursor: 'pointer',
                      background:
                        soundMuted || soundVolume === 0
                          ? 'rgba(255,255,255,0.12)'
                          : 'rgba(16, 185, 129, 0.25)',
                      color:
                        soundMuted || soundVolume === 0
                          ? 'rgba(255,255,255,0.72)'
                          : '#A7F3D0'
                    }}
                  >
                    {soundMuted || soundVolume === 0 ? 'Silenciado' : `Ativo • ${soundVolume}%`}
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <VolumeX size={13} color="rgba(255,255,255,0.5)" />
                  <input
                    type="range"
                    aria-label="Volume do som da roda"
                    min={0}
                    max={100}
                    step={5}
                    value={soundMuted ? 0 : soundVolume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setSoundVolume(val);
                      if (val > 0 && soundMuted) setSoundMuted(false);
                      if (val === 0 && !soundMuted) setSoundMuted(true);
                      primeWheelAudio();
                      if (val > 0) playWheelPreviewTick(val / 100);
                    }}
                    style={{
                      flex: 1,
                      accentColor: '#FFD600',
                      cursor: 'pointer',
                      height: '4px'
                    }}
                  />
                  <Volume2 size={14} color="#FFD600" />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => {
                    loadAllData();
                    setProfileOpen(false);
                    showToast('Cockpit atualizado!');
                  }}
                  style={{
                    flex: 1,
                    border: '1px solid rgba(255,255,255,0.22)',
                    background: 'rgba(255,255,255,0.12)',
                    color: '#FFFFFF',
                    borderRadius: '999px',
                    padding: '11px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <RefreshCw size={14} /> Sincronizar
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  style={{
                    flex: 1,
                    border: 'none',
                    background: '#FFFFFF',
                    color: '#050E36',
                    borderRadius: '999px',
                    padding: '11px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px'
                  }}
                >
                  <LogOut size={14} /> Sair
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </IphoneTouchViewport>
  );
}
