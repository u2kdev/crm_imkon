'use client';

import { ReactNode, CSSProperties, forwardRef } from 'react';
import { cn } from '@/lib/utils';

export interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  style?: CSSProperties;
  onClick?: () => void;
  elevated?: boolean;
  bordered?: boolean;
  hoverable?: boolean;
}

const paddingStyles = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ children, className, padding = 'md', style, onClick, elevated = false, bordered = true, hoverable = false }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          'rounded-2xl transition-all duration-[var(--transition-fast)]',
          elevated
            ? 'bg-[var(--bg-elevated)] border border-[var(--border-primary)] shadow-[var(--shadow-lg)]'
            : 'bg-[var(--bg-card)]',
          bordered && !elevated && 'border border-[var(--border-card)]',
          hoverable && 'hover:bg-[var(--bg-card-hover)] hover:border-[var(--border-hover)] hover:shadow-[var(--shadow-md)] cursor-pointer',
          onClick && 'cursor-pointer',
          paddingStyles[padding],
          className,
        )}
        style={style}
        onClick={onClick}
      >
        {children}
      </div>
    );
  },
);

Card.displayName = 'Card';
export { Card };

// Card compound components
export interface CardHeaderProps {
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}

export function CardHeader({ children, className, action }: CardHeaderProps) {
  return (
    <div className={cn('flex items-center justify-between mb-4', className)}>
      <div>{children}</div>
      {action && <div className="flex-shrink-0 ml-4">{action}</div>}
    </div>
  );
}

export interface CardTitleProps {
  children: ReactNode;
  className?: string;
  subtitle?: string;
  icon?: ReactNode | React.ComponentType<{ className?: string }>;
}

export function CardTitle({ children, className, subtitle, icon }: CardTitleProps) {
  const Icon = typeof icon === 'function' ? icon : null;
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      {icon != null && (
        <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)]">
          {Icon ? <Icon className="h-4 w-4" /> : (icon as ReactNode)}
        </span>
      )}
      <div className="min-w-0">
        <h3 className="text-card-title font-semibold text-[var(--text-primary)]">{children}</h3>
        {subtitle && (
          <p className="text-body-sm text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
        )}
      </div>
    </div>
  );
}

export interface CardContentProps {
  children: ReactNode;
  className?: string;
}

export function CardContent({ children, className }: CardContentProps) {
  return <div className={cn(className)}>{children}</div>;
}

export interface CardFooterProps {
  children: ReactNode;
  className?: string;
  divider?: boolean;
}

export function CardFooter({ children, className, divider = false }: CardFooterProps) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 mt-4 pt-4',
        divider && 'border-t border-[var(--border-secondary)]',
        className,
      )}
    >
      {children}
    </div>
  );
}