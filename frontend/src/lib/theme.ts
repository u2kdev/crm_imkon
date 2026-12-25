export type AppTheme = 'light' | 'dark';

export const THEME_COLORS: Record<AppTheme, string> = {
  light: '#F5F5F7',
  dark: '#07080A',
};

/**
 * Stage 6.4: single place that applies the theme class, browser color-scheme
 * and the mobile browser chrome color (`<meta name="theme-color">`).
 */
export function applyThemeToDocument(theme: AppTheme): void {
  if (typeof document === 'undefined') return;

  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(theme);
  root.style.colorScheme = theme;

  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = THEME_COLORS[theme];
}

/** Theme persisted by the zustand `theme-storage` store. */
export function readPersistedTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const raw = window.localStorage.getItem('theme-storage');
    if (!raw) return 'dark';
    const parsed = JSON.parse(raw);
    const theme = parsed?.state?.theme;
    return theme === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}
