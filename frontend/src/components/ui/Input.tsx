'use client';

import { forwardRef, InputHTMLAttributes, useId, useState } from 'react';
import { cn } from '@/lib/utils';
import { Eye, EyeOff, AlertCircle, Search, X } from 'lucide-react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  clearable?: boolean;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = 'text',
      label,
      error,
      hint,
      leftIcon,
      rightIcon,
      clearable = false,
      id: externalId,
      value,
      onChange,
      disabled,
      readOnly,
      ...props
    },
    ref,
  ) => {
    const autoId = useId();
    const inputId = externalId || autoId;
    const [showPassword, setShowPassword] = useState(false);
    const [localValue, setLocalValue] = useState(value || '');
    const isPassword = type === 'password';
    const isControlled = value !== undefined;

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      if (!isControlled) setLocalValue(newValue);
      onChange?.(e);
    };

    const currentValue = isControlled ? value : localValue;
    const showClear = clearable && currentValue && !disabled && !readOnly;

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="block text-body-sm font-medium text-[var(--text-secondary)] mb-1.5">
            {label}
          </label>
        )}
        <div className="relative">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[var(--text-muted)]">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            type={isPassword && showPassword ? 'text' : type}
            value={currentValue}
            onChange={handleChange}
            disabled={disabled}
            readOnly={readOnly}
            className={cn(
              'input',
              leftIcon && 'pl-10',
              (rightIcon || isPassword || showClear) && 'pr-10',
              error && 'input-error',
              disabled && 'opacity-50 cursor-not-allowed',
              className,
            )}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
            {...props}
          />
          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Parolni yashirish' : "Parolni ko'rsatish"}
              className="absolute inset-y-0 right-0 pr-3 flex items-center transition-colors text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          )}
          {showClear && (
            <button
              type="button"
              onClick={() => {
                if (!isControlled) setLocalValue('');
                onChange?.({ target: { value: '' } } as React.ChangeEvent<HTMLInputElement>);
              }}
              aria-label="Tozalash"
              className="absolute inset-y-0 right-0 pr-3 flex items-center transition-colors text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          {rightIcon && !isPassword && !showClear && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[var(--text-muted)]">
              {rightIcon}
            </div>
          )}
        </div>
        {error && (
          <p id={`${inputId}-error`} className="mt-1.5 text-body-sm flex items-center gap-1 text-[var(--error)]">
            <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={`${inputId}-hint`} className="mt-1.5 text-body-sm text-[var(--text-muted)]">{hint}</p>
        )}
      </div>
    );
  },
);

Input.displayName = 'Input';
export { Input };

// SearchInput variant
export interface SearchInputProps extends Omit<InputProps, 'type' | 'leftIcon'> {
  placeholder?: string;
  onSearch?: (value: string) => void;
}

export function SearchInput({ placeholder = 'Qidirish...', onSearch, className, ...props }: SearchInputProps) {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSearch?.(e.target.value);
    props.onChange?.(e);
  };

  return (
    <Input
      type="search"
      leftIcon={<Search className="h-5 w-5" />}
      placeholder={placeholder}
      onChange={handleChange}
      className={cn('pl-10', className)}
      {...props}
    />
  );
}