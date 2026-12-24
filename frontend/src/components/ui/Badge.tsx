'use client';

import { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'econ-positive' | 'econ-negative' | 'info';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  dot?: boolean;
  style?: CSSProperties;
}

const variantClasses = {
  default: 'badge-neutral',
  primary: 'badge-primary',
  success: 'badge-success',
  warning: 'badge-warning',
  error: 'badge-error',
  'econ-positive': 'badge-econ-positive',
  'econ-negative': 'badge-econ-negative',
  // Alias — neutral blue information badge
  info: 'badge-primary',
};

const sizeClasses = {
  sm: 'px-2 py-0.5 text-[10px] gap-1',
  md: 'px-2.5 py-1 text-xs gap-1.5',
  lg: 'px-3 py-1 text-sm gap-2',
};

const Badge = ({
  children,
  variant = 'default',
  size = 'md',
  className,
  dot = false,
  style,
}: BadgeProps) => {
  return (
    <span
      style={style}
      className={cn(
        'inline-flex items-center font-semibold rounded-full',
        'badge',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
};

export { Badge };

// StatusBadge for specific domain statuses
export interface StatusBadgeProps {
  status: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const statusConfig: Record<string, { label: string; variant: BadgeProps['variant']; dot?: boolean }> = {
  // Lead statuses
  new: { label: 'Yangi', variant: 'primary', dot: true },
  contacted: { label: 'Aloqada', variant: 'default', dot: true },
  qualified: { label: 'Sifatli', variant: 'success', dot: true },
  proposal: { label: 'Taklif', variant: 'warning', dot: true },
  negotiation: { label: 'Muzakara', variant: 'warning', dot: true },
  won: { label: 'G\'olib', variant: 'econ-positive', dot: true },
  lost: { label: 'Yutqazgan', variant: 'econ-negative', dot: true },

  // Document statuses
  pending: { label: 'Kutilmoqda', variant: 'warning', dot: true },
  approved: { label: 'Tasdiqlangan', variant: 'success', dot: true },
  rejected: { label: 'Rad etilgan', variant: 'error', dot: true },
  'under-review': { label: 'Ko\'rib chiqilmoqda', variant: 'primary', dot: true },

  // Payment statuses
  paid: { label: 'To\'langan', variant: 'success', dot: true },
  partial: { label: 'Qisman', variant: 'warning', dot: true },
  overdue: { label: 'Kechikgan', variant: 'error', dot: true },

  // Call statuses
  answered: { label: 'Javob berilgan', variant: 'success', dot: true },
  missed: { label: 'Javob bermagan', variant: 'error', dot: true },
  voicemail: { label: 'Habar qoldirilgan', variant: 'default', dot: true },

  // Generic
  active: { label: 'Faol', variant: 'success', dot: true },
  inactive: { label: 'Nofaol', variant: 'default', dot: true },
  draft: { label: 'Qaror', variant: 'default', dot: true },
  published: { label: 'Nashr etilgan', variant: 'success', dot: true },
  archived: { label: 'Arxiv', variant: 'default', dot: true },
};

export function StatusBadge({ status, size = 'md', className }: StatusBadgeProps) {
  const config = statusConfig[status] || { label: status, variant: 'default' };

  return (
    <Badge variant={config.variant} size={size} className={className} dot={config.dot}>
      {config.label}
    </Badge>
  );
}