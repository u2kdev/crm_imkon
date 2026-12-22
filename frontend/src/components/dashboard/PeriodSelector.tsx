'use client';

import { useRef } from 'react';
import { Calendar, RefreshCw, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PeriodOption {
  value: string;
  label: string;
}

export interface PeriodSelectorProps {
  options: PeriodOption[];
  value: string;
  onChange: (value: string) => void;
  /** Enables a custom date picker. Value is YYYY-MM-DD. */
  customDate?: string;
  onCustomDateChange?: (value: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function PeriodSelector({
  options,
  value,
  onChange,
  customDate = '',
  onCustomDateChange,
  onRefresh,
  refreshing = false,
}: PeriodSelectorProps) {
  const dateInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="inline-flex items-center gap-0.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-0.5">
        {options.map((o) => {
          const active = value === o.value;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={cn(
                'rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors sm:text-xs',
                active
                  ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>

      {onCustomDateChange && (
        <div className="relative inline-flex items-center">
          <button
            type="button"
            onClick={() => {
              const el = dateInputRef.current;
              if (!el) return;
              try {
                (el as any).showPicker?.();
              } catch {
                el.focus();
                el.click();
              }
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-medium transition-colors sm:text-xs',
              customDate
                ? 'border-[var(--border-active)] bg-[var(--accent-muted)] text-[var(--accent-primary)]'
                : 'border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            )}
            title="Sana tanlash"
          >
            <Calendar className="h-3.5 w-3.5" />
            {customDate
              ? new Date(customDate + 'T00:00:00').toLocaleDateString('uz-UZ', {
                  day: '2-digit',
                  month: '2-digit',
                })
              : 'Sana'}
          </button>
          <input
            ref={dateInputRef}
            type="date"
            value={customDate}
            onChange={(e) => onCustomDateChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            style={{ colorScheme: 'dark' }}
            tabIndex={-1}
          />
          {customDate && (
            <button
              type="button"
              onClick={() => onCustomDateChange('')}
              className="ml-1 flex h-5 w-5 items-center justify-center rounded-md bg-[var(--bg-surface)] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              title="Tozalash"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}

      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-2 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          aria-label="Yangilash"
          title="Yangilash"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
        </button>
      )}
    </div>
  );
}
