'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store';
import { LoadingSpinner } from '@/components/ui';

const roleRoutes: Record<string, string> = {
  ceo: '/ceo',
  rop: '/rop',
  admin: '/admin',
  operator: '/operator',
  user: '/user',
};

export default function DashboardRedirect() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuthStore();

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      router.push('/login');
      return;
    }

    if (user?.role) {
      const redirectPath = roleRoutes[user.role] || '/login';
      router.push(redirectPath);
    }
  }, [isAuthenticated, isLoading, user, router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <LoadingSpinner size="lg" />
    </div>
  );
}
