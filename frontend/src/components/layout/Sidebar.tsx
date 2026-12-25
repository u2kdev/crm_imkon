'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useSidebarStore, useAuthStore } from '@/store';
import { Settings, X, LogOut, User, ChevronRight } from 'lucide-react';
import { useT } from '@/contexts/LangContext';
import { cn } from '@/lib/utils';
import { getMenuGroupsForRole } from '@/lib/navigation';
import { ConfirmModal } from '@/components/ui/Modal';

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
  const footerRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (footerRef.current && !footerRef.current.contains(e.target as Node)) {
        setShowAvatarMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const getAvatarContent = () => {
    if (user?.avatar) {
      return (
        <img
          src={user.avatar}
          alt={user.fullName || 'Avatar'}
          className="h-full w-full object-cover"
        />
      );
    }
    return (
      <span className="flex h-full w-full items-center justify-center bg-surface text-muted">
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
          'platinum-sidebar fixed inset-y-0 left-0 z-50 flex w-[230px] select-none flex-col',
          'transition-transform duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] will-change-transform',
          isOpen ? 'translate-x-0' : '-translate-x-full',
          isCollapsed ? 'lg:-translate-x-full' : 'lg:translate-x-0',
        )}
      >
        {/* Brand */}
        <div className="flex h-12 flex-shrink-0 items-center justify-between border-b border-border-secondary px-3">
          <Link
            href={`/${userRole}`}
            onClick={close}
            className="flex min-w-0 items-center gap-2"
          >
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md text-primary font-bold">
              I
            </span>
            <span className="flex items-baseline gap-1.5 truncate">
              <span className="text-[14px] font-semibold tracking-[-0.01em] text-primary">IMKON</span>
              <span className="text-[8px] font-semibold uppercase tracking-[0.15em] text-muted">CRM</span>
            </span>
          </Link>
          <button
            onClick={toggleCollapse}
            aria-label="Menyuni yig'ish"
            title="Menyuni yig'ish"
            className="hidden h-6 w-6 items-center justify-center rounded-md text-dim transition-colors hover:bg-dim-hover hover:text-primary lg:flex"
          >
            <ChevronRight className="h-[14px] w-[14px]" />
          </button>
          <button
            onClick={close}
            aria-label="Menyuni yopish"
            className="flex h-6 w-6 items-center justify-center rounded-md text-dim transition-colors hover:bg-dim-hover hover:text-primary lg:hidden"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        {/* Navigation */}
        <nav
          aria-label="Asosiy menyu"
          className="flex-1 overflow-y-auto overflow-x-hidden px-2 py-2"
        >
          {groups.map((group) => (
            <div key={group.titleKey} className="mb-2 last:mb-1">
              <p className="mb-0.5 px-2 text-[9px] font-semibold uppercase tracking-[0.12em] text-dim">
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
                        onClick={close}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex h-8 items-center gap-2 px-2 rounded-md text-[12px] font-medium transition-colors duration-150',
                          active ? 'text-primary' : 'text-muted hover:bg-dim-hover hover:text-primary',
                        )}
                      >
                        <Icon
                          className={cn(
                            'h-[15px] w-[15px] flex-shrink-0 transition-colors',
                            active ? 'text-primary' : 'text-dim group-hover:text-secondary',
                          )}
                        />
                        <span className="min-w-0 flex-1 truncate">{t(item.labelKey)}</span>
                        {active && (
                          <ChevronRight className="h-2.5 w-2.5 text-dim" />
                        )}
                      </Link>
                    </li>
                  );
                })}</ul>
            </div>
          ))}
        </nav>

        {/* User footer */}
        <div
          ref={footerRef}
          className="relative flex-shrink-0 border-t border-border-secondary p-2"
        >
          {showAvatarMenu && (
            <div className="absolute bottom-[calc(100%+4px)] left-2 right-2 z-50 overflow-hidden rounded-xl">
              <div className="border-b border-border-secondary px-3 py-2">
                <p className="truncate text-[11px] font-semibold text-primary">
                  {user?.fullName}
                </p>
                <p className="mt-0.5 truncate text-[9px] uppercase tracking-wider text-muted">
                  {ROLE_LABELS[userRole] || user?.role}
                </p>
              </div>
              <div className="p-1">
                <button
                  onClick={() => fileInputRef?.current?.click()}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11px] font-medium text-secondary transition-colors hover:bg-dim-hover hover:text-primary"
                >
                  <Camera className="h-3 w-3 text-dim" />
                  o'zgartirish
                </button>
                <Link
                  href={`/${userRole}/settings`}
                  onClick={() => setShowAvatarMenu(false)}
                  className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px] font-medium text-secondary transition-colors hover:bg-dim-hover hover:text-primary"
                >
                  <Settings className="h-3 w-3 text-dim" />
                  sozlamalar
                </Link>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowAvatarMenu(!showAvatarMenu)}
              aria-label="Profil menyusi"
              aria-expanded={showAvatarMenu}
              className="relative h-7 w-7 rounded-md border border-primary shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-colors hover:border-dim-hover"
            >
              {getAvatarContent()}
            </button>
            <button
              onClick={() => setShowAvatarMenu(!showAvatarMenu)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate text-[11px] font-medium text-primary">
                {user?.fullName || '-'}
              </p>
              <p className="mt-0.5 truncate text-[8.5px] font-semibold uppercase tracking-[0.08em] text-muted">
                {ROLE_LABELS[userRole] || userRole}
              </p>
            </button>
            <button
              onClick={() => setShowLogoutConfirm(true)}
              title={t('nav_logout')}
              aria-label={t('nav_logout')}
              className="flex h-7 w-7 rounded-lg text-dim transition-colors hover:bg-dim-hover hover:text-primary"
            >
              <LogOut className="h-[14px] w-[14px]" />
            </button>
          </div>

          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={() => setShowAvatarMenu(false)}
            title="Avatar rasm yuklash"
          />
        </div>
      </aside>

      <ConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          logout();
        }}
        title={t('logout_title')}
        message={t('logout_confirm_q')}
        confirmText={t('logout_yes')}
        cancelText={t('logout_cancel')}
        variant="danger"
      />
    </>
  );
};

export { Sidebar };