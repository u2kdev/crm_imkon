'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import { ConfirmModal } from './Modal';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info';
}

export type ConfirmFn = (options: ConfirmOptions | string) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/**
 * Stage 6.2: promise-based replacement for native `confirm()`.
 * Usage: `if (!(await confirm({ title: '...', message: '...' }))) return;`
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((ok: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((input) => {
    const next = typeof input === 'string' ? { message: input } : input;
    // Cancel a pending dialog (if any) before opening a new one.
    resolverRef.current?.(false);
    setOptions(next);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const settle = useCallback((ok: boolean) => {
    resolverRef.current?.(ok);
    resolverRef.current = null;
    setOptions(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmModal
        isOpen={!!options}
        onClose={() => settle(false)}
        onConfirm={() => settle(true)}
        title={options?.title || 'Tasdiqlash'}
        message={options?.message || ''}
        confirmText={options?.confirmText}
        cancelText={options?.cancelText}
        variant={options?.variant || 'danger'}
      />
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (ctx) return ctx;
  // Fallback when rendered outside the provider (should not happen in the app).
  return async (input) => {
    if (typeof window === 'undefined') return false;
    const message =
      typeof input === 'string'
        ? input
        : `${input.title ? `${input.title}\n` : ''}${input.message}`;
    return window.confirm(message);
  };
}
