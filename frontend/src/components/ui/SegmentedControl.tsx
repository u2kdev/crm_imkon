'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface SegmentedControlOption {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface SegmentedControlProps {
  options: SegmentedControlOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeClasses = {
  sm: 'px-3 py-1.5 text-xs rounded-md',
  md: 'px-4 py-2 text-sm rounded-lg',
  lg: 'px-5 py-2.5 text-base rounded-xl',
};

const containerClasses = {
  sm: 'p-1 rounded-lg gap-0.5',
  md: 'p-1.5 rounded-xl gap-1',
  lg: 'p-2 rounded-2xl gap-1',
};

export function SegmentedControl({
  options,
  value,
  onChange,
  className,
  size = 'md',
}: SegmentedControlProps) {
  return (
    <div
      className={cn(
        'inline-flex',
        'bg-[var(--bg-surface)]',
        'border border-[var(--border-primary)]',
        containerClasses[size],
        className,
      )}
      role="group"
      aria-label="Segmented control"
    >
      {options.map((option) => (
        <button
          key={option.value}
          role="radio"
          aria-checked={value === option.value}
          aria-disabled={option.disabled}
          onClick={() => !option.disabled && onChange(option.value)}
          disabled={option.disabled}
          className={cn(
            'flex items-center justify-center gap-1.5',
            'font-medium transition-all duration-[var(--transition-fast)]',
            'focus-visible:outline-[2px] focus-visible:outline-[var(--accent-primary)] focus-visible:outline-offset-[-2px]',
            'disabled:opacity-40 disabled:cursor-not-allowed',
            sizeClasses[size],
            value === option.value
              ? 'bg-[var(--bg-card)] text-[var(--accent-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
          )}
        >
          {option.icon && <span className="h-4 w-4 flex-shrink-0">{option.icon}</span>}
          {option.label}
        </button>
      ))}
    </div>
  );
}