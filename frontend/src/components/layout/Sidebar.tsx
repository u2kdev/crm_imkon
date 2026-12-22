'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useSidebarStore, useAuthStore } from '@/store';
import {
  Settings,
  X,
  LogOut,
  Camera,
  User,
  PanelLeftClose,
  ChevronRight,
} from 'lucide-react';
import { authApi, adminApi, getFileUrl } from '@/lib/api';
import { compressImage } from '@/lib/image-utils';
import toast from 'react-hot-toast';
import { useT } from '@/contexts/LangContext';
import { cn } from '@/lib/utils';
import { getMenuGroupsForRole } from '@/lib/navigation';

const ROLE_LABELS: Record<string, string> = {
  ceo: 'CEO',
  rop: 'ROP',
  admin: 'Admin',
  operator: 'Operator',
  user: 'Mijoz',
};

const Sidebar = () => {
  const pathname = usePathname();
  const { isOpen, isCollapsed, close, toggleCollapse } = useSidebarStore();
  const { user, logout } = useAuthStore();
  const t = useT();
  const userRole = user?.role || 'user';
  const groups = getMenuGroupsForRole(userRole);
  const [showAvatarMenu, setShowAvatarMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [avatarError, setAvatarError] = useState(false);
  const footerRef = useRef<HTMLDivElement>(null);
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
      if (footerRef.current && !footerRef.current.contains(e.target as Node)) {
        setShowAvatarMenu(false);
      }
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
          className="h-full w-full object-cover"
          onError={() => setAvatarError(true)}
        />
      );
    }
    return (
      <span className="flex h-full w-full items-center justify-center bg-[var(--bg-surface)] text-[var(--text-muted)]">
        <User className="h-4 w-4" />
      </span>
    );
  };

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] lg:hidden"
          onClick={close}
        />
      )}

      <aside
        aria-label="Asosiy navigatsiya"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[252px] select-none flex-col border-r border-[var(--border-primary)] bg-[var(--bg-sidebar)]',
          'transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] will-change-transform',
          isOpen ? 'translate-x-0' : '-translate-x-full',
          isCollapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0',
        )}
      >
        {/* Brand */}
        <div className="flex h-14 flex-shrink-0 items-center justify-between border-b border-[var(--border-primary)] px-3.5">
          <Link
            href={`/${userRole}`}
            onClick={close}
            className="flex min-w-0 items-center gap-2.5"
          >
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] font-mono text-[15px] font-bold leading-none text-[#04161f] shadow-[0_6px_16px_-8px_var(--accent-primary)]">
              I
            </span>
            <span className="flex items-baseline gap-1.5 truncate">
              <span className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]">
                IMKON
              </span>
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-[var(--accent-primary)]">
                CRM
              </span>
            </span>
          </Link>
          <button
            onClick={toggleCollapse}
            aria-label="Menyuni yig'ish"
            title="Menyuni yig'ish"
            className="hidden h-7 w-7 items-center justify-center rounded-md text-[var(--text-dim)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:flex"
          >
            <PanelLeftClose className="h-[16px] w-[16px]" />
          </button>
          <button
            onClick={close}
            aria-label="Menyuni yopish"
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--text-dim)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Asosiy menyu"
          className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3"
        >
          {groups.map((group) => (
            <div key={group.titleKey} className="mb-4 last:mb-1">
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--text-dim)]">
                {t(group.titleKey)}
              </p>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        prefetch={false}
                        onClick={close}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'group relative flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors duration-150',
                          active
                            ? 'bg-[var(--accent-muted)] text-[var(--text-primary)]'
                            : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-[2.5px] -translate-y-1/2 rounded-full bg-[var(--accent-primary)]" />
                        )}
                        <Icon
                          className={cn(
                            'h-[17px] w-[17px] flex-shrink-0 transition-colors',
                            active
                              ? 'text-[var(--accent-primary)]'
                              : 'text-[var(--text-dim)] group-hover:text-[var(--text-secondary)]',
                          )}
                        />
                        <span className="min-w-0 flex-1 truncate">{t(item.labelKey)}</span>
                        {item.href === '/admin/messages' && chatUnreadCount > 0 && (
                          <span className="flex h-[17px] min-w-[17px] items-center justify-center rounded-md bg-[var(--accent-primary)] px-1 text-[9.5px] font-semibold text-[#04181f]">
                            {chatUnreadCount > 99 ? '99+' : chatUnreadCount}
                          </span>
                        )}
                        {active && (
                          <ChevronRight className="h-3 w-3 flex-shrink-0 text-[var(--accent-primary)]" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* User footer */}
        <div
          ref={footerRef}
          className="relative flex-shrink-0 border-t border-[var(--border-primary)] p-2.5"
        >
          {showAvatarMenu && (
            <div className="absolute bottom-[calc(100%+6px)] left-2.5 right-2.5 z-50 overflow-hidden rounded-lg border border-[var(--border-primary)] bg-[var(--bg-elevated)] shadow-[var(--shadow-lg)]">
              <div className="border-b border-[var(--border-primary)] px-3 py-2.5">
                <p className="truncate text-[12px] font-semibold text-[var(--text-primary)]">
                  {user?.fullName}
                </p>
                <p className="mt-0.5 truncate text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  {ROLE_LABELS[userRole] || user?.role}
                </p>
              </div>
              <div className="p-1">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <Camera className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                  {t('avatar_change_photo')}
                </button>
                <Link
                  href={`/${userRole}/settings`}
                  onClick={() => setShowAvatarMenu(false)}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[12px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                >
                  <Settings className="h-3.5 w-3.5 text-[var(--text-dim)]" />
                  {t('avatar_settings')}
                </Link>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAvatarMenu(!showAvatarMenu)}
              aria-label="Profil menyusi"
              aria-expanded={showAvatarMenu}
              className="relative h-8 w-8 flex-shrink-0 overflow-hidden rounded-lg border border-[var(--border-primary)] transition-colors hover:border-[var(--border-hover)]"
            >
              {getAvatarContent()}
            </button>
            <button
              onClick={() => setShowAvatarMenu(!showAvatarMenu)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate text-[12px] font-medium leading-tight text-[var(--text-primary)]">
                {user?.fullName || '—'}
              </p>
              <p className="mt-0.5 truncate text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                {ROLE_LABELS[userRole] || userRole}
              </p>
            </button>
            <button
              onClick={() => setShowLogoutConfirm(true)}
              title={t('nav_logout')}
              aria-label={t('nav_logout')}
              className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-[var(--text-dim)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
            >
              <LogOut className="h-[15px] w-[15px]" />
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarUpload}
            title="Avatar rasm yuklash"
          />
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
            className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
            onClick={() => setShowLogoutConfirm(false)}
          />
          <div
            className="relative w-[340px] max-w-[90vw] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-6 shadow-[var(--shadow-xl)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)]">
              <LogOut className="h-[18px] w-[18px] text-[var(--text-secondary)]" />
            </div>

            <div className="mb-6">
              <h3
                id="logout-dialog-title"
                className="mb-1.5 text-[16px] font-semibold tracking-[-0.01em] text-[var(--text-primary)]"
              >
                {t('logout_title')}
              </h3>
              <p className="text-[13px] text-[var(--text-muted)]">{t('logout_confirm_q')}</p>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowLogoutConfirm(false)}
                className="btn btn-outline flex-1"
              >
                {t('logout_cancel')}
              </button>
              <button
                onClick={() => {
                  setShowLogoutConfirm(false);
                  logout();
                }}
                className="btn btn-primary flex-1"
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
