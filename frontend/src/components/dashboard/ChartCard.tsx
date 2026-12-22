'use client';

import { ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ChartCardProps {
  title?: string;
  subtitle?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function ChartCard({
  title,
  subtitle,
  icon: Icon,
  actions,
  children,
  className,
  bodyClassName,
}: ChartCardProps) {
  return (
    <section
      className={cn(
        'flex min-w-0 flex-col rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 sm:p-5',
        className,
      )}
    >
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {Icon && (
              <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-[var(--accent-muted)] bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                <Icon className="h-[15px] w-[15px]" />
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h2 className="truncate text-[14px] font-semibold tracking-[-0.012em] text-[var(--text-primary)]">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="mt-0.5 truncate text-[11.5px] text-[var(--text-muted)]">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div className="flex max-w-full flex-shrink-0 flex-wrap items-center gap-1.5">{actions}</div>}
        </div>
      )}
      <div className={cn('min-w-0 flex-1', bodyClassName)}>{children}</div>
    </section>
  );
}

export function SegmentTabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <div className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors',
              active
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'py-6' : 'py-10',
      )}
    >
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
        <Icon className="h-5 w-5" />
      </span>
      <p className="text-[13.5px] font-medium text-[var(--text-secondary)]">{title}</p>
      {description && (
        <p className="mt-1 max-w-[280px] text-[12px] text-[var(--text-muted)]">{description}</p>
      )}
    </div>
  );
}
