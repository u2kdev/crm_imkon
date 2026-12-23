'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical';
  className?: string;
  children?: ReactNode;
  dashed?: boolean;
  thickness?: 'hairline' | 'thin' | 'medium';
}

const thicknessClasses = {
  hairline: 'h-[0.5px] w-[0.5px]',
  thin: 'h-[1px] w-[1px]',
  medium: 'h-[2px] w-[2px]',
};

export function Divider({
  orientation = 'horizontal',
  className,
  children,
  dashed = false,
  thickness = 'hairline',
}: DividerProps) {
  if (children) {
    return (
      <div className={cn('flex items-center gap-3', className)}>
        <div
          className={cn(
            'flex-1',
            orientation === 'horizontal' ? 'h-[0.5px]' : 'w-[0.5px]',
            'bg-[var(--border-secondary)]',
            dashed && 'bg-dashed bg-[length:8px_1px]',
          )}
        />
        <span className="flex-shrink-0 px-3 text-body-sm text-[var(--text-muted)]">{children}</span>
        <div
          className={cn(
            'flex-1',
            orientation === 'horizontal' ? 'h-[0.5px]' : 'w-[0.5px]',
            'bg-[var(--border-secondary)]',
            dashed && 'bg-dashed bg-[length:8px_1px]',
          )}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        orientation === 'horizontal' ? 'w-full' : 'h-full',
        thicknessClasses[thickness],
        'bg-[var(--border-secondary)]',
        dashed && 'bg-dashed bg-[length:8px_1px]',
        className,
      )}
      role="separator"
    />
  );
}

// SectionDivider for visual section separation
export function SectionDivider({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-4 my-6', className)}>
      <div className="flex-1 h-[1px] bg-[var(--border-secondary)]" />
      <div className="flex-1 h-[1px] bg-[var(--border-secondary)]" />
    </div>
  );
}