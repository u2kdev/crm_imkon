'use client';

import Link from 'next/link';
import { ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface QuickActionItem {
  label: string;
  href: string;
  icon: LucideIcon;
  tone?: 'accent' | 'neutral';
}

interface MobileQuickActionsProps {
  items: QuickActionItem[];
  className?: string;
}

export function MobileQuickActions({ items, className }: MobileQuickActionsProps) {
  return (
    <div className={cn('flex gap-2 overflow-x-auto pb-2 px-1 scrollbar-hide', className)}>
      {items.map((item) => {
        const Icon = item.icon;
        const isAccent = item.tone === 'accent';
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'flex flex-col items-center gap-2 min-w-[78px] px-3 py-3 rounded-2xl border transition-colors',
              'bg-[var(--ios-bg-card)] border-[var(--ios-border-card)]',
              'hover:bg-[var(--ios-bg-card-hover)] hover:border-[var(--ios-border-hover)] active:bg-[var(--ios-bg-card-hover)]'
            )}
          >
            <span
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-[11px]',
                isAccent
                  ? 'bg-[var(--ios-accent-muted)] text-[var(--ios-accent-primary)]'
                  : 'bg-[var(--ios-bg-surface)] text-[var(--ios-text-secondary)]'
              )}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium leading-tight text-center whitespace-nowrap text-[var(--ios-text-primary)]">
              {item.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}