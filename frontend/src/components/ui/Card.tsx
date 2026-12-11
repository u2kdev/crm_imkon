'use client';

import { ReactNode, CSSProperties } from 'react';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

export interface CardProps {
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  style?: CSSProperties;
  onClick?: () => void;
}

const Card = ({ children, className, padding = 'md', style, onClick }: CardProps) => {
  const paddings = { none: '', sm: 'p-4', md: 'p-6', lg: 'p-8' };
  return (
    <div className={cn('crm-card', paddings[padding], className)} style={style} onClick={onClick}>
      {children}
    </div>
  );
};

export interface StatCardProps {
  title: string;
  value: string | number;
  change?: { value: number; isPositive: boolean };
  trend?: { value: number; isPositive: boolean };
  icon?: LucideIcon;
  iconColor?: string;
  className?: string;
}

const StatCard = ({
  title,
  value,
  change,
  trend,
  icon: Icon,
  iconColor = 'text-brand',
  className,
}: StatCardProps) => {
  const changeData = change || trend;
  return (
    <Card className={cn('crm-card-glow', className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>{title}</p>
          <p className="text-2xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{value}</p>
          {changeData && (
            <p
              className={cn(
                'text-xs font-medium mt-2',
                changeData.isPositive ? 'text-emerald-400' : 'text-rose-400',
              )}
            >
              {changeData.isPositive ? '+' : ''}
              {changeData.value}% o'tgan oyga nisbatan
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={cn(
              'p-3 rounded-xl',
              iconColor,
            )}
            style={{ background: 'var(--accent-subtle)', border: '1px solid var(--border-primary)' }}
          >
            <Icon className="h-6 w-6" />
          </div>
        )}
      </div>
    </Card>
  );
};

export { Card, StatCard };
