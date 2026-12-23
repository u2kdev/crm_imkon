'use client';

import { forwardRef, SelectHTMLAttributes, useId } from 'react';
import { cn } from '@/lib/utils';
import { AlertCircle, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, hint, options, placeholder, searchable = false, id: externalId, disabled, ...props }, ref) => {
    const autoId = useId();
    const selectId = externalId || autoId;

    if (searchable) {
      // For searchable selects, we'd need a more complex component (combobox)
      // This is a placeholder for future enhancement
    }

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={selectId} className="block text-body-sm font-medium text-[var(--text-secondary)] mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            className={cn(
              'w-full appearance-none',
              'bg-[var(--bg-input)] border border-[var(--border-primary)] text-[var(--text-primary)]',
              'rounded-xl',
              'px-4 py-3',
              'text-base',
              'transition-colors duration-[var(--transition-fast)]',
              'focus:outline-none focus:ring-2 focus:ring-[var(--accent-muted)] focus:border-[var(--border-active)]',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              error && 'border-[var(--error)] focus:ring-[var(--error-soft)]',
              className,
            )}
            disabled={disabled}
            {...props}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-[var(--text-muted)]">
            <ChevronDown className="h-5 w-5" />
          </div>
        </div>
        {error && (
          <p className="mt-1.5 text-body-sm text-[var(--error)] flex items-center gap-1">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
            {error}
          </p>
        )}
        {hint && !error && (
          <p className="mt-1.5 text-body-sm text-[var(--text-muted)]">{hint}</p>
        )}
      </div>
    );
  },
);

Select.displayName = 'Select';
export { Select };