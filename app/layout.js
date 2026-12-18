import './globals.css';
import StyledJsxRegistry from './registry';

export const metadata = {
  title: 'André Kubitschek | Portal do Cidadão & Mandato Vivo — DF',
  description: 'Portal público minimalista de transparência, inteligência artificial, emendas parlamentares, projetos na CLDF e participação cidadã no Distrito Federal.',
  icons: {
    icon: '/logo/icon.svg',
    shortcut: '/logo/icon.svg',
    apple: '/logo/icon.svg',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" data-theme="light" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/logo/icon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght@6..144,1..1000&display=swap"
          rel="stylesheet"
        />
        {/* Script síncrono anti-flash de tema (Light / Dark / Alto Contraste) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('ak_theme_mode');
                  if (saved === 'light' || saved === 'dark' || saved === 'high-contrast') {
                    document.documentElement.setAttribute('data-theme', saved);
                  } else {
                    document.documentElement.setAttribute('data-theme', 'light');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
        {/* CSS Crítico Síncrono no Head: Impede estritamente FOUC de logos e SVGs gigantes no carregamento/F5 */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              img[src*="/logo/icon.svg"],
              img[src*="icon.svg"],
              .brand-icon-img {
                width: 32px !important;
                height: 32px !important;
                max-width: 32px !important;
                max-height: 32px !important;
                object-fit: cover !important;
                display: block !important;
              }
              .brand-icon-box {
                width: 32px !important;
                height: 32px !important;
                min-width: 32px !important;
                min-height: 32px !important;
                max-width: 32px !important;
                max-height: 32px !important;
                border-radius: 8px !important;
                overflow: hidden !important;
                display: flex !important;
                align-items: center !important;
                justify-content: center !important;
                flex-shrink: 0 !important;
              }
              img[src*="/logo/horizontal.svg"],
              img[src*="horizontal.svg"],
              .logo-svg {
                height: 40px !important;
                max-height: 44px !important;
                width: auto !important;
                max-width: 190px !important;
                object-fit: contain !important;
                display: block !important;
              }
              .sidebar.collapsed .logo-svg {
                height: 32px !important;
                max-height: 32px !important;
                max-width: 32px !important;
              }
            `,
          }}
        />
      </head>
      <body>
        <StyledJsxRegistry>{children}</StyledJsxRegistry>
      </body>
    </html>
  );
}
