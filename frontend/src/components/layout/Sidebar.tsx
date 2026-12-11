'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useSidebarStore, useAuthStore, useThemeStore } from '@/store';
import {
  LayoutDashboard,
  Users,
  FileText,
  Settings,
  UserCog,
  Briefcase,
  MapPin,
  Phone,
  Target,
  DollarSign,
  Bell,
  BellRing,
  Headphones,
  FileCheck,
  X,
  LogOut,
  TrendingUp,
  ClipboardList,
  Camera,
  User,
  MessageSquare,
  FolderOpen,
} from 'lucide-react';
import { authApi, adminApi, getFileUrl } from '@/lib/api';
import { compressImage } from '@/lib/image-utils';
import toast from 'react-hot-toast';
import { useT } from '@/contexts/LangContext';

interface MenuItem {
  labelKey: string;
  href: string;
  icon: React.ElementType;
}

const menuItemsByRole: Record<string, MenuItem[]> = {
  ceo: [
    { labelKey: 'nav_dashboard', href: '/ceo', icon: LayoutDashboard },
    { labelKey: 'nav_leads', href: '/ceo/leads', icon: Target },
    { labelKey: 'nav_employees', href: '/ceo/employees', icon: Users },
    { labelKey: 'nav_operators', href: '/ceo/operators', icon: Headphones },
    { labelKey: 'nav_calls', href: '/ceo/calls', icon: Phone },
    { labelKey: 'nav_kpi', href: '/ceo/kpi', icon: TrendingUp },
    { labelKey: 'nav_finance', href: '/ceo/finance', icon: DollarSign },
    { labelKey: 'nav_reports', href: '/ceo/reports', icon: FileText },
    { labelKey: 'nav_tasks', href: '/ceo/tasks', icon: ClipboardList },
    { labelKey: 'nav_reminders', href: '/ceo/reminders', icon: BellRing },
    { labelKey: 'nav_notifications', href: '/ceo/notifications', icon: Bell },
    { labelKey: 'nav_settings', href: '/ceo/settings', icon: Settings },
  ],
  rop: [
    { labelKey: 'nav_dashboard', href: '/rop', icon: LayoutDashboard },
    { labelKey: 'nav_leads', href: '/rop/leads', icon: Target },
    { labelKey: 'nav_operators', href: '/rop/operators', icon: Headphones },
    { labelKey: 'nav_panels', href: '/rop/user-panels', icon: Users },
    { labelKey: 'nav_kpi', href: '/rop/kpi-settings', icon: TrendingUp },
    { labelKey: 'nav_call', href: '/rop/calls', icon: Phone },
    { labelKey: 'nav_vacancies', href: '/rop/vacancies', icon: Briefcase },
    { labelKey: 'nav_links', href: '/rop/links', icon: FileText },
    { labelKey: 'nav_tasks', href: '/rop/tasks', icon: ClipboardList },
    { labelKey: 'nav_notifications', href: '/rop/notifications', icon: Bell },
    { labelKey: 'nav_settings', href: '/rop/settings', icon: Settings },
  ],
  admin: [
    { labelKey: 'nav_dashboard', href: '/admin', icon: LayoutDashboard },
    { labelKey: 'nav_leads', href: '/admin/leads', icon: Target },
    { labelKey: 'nav_panels', href: '/admin/user-panels', icon: Users },
    {
      labelKey: 'nav_doc_types',
      href: '/admin/document-types',
      icon: FolderOpen,
    },
    { labelKey: 'nav_chats', href: '/admin/messages', icon: MessageSquare },
    { labelKey: 'nav_rops', href: '/admin/rops', icon: UserCog },
    { labelKey: 'nav_tasks', href: '/admin/tasks', icon: ClipboardList },
    { labelKey: 'nav_voip', href: '/admin/voip', icon: Phone },
    { labelKey: 'nav_countries', href: '/admin/countries', icon: MapPin },
    { labelKey: 'nav_jobs', href: '/admin/jobs', icon: Briefcase },
    {
      labelKey: 'nav_questionnaires',
      href: '/admin/questionnaires',
      icon: FileText,
    },
    { labelKey: 'nav_reminders', href: '/admin/reminders', icon: BellRing },
    { labelKey: 'nav_notifications', href: '/admin/notifications', icon: Bell },
    { labelKey: 'nav_settings', href: '/admin/settings', icon: Settings },
  ],
  operator: [
    { labelKey: 'nav_dashboard', href: '/operator', icon: LayoutDashboard },
    { labelKey: 'nav_leads', href: '/operator/leads', icon: Target },
    { labelKey: 'nav_calls', href: '/operator/calls', icon: Phone },
    { labelKey: 'nav_reminders', href: '/operator/reminders', icon: BellRing },
    {
      labelKey: 'nav_notifications',
      href: '/operator/notifications',
      icon: Bell,
    },
    { labelKey: 'nav_settings', href: '/operator/settings', icon: Settings },
  ],
  user: [
    { labelKey: 'nav_dashboard', href: '/user', icon: LayoutDashboard },
    { labelKey: 'nav_messages', href: '/user/messages', icon: MessageSquare },
    { labelKey: 'nav_documents', href: '/user/documents', icon: FileText },
    { labelKey: 'nav_payments', href: '/user/payments', icon: DollarSign },
    { labelKey: 'nav_progress', href: '/user/progress', icon: FileCheck },
    {
      labelKey: 'nav_user_notifications',
      href: '/user/notifications',
      icon: Bell,
    },
    { labelKey: 'nav_settings', href: '/user/settings', icon: Settings },
  ],
};

const Sidebar = () => {
  const pathname = usePathname();
  const { isOpen, close } = useSidebarStore();
  const { user, logout } = useAuthStore();
  const { theme } = useThemeStore();
  const t = useT();
  const userRole = user?.role || 'user';
  const items = menuItemsByRole[userRole] || menuItemsByRole.user;
  const [showAvatarMenu, setShowAvatarMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [avatarError, setAvatarError] = useState(false);
  const avatarMenuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchUnreadCount = useCallback(async () => {
    if (userRole !== 'admin') return;
    try {
      const res = await adminApi.getTotalUnreadCount();
      setChatUnreadCount(res.data?.unreadCount || 0);
    } catch {
      // silently ignore
    }
  }, [userRole]);

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [fetchUnreadCount]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'chat_unread_count' && e.newValue !== null) {
        setChatUnreadCount(parseInt(e.newValue, 10) || 0);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        avatarMenuRef.current &&
        !avatarMenuRef.current.contains(e.target as Node)
      )
        setShowAvatarMenu(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isActive = (href: string) => {
    if (
      href.endsWith('/ceo') ||
      href.endsWith('/rop') ||
      href.endsWith('/admin') ||
      href.endsWith('/operator') ||
      href.endsWith('/user') ||
      href === '/dashboard'
    ) {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(href + '/');
  };

  const isDark = theme === 'dark';

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Faqat rasm fayllari qabul qilinadi');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Rasm hajmi 5MB dan oshmasligi kerak');
      return;
    }

    try {
      const compressed = await compressImage(file);
      const formData = new FormData();
      formData.append('avatar', compressed);
      await authApi.uploadAvatar(formData);
      toast.success(t('common_success'));
      const profileRes = await authApi.getProfile();
      if (profileRes.data) {
        const { setUser } = useAuthStore.getState();
        setUser(profileRes.data);
      }
    } catch {
      toast.error(t('common_error'));
    }
    setShowAvatarMenu(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const getAvatarContent = () => {
    if (user?.avatar && !avatarError) {
      return (
        <img
          src={getFileUrl(user.avatar)}
          alt={user.fullName || 'Avatar'}
          className="w-full h-full object-cover"
          onError={() => setAvatarError(true)}
        />
      );
    }
    return (
      <div className="w-full h-full flex items-center justify-center bg-[var(--bg-tertiary)]">
        <User className="w-5 h-5 text-[var(--text-muted)]" />
      </div>
    );
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 lg:hidden"
          onClick={close}
        />
      )}

      <aside
        aria-label="Asosiy navigatsiya"
        className={`
          fixed top-0 left-0 h-full z-50 flex flex-col items-center select-none
          w-[72px]
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          lg:transition-none transition-transform duration-300 ease-[cubic-bezier(.4,0,.2,1)]
        `}
        style={{
          background: 'var(--bg-sidebar)',
          borderRight: '1px solid var(--border-primary)',
          boxShadow: isDark
            ? '2px 0 24px -4px rgba(0,0,0,0.3)'
            : '2px 0 24px -4px rgba(0,0,0,0.04)',
        }}
      >
        <div
          className="relative flex items-center justify-center h-[72px] w-full flex-shrink-0"
          style={{ borderBottom: '1px solid var(--border-primary)' }}
          ref={avatarMenuRef}
        >
          <button
            onClick={() => setShowAvatarMenu(!showAvatarMenu)}
            aria-label="Profil menyusi"
            aria-expanded={showAvatarMenu}
            className="relative group focus:outline-none"
          >
            <div
              className={`w-11 h-11 rounded-full overflow-hidden flex items-center justify-center transition-all group-hover:ring-2 group-hover:ring-violet-500/40 ${
                user?.avatar
                  ? ''
                  : 'bg-gradient-to-br from-violet-500 to-purple-600'
              }`}
              style={{
                border: '2px solid rgba(139, 92, 246, 0.3)',
                ...(user?.avatar ? { background: 'var(--bg-surface)' } : {}),
              }}
            >
              {getAvatarContent()}
            </div>
          </button>

          {showAvatarMenu && (
            <div
              className="absolute top-[68px] left-2 w-52 rounded-xl overflow-hidden z-50"
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-primary)',
                boxShadow: 'var(--shadow-xl)',
              }}
            >
              <div
                style={{ borderBottom: '1px solid var(--border-primary)' }}
                className="p-3"
              >
                <p
                  className="text-[12px] font-semibold truncate"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {user?.fullName}
                </p>
                <p
                  className="text-[10px] mt-0.5 capitalize"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {user?.role}
                </p>
              </div>
              <div className="p-1.5">
                <button
                  onClick={() => {
                    fileInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all text-[12px] font-medium hover:bg-[var(--bg-hover)]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Camera
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  {t('avatar_change_photo')}
                </button>
                <Link
                  href={`/${userRole}/settings`}
                  onClick={() => setShowAvatarMenu(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg transition-all text-[12px] font-medium hover:bg-[var(--bg-hover)]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Settings
                    className="w-3.5 h-3.5"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  {t('avatar_settings')}
                </Link>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarUpload}
            title="Avatar rasm yuklash"
          />

          <button
            onClick={close}
            aria-label="Menyuni yopish"
            className="lg:hidden absolute top-4 right-1 p-1.5 rounded-lg transition-all text-[var(--text-muted)]"
            title="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav
          aria-label="Asosiy menyu"
          className="flex-1 overflow-y-auto overflow-x-hidden py-3 w-full scrollbar-hide"
        >
          <ul className="flex flex-col items-center gap-0.5 px-1.5">
            {items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);

              return (
                <li key={item.href} className="w-full">
                  <Link
                    href={item.href}
                    prefetch={false}
                    onClick={close}
                    className="relative flex flex-col items-center justify-center w-full py-2.5 rounded-xl transition-all duration-200 group"
                    style={{
                      background: active
                        ? 'var(--accent-muted)'
                        : 'transparent',
                      color: active
                        ? 'var(--text-primary)'
                        : 'var(--text-muted)',
                    }}
                    onMouseEnter={(e) => {
                      if (!active) {
                        e.currentTarget.style.background = 'var(--bg-hover)';
                        e.currentTarget.style.color = 'var(--text-secondary)';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!active) {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = 'var(--text-muted)';
                      }
                    }}
                  >
                    {active && (
                      <div
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-full"
                        style={{
                          backgroundColor: 'var(--accent)',
                          boxShadow: '0 0 8px var(--accent-muted)',
                        }}
                      />
                    )}

                    <div className="relative">
                      <Icon
                        className="w-[20px] h-[20px] transition-colors"
                        style={{
                          color: active ? 'var(--accent)' : undefined,
                        }}
                        strokeWidth={active ? 2.2 : 1.6}
                      />
                      {item.href === '/admin/messages' &&
                        chatUnreadCount > 0 && (
                          <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center shadow-sm">
                            {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                          </span>
                        )}
                    </div>

                    <span
                      className={`text-[9px] mt-1.5 leading-none text-center truncate max-w-[60px] ${
                        active ? 'font-bold' : 'font-medium'
                      }`}
                      style={{
                        color: active
                          ? 'var(--text-primary)'
                          : 'var(--text-muted)',
                      }}
                    >
                      {t(item.labelKey as any)}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div
          className="flex-shrink-0 pb-3 pt-2 w-full flex flex-col items-center px-1.5"
          style={{ borderTop: '1px solid var(--border-primary)' }}
        >
          <button
            onClick={() => setShowLogoutConfirm(true)}
            className="flex flex-col items-center justify-center w-full py-2.5 rounded-xl transition-all duration-200 group hover:bg-rose-500/10"
            title={t('nav_logout')}
          >
            <LogOut
              className="w-[20px] h-[20px] text-[var(--text-muted)] group-hover:text-rose-500 transition-colors"
              strokeWidth={1.6}
            />
            <span className="text-[9px] mt-1.5 leading-none text-center font-medium text-[var(--text-muted)] group-hover:text-rose-500 transition-colors">
              {t('nav_logout')}
            </span>
          </button>
        </div>
      </aside>

      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          style={{ pointerEvents: 'auto' }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-dialog-title"
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowLogoutConfirm(false)}
          />
          <div
            className="relative w-[340px] max-w-[90vw] rounded-2xl p-6"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.35)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-2xl bg-rose-500/10 flex items-center justify-center">
                <LogOut className="w-7 h-7 text-rose-500" />
              </div>
            </div>

            <div className="text-center mb-6">
              <h3
                id="logout-dialog-title"
                className="text-base font-bold mb-1.5"
                style={{ color: 'var(--text-primary)' }}
              >
                {t('logout_title')}
              </h3>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                {t('logout_confirm_q')}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="flex-1 h-10 rounded-xl text-sm font-medium transition-colors"
                style={{
                  border: '1px solid var(--border-primary)',
                  color: 'var(--text-secondary)',
                  background: 'var(--bg-surface)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--bg-hover)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--bg-surface)';
                }}
              >
                {t('logout_cancel')}
              </button>
              <button
                onClick={() => {
                  setShowLogoutConfirm(false);
                  logout();
                }}
                className="flex-1 h-10 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
              >
                {t('logout_yes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export { Sidebar };
