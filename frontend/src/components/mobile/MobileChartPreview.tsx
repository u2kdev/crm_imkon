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
    <div className={cn('rounded-2xl border bg-[var(--ios-bg-card)] p-3', className)}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          {Icon && (
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border bg-[var(--ios-accent-muted)] text-[var(--ios-accent-primary)]"
              style={{ borderColor: 'var(--ios-border-primary)' }}
            >
              <Icon className="h-4 w-4" strokeWidth={2} />
            </span>
          )}
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold text-[var(--ios-text-primary)]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[11px] text-[var(--ios-text-muted)]">{subtitle}</p>}
          </div>
        </div>
        {action && (
          <Link
            href={action.href}
            className="flex items-center gap-1 text-[11px] font-semibold text-[var(--ios-accent-primary)] hover:underline"
          >
            {action.label}
          </Link>
        )}
      </div>
      <div className="min-h-[160px] w-full">{children}</div>
    </div>
  );
}