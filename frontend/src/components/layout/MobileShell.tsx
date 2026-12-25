'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore, useThemeStore } from '@/store';
import { useT } from '@/contexts/LangContext';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import {
  MoreHorizontal,
  ChevronLeft,
  ChevronRight,
  X,
  LogOut,
  User,
  Settings,
  Bell,
  Sun,
  Moon,
} from 'lucide-react';
import {
  getMenuGroupsForRole,
  getMobileTabsForRole,
} from '@/lib/navigation';

const ROLE_LABELS: Record<string, string> = {
  ceo: 'CEO',
  rop: 'ROP',
  admin: 'Admin',
  operator: 'Operator',
  user: 'Mijoz',
};

export function MobileShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const t = useT();
  const userRole = user?.role || 'user';
  const groups = getMenuGroupsForRole(userRole);
  const { allTabs, visibleTabs, moreTabs } = getMobileTabsForRole(userRole);

  const [showMoreSheet, setShowMoreSheet] = useState(false);
  const [showAvatarSheet, setShowAvatarSheet] = useState(false);
  const [showBackButton, setShowBackButton] = useState(false);
  const [navTitle, setNavTitle] = useState('');
  const [largeTitle, setLargeTitle] = useState('');
  const [showLargeTitle, setShowLargeTitle] = useState(true);
  const headerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const telegramApp = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : null;

  // Determine current tab index
  const currentTabIndex = visibleTabs.findIndex((tab) => pathname === tab.href || pathname.startsWith(tab.href + '/'));
  const isOnRootTab = currentTabIndex >= 0 && pathname === visibleTabs[currentTabIndex].href;

  // Update nav title based on current route
  useEffect(() => {
    const currentTab = visibleTabs[currentTabIndex] || allTabs.find((tab) => pathname === tab.href || pathname.startsWith(tab.href + '/'));
    if (currentTab) {
      setNavTitle(t(currentTab.labelKey));
      setLargeTitle(t(currentTab.labelKey));
    } else {
      setNavTitle('');
      setLargeTitle('');
    }
    setShowBackButton(!isOnRootTab);
  }, [pathname, currentTabIndex, visibleTabs, allTabs, t, isOnRootTab]);

  // Scroll observer for large title collapse
  useEffect(() => {
    if (!contentRef.current) return;
    const sentinel = document.createElement('div');
    sentinel.style.height = '1px';
    sentinel.style.marginTop = '-1px';
    contentRef.current.insertBefore(sentinel, contentRef.current.firstChild);

    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        setShowLargeTitle(entry.isIntersecting);
      },
      { rootMargin: '-44px 0px 0px 0px', threshold: 0 }
    );
    observerRef.current.observe(sentinel);
    return () => {
      observerRef.current?.disconnect();
      sentinel.remove();
    };
  }, []);

  // Telegram integration
  useEffect(() => {
    if (!telegramApp) return;
    try {
      telegramApp.ready?.();
      telegramApp.expand?.();
      telegramApp.disableVerticalSwipes?.();
      const setColors = () => {
        const isDark = document.documentElement.classList.contains('dark');
        // Mobile Telegram chrome matches the Platinum obsidian / paper themes
        telegramApp.setHeaderColor?.(isDark ? '#07080A' : '#F5F5F7');
        telegramApp.setBackgroundColor?.(isDark ? '#07080A' : '#F5F5F7');
      };
      setColors();
      const observer = new MutationObserver(setColors);
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      return () => observer.disconnect();
    } catch {
      // ignore
    }
  }, [telegramApp]);

  // Sync Telegram BackButton
  useEffect(() => {
    if (!telegramApp) return;
    const backButton = telegramApp.BackButton;
    if (!backButton) return;

    const updateBackButton = () => {
      if (showBackButton && !showMoreSheet && !showAvatarSheet) {
        backButton.show();
      } else {
        backButton.hide();
      }
    };
    backButton.onClick(() => {
      router.back();
    });
    updateBackButton();
    return () => {
      backButton.hide();
      backButton.offClick();
    };
  }, [showBackButton, showMoreSheet, showAvatarSheet, router, telegramApp]);

  const handleLogout = () => {
    logout();
    setShowAvatarSheet(false);
    router.push('/login');
  };

  const isActiveTab = (href: string) => {
    if (href.endsWith('/operator') || href.endsWith('/rop') || href.endsWith('/admin') || href.endsWith('/ceo') || href.endsWith('/user')) {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(href + '/');
  };

  return (
    <>
      {/* Navbar */}
      <header
        ref={headerRef}
        className={cn(
          'platinum-tma-header fixed top-0 left-0 right-0 z-[1000] ios-safe-top',
          'h-[calc(44px+env(safe-area-inset-top,0))] flex items-end px-4',
          'transition duration-200'
        )}
        style={{ height: 'calc(44px + env(safe-area-inset-top, 0))' }}
      >
        <div className="w-full flex items-center justify-between h-11">
          {showBackButton && !showMoreSheet && !showAvatarSheet && (
            <button
              onClick={() => router.back()}
              className="platinum-ios-btn-glass flex items-center justify-center w-10 h-10 -ml-1.5 rounded-full transition-colors"
              aria-label={t('common_back') || 'Orqaga'}
            >
              <ChevronLeft className="h-[21px] w-[21px]" strokeWidth={2.1} />
            </button>
          )}

          <div className="flex-1 flex items-center justify-center px-3">
            {showLargeTitle && largeTitle && (
              <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] transition-opacity duration-200 opacity-100">{largeTitle}</h1>
            )}
            {!showLargeTitle && largeTitle && (
              <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--text-primary)] transition-opacity duration-200 opacity-0 pointer-events-none">{largeTitle}</h1>
            )}
          </div>

          <div className="flex items-center justify-end w-10 h-10">
            {!showBackButton && (
              <button
                onClick={() => setShowAvatarSheet(true)}
                className="platinum-ios-btn-glass flex h-9 w-9 items-center justify-center rounded-full transition-colors"
                aria-label={t('common_profile') || 'Profil'}
              >
                <User className="h-[18px] w-[18px]" strokeWidth={1.8} />
              </button>
            )}
          </div>
        </div>

        {/* Large title in content area — removed duplicate absolute block */}
      </header>

      {/* Content area with padding for navbar and tabbar + horizontal padding 16px */}
      <main
        ref={contentRef}
        className="ios-content ios-safe-bottom pb-[calc(90px+env(safe-area-inset-bottom,0))] pt-[calc(44px+env(safe-area-inset-top,0))] px-4"
        style={{ minHeight: '100dvh' }}
      >
        {children}
      </main>

      {/* Tab Bar */}
      <nav
        className="platinum-tabbar fixed bottom-0 left-0 right-0 z-[1001] ios-safe-bottom flex items-center justify-around h-[calc(52px+env(safe-area-inset-bottom,0))] px-2"
        style={{ height: 'calc(52px + env(safe-area-inset-bottom, 0px))' }}
        aria-label={t('common_navigation') || 'Navigatsiya'}
      >
        {visibleTabs.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              'relative flex flex-col items-center justify-center gap-[3px] px-2 pt-1.5 pb-1 h-full min-w-[60px] transition-colors',
              isActiveTab(tab.href)
                ? 'platinum-tab-active'
                : 'text-[var(--text-muted)]'
            )}
            aria-current={isActiveTab(tab.href) ? 'page' : undefined}
            onClick={() => setShowLargeTitle(true)}
          >
            <tab.icon className="h-[22px] w-[22px]" strokeWidth={isActiveTab(tab.href) ? 2.05 : 1.75} aria-hidden="true" />
            <span className="text-[10px] font-medium leading-none tracking-[0.005em]">{t(tab.labelKey)}</span>
            {tab.badge && tab.badge > 0 && (
              <span className="absolute top-1 right-2 min-w-[16px] h-4 rounded-full bg-[var(--error)] text-white text-[10px] font-semibold flex items-center justify-center px-1.5">
                {tab.badge > 99 ? '99+' : tab.badge}
              </span>
            )}
          </Link>
        ))}

        {/* More tab */}
        <button
          onClick={() => setShowMoreSheet(true)}
          className={cn(
            'flex flex-col items-center justify-center gap-[3px] px-2 pt-1.5 pb-1 h-full min-w-[60px] transition-colors',
            'text-[var(--text-muted)]'
          )}
          aria-label={t('common_more') || 'Yana'}
        >
          <MoreHorizontal className="h-[22px] w-[22px]" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-none tracking-[0.005em]">{t('common_more') || 'Yana'}</span>
        </button>
      </nav>

      {/* More Sheet */}
      {showMoreSheet && (
        <>
          <div
            className="ios-sheet-backdrop"
            onClick={() => setShowMoreSheet(false)}
            aria-hidden="true"
          />
          <div className="ios-sheet" role="dialog" aria-modal="true" aria-label={t('common_more') || 'Yana'}>
            <div className="ios-sheet-handle" />
            <div className="ios-sheet-header">
              <h2 className="ios-sheet-title">{t('common_more') || 'Yana'}</h2>
              <button
                className="ios-sheet-close"
                onClick={() => setShowMoreSheet(false)}
                aria-label={t('common_close') || 'Yopish'}
              >
                <X className="h-[18px] w-[18px]" strokeWidth={2} />
              </button>
            </div>
            <div className="ios-sheet-content">
              {/* Profile section */}
              <div className="flex items-center gap-4 p-4 border-b border-[var(--border-secondary)]">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-surface)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                  <User className="h-[22px] w-[22px] text-[var(--text-secondary)]" strokeWidth={1.7} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[var(--ios-text-primary)] truncate">{user?.fullName || t('common_user') || 'Foydalanuvchi'}</p>
                  <p className="text-sm text-[var(--ios-text-secondary)] capitalize">{ROLE_LABELS[userRole] || userRole}</p>
                </div>
              </div>

              {/* Additional tabs */}
              {moreTabs.length > 0 && (
                <>
                  <div className="ios-inset-group-header">{t('nav_group_main') || 'Asosiy'}</div>
                  {moreTabs.map((tab) => (
                    <Link
                      key={tab.href}
                      href={tab.href}
                      className="ios-inset-row"
                      onClick={() => setShowMoreSheet(false)}
                    >
                      <div className="ios-inset-row-content">
                        <p className="ios-inset-row-title">{t(tab.labelKey)}</p>
                      </div>
                      <tab.icon className="h-[19px] w-[19px] text-[var(--ios-text-secondary)]" strokeWidth={1.8} aria-hidden="true" />
                      <ChevronRight className="h-[14px] w-[14px] text-[var(--ios-text-dim)]" strokeWidth={2.2} />
                    </Link>
                  ))}
                </>
              )}

              {/* All groups from sidebar */}
              {groups.map((group, gi) => (
                <div key={group.titleKey} className="mt-6">
                  <div className="ios-inset-group-header">{t(group.titleKey)}</div>
                  <div className="ios-inset-group">
                    {group.items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="ios-inset-row"
                        onClick={() => setShowMoreSheet(false)}
                      >
                        <div className="ios-inset-row-content">
                          <p className="ios-inset-row-title">{t(item.labelKey)}</p>
                        </div>
                        <item.icon className="h-[19px] w-[19px] text-[var(--ios-text-secondary)]" strokeWidth={1.8} aria-hidden="true" />
                        <ChevronRight className="h-[14px] w-[14px] text-[var(--ios-text-dim)]" strokeWidth={2.2} />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}

              {/* Logout */}
              <div className="mt-6 pt-4 border-t border-[var(--ios-border-primary)]">
                <button
                  onClick={handleLogout}
                  className="ios-btn ios-btn-destructive w-full"
                >
                  <LogOut className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
                  {t('common_logout') || 'Chiqish'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Avatar/Profile Sheet */}
      {showAvatarSheet && (
        <>
          <div
            className="ios-sheet-backdrop"
            onClick={() => setShowAvatarSheet(false)}
            aria-hidden="true"
          />
          <div className="ios-sheet" role="dialog" aria-modal="true" aria-label={t('common_profile') || 'Profil'}>
            <div className="ios-sheet-handle" />
            <div className="ios-sheet-header">
              <h2 className="ios-sheet-title">{t('common_profile') || 'Profil'}</h2>
              <button
                className="ios-sheet-close"
                onClick={() => setShowAvatarSheet(false)}
                aria-label={t('common_close') || 'Yopish'}
              >
                <X className="h-[18px] w-[18px]" strokeWidth={2} />
              </button>
            </div>
            <div className="ios-sheet-content">
              <div className="flex flex-col items-center gap-4 p-4 border-b border-[var(--border-secondary)]">
                <div className="flex h-24 w-24 items-center justify-center rounded-[26px] border border-[var(--border-primary)] bg-[var(--bg-surface)] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_18px_36px_-22px_rgba(0,0,0,0.9)]">
                  <User className="h-11 w-11 text-[var(--text-secondary)]" strokeWidth={1.5} />
                </div>
                <div>
                  <p className="font-semibold text-[var(--ios-text-primary)] text-lg">{user?.fullName || t('common_user') || 'Foydalanuvchi'}</p>
                  <p className="text-sm text-[var(--ios-text-secondary)] capitalize">{ROLE_LABELS[userRole] || userRole}</p>
                  <p className="text-sm text-[var(--ios-text-muted)] mt-1">{user?.email || ''}</p>
                </div>
              </div>

              <div className="ios-inset-group mt-4">
                <Link
                  href={`${visibleTabs[0]?.href || '/operator'}/settings`}
                  className="ios-inset-row"
                  onClick={() => setShowAvatarSheet(false)}
                >
                  <div className="ios-inset-row-content">
                    <p className="ios-inset-row-title">{t('nav_settings') || 'Sozlamalar'}</p>
                  </div>
                  <Settings className="h-[19px] w-[19px] text-[var(--ios-text-secondary)]" strokeWidth={1.8} aria-hidden="true" />
                  <ChevronRight className="h-[14px] w-[14px] text-[var(--ios-text-dim)]" strokeWidth={2.2} />
                </Link>
                <Link
                  href={`${visibleTabs[0]?.href || '/operator'}/notifications`}
                  className="ios-inset-row"
                  onClick={() => setShowAvatarSheet(false)}
                >
                  <div className="ios-inset-row-content">
                    <p className="ios-inset-row-title">{t('nav_notifications') || 'Bildirishnomalar'}</p>
                  </div>
                  <Bell className="h-[19px] w-[19px] text-[var(--ios-text-secondary)]" strokeWidth={1.8} aria-hidden="true" />
                  <ChevronRight className="h-[14px] w-[14px] text-[var(--ios-text-dim)]" strokeWidth={2.2} />
                </Link>
              </div>

              <div className="ios-inset-group mt-4">
                <div className="ios-inset-group-header">{t('common_appearance') || 'Ko\'rinish'}</div>
                <div className="ios-inset-row">
                  <div className="ios-inset-row-content">
                    <p className="ios-inset-row-title">{t('settings_theme') || 'Mavzu'}</p>
                    <p className="ios-inset-row-subtitle">
                      {theme === 'dark' ? (t('settings_dark') || 'Qorong\'i') : (t('settings_light') || 'Yorug\'i')}
                    </p>
                  </div>
                  <button
                    onClick={toggleTheme}
                    className="ios-switch"
                    aria-label={t('settings_theme') || 'Mavzu'}
                  >
                    <input type="checkbox" checked={theme === 'dark'} readOnly />
                    <span className="ios-switch-track" />
                    <span className="ios-switch-thumb" />
                  </button>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[var(--ios-border-primary)]">
                <button
                  onClick={handleLogout}
                  className="ios-btn ios-btn-destructive w-full"
                >
                  <LogOut className="h-[18px] w-[18px]" strokeWidth={1.9} aria-hidden="true" />
                  {t('common_logout') || 'Chiqish'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}