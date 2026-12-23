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
        <p className="text-[12px] font-medium text-[var(--ios-text-muted)] flex items-center gap-1.5">
          {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />}
          <span>{roleLabel} · {todayFormatted}</span>
        </p>
        <h1 className="mt-1 text-[22px] font-bold leading-tight tracking-[-0.025em] text-[var(--ios-text-primary)] truncate">
          {greeting}{userName ? `, ${userName}` : ''}
        </h1>
      </div>
      {onRefresh && (
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[var(--ios-bg-surface)] text-[var(--ios-text-secondary)] transition-colors hover:text-[var(--ios-text-primary)] active:bg-[var(--ios-bg-hover)] disabled:opacity-50"
          aria-label="Yangilash"
        >
          <RefreshCw className={cn('h-[17px] w-[17px]', refreshing && 'animate-spin')} strokeWidth={1.9} />
        </button>
      )}
    </section>
  );
}