'use client';

import { useEffect, useState, useCallback } from 'react';
import { ceoApi } from '@/lib/api';
import { useT } from '@/contexts/LangContext';
import { formatDate } from '@/lib/utils';
import {
  Bell,
  BellOff,
  CheckCheck,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  MessageSquare,
  Filter,
  Eye,
  Trash2,
} from 'lucide-react';

interface Notification {
  id: string;
  title: string;
  message?: string;
  type?: string;
  category?: string;
  isRead: boolean;
  createdAt: string;
  metadata?: Record<string, any>;
  user?: {
    id: string;
    fullName: string;
  };
}

const TYPE_CONFIG: Record<
  string,
  { icon: React.ReactNode; color: string; bg: string }
> = {
  info: {
    icon: <Info className="w-4 h-4" />,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
  success: {
    icon: <CheckCircle2 className="w-4 h-4" />,
    color: 'text-[var(--econ-positive)]',
    bg: 'bg-[var(--success-soft)]',
  },
  warning: {
    icon: <AlertTriangle className="w-4 h-4" />,
    color: 'text-[var(--warning)]',
    bg: 'bg-[var(--warning-soft)]',
  },
  error: {
    icon: <XCircle className="w-4 h-4" />,
    color: 'text-[var(--econ-negative)]',
    bg: 'bg-[var(--error-soft)]',
  },
  notification: {
    icon: <Bell className="w-4 h-4" />,
    color: 'text-[var(--accent-primary)]',
    bg: 'bg-[var(--accent-muted)]',
  },
};

function getTypeConfig(type?: string, category?: string) {
  if (category?.includes('ceo_message')) return TYPE_CONFIG.info;
  return TYPE_CONFIG[type || 'notification'] || TYPE_CONFIG.notification;
}

export default function CeoNotificationsPage() {
  const t = useT();
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 25;
  const [search, setSearch] = useState('');
  const [showRead, setShowRead] = useState<'' | 'read' | 'unread'>('');
  const [markingAllRead, setMarkingAllRead] = useState(false);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit };
      if (search.trim()) params.search = search.trim();
      if (showRead === 'unread') params.isRead = false;
      if (showRead === 'read') params.isRead = true;
      const res = await ceoApi.getNotifications(params);
      const d = res.data || {};
      const arr = Array.isArray(d) ? d : d.data || [];
      setNotifications(arr);
      setTotal(d.total || arr.length);
    } catch (err) {
      console.error('Notifications error:', err);
    } finally {
      setLoading(false);
    }
  }, [page, search, showRead]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);
  useEffect(() => {
    setPage(1);
  }, [search, showRead]);

  const handleMarkRead = async (id: string) => {
    try {
      await ceoApi.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
    } catch {
      /* ignore */
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAllRead(true);
    try {
      await ceoApi.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      /* ignore */
    }
    setMarkingAllRead(false);
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--warning)] to-[var(--warning)] flex items-center justify-center shadow-lg ">
            <Bell className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1
                className="text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {t('ceo_notif_title')}
              </h1>
              {unreadCount > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--error-soft)] text-white">
                  {unreadCount}
                </span>
              )}
            </div>
            <p
              className="text-xs mt-0.5"
              style={{ color: 'var(--text-muted)' }}
            >
              {t('ceo_notif_subtitle')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              disabled={markingAllRead}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-[var(--warning-soft)] hover:bg-[var(--warning-soft)] text-white shadow-md  transition disabled:opacity-50"
            >
              <CheckCheck className="w-4 h-4" /> {t('ceo_notif_mark_all_read')}
            </button>
          )}
          <button
            onClick={fetchNotifications}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-[var(--border-primary)] transition hover:bg-[var(--bg-hover)]"
            style={{
              background: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center">
              <Bell className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div>
              <p
                className="text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {total}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('ceo_notif_total')}
              </p>
            </div>
          </div>
        </div>
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--error-soft)] flex items-center justify-center">
              <Clock className="w-5 h-5 text-[var(--econ-negative)]" />
            </div>
            <div>
              <p
                className="text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {unreadCount}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('ceo_notif_unread')}
              </p>
            </div>
          </div>
        </div>
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--success-soft)] flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-[var(--econ-positive)]" />
            </div>
            <div>
              <p
                className="text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {total - unreadCount}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('ceo_notif_read')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div
        className="rounded-2xl border border-[var(--border-primary)] p-4"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              placeholder={t('ceo_notif_search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <div className="flex gap-2">
            {[
              { value: '' as const, label: 'Barchasi' },
              { value: 'unread' as const, label: t('ceo_notif_unread') },
              { value: 'read' as const, label: t('ceo_notif_read') },
            ].map((f) => (
              <button
                key={f.value}
                onClick={() => setShowRead(f.value)}
                className={`px-3 py-2 rounded-xl text-xs font-medium transition ${showRead === f.value ? 'bg-[var(--warning-soft)] text-white shadow-md' : 'border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]'}`}
                style={
                  showRead === f.value
                    ? {}
                    : {
                        color: 'var(--text-secondary)',
                        background: 'var(--bg-surface)',
                      }
                }
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Notification List */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-[var(--warning)]/40 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : notifications.length === 0 ? (
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-12 text-center"
          style={{ background: 'var(--bg-card)' }}
        >
          <BellOff
            className="w-12 h-12 mx-auto mb-3"
            style={{ color: 'var(--text-muted)' }}
          />
          <p
            className="text-sm font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('ceo_notif_empty')}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((notif) => {
            const typeConfig = getTypeConfig(notif.type, notif.category);
            return (
              <div
                key={notif.id}
                className={`rounded-2xl border p-4 transition hover:shadow-md ${!notif.isRead ? 'border-[var(--warning)]/40' : 'border-[var(--border-primary)]'}`}
                style={{
                  background: !notif.isRead
                    ? 'var(--bg-surface)'
                    : 'var(--bg-card)',
                }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${typeConfig.bg} ${typeConfig.color}`}
                  >
                    {typeConfig.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3
                            className={`text-sm font-semibold truncate ${!notif.isRead ? 'font-bold' : ''}`}
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {notif.title}
                          </h3>
                          {!notif.isRead && (
                            <span className="w-2 h-2 rounded-full bg-[var(--warning-soft)] flex-shrink-0" />
                          )}
                        </div>
                        {notif.message && (
                          <p
                            className="text-xs mt-0.5 line-clamp-2"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {notif.message}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span
                            className="text-[10px]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Clock className="w-3 h-3 inline mr-0.5" />{' '}
                            {formatDate(notif.createdAt)}
                          </span>
                          {notif.category && (
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-full"
                              style={{
                                background: 'var(--bg-surface)',
                                color: 'var(--text-muted)',
                              }}
                            >
                              {notif.category}
                            </span>
                          )}
                        </div>
                      </div>
                      {!notif.isRead && (
                        <button
                          onClick={() => handleMarkRead(notif.id)}
                          className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition hover:bg-[var(--success-soft)]"
                          title={t('ceo_notif_mark_read')}
                        >
                          <CheckCheck className="w-4 h-4 text-[var(--econ-positive)]" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {(page - 1) * limit + 1}-{Math.min(page * limit, total)} / {total}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="w-8 h-8 rounded-lg flex items-center justify-center border border-[var(--border-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30"
              style={{ background: 'var(--bg-surface)' }}
            >
              <ChevronLeft
                className="w-4 h-4"
                style={{ color: 'var(--text-secondary)' }}
              />
            </button>
            <span
              className="text-xs font-medium px-3"
              style={{ color: 'var(--text-primary)' }}
            >
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="w-8 h-8 rounded-lg flex items-center justify-center border border-[var(--border-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30"
              style={{ background: 'var(--bg-surface)' }}
            >
              <ChevronRight
                className="w-4 h-4"
                style={{ color: 'var(--text-secondary)' }}
              />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
