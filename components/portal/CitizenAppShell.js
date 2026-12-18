'use client';

import { useState } from 'react';
import PortalHeader from './PortalHeader';
import HeroBanner3D from './HeroBanner3D';
import GeminiSearchBoxAK from './GeminiSearchBoxAK';
import InstagramGallery from './InstagramGallery';
import MorningNewsFeedAK from './MorningNewsFeedAK';
import PortalFooter from './PortalFooter';
import NewDemandModal from './modals/NewDemandModal';
import TrackProtocolModal from './modals/TrackProtocolModal';

export default function CitizenAppShell() {
  const [isNewDemandOpen, setIsNewDemandOpen] = useState(false);
  const [isTrackOpen, setIsTrackOpen] = useState(false);

  return (
    <div className="ak-portal-root">
      <style jsx global>{`
        body {
          background-color: #F8FAFC !important;
          background-image: none !important;
          color: #334155 !important;
          font-family: var(--font-inter), 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
        }
        .ak-portal-root {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background-color: #F8FAFC;
          color: #334155;
        }
        .ak-portal-main {
          flex: 1;
          width: 100%;
        }
      `}</style>

      {/* Menu Suspenso Estilo Apple (Glassmorphism) */}
      <PortalHeader
        onOpenNewDemand={() => setIsNewDemandOpen(true)}
        onOpenTrackProtocol={() => setIsTrackOpen(true)}
      />

      {/* Home Minimalista em 3 Blocos */}
      <main className="ak-portal-main">
        {/* Bloco 1: Hero Banner Minimalista 3D no Scroll */}
        <HeroBanner3D />

        {/* Bloco 2: Barra de Pesquisa e Fala de IA (Estilo Google Gemini + 9 Sugestões) */}
        <GeminiSearchBoxAK />

        {/* Bloco 3: Galeria Slide Coverflow do Instagram (@andrekubitschek) */}
        <InstagramGallery />

        {/* Bloco 4: Notícias Matinais sobre André Kubitschek no DF */}
        <MorningNewsFeedAK />
      </main>

      <PortalFooter />

      {/* Modais Rápidos com Conformidade LGPD */}
      <NewDemandModal
        isOpen={isNewDemandOpen}
        onClose={() => setIsNewDemandOpen(false)}
      />
      <TrackProtocolModal
        isOpen={isTrackOpen}
        onClose={() => setIsTrackOpen(false)}
      />
    </div>
  );
}
