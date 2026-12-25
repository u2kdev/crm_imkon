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
    <section className={cn('flex items-center justify-between gap-3 pt-1', className)}>
      <div className="min-w-0">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ios-text-muted)]">
          {Icon && <Icon className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={1.9} />}
          <span className="truncate">{roleLabel} · {todayFormatted}</span>
        </p>
        <h1 className="mt-1.5 truncate text-[24px] font-semibold leading-[1.12] tracking-[-0.03em] text-[var(--ios-text-primary)]">
          {greeting}{userName ? `, ${userName}` : ''}
        </h1>
      </div>
      {onRefresh && (
        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="platinum-ios-btn-glass flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-50"
          aria-label="Yangilash"
        >
          <RefreshCw className={cn('h-[17px] w-[17px]', refreshing && 'animate-spin')} strokeWidth={1.9} />
        </button>
      )}
    </section>
  );
}