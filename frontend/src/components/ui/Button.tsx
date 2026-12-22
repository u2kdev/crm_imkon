'use client';

import { forwardRef, ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | 'primary'
    | 'secondary'
    | 'outline'
    | 'ghost'
    | 'danger'
    | 'success';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref,
  ) => {
    const variants = {
      primary: 'btn btn-primary',
      secondary: 'btn btn-secondary',
      outline: 'btn btn-outline',
      ghost: 'btn btn-ghost',
      danger: 'btn btn-primary', // Use primary with danger color
      success: 'btn btn-primary', // Use primary with success color
    };

    const sizes = {
      sm: 'min-h-9 px-3 py-1.5 text-xs',
      md: 'min-h-11 px-4 py-2 text-sm',
      lg: 'min-h-12 px-6 py-3 text-base',
    };

    const variantStyles = {
      danger: 'bg-rose-600 hover:bg-rose-500',
      success: 'bg-emerald-600 hover:bg-emerald-500',
    };

    const baseStyles = cn(
      'inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-[var(--transition-fast)] focus-visible:outline-[2px] focus-visible:outline-[var(--accent-primary)] focus-visible:outline-offset-2 disabled:opacity-40 disabled:cursor-not-allowed',
      variants[variant],
      sizes[size],
      variantStyles[variant as keyof typeof variantStyles] || '',
      className,
    );

    return (
      <button
        ref={ref}
        className={baseStyles}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          leftIcon && <span className="shrink-0">{leftIcon}</span>
        )}
        {children}
        {!isLoading && rightIcon && (
          <span className="shrink-0">{rightIcon}</span>
        )}
      </button>
    );
  },
);

Button.displayName = 'Button';
export { Button };