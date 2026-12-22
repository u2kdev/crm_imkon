'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store';
import { DashboardLayout } from '@/components/layout';
import { LoadingSpinner } from '@/components/ui';
import { SocketProvider } from '@/contexts/SocketContext';
import { getRoleHomePath, isPathAllowedForRole } from '@/lib/role-routes';

export default function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAuthenticated, isLoading, checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const allowed = isPathAllowedForRole(user?.role, pathname);

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      router.replace(pathname.startsWith('/user') ? '/user-login' : '/login');
      return;
    }

    if (user?.role && !allowed) {
      router.replace(getRoleHomePath(user.role));
    }
  }, [isAuthenticated, isLoading, user, pathname, allowed, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  // Never flash a page that belongs to another role while redirecting.
  if (user?.role && !allowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <SocketProvider>
      <DashboardLayout>{children}</DashboardLayout>
    </SocketProvider>
  );
}
