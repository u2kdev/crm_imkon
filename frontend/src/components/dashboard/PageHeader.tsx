'use client';

import { ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  eyebrow?: string;
  actions?: ReactNode;
  className?: string;
}

/**
 * Strict executive page header: flat surface, hairline border,
 * small monospace-style overline + tight title. No glow, no gradient.
 */
export function PageHeader({
  title,
  subtitle,
  icon: Icon,
  eyebrow,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-4 py-4 sm:px-5',
        className,
      )}
    >
      <div className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-[var(--accent-muted)] blur-3xl" />
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          {Icon && (
            <span className="hidden h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-[var(--accent-muted)] bg-[var(--accent-muted)] text-[var(--accent-primary)] sm:flex">
              <Icon className="h-[19px] w-[19px]" />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[var(--accent-primary)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                {eyebrow}
              </p>
            )}
            <h1 className="mt-1 truncate text-[22px] font-semibold leading-tight tracking-[-0.028em] text-[var(--text-primary)] sm:text-[26px]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 truncate text-[12.5px] text-[var(--text-muted)]">{subtitle}</p>
            )}
          </div>
        </div>
        {actions && <div className="flex flex-shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </section>
  );
}
