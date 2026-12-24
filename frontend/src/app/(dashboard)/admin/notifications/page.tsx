'use client';

import { useEffect, useState, useCallback } from 'react';
import { adminApi } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmProvider';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  FileText,
  User,
  AlertCircle,
  DollarSign,
  Shield,
  Clock,
  BellOff,
  Loader2,
  Info,
  MessageCircle,
} from 'lucide-react';

// TYPES

interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: string; // notification, warning, success, error
  category: string; // lead, user, system, document
  entityId?: string;
  isRead: boolean;
  readAt?: string;
  metadata?: Record<string, any>;
  createdAt: string;
}

// CATEGORY CONFIG

const categoryConfig: Record<
  string,
  { icon: React.ElementType; color: string; bg: string; label?: string }
> = {
  lead: {
    icon: FileText,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  user: {
    icon: User,
    color: 'text-[var(--econ-positive)]',
    bg: 'bg-[var(--success-soft)]',
  },
  system: {
    icon: Shield,
    color: 'text-[var(--warning)]',
    bg: 'bg-[var(--warning-soft)]',
  },
  document: {
    icon: FileText,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  payment: {
    icon: DollarSign,
    color: 'text-[var(--econ-positive)]',
    bg: 'bg-[var(--success-soft)]',
  },
  message: {
    icon: MessageCircle,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
    label: 'CEO xabari',
  },
};

const defaultCategoryConfig = {
  icon: Info,
  color: 'text-[var(--text-muted)]',
  bg: 'bg-[var(--bg-hover)]',
};

const typeIndicator: Record<string, string> = {
  warning: 'bg-[var(--warning-soft)]',
  error: 'bg-[var(--error-soft)]',
  success: 'bg-[var(--success-soft)]',
  notification: 'bg-[var(--accent-muted)]',
  ceo_message: 'bg-[var(--accent-muted)]',
};

// TIME AGO HELPER

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffMin < 1) return 'Hozirgina';
  if (diffMin < 60) return `${diffMin} daqiqa oldin`;
  if (diffHour < 24) return `${diffHour} soat oldin`;
  if (diffDay < 7) return `${diffDay} kun oldin`;
  return formatDate(dateStr);
}

// MAIN PAGE

export default function AdminNotificationsPage() {
  const { success, error: toastError } = useToast();
  const confirm = useConfirm();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await adminApi.getNotifications();
      setNotifications(res.data || []);
    } catch {
      toastError('Bildirishnomalarni yuklashda xatolik');
    } finally {
      setIsLoading(false);
    }
  }, [toastError]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filteredNotifications =
    filter === 'unread'
      ? notifications.filter((n) => !n.isRead)
      : notifications;
  const markAsRead = async (id: string) => {
    setActionLoading(id);
    try {
      await adminApi.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) =>
          n.id === id
            ? { ...n, isRead: true, readAt: new Date().toISOString() }
            : n,
        ),
      );
    } catch {
      toastError('Belgilashda xatolik');
    } finally {
      setActionLoading(null);
    }
  };

  const markAllAsRead = async () => {
    setActionLoading('all');
    try {
      await adminApi.markAllNotificationsRead();
      setNotifications((prev) =>
        prev.map((n) => ({
          ...n,
          isRead: true,
          readAt: new Date().toISOString(),
        })),
      );
      success("Barcha bildirishnomalar o'qilgan deb belgilandi");
    } catch {
      toastError('Belgilashda xatolik');
    } finally {
      setActionLoading(null);
    }
  };

  const deleteNotification = async (id: string) => {
    setActionLoading(id);
    try {
      await adminApi.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      success("Bildirishnoma o'chirildi");
    } catch {
      toastError("O'chirishda xatolik");
    } finally {
      setActionLoading(null);
    }
  };

  const deleteAll = async () => {
    const ok = await confirm({
      title: "Barcha bildirishnomalarni o'chirish",
      message: "Barcha bildirishnomalarni o'chirishni tasdiqlaysizmi?",
      confirmText: "O'chirish",
    });
    if (!ok) return;
    setActionLoading('delete-all');
    try {
      await adminApi.deleteAllNotifications();
      setNotifications([]);
      success("Barcha bildirishnomalar o'chirildi");
    } catch {
      toastError("O'chirishda xatolik");
    } finally {
      setActionLoading(null);
    }
  };

  // RENDER

  return (
    <div className="space-y-5">
      <Breadcrumb
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Bildirishnomalar' },
        ]}
      />
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Bell className="h-5 w-5 text-[var(--accent)]" />
            Bildirishnomalar
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {unreadCount > 0
              ? `${unreadCount} ta o'qilmagan xabar`
              : "Barcha xabarlar o'qilgan"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={markAllAsRead}
            disabled={unreadCount === 0 || actionLoading === 'all'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--accent)]/10 text-[var(--accent)] hover:bg-[var(--accent)]/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {actionLoading === 'all' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" />
            )}
            Barchasini o&apos;qish
          </button>
          <button
            onClick={deleteAll}
            disabled={
              notifications.length === 0 || actionLoading === 'delete-all'
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--error-soft)] text-[var(--econ-negative)] hover:bg-[var(--error-soft)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {actionLoading === 'delete-all' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            Tozalash
          </button>
        </div>
      </div>
      <div className="flex gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)]/40 w-fit">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            filter === 'all'
              ? 'bg-[var(--accent)] text-white shadow-sm'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          Barchasi ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors ${
            filter === 'unread'
              ? 'bg-[var(--accent)] text-white shadow-sm'
              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
          }`}
        >
          O&apos;qilmagan ({unreadCount})
        </button>
      </div>
      <div className="crm-card rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="divide-y divide-[var(--border-primary)]/50">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex items-start gap-3.5 p-4 animate-pulse"
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-surface)] flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-48 bg-[var(--bg-surface)] rounded" />
                  <div className="h-3 w-full max-w-md bg-[var(--bg-surface)] rounded" />
                  <div className="h-3 w-24 bg-[var(--bg-surface)] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="w-16 h-16 rounded-2xl bg-[var(--bg-surface)] flex items-center justify-center mb-4">
              <BellOff className="h-7 w-7 text-[var(--text-dim)]" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">
              Bildirishnomalar yo&apos;q
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {filter === 'unread'
                ? "O'qilmagan xabarlar yo'q"
                : "Hozircha bildirishnomalar yo'q"}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-primary)]/50">
            {filteredNotifications.map((notification) => {
              const catConfig =
                categoryConfig[notification.category] || defaultCategoryConfig;
              const CatIcon = catConfig.icon;
              const typeColor =
                typeIndicator[notification.type] || typeIndicator.notification;

              return (
                <div
                  key={notification.id}
                  className={`flex items-start gap-3.5 p-4 transition-colors hover:bg-[var(--bg-surface)]/60 ${
                    !notification.isRead ? 'bg-[var(--accent)]/[0.03]' : ''
                  }`}
                >
                  <div className="relative flex-shrink-0">
                    <div
                      className={`w-10 h-10 rounded-xl ${catConfig.bg} flex items-center justify-center`}
                    >
                      <CatIcon className={`h-4.5 w-4.5 ${catConfig.color}`} />
                    </div>
                    {!notification.isRead && (
                      <span
                        className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ${typeColor} ring-2 ring-[var(--bg-primary)]`}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3
                          className={`text-sm font-semibold truncate ${
                            !notification.isRead
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {notification.title}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2 leading-relaxed">
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <Clock className="h-3 w-3 text-[var(--text-dim)]" />
                          <span className="text-[11px] text-[var(--text-dim)]">
                            {timeAgo(notification.createdAt)}
                          </span>
                          {notification.category && (
                            <>
                              <span className="text-[var(--text-dim)]">
                                &middot;
                              </span>
                              {notification.type === 'ceo_message' ? (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--accent-muted)] text-[10px] font-semibold text-[var(--accent-primary)]">
                                  CEO xabari
                                </span>
                              ) : (
                                <span className="text-[11px] text-[var(--text-dim)] capitalize">
                                  {notification.category}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        {!notification.isRead && (
                          <button
                            onClick={() => markAsRead(notification.id)}
                            disabled={actionLoading === notification.id}
                            className="p-1.5 rounded-lg hover:bg-[var(--accent)]/10 transition-colors"
                            title="O'qilgan deb belgilash"
                          >
                            {actionLoading === notification.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--text-dim)]" />
                            ) : (
                              <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                            )}
                          </button>
                        )}
                        <button
                          onClick={() => deleteNotification(notification.id)}
                          disabled={actionLoading === notification.id}
                          className="p-1.5 rounded-lg hover:bg-[var(--error-soft)] transition-colors"
                          title="O'chirish"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--text-dim)] hover:text-[var(--econ-negative)]" />
                        </button>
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
