'use client';

import Link from 'next/link';
import { ReactNode, forwardRef } from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MobileKpiTileProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: 'accent' | 'neutral' | 'positive' | 'negative' | (string & {});
  hint?: ReactNode;
  href?: string;
  progress?: number; // 0..100
}

const TONE_STYLES: Record<string, { bg: string; color: string }> = {
  accent: {
    bg: 'var(--ios-accent-muted)',
    color: 'var(--ios-accent-primary)',
  },
  neutral: {
    bg: 'var(--ios-bg-surface)',
    color: 'var(--text-secondary)',
  },
  positive: {
    bg: 'var(--success-soft)',
    color: 'var(--ios-success)',
  },
  negative: {
    bg: 'var(--error-soft)',
    color: 'var(--ios-error)',
  },
};

export const MobileKpiTile = forwardRef<HTMLAnchorElement, MobileKpiTileProps>(
  ({ label, value, icon: Icon, tone = 'neutral', hint, href, progress }, ref) => {
    const style = TONE_STYLES[tone] || TONE_STYLES.neutral;

    const inner = (
      <>
        <div className="flex w-full items-start justify-between gap-1.5">
          <p className="min-w-0 flex-1 break-words text-[11.5px] font-medium leading-[1.25] text-[var(--ios-text-secondary)]">
            {label}
          </p>
          <span
            className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-[8px] border border-[var(--ios-border-card)]"
            style={{ background: style.bg, color: style.color }}
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
          </span>
        </div>

        <div className="flex items-end gap-2 w-full min-w-0">
          <p
            className={cn(
              'max-w-full font-semibold leading-none tracking-[-0.03em] tabular-nums text-[var(--ios-text-primary)]',
              typeof value === 'string' && value.length > 8
                ? 'text-[15px] leading-tight break-words'
                : typeof value === 'string' && value.length > 5
                  ? 'text-[19px] leading-tight'
                  : 'text-[25px]'
            )}
          >
            {value}
          </p>
        </div>

        {typeof progress === 'number' && (
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full" style={{ background: 'var(--ios-bg-surface)' }}>
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${Math.max(0, Math.min(100, progress))}%`, background: style.color }}
            />
          </div>
        )}
        {hint && (
          <p className="w-full truncate text-[10.5px] leading-[1.25] text-[var(--ios-text-muted)]">{hint}</p>
        )}
      </>
    );

    const sharedClass = cn(
      'platinum-tile group flex flex-col items-start gap-1.5 overflow-hidden rounded-2xl border p-3 transition-all active:scale-[0.985]',
      'border-[var(--ios-border-card)] hover:border-[var(--ios-border-hover)]',
      'bg-[var(--ios-bg-card)]'
    );

    if (href) {
      return (
        <Link
          ref={ref}
          href={href}
          className={cn(sharedClass, 'cursor-pointer active:bg-[var(--ios-bg-card-hover)]')}
        >
          {inner}
        </Link>
      );
    }

    return (
      <div ref={ref as React.Ref<HTMLDivElement>} className={sharedClass}>
        {inner}
      </div>
    );
  }
);

MobileKpiTile.displayName = 'MobileKpiTile';