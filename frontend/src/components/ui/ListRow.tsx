'use client';

import React, { ReactNode, forwardRef } from 'react';
import { cn } from '@/lib/utils';
import { ChevronRight } from 'lucide-react';

export interface ListRowProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  href?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  subtitle?: string;
  meta?: string;
  badge?: ReactNode;
  disabled?: boolean;
  divider?: boolean;
  inset?: boolean;
}

const ListRow = forwardRef<HTMLAnchorElement | HTMLDivElement, ListRowProps>(
  (
    {
      children,
      className,
      onClick,
      href,
      leftIcon,
      rightIcon,
      subtitle,
      meta,
      badge,
      disabled,
      divider = true,
      inset = true,
    },
    ref,
  ) => {
    const Component = href ? 'a' : onClick ? 'button' : 'div';
    const isInteractive = href || onClick;

    return (
      <Component
        ref={ref as React.Ref<any>}
        href={href}
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'flex items-center gap-3',
          'px-4 py-3',
          'transition-colors duration-[var(--transition-fast)]',
          inset && 'px-4',
          !inset && 'px-0',
          divider && 'border-b border-[var(--border-secondary)] last:border-0',
          isInteractive && 'hover:bg-[var(--bg-hover)] active:bg-[var(--bg-tertiary)]',
          isInteractive && 'cursor-pointer',
          disabled && 'opacity-50 cursor-not-allowed',
          className,
        )}
        role={isInteractive ? 'button' : undefined}
        tabIndex={isInteractive && !disabled ? 0 : undefined}
        aria-disabled={disabled}
      >
        {leftIcon && (
          <div className="flex-shrink-0 h-10 w-10 rounded-xl bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-secondary)]">
            {leftIcon}
          </div>
        )}
        <div className={cn('flex-1 min-w-0', leftIcon && 'ml-0')}>
          <p className={cn('truncate text-[var(--text-primary)]', 'text-body font-medium')}>{children}</p>
          {subtitle && (
            <p className="truncate text-body-sm text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
          )}
        </div>
        {badge && <div className="flex-shrink-0 ml-2">{badge}</div>}
        {meta && <span className="flex-shrink-0 text-body-sm text-[var(--text-muted)] whitespace-nowrap ml-3">{meta}</span>}
        {rightIcon && (
          <span className="flex-shrink-0 text-[var(--text-muted)] ml-2">{rightIcon}</span>
        )}
        {isInteractive && !rightIcon && !disabled && (
          <ChevronRight className="flex-shrink-0 h-5 w-5 text-[var(--text-tertiary)] ml-2" aria-hidden="true" />
        )}
      </Component>
    );
  },
);

ListRow.displayName = 'ListRow';
export { ListRow };

// ListSection for grouped lists
export interface ListSectionProps {
  title: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}

export function ListSection({ title, children, className, action }: ListSectionProps) {
  return (
    <div className={cn('space-y-0', className)}>
      <div className="flex items-center justify-between px-4 py-3">
        <h4 className="text-section-title text-[var(--text-muted)]">{title}</h4>
        {action}
      </div>
      <div className="bg-[var(--bg-card)] border border-[var(--border-card)] rounded-2xl overflow-hidden">
        {children}
      </div>
    </div>
  );
}