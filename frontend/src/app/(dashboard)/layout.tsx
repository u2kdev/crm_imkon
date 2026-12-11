'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/store';
import { DashboardLayout } from '@/components/layout';
import { LoadingSpinner } from '@/components/ui';

// Role-based route mapping (TZ v2.0 asosida)
const roleRoutes: Record<string, string> = {
  ceo: '/ceo',
  rop: '/rop',
  admin: '/admin',
  operator: '/operator',
  user: '/user',
};

// role → path map
const roleAllowedPaths: Record<string, string[]> = {
  ceo: ['/ceo'],
  rop: ['/rop'],
  admin: ['/admin'],
  operator: ['/operator'],
  user: ['/user'],
};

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

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      if (pathname.startsWith('/user')) {
        router.push('/user-login');
      } else {
        router.push('/login');
      }
      return;
    }

    if (user?.role) {
      const allowedPaths = roleAllowedPaths[user.role] || [];
      const isAllowed = allowedPaths.some((path) => pathname.startsWith(path));

      // Redirect to role-specific dashboard if on wrong path
      if (!isAllowed && pathname !== '/') {
        const correctPath = roleRoutes[user.role];
        if (correctPath) {
          router.push(correctPath);
        }
      }

      // Redirect from root to role dashboard
      if (pathname === '/') {
        const correctPath = roleRoutes[user.role];
        if (correctPath) {
          router.push(correctPath);
        }
      }
    }
  }, [isAuthenticated, isLoading, user, pathname, router]);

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

  return <DashboardLayout>{children}</DashboardLayout>;
}
