'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store';
import { getRoleHomePath } from '@/lib/role-routes';

/**
 * The only redirect for the root route ("/").
 * Authenticated users go straight to their role dashboard, guests to /login.
 */
export default function Home() {
  const router = useRouter();
  const { isAuthenticated, isLoading, user, checkAuth } = useAuthStore();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (isLoading) return;
    const target =
      isAuthenticated && user?.role ? getRoleHomePath(user.role, '/login') : '/login';
    router.replace(target);
  }, [isLoading, isAuthenticated, user, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-brand border-t-transparent rounded-full animate-spin" />
        <p className="text-text-muted">Yuklanmoqda...</p>
      </div>
    </div>
  );
}
