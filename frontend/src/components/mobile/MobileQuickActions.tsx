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
              'flex flex-col items-center gap-1.5 min-w-[72px] px-3 py-2.5 rounded-xl border transition-colors',
              'bg-[var(--ios-bg-card)]',
              isAccent
                ? 'border-[var(--ios-accent-muted)] text-[var(--ios-accent-primary)]'
                : 'border-[var(--ios-border-card)] text-[var(--ios-text-secondary)] hover:border-[var(--ios-border-hover)] hover:text-[var(--ios-text-primary)]'
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
            <span className="text-[11px] font-medium leading-tight text-center whitespace-nowrap">
              {item.label}
            </span>
          </Link>
        );
      })}
    </div>
  );
}