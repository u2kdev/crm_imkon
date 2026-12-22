import './globals.css';
import 'flag-icons/css/flag-icons.min.css';
import type { Metadata } from 'next';
import Script from 'next/script';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmProvider';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { Toaster } from 'react-hot-toast';
import { LangProvider } from '@/contexts/LangContext';

export const metadata: Metadata = {
  title: 'IMKON System',
  description: 'IMKON - xorijga ishga chiqishni boshqarish tizimi',
  icons: {
    icon: [
      { url: '/logo.svg', type: 'image/svg+xml' },
      { url: '/logo.png', type: 'image/png' },
    ],
    shortcut: '/logo.svg',
    apple: '/logo.png',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="uz" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="dark light" />
        <meta name="theme-color" content="#060a0f" />
        {/* Stage 6.4: apply the persisted theme before first paint (no flash). */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var s=localStorage.getItem('theme-storage');var t=s?JSON.parse(s).state.theme:'dark';var r=document.documentElement;r.classList.remove('light','dark');r.classList.add(t==='light'?'light':'dark');r.style.colorScheme=t==='light'?'light':'dark';var m=document.querySelector('meta[name=\"theme-color\"]');if(m)m.setAttribute('content',t==='light'?'#eef3f8':'#060a0f');}catch(e){document.documentElement.classList.add('dark');}})();",
          }}
        />
        <Script
          src="https://telegram.org/js/telegram-web-app.js"
          strategy="beforeInteractive"
        />
      </head>
      <body
        className="page-bg"
        style={{
          fontFamily:
            "'Inter Tight', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        <LangProvider>
          <ToastProvider>
            <ConfirmProvider>
              <ErrorBoundary>{children}</ErrorBoundary>
            </ConfirmProvider>
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 3000,
                ariaProps: { role: 'status', 'aria-live': 'polite' },
              }}
            />
          </ToastProvider>
        </LangProvider>
      </body>
    </html>
  );
}
