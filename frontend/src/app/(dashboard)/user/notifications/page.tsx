'use client';

import { useEffect, useState, useCallback } from 'react';
import { LoadingSpinner } from '@/components/ui';
import { userApi } from '@/lib/api';
import {
  Bell,
  Check,
  CheckCheck,
  RefreshCw,
  AlertCircle,
  FileText,
  CheckCircle2,
  Info,
  MessageSquare,
  XCircle,
} from 'lucide-react';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

const typeIcon: Record<string, React.ElementType> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertCircle,
  error: XCircle,
  document: FileText,
  message: MessageSquare,
};

const getRelativeTime = (dateStr: string) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Hozirgina';
  if (minutes < 60) return `${minutes} daqiqa oldin`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} kun oldin`;
  return new Date(dateStr).toLocaleDateString('uz-UZ', {
    day: 'numeric',
    month: 'short',
  });
};

export default function UserNotificationsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');

  const fetchNotifications = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await userApi.getNotifications();
      const data = Array.isArray(res.data) ? res.data : [];
      setNotifications(data);
    } catch (err) {
      console.error('Error loading notifications:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAsRead = async (id: string) => {
    try {
      await userApi.markNotificationRead(id).catch(() => {});
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
    } catch {}
  };

  const handleMarkAllAsRead = async () => {
    try {
      await userApi.markAllNotificationsRead().catch(() => {});
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filter === 'unread') return !n.isRead;
    if (filter === 'read') return n.isRead;
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-3 max-w-4xl mx-auto">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.04] to-[var(--accent-primary)]/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.03] to-[var(--accent-primary)]/[0.01]" />

        <div className="relative px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--accent-primary)]/40 flex-shrink-0">
                <Bell className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-base sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none truncate">
                    Bildirishnomalar
                  </h1>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 text-xs font-medium bg-[var(--error-soft)] text-[var(--econ-negative)] rounded-full">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  {unreadCount > 0
                    ? `${unreadCount} ta o'qilmagan`
                    : "Barcha xabarlar o'qilgan"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg border border-[var(--border-primary)] text-[10px] sm:text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <CheckCheck className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden sm:inline">
                    Barchasini o&apos;qish
                  </span>
                  <span className="sm:hidden">Barchasi</span>
                </button>
              )}
              <button
                onClick={fetchNotifications}
                className="p-2 rounded-lg border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                aria-label="Yangilash"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="flex gap-0.5 sm:gap-1 bg-[var(--bg-card)] rounded-lg p-0.5 border border-[var(--border-primary)] w-full sm:w-fit overflow-x-auto scrollbar-hide">
        {[
          {
            key: 'all' as const,
            label: 'Barchasi',
            count: notifications.length,
          },
          { key: 'unread' as const, label: "O'qilmagan", count: unreadCount },
          {
            key: 'read' as const,
            label: "O'qilgan",
            count: notifications.length - unreadCount,
          },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`flex-1 sm:flex-initial px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center justify-center gap-1 sm:gap-1.5 flex-shrink-0 whitespace-nowrap ${
              filter === f.key
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {f.label}
            <span className="text-[10px] text-[var(--text-dim)]">
              {f.count}
            </span>
          </button>
        ))}
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        {filteredNotifications.length === 0 ? (
          <div className="p-8 sm:p-12 text-center">
            <Bell className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-3" />
            <p className="text-sm font-medium text-[var(--text-primary)]">
              {filter === 'unread'
                ? "O'qilmagan xabarlar yo'q"
                : 'Bildirishnomalar topilmadi'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-primary)]">
            {filteredNotifications.map((notification) => {
              const Icon = typeIcon[notification.type] || Info;
              return (
                <div
                  key={notification.id}
                  className={`px-3 py-3 sm:px-5 sm:py-4 transition-colors hover:bg-[var(--bg-surface)] ${!notification.isRead ? 'bg-[var(--bg-surface)]' : ''}`}
                >
                  <div className="flex items-start gap-2.5 sm:gap-3">
                    <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[var(--bg-card)] flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[var(--text-muted)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 sm:gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-1.5 sm:gap-2">
                            <h4
                              className={`text-[13px] sm:text-sm font-medium truncate ${!notification.isRead ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                            >
                              {notification.title}
                            </h4>
                            {!notification.isRead && (
                              <div className="w-1.5 h-1.5 rounded-full bg-[var(--accent-muted)] flex-shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                            {notification.message}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-[10px] text-[var(--text-dim)]">
                            {getRelativeTime(notification.createdAt)}
                          </span>
                          {!notification.isRead && (
                            <button
                              onClick={() => handleMarkAsRead(notification.id)}
                              className="p-1 rounded text-[var(--text-dim)] hover:text-[var(--text-primary)] transition-colors"
                              title="O'qilgan deb belgilash"
                              aria-label="O'qilgan deb belgilash"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
