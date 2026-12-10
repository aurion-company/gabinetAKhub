'use client';

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Sparkles, RotateCcw } from 'lucide-react';

/**
 * Mapa 3D Extrudado Interativo do Distrito Federal (35 Regiões Administrativas)
 * Inspirado no mapa poligonal 3D em tons de azul/ciano com pinos dourados,
 * elevação em Framer Motion e brilho neon amarelo suave nas bordas ao passar o mouse.
 */
const DF_3D_REGIONS = [
  // === FAIXA NORTE (Fundo do Painter's Algorithm) ===
  {
    id: 'fercal',
    name: 'Fercal',
    code: 'RA-XXXI',
    zone: 'Norte',
    grad: 'url(#gradSky)',
    d: 'M 362 44 L 516 44 L 522 68 L 486 72 L 478 106 L 456 122 L 424 106 L 378 96 Z',
    pin: { x: 432, y: 74 },
    major: true,
    sortY: 60
  },
  {
    id: 'planaltina',
    name: 'Planaltina',
    code: 'RA-VI',
    zone: 'Norte',
    grad: 'url(#gradBrightBlue)',
    d: 'M 544 52 L 826 52 L 844 82 L 882 108 L 916 112 L 908 144 L 928 192 L 908 242 L 876 286 L 832 294 L 784 282 L 732 292 L 668 292 L 634 218 L 614 198 L 574 196 L 548 160 L 538 112 Z',
    pin: { x: 702, y: 122 },
    major: true,
    sortY: 95
  },
  {
    id: 'arapoanga',
    name: 'Arapoanga',
    shortName: 'Arapoanga',
    code: 'RA-XXXIV',
    zone: 'Norte',
    grad: 'url(#gradCyan)',
    d: 'M 560 162 L 616 168 L 626 202 L 584 214 L 552 194 Z',
    pin: { x: 588, y: 186 },
    major: false,
    sortY: 168
  },
  {
    id: 'brazlandia',
    name: 'Brazlândia',
    code: 'RA-IV',
    zone: 'Oeste',
    grad: 'url(#gradNavy)',
    d: 'M 152 52 L 298 52 L 292 86 L 310 116 L 264 156 L 244 212 L 262 248 L 198 262 L 154 228 L 106 218 L 112 164 L 146 138 Z',
    pin: { x: 196, y: 158 },
    major: true,
    sortY: 110
  },
  {
    id: 'sobradinho-ii',
    name: 'Sobradinho II',
    code: 'RA-XXVI',
    zone: 'Norte',
    grad: 'url(#gradCobalt)',
    d: 'M 308 52 L 358 52 L 378 98 L 434 114 L 466 138 L 488 168 L 448 188 L 368 140 L 298 86 Z',
    pin: { x: 406, y: 128 },
    major: true,
    sortY: 118
  },
  {
    id: 'sobradinho',
    name: 'Sobradinho',
    code: 'RA-V',
    zone: 'Norte',
    grad: 'url(#gradDeepBlue)',
    d: 'M 476 74 L 528 72 L 544 128 L 556 174 L 584 212 L 540 226 L 494 212 L 456 188 L 486 164 L 464 134 Z',
    pin: { x: 514, y: 174 },
    major: true,
    sortY: 150
  },

  // === FAIXA CENTRO-OESTE & PLANO PILOTO ===
  {
    id: 'plano-piloto',
    name: 'Plano Piloto',
    code: 'RA-I',
    zone: 'Central',
    grad: 'url(#gradCyanLight)',
    d: 'M 320 118 L 436 186 L 448 214 L 408 228 L 404 252 L 452 272 L 478 292 L 452 318 L 404 316 L 374 282 L 348 242 L 290 232 L 258 214 L 266 158 Z',
    pin: { x: 332, y: 196 },
    major: true,
    sortY: 195
  },
  {
    id: 'lago-norte',
    name: 'Lago Norte',
    code: 'RA-XVIII',
    zone: 'Norte',
    grad: 'url(#gradSky)',
    d: 'M 442 192 L 502 214 L 522 246 L 486 270 L 458 246 L 424 226 Z',
    pin: { x: 472, y: 230 },
    major: false,
    sortY: 215
  },
  {
    id: 'varjao',
    name: 'Varjão',
    code: 'RA-XXIII',
    zone: 'Norte',
    grad: 'url(#gradElectric)',
    d: 'M 498 206 L 534 212 L 536 234 L 506 238 Z',
    pin: { x: 518, y: 222 },
    major: false,
    sortY: 218
  },
  {
    id: 'itapoa',
    name: 'Itapoã',
    code: 'RA-XXVIII',
    zone: 'Leste',
    grad: 'url(#gradBrightBlue)',
    d: 'M 526 228 L 578 222 L 594 252 L 548 266 L 522 250 Z',
    pin: { x: 556, y: 244 },
    major: false,
    sortY: 238
  },
  {
    id: 'scia-estrutural',
    name: 'SCIA / Estrutural',
    shortName: 'Estrutural',
    code: 'RA-XXV',
    zone: 'Central',
    grad: 'url(#gradNavy)',
    d: 'M 258 216 L 304 228 L 304 254 L 264 252 Z',
    pin: { x: 282, y: 238 },
    major: false,
    sortY: 235
  },
  {
    id: 'sia',
    name: 'SIA',
    code: 'RA-XXIX',
    zone: 'Central',
    grad: 'url(#gradRoyal)',
    d: 'M 304 228 L 352 240 L 352 270 L 314 270 L 302 252 Z',
    pin: { x: 328, y: 252 },
    major: true,
    sortY: 246
  },
  {
    id: 'cruzeiro',
    name: 'Cruzeiro',
    code: 'RA-XI',
    zone: 'Central',
    grad: 'url(#gradSky)',
    d: 'M 352 246 L 382 256 L 380 278 L 352 274 Z',
    pin: { x: 366, y: 264 },
    major: false,
    sortY: 258
  },
  {
    id: 'sudoeste-octogonal',
    name: 'Sudoeste/Octogonal',
    shortName: 'Sudoeste',
    code: 'RA-XXII',
    zone: 'Central',
    grad: 'url(#gradCyan)',
    d: 'M 354 274 L 392 278 L 396 300 L 362 298 Z',
    pin: { x: 376, y: 286 },
    major: false,
    sortY: 278
  },

  // === OESTE: CEILÂNDIA, SOL NASCENTE, TAGUATINGA, VICENTE PIRES, ÁGUAS CLARAS ===
  {
    id: 'ceilandia',
    name: 'Ceilândia',
    code: 'RA-IX',
    zone: 'Oeste',
    grad: 'url(#gradRoyal)',
    d: 'M 122 238 L 138 228 L 154 252 L 216 266 L 236 286 L 234 328 L 178 326 L 146 312 L 106 336 L 78 366 L 62 332 L 68 292 L 108 262 Z',
    pin: { x: 146, y: 282 },
    major: true,
    sortY: 270
  },
  {
    id: 'sol-nascente-por-do-sol',
    name: 'Sol Nascente / Pôr do Sol',
    shortName: 'Sol Nascente',
    code: 'RA-XXXII',
    zone: 'Oeste',
    grad: 'url(#gradDeepBlue)',
    d: 'M 142 308 L 196 316 L 198 342 L 144 338 Z',
    pin: { x: 170, y: 326 },
    major: false,
    sortY: 318
  },
  {
    id: 'vicente-pires',
    name: 'Vicente Pires',
    code: 'RA-XXX',
    zone: 'Oeste',
    grad: 'url(#gradCobalt)',
    d: 'M 234 250 L 278 254 L 284 278 L 240 278 Z',
    pin: { x: 258, y: 266 },
    major: false,
    sortY: 262
  },
  {
    id: 'taguatinga',
    name: 'Taguatinga',
    code: 'RA-III',
    zone: 'Oeste',
    grad: 'url(#gradSky)',
    d: 'M 218 274 L 260 278 L 266 322 L 228 328 L 214 300 Z',
    pin: { x: 238, y: 300 },
    major: true,
    sortY: 292
  },
  {
    id: 'aguas-claras',
    name: 'Águas Claras',
    code: 'RA-XX',
    zone: 'Oeste',
    grad: 'url(#gradElectric)',
    d: 'M 262 278 L 308 280 L 314 314 L 266 316 Z',
    pin: { x: 286, y: 298 },
    major: true,
    sortY: 294
  },
  {
    id: 'arniqueira',
    name: 'Arniqueira',
    code: 'RA-XXXIII',
    zone: 'Oeste',
    grad: 'url(#gradCobalt)',
    d: 'M 272 316 L 318 314 L 322 338 L 282 340 Z',
    pin: { x: 298, y: 328 },
    major: false,
    sortY: 324
  },
  {
    id: 'guara',
    name: 'Guará',
    code: 'RA-X',
    zone: 'Central',
    grad: 'url(#gradBrightBlue)',
    d: 'M 310 272 L 358 276 L 368 312 L 348 332 L 318 324 L 312 296 Z',
    pin: { x: 338, y: 304 },
    major: true,
    sortY: 300
  },
  {
    id: 'nucleo-bandeirante',
    name: 'Núcleo Bandeirante',
    shortName: 'N. Bandeirante',
    code: 'RA-VIII',
    zone: 'Central',
    grad: 'url(#gradNavy)',
    d: 'M 318 326 L 352 332 L 350 356 L 318 352 Z',
    pin: { x: 334, y: 342 },
    major: false,
    sortY: 338
  },
  {
    id: 'candangolandia',
    name: 'Candangolândia',
    code: 'RA-XIX',
    zone: 'Central',
    grad: 'url(#gradSky)',
    d: 'M 352 328 L 382 326 L 384 350 L 352 354 Z',
    pin: { x: 368, y: 340 },
    major: false,
    sortY: 339
  },

  // === LAGO SUL, PARANOÁ, JARDIM BOTÂNICO, SÃO SEBASTIÃO ===
  {
    id: 'lago-sul',
    name: 'Lago Sul',
    code: 'RA-XVI',
    zone: 'Central',
    grad: 'url(#gradCobalt)',
    d: 'M 382 316 L 448 314 L 496 292 L 516 312 L 478 352 L 408 368 L 380 352 Z',
    pin: { x: 432, y: 336 },
    major: true,
    sortY: 332
  },
  {
    id: 'paranoa',
    name: 'Paranoá',
    code: 'RA-VII',
    zone: 'Leste',
    grad: 'url(#gradElectric)',
    d: 'M 548 258 L 620 226 L 664 316 L 776 316 L 836 306 L 882 312 L 896 364 L 946 462 L 672 462 L 696 408 L 666 382 L 634 398 L 578 338 L 526 286 Z',
    pin: { x: 706, y: 378 },
    major: true,
    sortY: 350
  },
  {
    id: 'jardim-botanico',
    name: 'Jardim Botânico',
    code: 'RA-XXVII',
    zone: 'Leste',
    grad: 'url(#gradCyan)',
    d: 'M 508 312 L 538 308 L 580 352 L 512 396 L 536 462 L 434 462 L 420 402 L 408 368 L 478 350 Z',
    pin: { x: 462, y: 392 },
    major: true,
    sortY: 380
  },
  {
    id: 'sao-sebastiao',
    name: 'São Sebastião',
    code: 'RA-XIV',
    zone: 'Leste',
    grad: 'url(#gradCyanLight)',
    d: 'M 514 396 L 582 356 L 632 400 L 662 384 L 688 410 L 662 462 L 540 462 Z',
    pin: { x: 598, y: 422 },
    major: true,
    sortY: 410
  },

  // === FAIXA SUDOESTE & SUL (Frente do Painter's Algorithm) ===
  {
    id: 'samambaia',
    name: 'Samambaia',
    code: 'RA-XII',
    zone: 'Oeste',
    grad: 'url(#gradDeepBlue)',
    d: 'M 80 368 L 146 336 L 234 330 L 264 342 L 258 378 L 194 384 L 96 396 Z',
    pin: { x: 184, y: 362 },
    major: true,
    sortY: 358
  },
  {
    id: 'riacho-fundo',
    name: 'Riacho Fundo',
    code: 'RA-XVII',
    zone: 'Sul',
    grad: 'url(#gradSky)',
    d: 'M 264 342 L 320 342 L 326 376 L 274 378 Z',
    pin: { x: 296, y: 360 },
    major: false,
    sortY: 362
  },
  {
    id: 'riacho-fundo-ii',
    name: 'Riacho Fundo II',
    code: 'RA-XXI',
    zone: 'Sul',
    grad: 'url(#gradRoyal)',
    d: 'M 258 378 L 318 376 L 322 408 L 276 410 Z',
    pin: { x: 290, y: 394 },
    major: false,
    sortY: 390
  },
  {
    id: 'park-way',
    name: 'Park Way',
    code: 'RA-XXIV',
    zone: 'Central',
    grad: 'url(#gradDeepBlue)',
    d: 'M 322 356 L 408 366 L 418 408 L 350 426 L 320 404 Z',
    pin: { x: 364, y: 394 },
    major: true,
    sortY: 388
  },
  {
    id: 'recanto-das-emas',
    name: 'Recanto das Emas',
    code: 'RA-XV',
    zone: 'Sul',
    grad: 'url(#gradCobalt)',
    d: 'M 142 390 L 258 380 L 276 410 L 214 416 L 142 414 Z',
    pin: { x: 210, y: 398 },
    major: false,
    sortY: 396
  },
  {
    id: 'agua-quente',
    name: 'Água Quente',
    code: 'RA-XXXV',
    zone: 'Sul',
    grad: 'url(#gradNavy)',
    d: 'M 86 396 L 144 390 L 144 418 L 88 424 Z',
    pin: { x: 114, y: 408 },
    major: false,
    sortY: 404
  },
  {
    id: 'gama',
    name: 'Gama',
    code: 'RA-II',
    zone: 'Sul',
    grad: 'url(#gradNavy)',
    d: 'M 78 424 L 184 414 L 278 412 L 304 434 L 272 478 L 54 478 L 62 442 Z',
    pin: { x: 184, y: 448 },
    major: true,
    sortY: 445
  },
  {
    id: 'santa-maria',
    name: 'Santa Maria',
    code: 'RA-XIII',
    zone: 'Sul',
    grad: 'url(#gradRoyal)',
    d: 'M 304 426 L 352 426 L 418 408 L 434 462 L 420 478 L 274 478 Z',
    pin: { x: 356, y: 448 },
    major: true,
    sortY: 446
  }
];

export default function DFMapaLudico({
  selectedRA = 'Todas',
  onSelectRA,
  amendments = []
}) {
  const [hoveredId, setHoveredId] = useState(null);

  const statsByRA = useMemo(() => {
    const map = {};
    for (const amd of amendments || []) {
      const key = String(amd.ra || '').trim().toLowerCase();
      if (!key) continue;
      if (!map[key]) map[key] = { count: 0, total: 0 };
      map[key].count += 1;
      map[key].total += Number(amd.amount || 0);
    }
    return map;
  }, [amendments]);

  // Ordena pelo Painter's Algorithm (Norte -> Sul), mas coloca a região selecionada
  // e a região com hover no TOPO absoluto para elevar sobre todas as demais!
  const orderedRegions = useMemo(() => {
    return [...DF_3D_REGIONS].sort((a, b) => {
      const aHovered = hoveredId === a.id ? 2 : 0;
      const bHovered = hoveredId === b.id ? 2 : 0;
      const aSelected = selectedRA.toLowerCase() === a.name.toLowerCase() ? 1 : 0;
      const bSelected = selectedRA.toLowerCase() === b.name.toLowerCase() ? 1 : 0;
      const priorityDiff = (aHovered + aSelected) - (bHovered + bSelected);
      if (priorityDiff !== 0) return priorityDiff;
      return a.sortY - b.sortY;
    });
  }, [hoveredId, selectedRA]);

  const activeRegion = useMemo(() => {
    if (hoveredId) {
      const found = DF_3D_REGIONS.find((r) => r.id === hoveredId);
      if (found) {
        const st = statsByRA[found.name.toLowerCase()] || { count: 0, total: 0 };
        return { ...found, ...st };
      }
    }
    if (selectedRA && selectedRA !== 'Todas') {
      const found = DF_3D_REGIONS.find((r) => r.name.toLowerCase() === selectedRA.toLowerCase());
      if (found) {
        const st = statsByRA[found.name.toLowerCase()] || { count: 0, total: 0 };
        return { ...found, ...st };
      }
    }
    return null;
  }, [hoveredId, selectedRA, statsByRA]);

  return (
    <div className="df3d-card">
      <style jsx global>{`
        .df3d-card {
          background: radial-gradient(circle at 55% 32%, #153678 0%, #0A1D47 58%, #06122E 100%);
          border: 1.5px solid rgba(56, 189, 248, 0.25);
          border-radius: 22px;
          padding: 1rem 1.1rem 0.9rem;
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
          box-shadow: 0 22px 48px -18px rgba(4, 15, 42, 0.55);
          color: #FFFFFF;
          overflow: hidden;
        }
        .df3d-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.5rem;
          flex-wrap: wrap;
          z-index: 4;
        }
        .df3d-hint {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          font-size: 0.8rem;
          font-weight: 700;
          color: #E2E8F0;
        }
        .df3d-reset {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          background: rgba(255, 214, 0, 0.14);
          border: 1px solid rgba(255, 214, 0, 0.55);
          color: #FFE14D;
          border-radius: 999px;
          padding: 0.28rem 0.75rem;
          font-size: 0.74rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.18s ease;
        }
        .df3d-reset:hover {
          background: #FFD600;
          color: #0A224E;
        }
        .df3d-stage {
          position: relative;
          width: 100%;
          border-radius: 16px;
          overflow: hidden;
        }
        .df3d-tooltip {
          position: absolute;
          left: 12px;
          bottom: 10px;
          z-index: 20;
          background: rgba(6, 18, 46, 0.92);
          backdrop-filter: blur(10px);
          color: #FFFFFF;
          border: 1px solid rgba(255, 225, 77, 0.55);
          border-radius: 14px;
          padding: 0.55rem 0.88rem;
          box-shadow: 0 0 18px rgba(255, 214, 0, 0.22), 0 12px 28px rgba(0, 0, 0, 0.45);
          pointer-events: none;
          max-width: 310px;
        }
        .df3d-footer {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          font-size: 0.72rem;
          color: #94A3B8;
          z-index: 4;
        }
        .df3d-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
          align-items: center;
        }
        .df3d-legend-item {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          color: #CBD5E1;
          font-weight: 600;
        }
      `}</style>

      <div className="df3d-top">
        <span className="df3d-hint">
          <MapPin size={15} color="#FFD600" />
          <span>Passe o mouse para elevar a Região • Clique para filtrar emendas</span>
        </span>
        {selectedRA !== 'Todas' && (
          <button type="button" className="df3d-reset" onClick={() => onSelectRA('Todas')}>
            <RotateCcw size={12} /> Ver todo o DF
          </button>
        )}
      </div>

      <div className="df3d-stage">
        <svg viewBox="30 20 940 485" style={{ width: '100%', minHeight: '420px', maxHeight: '590px', height: 'auto', display: 'block', overflow: 'visible' }}>
          <defs>
            {/* Gradientes 3D inspirados na imagem de referência (azul profundo → ciano luminoso) */}
            <linearGradient id="gradNavy" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1B3E88" />
              <stop offset="100%" stopColor="#0E255C" />
            </linearGradient>
            <linearGradient id="gradDeepBlue" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1E52A8" />
              <stop offset="100%" stopColor="#103276" />
            </linearGradient>
            <linearGradient id="gradRoyal" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2667CC" />
              <stop offset="100%" stopColor="#154092" />
            </linearGradient>
            <linearGradient id="gradCobalt" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2B74DE" />
              <stop offset="100%" stopColor="#18479E" />
            </linearGradient>
            <linearGradient id="gradElectric" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4868E8" />
              <stop offset="100%" stopColor="#223BB3" />
            </linearGradient>
            <linearGradient id="gradBrightBlue" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#5BB6F5" />
              <stop offset="55%" stopColor="#2F7ED8" />
              <stop offset="100%" stopColor="#1C58B3" />
            </linearGradient>
            <linearGradient id="gradSky" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#62C8FA" />
              <stop offset="100%" stopColor="#2473CE" />
            </linearGradient>
            <linearGradient id="gradCyan" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6AE0FF" />
              <stop offset="100%" stopColor="#1D81D6" />
            </linearGradient>
            <linearGradient id="gradCyanLight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7CE7FF" />
              <stop offset="50%" stopColor="#359CEB" />
              <stop offset="100%" stopColor="#1D64BE" />
            </linearGradient>

            {/* Sombra ambiente da placa 3D */}
            <filter id="dfBaseShadow" x="-10%" y="-10%" width="120%" height="130%">
              <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#020817" floodOpacity="0.6" />
            </filter>

            {/* Sombra projetada quando a região se eleva no hover */}
            <filter id="dfElevateShadow" x="-20%" y="-20%" width="140%" height="150%">
              <feDropShadow dx="0" dy="20" stdDeviation="11" floodColor="#020617" floodOpacity="0.78" />
            </filter>

            {/* Brilho Neon Amarelo Leve nas bordas da região destacada */}
            <filter id="yellowNeonGlow" x="-25%" y="-25%" width="150%" height="150%">
              <feGaussianBlur stdDeviation="3.4" result="blur1" />
              <feGaussianBlur stdDeviation="7.5" result="blur2" />
              <feMerge>
                <feMergeNode in="blur2" />
                <feMergeNode in="blur1" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>

            {/* Sombra de texto para legibilidade perfeita */}
            <filter id="labelShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="1.5" stdDeviation="1.8" floodColor="#040D24" floodOpacity="0.92" />
            </filter>
          </defs>

          {/* Sombra global suave sob o bloco 3D do Distrito Federal */}
          <ellipse cx="500" cy="488" rx="430" ry="22" fill="#020817" opacity="0.55" />

          {/* Regiões 3D Extrudadas com Motion de Elevação + Borda Neon Amarelo */}
          {orderedRegions.map((reg) => {
            const isSelected = selectedRA.toLowerCase() === reg.name.toLowerCase();
            const isHovered = hoveredId === reg.id;
            const isActive = isHovered || isSelected;
            const someoneHovered = Boolean(hoveredId);
            const isDimmed = someoneHovered && !isHovered && !isSelected;
            const displayLabel = isActive ? reg.name : reg.shortName || reg.name;
            const pinScale = isActive ? 1.05 : reg.major ? 1 : 0.72;
            const restFontSize = reg.major ? 15.3 : 10.6;
            const activeFontSize = reg.major ? 16.8 : 15;

            return (
              <motion.g
                key={reg.id}
                onMouseEnter={() => setHoveredId(reg.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === reg.id ? null : prev))}
                onClick={() => onSelectRA(isSelected ? 'Todas' : reg.name)}
                style={{ cursor: 'pointer', transformBox: 'fill-box', transformOrigin: 'center' }}
                initial={false}
                animate={{
                  y: isHovered ? -18 : isSelected ? -11 : 0,
                  scale: isHovered ? 0.97 : isSelected ? 0.94 : 0.865,
                  opacity: isDimmed ? 0.68 : 1
                }}
                transition={{
                  type: 'spring',
                  stiffness: 340,
                  damping: 24,
                  mass: 0.7
                }}
                filter={isActive ? 'url(#dfElevateShadow)' : 'url(#dfBaseShadow)'}
              >
                {/* Parede Lateral 3D (Extrusão em Azul Marinho Profundo) */}
                <path
                  d={reg.d}
                  transform="translate(0, 14)"
                  fill={isActive ? '#0C2559' : '#07173B'}
                  stroke={isActive ? 'rgba(255, 225, 77, 0.45)' : '#040E26'}
                  strokeWidth="1.2"
                />
                {/* Camada intermediária da extrusão para suavizar a profundidade 3D */}
                <path
                  d={reg.d}
                  transform="translate(0, 7)"
                  fill={isActive ? '#12347A' : '#0B204F'}
                />

                {/* Face Superior Poligonal da RA */}
                <path
                  d={reg.d}
                  fill={reg.grad}
                  stroke={isActive ? '#FFE14D' : 'rgba(125, 211, 252, 0.55)'}
                  strokeWidth={isActive ? 2.4 : 1.15}
                  strokeLinejoin="round"
                />

                {/* Borda Neon Amarelo Leve (ativa no hover ou seleção) */}
                {isActive && (
                  <motion.path
                    d={reg.d}
                    fill="none"
                    stroke="#FFE14D"
                    strokeWidth={isHovered ? 3 : 2.5}
                    strokeLinejoin="round"
                    filter="url(#yellowNeonGlow)"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: isHovered ? 0.95 : 0.8 }}
                    transition={{ duration: 0.18 }}
                    style={{ pointerEvents: 'none' }}
                  />
                )}

                {/* Pino Dourado em TODAS as 35 regiões */}
                <g
                  transform={`translate(${reg.pin.x}, ${reg.pin.y}) scale(${pinScale})`}
                  style={{ pointerEvents: 'none' }}
                >
                  {isActive && (
                    <motion.circle
                      cx="0"
                      cy="-6"
                      r="11"
                      fill="#FFD600"
                      opacity="0.32"
                      animate={{ r: [9, 17, 9], opacity: [0.42, 0.08, 0.42] }}
                      transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  )}
                  <path
                    d="M 0 0 C -5 -6, -8 -10, -8 -14 A 8 8 0 1 1 8 -14 C 8 -10, 5 -6, 0 0 Z"
                    fill={isActive ? '#FFE55C' : '#F6C945'}
                    stroke="#0A1D47"
                    strokeWidth="1.2"
                  />
                  <circle cx="0" cy="-14" r="3" fill="#0A1D47" />
                </g>

                {/* Nome visível em TODAS as 35 regiões (com nome completo + pílula neon no hover/seleção) */}
                <g style={{ pointerEvents: 'none' }}>
                  {isActive && (
                    <rect
                      x={reg.pin.x - Math.max(displayLabel.length * 5.6, 52)}
                      y={reg.pin.y + 4}
                      width={Math.max(displayLabel.length * 11.2, 104)}
                      height="29"
                      rx="14.5"
                      fill="rgba(6, 18, 46, 0.94)"
                      stroke="rgba(255, 225, 77, 0.9)"
                      strokeWidth="1.4"
                    />
                  )}
                  <text
                    x={reg.pin.x}
                    y={reg.pin.y + (isActive ? 24 : reg.major ? 20 : 14)}
                    textAnchor="middle"
                    fontSize={isActive ? activeFontSize : restFontSize}
                    fontWeight={isActive ? '800' : '700'}
                    fill={isActive ? '#FFE55C' : '#FFFFFF'}
                    filter="url(#labelShadow)"
                    style={{ userSelect: 'none', fontFamily: 'var(--font-jakarta), Inter, sans-serif' }}
                  >
                    {displayLabel}
                  </text>
                </g>
              </motion.g>
            );
          })}
        </svg>

        {/* Card Flutuante com detalhes da RA elevada/selecionada */}
        <AnimatePresence>
          {activeRegion && (
            <motion.div
              key={activeRegion.id}
              className="df3d-tooltip"
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ duration: 0.16 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                <Sparkles size={13} color="#FFE14D" />
                <span style={{ fontWeight: 800, fontSize: '0.86rem', color: '#FFE55C' }}>
                  {activeRegion.name}
                </span>
                <span style={{ fontSize: '0.68rem', background: 'rgba(255,255,255,0.14)', padding: '1px 7px', borderRadius: 999 }}>
                  {activeRegion.code}
                </span>
              </div>
              <div style={{ fontSize: '0.74rem', color: '#CBD5E1' }}>
                Região {activeRegion.zone} •{' '}
                {activeRegion.count > 0 ? (
                  <strong style={{ color: '#4ADE80' }}>
                    {activeRegion.count} emenda(s) •{' '}
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(
                      activeRegion.total
                    )}
                  </strong>
                ) : (
                  <span>Clique na região para filtrar emendas</span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="df3d-footer">
        <div className="df3d-legend">
          <span className="df3d-legend-item">
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#FFE14D', boxShadow: '0 0 8px #FFD600', display: 'inline-block' }} />
            Região destacada (clique para filtrar)
          </span>
          <span className="df3d-legend-item">
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#38BDF8', display: 'inline-block' }} />
            35 RAs mapeadas em 3D
          </span>
        </div>
        <span>Fonte: Portal da Transparência DF / SIGGO / SIAFI</span>
      </div>
    </div>
  );
}
