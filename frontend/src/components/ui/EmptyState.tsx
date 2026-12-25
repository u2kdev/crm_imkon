'use client';

import { ComponentType, ReactNode, isValidElement } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

export interface EmptyStateProps {
  /** Accepts a Lucide icon component or a ready element. */
  icon?: ReactNode | ComponentType<{ className?: string }>;
  title: string;
  /** Alias of `message` for convenience. */
  description?: string;
  message?: string;
  compact?: boolean;
  action?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'secondary';
  };
  className?: string;
  illustration?: 'default' | 'search' | 'filter' | 'offline' | 'celebration';
}

const illustrations = {
  default: (
    <svg className="w-20 h-20 text-[var(--text-tertiary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  search: (
    <svg className="w-20 h-20 text-[var(--text-tertiary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  ),
  filter: (
    <svg className="w-20 h-20 text-[var(--text-tertiary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
    </svg>
  ),
  offline: (
    <svg className="w-20 h-20 text-[var(--text-tertiary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  ),
  celebration: (
    <svg className="w-20 h-20 text-[var(--accent-primary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
};

export function EmptyState({
  icon,
  title,
  message,
  description,
  compact = false,
  action,
  className,
  illustration = 'default',
}: EmptyStateProps) {
  const body = message || description;
  let iconContent: ReactNode;
  if (!icon) {
    iconContent = illustrations[illustration];
  } else if (isValidElement(icon)) {
    iconContent = icon;
  } else if (
    typeof icon === 'function' ||
    (typeof icon === 'object' && '$$typeof' in icon)
  ) {
    const Icon = icon as ComponentType<{ className?: string }>;
    iconContent = (
      <Icon
        className={cn(
          compact ? 'h-6 w-6' : 'h-10 w-10',
          'text-[var(--text-tertiary)]',
        )}
      />
    );
  } else {
    iconContent = icon as ReactNode;
  }
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center',
        compact ? 'px-4 py-8' : 'px-6 py-12 lg:py-16',
        'text-center',
        className,
      )}
    >
      <div className={cn(compact ? 'mb-3' : 'mb-6')}>{iconContent}</div>
      <h3 className={cn('text-[var(--text-primary)] mb-2', compact ? 'text-[14px] font-semibold' : 'text-heading-md font-semibold')}>
        {title}
      </h3>
      {body && (
        <p className="text-body text-[var(--text-secondary)] max-w-sm mx-auto mb-6 leading-relaxed">
          {body}
        </p>
      )}
      {action && (
        <Button
          variant={action.variant || 'primary'}
          onClick={action.onClick}
          className="mt-2"
        >
          {action.label}
        </Button>
      )}
    </div>
  );
}

// Pre-configured empty states
export function EmptyLeads({ onCreate }: { onCreate?: () => void }) {
  return (
    <EmptyState
      illustration="search"
      title="Lidlar topilmadi"
      message="Hozircha hech qanday lid yo'q. Yangi lid qo'shishni boshlang."
      action={onCreate ? { label: 'Yangi lid qo\'shish', onClick: onCreate } : undefined}
    />
  );
}

export function EmptyDocuments({ onUpload }: { onUpload?: () => void }) {
  return (
    <EmptyState
      illustration="default"
      title="Hujjatlar yo'q"
      message="Hozircha yuklangan hujjatlar mavjud emas."
      action={onUpload ? { label: 'Hujjat yuklash', onClick: onUpload, variant: 'secondary' } : undefined}
    />
  );
}

export function EmptyNotifications() {
  return (
    <EmptyState
      illustration="celebration"
      title="Bildirishnomalar yo'q"
      message="Siz barcha xabarlarni ko'rib bo'lgansiz. Yangi xabarlar kelganda bu yerda paydo bo'ladi."
    />
  );
}

export function EmptySearch({ onClear }: { onClear?: () => void }) {
  return (
    <EmptyState
      illustration="search"
      title="Natijalar topilmadi"
      message="Qidiruvingizga mos keluvchi hech narsa topilmadi. Qidiruv so'zini o'zgartirib ko'ring."
      action={onClear ? { label: 'Filtrlarni tozalash', onClick: onClear, variant: 'secondary' } : undefined}
    />
  );
}

export function EmptyOffline({ onRetry }: { onRetry?: () => void }) {
  return (
    <EmptyState
      illustration="offline"
      title="Internet aloqasi yo'q"
      message="Ma'lumotlarni yuklash uchun internetga ulanish kerak. Qayta urinib ko'ring."
      action={onRetry ? { label: 'Qayta urinish', onClick: onRetry, variant: 'primary' } : undefined}
    />
  );
}