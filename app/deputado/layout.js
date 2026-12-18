import { Roboto } from 'next/font/google';
import uiSpec from '@/components/deputado-pwa/iphone-ui-spec.json';

const roboto = Roboto({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700', '900'],
  variable: '--font-roboto',
  display: 'swap',
});

export const metadata = {
  title: 'André AK | Cockpit Executivo',
  description: 'Acesso executivo minimalista do Deputado Distrital André Kubitschek (CLDF).',
  manifest: '/manifest-deputado.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'André AK',
  },
  icons: {
    icon: '/assets/ak/ak-avatar.png',
    apple: '/assets/ak/ak-avatar.png',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#040B2B',
};

export default function DeputadoLayout({ children }) {
  return (
    <div
      className={`${roboto.variable} ak-deputado-pwa-root`}
      style={{
        fontFamily: 'var(--font-roboto), Roboto, -apple-system, BlinkMacSystemFont, sans-serif',
        minHeight: '100dvh',
        background: uiSpec.theme.studioBackdrop,
        color: uiSpec.theme.textPrimary,
      }}
    >
      {children}
    </div>
  );
}
