export interface TelegramWebAppUser {
  id?: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  language_code?: string;
}

export interface TelegramWebAppInstance {
  initData?: string;
  initDataUnsafe?: {
    user?: TelegramWebAppUser;
  };
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  disableVerticalSwipes?: () => void;
  close?: () => void;
}

export function getTelegramWebApp(): TelegramWebAppInstance | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    Telegram?: { WebApp?: TelegramWebAppInstance };
  };
  return win.Telegram?.WebApp || null;
}

/**
 * Wait until telegram-web-app.js is loaded and initialized by Telegram.
 * Resolves null when the page is opened outside the Telegram client.
 */
export function waitForTelegramWebApp(
  timeoutMs = 4000,
): Promise<TelegramWebAppInstance | null> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const check = () => {
      const app = getTelegramWebApp();
      if (app) {
        resolve(app);
        return;
      }
      if (Date.now() - startedAt >= timeoutMs) {
        resolve(null);
        return;
      }
      setTimeout(check, 60);
    };
    check();
  });
}

export function roleHomePath(role?: string | null): string {
  switch (role) {
    case 'ceo':
      return '/ceo';
    case 'rop':
      return '/rop';
    case 'admin':
      return '/admin';
    case 'operator':
      return '/operator';
    case 'user':
      return '/user';
    default:
      return '/login';
  }
}
