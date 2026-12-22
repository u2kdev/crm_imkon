'use client';

import Link from 'next/link';
import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

export interface RecentListItem {
  title: string;
  subtitle?: string;
  meta?: string;
  href: string;
  icon?: LucideIcon;
  tone?: 'accent' | 'neutral' | 'positive' | 'negative';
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
  neutral: 'var(--ios-text-muted)',
  positive: 'var(--ios-success)',
  negative: 'var(--ios-error)',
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
        <h3 className="text-[15px] font-semibold text-[var(--ios-text-primary)] flex items-center gap-2">
          {Icon && <Icon className="h-4 w-4 text-[var(--ios-accent-primary)]" strokeWidth={2} />}
          {title}
        </h3>
        {action && (
          <Link
            href={action.href}
            className="text-[11px] font-semibold text-[var(--ios-accent-primary)] hover:underline"
          >
            {action.label}
          </Link>
        )}
      </div>
      {displayItems.length === 0 ? (
        <div className="rounded-xl border border-[var(--ios-border-card)] bg-[var(--ios-bg-surface)] p-4 text-center">
          <p className="text-[13px] text-[var(--ios-text-muted)]">Маълумот йўқ</p>
        </div>
      ) : (
        <div className="space-y-1">
          {displayItems.map((item, idx) => (
            <Link
              key={item.href + idx}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-xl border bg-[var(--ios-bg-card)] p-2.5 transition-colors',
                'hover:bg-[var(--ios-bg-card-hover)] hover:border-[var(--ios-border-hover)]'
              )}
            >
              {item.icon && (
                <span
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border"
                  style={{
                    background: 'var(--ios-accent-muted)',
                    color: TONE_COLORS[item.tone || 'neutral'],
                    borderColor: 'var(--ios-border-primary)',
                  }}
                >
                  <item.icon className="h-4 w-4" strokeWidth={2} />
                </span>
              )}
              <div className="flex-1 min-w-0">
                <p className="truncate text-[13px] font-medium text-[var(--ios-text-primary)]">
                  {item.title}
                </p>
                {item.subtitle && (
                  <p className="truncate text-[11px] text-[var(--ios-text-muted)]">{item.subtitle}</p>
                )}
              </div>
              {item.meta && (
                <span
                  className="flex-shrink-0 text-[11px] font-medium"
                  style={{ color: TONE_COLORS[item.tone || 'neutral'] }}
                >
                  {item.meta}
                </span>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}