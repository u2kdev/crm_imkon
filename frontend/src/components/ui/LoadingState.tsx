'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Loader2, RefreshCw } from 'lucide-react';

export interface LoadingStateProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  label?: string;
  className?: string;
  overlay?: boolean;
  inline?: boolean;
}

const sizeClasses = {
  sm: 'h-4 w-4',
  md: 'h-8 w-8',
  lg: 'h-12 w-12',
  xl: 'h-16 w-16',
};

export function LoadingState({
  size = 'md',
  label,
  className,
  overlay = false,
  inline = false,
}: LoadingStateProps) {
  const content = (
    <div className={cn('flex flex-col items-center gap-3', inline && 'inline-flex', className)}>
      <Loader2 className={cn('animate-spin text-[var(--accent-primary)]', sizeClasses[size])} aria-hidden="true" />
      {label && <span className="text-body-sm text-[var(--text-secondary)]">{label}</span>}
    </div>
  );

  if (overlay) {
    return (
      <div className={cn(
        'fixed inset-0 z-[var(--z-toast)] flex items-center justify-center',
        'bg-[var(--bg-primary)]/80 backdrop-blur-sm',
        className,
      )}>
        {content}
      </div>
    );
  }

  return content;
}

export interface LoadingOverlayProps {
  isLoading: boolean;
  children: ReactNode;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function LoadingOverlay({ isLoading, children, label, size = 'md' }: LoadingOverlayProps) {
  return (
    <div className="relative">
      {children}
      {isLoading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg-primary)]/70 backdrop-blur-sm rounded-xl">
          <LoadingState size={size} label={label} />
        </div>
      )}
    </div>
  );
}

export interface PageLoadingProps {
  label?: string;
}

export function PageLoading({ label = 'Yuklanmoqda...' }: PageLoadingProps) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4">
      <LoadingState size="lg" label={label} />
    </div>
  );
}

export interface ButtonLoadingProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  isLoading: boolean;
  children: ReactNode;
  loadingLabel?: string;
}

export function ButtonLoading({ isLoading, children, loadingLabel, disabled, className, ...props }: ButtonLoadingProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2',
        'px-4 py-2.5 rounded-xl',
        'font-medium text-body',
        'transition-colors duration-[var(--transition-fast)]',
        'focus-visible:outline-[2px] focus-visible:outline-[var(--accent-primary)] focus-visible:outline-offset-2',
        disabled || isLoading ? 'opacity-50 cursor-not-allowed' : '',
        className,
      )}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>{loadingLabel || 'Yuklanmoqda...'}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export interface RefreshButtonProps {
  onRefresh: () => void;
  isLoading?: boolean;
  label?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const refreshSizeClasses = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
};

const refreshIconSize = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

export function RefreshButton({ onRefresh, isLoading, label, className, size = 'md' }: RefreshButtonProps) {
  return (
    <button
      onClick={onRefresh}
      disabled={isLoading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl',
        'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
        'hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
        'active:bg-[var(--bg-tertiary)]',
        'transition-colors duration-[var(--transition-fast)]',
        'focus-visible:outline-[2px] focus-visible:outline-[var(--accent-primary)] focus-visible:outline-offset-2',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        refreshSizeClasses[size],
        className,
      )}
      aria-busy={isLoading}
      aria-label={label || 'Yangilash'}
    >
      <RefreshCw
        className={cn(
          'transition-transform duration-[var(--transition-fast)]',
          isLoading && 'animate-spin',
          refreshIconSize[size],
        )}
        aria-hidden="true"
      />
      {label && <span className="text-body-sm font-medium">{label}</span>}
    </button>
  );
}