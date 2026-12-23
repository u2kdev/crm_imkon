'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';
import Link from 'next/link';

interface MobileChartPreviewProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  children: ReactNode;
  action?: { label: string; href: string };
  className?: string;
}

export function MobileChartPreview({
  title,
  subtitle,
  icon: Icon,
  children,
  action,
  className,
}: MobileChartPreviewProps) {
  return (
    <div className={cn('rounded-2xl border border-[var(--ios-border-card)] bg-[var(--ios-bg-card)] p-4', className)}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {Icon && (
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[10px] bg-[var(--ios-accent-muted)] text-[var(--ios-accent-primary)]">
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </span>
          )}
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ios-text-primary)]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[12px] text-[var(--ios-text-muted)]">{subtitle}</p>}
          </div>
        </div>
        {action && (
          <Link
            href={action.href}
            className="flex-shrink-0 pt-0.5 text-[13px] font-medium text-[var(--ios-accent-primary)] hover:underline"
          >
            {action.label}
          </Link>
        )}
      </div>
      <div className="min-h-[160px] w-full">{children}</div>
    </div>
  );
}