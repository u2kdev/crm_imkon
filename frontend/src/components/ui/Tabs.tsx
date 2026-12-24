'use client';

import { useState, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TabItem {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  badge?: number | string;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  variant?: 'default' | 'pills' | 'underline' | 'segmented';
  fullWidth?: boolean;
}

export function Tabs({
  items,
  value,
  onChange,
  className,
  variant = 'default',
  fullWidth = false,
}: TabsProps) {
  const variantStyles = {
    default: `
      flex gap-1 bg-[var(--bg-surface)] p-1 rounded-xl
      border border-[var(--border-card)]
    `,
    pills: `
      flex gap-2
    `,
    underline: `
      flex gap-6 border-b border-[var(--border-secondary)]
      pb-1
    `,
    segmented: `
      flex gap-1 bg-[var(--bg-surface)] p-1 rounded-xl
      border border-[var(--border-primary)]
    `,
  };

  const tabStyles = {
    default: `
      px-4 py-2.5 rounded-lg
      text-body-sm font-medium
      text-[var(--text-secondary)]
      hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]
      transition-colors duration-[var(--transition-fast)]
      data-[selected]:bg-[var(--bg-card)] data-[selected]:text-[var(--accent-primary)]
      data-[selected]:shadow-sm
    `,
    pills: `
      px-4 py-2.5 rounded-xl
      text-body-sm font-medium
      text-[var(--text-secondary)]
      hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]
      transition-colors duration-[var(--transition-fast)]
      data-[selected]:bg-[var(--accent-primary)] data-[selected]:text-white
      data-[selected]:shadow-[var(--shadow-sm)]
    `,
    underline: `
      pb-2
      text-body-sm font-medium
      text-[var(--text-muted)]
      hover:text-[var(--text-primary)]
      transition-colors duration-[var(--transition-fast)]
      data-[selected]:text-[var(--accent-primary)]
      data-[selected]:border-b-2 data-[selected]:border-[var(--accent-primary)]
      data-[selected]:pb-2
    `,
    segmented: `
      px-4 py-2.5 rounded-lg
      text-body-sm font-medium
      text-[var(--text-secondary)]
      hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]
      transition-colors duration-[var(--transition-fast)]
      data-[selected]:bg-[var(--bg-card)] data-[selected]:text-[var(--accent-primary)]
      data-[selected]:shadow-sm
    `,
  };

  return (
    <div
      className={cn(
        'inline-flex',
        fullWidth && 'w-full',
        variantStyles[variant],
        className,
      )}
      role="tablist"
      aria-label="Tabs"
    >
      {items.map((item) => (
        <button
          key={item.value}
          role="tab"
          aria-selected={value === item.value}
          aria-controls={`tabpanel-${item.value}`}
          id={`tab-${item.value}`}
          onClick={() => !item.disabled && onChange(item.value)}
          disabled={item.disabled}
          className={cn(
            'flex items-center gap-2 whitespace-nowrap',
            'focus-visible:outline-[2px] focus-visible:outline-[var(--accent-primary)] focus-visible:outline-offset-2',
            'disabled:opacity-40 disabled:cursor-not-allowed',
            tabStyles[variant],
            fullWidth && 'flex-1 justify-center',
          )}
          data-selected={value === item.value}
        >
          {item.icon && <span className="flex-shrink-0 h-4 w-4">{item.icon}</span>}
          {item.label}
          {Number(item.badge) > 0 && (
            <span className={cn(
              'flex items-center justify-center min-w-[18px] h-5 rounded-full',
              'text-[10px] font-semibold',
              variant === 'pills' && value === item.value
                ? 'bg-white/20 text-white'
                : 'bg-[var(--accent-muted)] text-[var(--accent-primary)]'
            )}>
              {Number(item.badge) > 99 ? '99+' : item.badge}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

// TabPanels for content
export interface TabPanelsProps {
  children: ReactNode;
  className?: string;
}

export function TabPanels({ children, className }: TabPanelsProps) {
  return <div className={cn('mt-4', className)}>{children}</div>;
}

export interface TabPanelProps {
  value: string;
  selected: string;
  children: ReactNode;
  className?: string;
}

export function TabPanel({ value, selected, children, className }: TabPanelProps) {
  if (value !== selected) return null;

  return (
    <div
      role="tabpanel"
      id={`tabpanel-${value}`}
      aria-labelledby={`tab-${value}`}
      className={cn('animate-fade-in', className)}
    >
      {children}
    </div>
  );
}