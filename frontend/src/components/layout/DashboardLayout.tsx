'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore, useThemeStore, useSidebarStore } from '@/store';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { MobileShell } from './MobileShell';
import { IOSCallLayer } from './IOSCallLayer';
import { FloatingChat } from './FloatingChat';
import { FloatingDialer } from './FloatingDialer';
import { DraggablePhoneWidget } from './DraggablePhoneWidget';
import { PhoneProvider } from '@/contexts/PhoneContext';
import { PageLoader } from '@/components/ui';
import { applyThemeToDocument } from '@/lib/theme';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

/** Detect the mobile breakpoint used by the iOS shell (max-width: 767px). */
function useIsMobile(): boolean | null {
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isMobile;
}

/** Inner layout that has access to PhoneContext */
function DashboardInner({ children }: { children: React.ReactNode }) {
  const { user } = useAuthStore();
  const { isCollapsed } = useSidebarStore();
  const isMobile = useIsMobile();
  const role = user?.role;
  const showPhone = role !== 'user' && role !== 'ceo';

  if (isMobile === null) {
    return <PageLoader />;
  }

  if (isMobile) {
    return (
      <>
        <MobileShell>{children}</MobileShell>
        {showPhone && <IOSCallLayer />}
      </>
    );
  }

  return (
    <div className="min-h-screen page-bg">
      <Sidebar />
      <div
        className={`min-h-screen transition-[padding-left] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${
          isCollapsed ? 'lg:pl-0' : 'lg:pl-[252px]'
        }`}
      >
        <Header />
        <main className="p-3 sm:p-4 lg:p-5 xl:p-6">
          <div className="mx-auto max-w-[1640px]">{children}</div>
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
    applyThemeToDocument(theme);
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
