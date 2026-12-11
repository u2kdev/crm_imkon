import './globals.css';
import 'flag-icons/css/flag-icons.min.css';
import type { Metadata } from 'next';
import { ToastProvider } from '@/components/ui/Toast';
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
      <body className="crm-page-bg" style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}>
        <LangProvider>
          <ToastProvider>
            <ErrorBoundary>{children}</ErrorBoundary>
            <Toaster position="top-right" toastOptions={{ duration: 3000 }} />
          </ToastProvider>
        </LangProvider>
      </body>
    </html>
  );
}
