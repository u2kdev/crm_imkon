'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store';
import { useRequireAuth } from '@/lib/useRequireAuth';

export default function NotificationsRedirect() {
  useRequireAuth();
  const router = useRouter();
  const { user } = useAuthStore();

  useEffect(() => {
    if (user?.role === 'ceo') {
      router.replace('/ceo/notifications');
    } else if (user?.role === 'admin') {
      router.replace('/admin/notifications');
    } else if (user?.role === 'rop') {
      router.replace('/rop/notifications');
    } else if (user?.role === 'operator') {
      router.replace('/operator/notifications');
    } else {
      router.replace('/user/notifications');
    }
  }, [user, router]);

  return null;
}
