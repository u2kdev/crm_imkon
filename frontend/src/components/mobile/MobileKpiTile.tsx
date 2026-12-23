'use client';

import Link from 'next/link';
import { ReactNode, ForwardedRef, forwardRef } from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MobileKpiTileProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: 'accent' | 'neutral' | 'positive' | 'negative';
  hint?: ReactNode;
  href?: string;
  progress?: number; // 0..100
}

const TONE_STYLES: Record<string, { bg: string; border: string; color: string }> = {
  accent: {
    bg: 'var(--ios-accent-muted)',
    border: 'var(--ios-border-primary)',
    color: 'var(--ios-accent-primary)',
  },
  neutral: {
    bg: 'var(--ios-bg-surface)',
    border: 'var(--ios-border-card)',
    color: 'var(--ios-text-secondary)',
  },
  positive: {
    bg: 'rgba(61,214,110,0.15)',
    border: 'rgba(61,214,110,0.3)',
    color: 'var(--ios-success)',
  },
  negative: {
    bg: 'rgba(255,90,79,0.15)',
    border: 'rgba(255,90,79,0.3)',
    color: 'var(--ios-error)',
  },
};

export const MobileKpiTile = forwardRef<HTMLAnchorElement, MobileKpiTileProps>(
  ({ label, value, icon: Icon, tone = 'neutral', hint, href, progress }, ref) => {
    const style = TONE_STYLES[tone] || TONE_STYLES.neutral;
    const Wrapper = href ? Link : 'a';
    const wrapperProps = href ? { href, ref } : { ref };

    return (
      <Wrapper
        {...wrapperProps}
        className={cn(
          'group flex flex-col items-start gap-2 rounded-xl border p-3 transition-colors',
          'hover:border-[var(--ios-border-hover)]',
          href && 'cursor-pointer',
          'bg-[var(--ios-bg-card)]'
        )}
        style={{ borderColor: style.border }}
      >
        <div className="flex items-start justify-between gap-2 w-full">
          <p className="text-[11px] font-medium leading-snug text-[var(--ios-text-muted)]">
            {label}
          </p>
          <span
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border"
            style={{ background: style.bg, color: style.color, borderColor: style.border }}
          >
            <Icon className="h-[15px] w-[15px]" />
          </span>
        </div>

        <div className="mt-1 flex items-end gap-2 w-full min-w-0">
          <p
            className={cn(
              'font-semibold leading-none tracking-[-0.02em] tabular-nums text-[var(--ios-text-primary)]',
              typeof value === 'string' && value.length > 8
                ? 'text-[14px] leading-tight break-words'
                : typeof value === 'string' && value.length > 5
                  ? 'text-[17px] leading-tight'
                  : 'text-[22px]'
            )}
          >
            {value}
          </p>
        </div>

        {typeof progress === 'number' && (
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full" style={{ background: 'var(--ios-bg-surface)' }}>
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{ width: `${Math.max(0, Math.min(100, progress))}%`, background: style.color }}
            />
          </div>
        )}
        {hint && (
          <p className="mt-1 truncate text-[11px] text-[var(--ios-text-muted)]">{hint}</p>
        )}
      </Wrapper>
    );
  }
);

MobileKpiTile.displayName = 'MobileKpiTile';