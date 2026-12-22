'use client';

import { useSidebarStore, useAuthStore, useThemeStore } from '@/store';
import { adminApi, operatorApi, ropApi, userApi, ceoApi } from '@/lib/api';
import {
  Menu,
  Bell,
  Sun,
  Moon,
  Check,
  Loader2,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { WeatherWidget } from './WeatherWidget';
import {
  playNotificationSound,
  playReminderSound,
  requestNotificationPermission,
  showBrowserNotification,
} from '@/lib/notification-sound';
import { useSocket } from '@/contexts/SocketContext';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  category?: string;
  metadata?: Record<string, any>;
  isRead: boolean;
  createdAt: string;
}

const Header = () => {
  const { open: openSidebar, isCollapsed, toggleCollapse } = useSidebarStore();
  const { user } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const { socket, isConnected } = useSocket();
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const notificationRef = useRef<HTMLDivElement>(null);
  const [toast, setToast] = useState<{ title: string; message: string } | null>(
    null,
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target as Node)
      ) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Request browser notification permission after first user interaction
  useEffect(() => {
    const handleUserGesture = () => {
      requestNotificationPermission();
      document.removeEventListener('click', handleUserGesture);
      document.removeEventListener('keydown', handleUserGesture);
    };
    document.addEventListener('click', handleUserGesture, { once: true });
    document.addEventListener('keydown', handleUserGesture, { once: true });
    return () => {
      document.removeEventListener('click', handleUserGesture);
      document.removeEventListener('keydown', handleUserGesture);
    };
  }, []);

  // Listen for chat-messages-read event from FloatingChat
  useEffect(() => {
    const handleChatRead = () => {
      setNotifications((prev) => {
        const filtered = prev.filter(
          (n) => n.type !== 'message' && n.category !== 'message',
        );
        setUnreadCount(filtered.filter((n) => !n.isRead).length);
        return filtered;
      });
    };
    window.addEventListener('chat-messages-read', handleChatRead);
    return () =>
      window.removeEventListener('chat-messages-read', handleChatRead);
  }, []);

  // WebSocket for real-time notifications (uses shared SocketContext)
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleNewNotification = (notification: Notification) => {
      const isMessageNotif =
        notification.type === 'message' || notification.category === 'message';

      // User uchun: FloatingChat ochiq bo'lsa — message notificationni o'chiramiz
      if (isMessageNotif && user?.role === 'user') {
        const chatOpen = (window as any).__floatingChatOpen;
        if (chatOpen) {
          userApi.deleteNotification(notification.id).catch(() => {});
          return; // Ovoz ham toast ham yo'q
        }
      }

      // Admin uchun: /messages sahifasida bo'lsa — o'chiramiz
      const isInChat = window.location.pathname.includes('/messages');
      if (isMessageNotif && isInChat && user?.role === 'admin') {
        adminApi.deleteNotification(notification.id).catch(() => {});
        return; // Ovoz ham toast ham yo'q
      }

      setNotifications((prev) => {
        if (prev.some((n) => n.id === notification.id)) return prev;
        return [notification, ...prev];
      });
      setUnreadCount((prev) => prev + 1);

      const isReminder = notification.category === 'reminder';

      // Play sound — reminders get a louder, repeated alarm
      if (isReminder) {
        playReminderSound();
      } else {
        playNotificationSound();
      }

      // Browser notification
      showBrowserNotification(
        notification.title || 'Yangi bildirishnoma',
        notification.message || '',
      );

      // In-app toast
      setToast({
        title: notification.title || 'Yangi bildirishnoma',
        message: notification.message || '',
      });
      setTimeout(() => setToast(null), isReminder ? 15000 : 4000);
    };

    const handleNewMessage = () => {
      // Chatda turgan bo'lsa ovoz chiqarmaymiz
      const isInChat = window.location.pathname.includes('/messages');
      if (!isInChat) {
        playNotificationSound();
      }
    };

    socket.on('new-notification', handleNewNotification);
    socket.on('new-message', handleNewMessage);

    return () => {
      socket.off('new-notification', handleNewNotification);
      socket.off('new-message', handleNewMessage);
    };
  }, [socket, isConnected, user?.role]);

  // Fetch notifications from API
  const fetchNotifications = useCallback(async () => {
    if (!user?.role) return;
    setNotifLoading(true);
    try {
      let res;
      if (user.role === 'admin') {
        res = await adminApi.getNotifications();
      } else if (user.role === 'operator') {
        res = await operatorApi.getNotifications();
      } else if (user.role === 'rop') {
        res = await ropApi.getNotifications();
      } else if (user.role === 'user') {
        res = await userApi.getNotifications();
      } else if (user.role === 'ceo') {
        res = await ceoApi.getNotifications();
      } else {
        return;
      }
      const data = (res?.data || []) as Notification[];
      setNotifications(data);
      setUnreadCount(data.filter((n: Notification) => !n.isRead).length);
    } catch {
      // Silently fail for notifications
    } finally {
      setNotifLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    fetchNotifications();
    // No interval — `new-notification` socket listener (above) delivers
    // real-time updates. Refetch once when tab regains focus.
    const onFocus = () => fetchNotifications();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchNotifications]);

  const markAsRead = async (id: string) => {
    try {
      if (user?.role === 'admin') {
        await adminApi.markNotificationRead(id);
      } else if (user?.role === 'operator') {
        await operatorApi.markNotificationRead(id);
      } else if (user?.role === 'rop') {
        await ropApi.markNotificationRead(id);
      } else if (user?.role === 'user') {
        await userApi.markNotificationRead(id);
      } else if (user?.role === 'ceo') {
        await ceoApi.markNotificationRead(id);
      }
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {
      // Silently fail
    }
  };

  const handleToggleTheme = () => {
    document.documentElement.classList.add('transitioning');
    toggleTheme();
    setTimeout(() => {
      document.documentElement.classList.remove('transitioning');
    }, 400);
  };

  const relativeTime = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'hozirgina';
    if (mins < 60) return `${mins} daqiqa oldin`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} soat oldin`;
    const days = Math.floor(hours / 24);
    return `${days} kun oldin`;
  };

  return (
    <header
      className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-primary)] bg-[var(--bg-header)] px-3 backdrop-blur-xl sm:px-4 lg:px-5"
      style={{
        WebkitBackdropFilter: 'blur(18px)',
      }}
    >
      <div className="flex items-center gap-2">
        <button
          onClick={openSidebar}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden"
          aria-label="Menyu ochish"
        >
          <Menu className="h-[18px] w-[18px]" />
        </button>
        <button
          onClick={toggleCollapse}
          className="hidden h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:flex"
          aria-label={isCollapsed ? 'Menyuni ochish' : "Menyuni yig'ish"}
          title={isCollapsed ? 'Menyuni ochish' : "Menyuni yig'ish"}
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-[17px] w-[17px]" />
          ) : (
            <PanelLeftClose className="h-[17px] w-[17px]" />
          )}
        </button>
        <div className="ml-1 hidden items-center sm:flex">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent-muted)] px-2 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-primary)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
            {user?.role === 'ceo'
              ? 'CEO'
              : user?.role === 'user'
                ? 'Mijoz'
                : user?.role}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={handleToggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
          title={theme === 'dark' ? 'Yorug rejim' : "Qorong'i rejim"}
          aria-label={
            theme === 'dark'
              ? "Yorug' rejimga o'tish"
              : "Qorong'i rejimga o'tish"
          }
        >
          {theme === 'dark' ? (
            <Sun className="h-[17px] w-[17px]" />
          ) : (
            <Moon className="h-[17px] w-[17px]" />
          )}
        </button>
        <div className="relative" ref={notificationRef}>
          <button
            onClick={() => {
              setShowNotifications(!showNotifications);
              if (!showNotifications) fetchNotifications();
            }}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            aria-label={`Bildirishnomalar${unreadCount > 0 ? ` (${unreadCount} yangi)` : ''}`}
          >
            <Bell className="h-[17px] w-[17px]" />
            {unreadCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-md bg-[var(--accent-primary)] px-1 text-[9px] font-semibold text-[#04181f]">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          {showNotifications && (
            <div
              className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[3.75rem] sm:top-auto sm:mt-2 sm:w-80 rounded-xl overflow-hidden z-50 animate-scale-in glass"
            >
              <div
                className="p-3.5 flex items-center justify-between"
                style={{ borderBottom: '1px solid var(--border-primary)' }}
              >
                <h3
                  className="font-semibold text-sm"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Bildirishnomalar
                </h3>
                {unreadCount > 0 && (
                  <span className="rounded-md bg-[var(--accent-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                    {unreadCount} yangi
                  </span>
                )}
              </div>
              <div className="max-h-[320px] overflow-y-auto scrollbar-thin">
                {notifLoading ? (
                  <div className="py-8 flex justify-center">
                    <Loader2
                      className="w-5 h-5 animate-spin"
                      style={{ color: 'var(--text-dim)' }}
                    />
                  </div>
                ) : notifications.length > 0 ? (
                  notifications.slice(0, 10).map((n) => (
                    <div
                      key={n.id}
                      className={`p-3.5 cursor-pointer transition-colors hover:bg-[var(--bg-hover)] ${!n.isRead ? 'bg-[var(--accent-muted)]' : ''}`}
                      style={{
                        borderBottom: '1px solid var(--border-secondary)',
                      }}
                      onClick={() => {
                        if (!n.isRead) markAsRead(n.id);
                        // Message notification bo'lsa
                        if (n.type === 'message' || n.category === 'message') {
                          setShowNotifications(false);
                          if (user?.role === 'admin') {
                            window.location.href = '/admin/messages';
                          } else if (user?.role === 'user') {
                            // FloatingChat-ni ochamiz
                            window.dispatchEvent(
                              new CustomEvent('open-floating-chat'),
                            );
                            // Bu notification-ni o'chiramiz
                            userApi.deleteNotification(n.id).catch(() => {});
                            setNotifications((prev) =>
                              prev.filter((notif) => notif.id !== n.id),
                            );
                          }
                        }
                      }}
                    >
                      <div className="flex items-start gap-2">
                        {n.type === 'ceo_message' && (
                          <div className="w-7 h-7 rounded-lg bg-[var(--accent-primary)]/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                            <MessageCircle className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p
                              className={`text-sm ${!n.isRead ? 'font-semibold' : 'font-normal'}`}
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {n.title}
                            </p>
                            {n.type === 'ceo_message' && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] flex-shrink-0">
                                CEO
                              </span>
                            )}
                          </div>
                          {n.message && (
                            <p
                              className="text-xs mt-0.5 truncate"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              {n.message}
                            </p>
                          )}
                          <p
                            className="text-[10px] mt-1"
                            style={{ color: 'var(--text-dim)' }}
                          >
                            {relativeTime(n.createdAt)}
                          </p>
                        </div>
                        {!n.isRead && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              markAsRead(n.id);
                            }}
                            className="flex-shrink-0 rounded-md p-1 transition-colors hover:bg-[var(--bg-hover)]"
                            aria-label="O'qilgan deb belgilash"
                          >
                            <Check className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center">
                    <Bell
                      className="w-6 h-6 mx-auto mb-2"
                      style={{ color: 'var(--text-dim)' }}
                    />
                    <p className="text-sm" style={{ color: 'var(--text-dim)' }}>
                      Bildirishnomalar yo&apos;q
                    </p>
                  </div>
                )}
              </div>
              {notifications.length > 0 && (
                <div
                  className="p-3"
                  style={{ borderTop: '1px solid var(--border-primary)' }}
                >
                  <Link
                    href={
                      user?.role === 'admin'
                        ? '/admin/notifications'
                        : user?.role === 'rop'
                        ? '/rop/notifications'
                        : user?.role === 'ceo'
                        ? '/ceo/notifications'
                        : user?.role === 'operator'
                        ? '/operator/notifications'
                        : '/user/notifications'
                    }
                    className="text-sm font-medium block text-center"
                    style={{ color: 'var(--accent-primary)' }}
                    onClick={() => setShowNotifications(false)}
                  >
                    Barchasini ko&apos;rish
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
        <WeatherWidget />
      </div>
      {toast && (
        <div
          className="fixed top-16 right-3 sm:right-6 z-[100] animate-slide-in-right max-w-[calc(100vw-1.5rem)] sm:max-w-sm"
          onClick={() => setToast(null)}
        >
          <div
            className="flex items-start gap-3 p-3.5 rounded-xl cursor-pointer"
            style={{
              background: 'var(--bg-card)',
              borderColor: 'var(--border-primary)',
              boxShadow: 'var(--shadow-xl)',
              border: '1px solid var(--border-primary)',
            }}
          >
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)]/10 flex items-center justify-center flex-shrink-0">
              <Bell className="h-4 w-4 text-[var(--accent-primary)]" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {toast.title}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                {toast.message}
              </p>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export { Header };