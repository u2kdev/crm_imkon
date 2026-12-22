'use client';

import { useCallback } from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon, RefreshCw } from 'lucide-react';

interface MobileWelcomeStripProps {
  greeting: string;
  userName?: string;
  roleLabel: string;
  todayFormatted: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  icon?: LucideIcon;
  className?: string;
}

export function MobileWelcomeStrip({
  greeting,
  userName,
  roleLabel,
  todayFormatted,
  onRefresh,
  refreshing,
  icon: Icon,
  className,
}: MobileWelcomeStripProps) {
  const handleRefresh = useCallback(() => {
    onRefresh?.();
  }, [onRefresh]);

  return (
    <section className={cn('flex items-center justify-between gap-2', className)}>
      <div className="min-w-0">
        <p className="text-[11px] font-medium text-[var(--ios-text-muted)] flex items-center gap-1.5">
          {Icon && <Icon className="h-3 w-3" strokeWidth={2} />}
          <span>{roleLabel} · {todayFormatted}</span>
        </p>
        <h1 className="mt-0.5 text-[20px] font-semibold leading-tight text-[var(--ios-text-primary)] truncate">
          {greeting}{userName ? `, ${userName}` : ''}
        </h1>
      </div>
      {onRefresh && (
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-[var(--ios-border-primary)] bg-[var(--ios-bg-surface)] text-[var(--ios-text-muted)] transition-colors hover:text-[var(--ios-text-primary)] hover:border-[var(--ios-border-hover)] disabled:opacity-50"
          aria-label="Yangilash"
        >
          <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} strokeWidth={2} />
        </button>
      )}
    </section>
  );
}