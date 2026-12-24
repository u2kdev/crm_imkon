'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Button, LoadingSpinner } from '@/components/ui';
import { operatorApi } from '@/lib/api';
import { Bell, Calendar, RefreshCw, Check, CheckCheck } from 'lucide-react';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

export default function OperatorNotificationsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await operatorApi.getNotifications();
      setNotifications(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error loading notifications:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const markAsRead = async (id: string) => {
    try {
      await operatorApi.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
    } catch (err) {
      console.error('Error marking as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await operatorApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Parallel individual fallback
      const unread = notifications.filter((n) => !n.isRead);
      await Promise.all(unread.map((n) => markAsRead(n.id)));
    }
  };

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications],
  );

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            Bildirishnomalar
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {unreadCount > 0
              ? `${unreadCount} ta yangi xabar`
              : "Barcha xabarlar o'qilgan"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={markAllAsRead}>
              <CheckCheck className="h-4 w-4 mr-1.5" />
              Barchasini o&apos;qish
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={fetchData}
            aria-label="Yangilash"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        <div className="divide-y divide-[var(--border-primary)]">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className={`px-5 py-4 transition-colors ${!notif.isRead ? 'bg-[var(--accent-muted)]' : ''}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${!notif.isRead ? 'bg-[var(--accent-muted)]' : 'bg-[var(--bg-surface)]'}`}
                  >
                    <Bell
                      className={`h-4 w-4 ${!notif.isRead ? 'text-[var(--accent-primary)]' : 'text-[var(--text-dim)]'}`}
                    />
                  </div>
                  <div>
                    <p
                      className={`text-sm ${!notif.isRead ? 'font-semibold' : 'font-normal'} text-[var(--text-primary)]`}
                    >
                      {notif.title}
                    </p>
                    {notif.message && (
                      <p className="text-sm text-[var(--text-muted)] mt-1">
                        {notif.message}
                      </p>
                    )}
                    <span className="text-xs text-[var(--text-dim)] flex items-center gap-1 mt-2">
                      <Calendar className="h-3 w-3" />
                      {new Date(notif.createdAt).toLocaleString('uz-UZ')}
                    </span>
                  </div>
                </div>
                {!notif.isRead && (
                  <button
                    title="O'qilgan deb belgilash"
                    onClick={() => markAsRead(notif.id)}
                    className="p-1.5 rounded-lg text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] transition-colors flex-shrink-0"
                    aria-label="O'qilgan deb belgilash"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}

          {notifications.length === 0 && (
            <div className="py-16 text-center">
              <Bell className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3" />
              <p className="text-[var(--text-muted)]">
                Bildirishnomalar yo&apos;q
              </p>
              <p className="text-xs text-[var(--text-dim)] mt-1">
                Yangi xabarlar bu yerda ko&apos;rinadi
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
