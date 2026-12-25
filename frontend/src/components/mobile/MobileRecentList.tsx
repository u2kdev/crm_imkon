'use client';

import Link from 'next/link';
import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon, ChevronRight } from 'lucide-react';

export interface RecentListItem {
  title: string;
  subtitle?: string;
  meta?: string;
  href: string;
  icon?: LucideIcon;
  tone?: 'accent' | 'neutral' | 'positive' | 'negative' | (string & {});
}

interface MobileRecentListProps {
  title: string;
  items: RecentListItem[];
  action?: { label: string; href: string };
  icon?: LucideIcon;
  className?: string;
  maxItems?: number;
}

const TONE_COLORS: Record<string, string> = {
  accent: 'var(--ios-accent-primary)',
  neutral: 'var(--ios-text-secondary)',
  positive: 'var(--ios-success)',
  negative: 'var(--ios-error)',
};

const TONE_BG: Record<string, string> = {
  accent: 'var(--ios-accent-muted)',
  neutral: 'var(--ios-bg-surface)',
  positive: 'var(--success-soft)',
  negative: 'var(--error-soft)',
};

export function MobileRecentList({
  title,
  items,
  action,
  icon: Icon,
  className,
  maxItems = 4,
}: MobileRecentListProps) {
  const displayItems = items.slice(0, maxItems);

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.015em] text-[var(--ios-text-primary)]">
          {Icon && <Icon className="h-[17px] w-[17px] text-[var(--ios-accent-primary)]" strokeWidth={1.9} />}
          {title}
        </h3>
        {action && (
          <Link
            href={action.href}
            className="text-[12.5px] font-semibold text-[var(--ios-accent-primary)] hover:underline"
          >
            {action.label}
          </Link>
        )}
      </div>
      {displayItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--ios-border-card)] bg-[var(--ios-bg-surface)] p-4 text-center">
          <p className="text-[13px] text-[var(--ios-text-muted)]">Ma&apos;lumot yo&apos;q</p>
        </div>
      ) : (
        <div className="platinum-tile overflow-hidden rounded-2xl border border-[var(--ios-border-card)] bg-[var(--ios-bg-card)] divide-y divide-[var(--ios-border-card)]">
          {displayItems.map((item, idx) => {
            const tone = item.tone || 'neutral';
            return (
              <Link
                key={item.href + idx}
                href={item.href}
                className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-[var(--ios-bg-card-hover)] active:bg-[var(--ios-bg-card-hover)]"
              >
                {item.icon && (
                  <span
                    className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px]"
                    style={{
                      background: TONE_BG[tone],
                      color: TONE_COLORS[tone],
                    }}
                  >
                    <item.icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[15px] font-medium tracking-[-0.01em] text-[var(--ios-text-primary)]">
                    {item.title}
                  </p>
                  {item.subtitle && (
                    <p className="mt-0.5 truncate text-[12px] text-[var(--ios-text-muted)]">{item.subtitle}</p>
                  )}
                </div>
                {item.meta && (
                  <span
                    className="flex-shrink-0 text-[12px] font-medium"
                    style={{ color: TONE_COLORS[tone] }}
                  >
                    {item.meta}
                  </span>
                )}
                <ChevronRight className="h-4 w-4 flex-shrink-0 text-[var(--ios-text-dim)]" strokeWidth={2} />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}