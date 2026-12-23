'use client';

import { forwardRef, ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'ghost' | 'destructive';
  size?: 'sm' | 'md' | 'lg';
  'aria-label': string;
  children: React.ReactNode;
}

const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      className,
      variant = 'default',
      size = 'md',
      'aria-label': ariaLabel,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    const variantClasses = {
      default: 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:bg-[var(--bg-tertiary)] border border-[var(--border-card)]',
      ghost: 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] active:bg-[var(--bg-tertiary)]',
      destructive: 'bg-[var(--error-soft)] text-[var(--error)] hover:bg-[var(--error)] hover:text-white active:bg-[var(--error-dark)]',
    };

    const sizeClasses = {
      sm: 'h-8 w-8',
      md: 'h-10 w-10',
      lg: 'h-12 w-12',
    };

    const baseStyles = cn(
      'inline-flex items-center justify-center rounded-xl',
      'transition-colors duration-[var(--transition-fast)]',
      'focus-visible:outline-[2px] focus-visible:outline-[var(--accent-primary)] focus-visible:outline-offset-2',
      'disabled:opacity-40 disabled:cursor-not-allowed',
      variantClasses[variant],
      sizeClasses[size],
      className,
    );

    return (
      <button
        ref={ref}
        className={baseStyles}
        disabled={disabled}
        aria-label={ariaLabel}
        {...props}
      >
        {children}
      </button>
    );
  },
);

IconButton.displayName = 'IconButton';
export { IconButton };