'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore, useThemeStore } from '@/store';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { FloatingChat } from './FloatingChat';
import { FloatingDialer } from './FloatingDialer';
import { DraggablePhoneWidget } from './DraggablePhoneWidget';
import { PhoneProvider } from '@/contexts/PhoneContext';
import { PageLoader } from '@/components/ui';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

/** Inner layout that has access to PhoneContext */
function DashboardInner({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  const role = user?.role;
  const showPhone = role !== 'user' && role !== 'ceo';

  return (
    <>
      <div className="min-h-screen crm-page-bg">
        <Sidebar />
        <div className="lg:pl-[72px]">
          <Header />
          <main className="p-3 sm:p-4 lg:p-6 xl:p-7">
            <div className="max-w-[1600px] mx-auto">{children}</div>
          </main>
        </div>
        <FloatingChat />
        {showPhone && (
          <>
            <FloatingDialer />
            <DraggablePhoneWidget />
          </>
        )}
      </div>
    </>
  );
}

const DashboardLayout = ({ children }: DashboardLayoutProps) => {
  const { isAuthenticated, isLoading, checkAuth } = useAuthStore();
  const { theme } = useThemeStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    document.documentElement.classList.remove('light', 'dark');
    document.documentElement.classList.add(theme);
  }, [theme]);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return <PageLoader />;
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <PhoneProvider>
      <DashboardInner>{children}</DashboardInner>
    </PhoneProvider>
  );
};

export { DashboardLayout };
