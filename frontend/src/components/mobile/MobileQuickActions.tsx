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
    <div className={cn('grid grid-cols-4 gap-2', className)}>
      {items.map((item) => {
        const Icon = item.icon;
        const isAccent = item.tone === 'accent';
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'platinum-tile flex min-w-0 flex-col items-center gap-2 rounded-2xl border px-1.5 py-3 transition-all active:scale-[0.97]',
              'bg-[var(--ios-bg-card)] border-[var(--ios-border-card)]',
              'hover:border-[var(--ios-border-hover)]'
            )}
          >
            <span
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-[11px] border',
                isAccent
                  ? 'border-[rgba(10,132,255,0.28)] bg-[var(--ios-accent-muted)] text-[var(--ios-accent-primary)] shadow-[0_0_18px_-6px_rgba(10,132,255,0.55)]'
                  : 'border-[var(--ios-border-card)] bg-[var(--ios-bg-surface)] text-[var(--text-secondary)]'
              )}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <span className="line-clamp-2 w-full text-center text-[11px] font-medium leading-[1.2] text-[var(--ios-text-primary)]">
              {item.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}