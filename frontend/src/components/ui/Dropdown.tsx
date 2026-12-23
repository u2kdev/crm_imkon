'use client';

import { useState, useRef, useEffect, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';
import { Portal } from './Portal';

export interface DropdownItem {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  dangerous?: boolean;
  divider?: boolean;
}

export interface DropdownProps {
  trigger: ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  className?: string;
  closeOnClick?: boolean;
}

export function Dropdown({ trigger, items, align = 'right', className, closeOnClick = true }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        if (triggerRef.current && !triggerRef.current.contains(event.target as Node)) {
          setIsOpen(false);
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleItemClick = (item: DropdownItem) => {
    if (item.disabled) return;
    item.onClick();
    if (closeOnClick) setIsOpen(false);
  };

  return (
    <div className={cn('relative inline-block', className)}>
      <div ref={triggerRef} onClick={() => setIsOpen(!isOpen)}>
        {trigger}
      </div>

      {isOpen && (
        <Portal>
          <div
            ref={dropdownRef}
            className={cn(
              'fixed z-[var(--z-popover)] min-w-[180px] max-w-[280px]',
              'bg-[var(--bg-elevated)] border border-[var(--border-card)] rounded-2xl',
              'shadow-[var(--shadow-lg)]',
              'animate-scale-in',
              'ios-safe-bottom',
              align === 'right' ? 'right-0' : 'left-0',
            )}
            style={{
              top: triggerRef.current?.getBoundingClientRect().bottom,
              left: align === 'left' ? triggerRef.current?.getBoundingClientRect().left : undefined,
              right: align === 'right' ? window.innerWidth - (triggerRef.current?.getBoundingClientRect().right || 0) : undefined,
            }}
            role="menu"
          >
            <div className="py-1.5">
              {items.map((item, index) => {
                if (item.divider) {
                  return (
                    <div
                      key={`divider-${index}`}
                      className="h-px bg-[var(--border-secondary)] my-1.5"
                      role="separator"
                    />
                  );
                }
                return (
                  <button
                    key={index}
                    onClick={() => handleItemClick(item)}
                    disabled={item.disabled}
                    className={cn(
                      'w-full px-4 py-2.5 text-left',
                      'text-body text-[var(--text-primary)]',
                      'flex items-center gap-3',
                      'transition-colors duration-[var(--transition-fast)]',
                      'hover:bg-[var(--bg-hover)]',
                      'focus:outline-none focus:bg-[var(--bg-hover)]',
                      item.disabled && 'opacity-40 cursor-not-allowed',
                      item.dangerous && 'text-[var(--error)]',
                    )}
                    role="menuitem"
                    aria-disabled={item.disabled}
                  >
                    {item.icon && <span className="flex-shrink-0 h-5 w-5 text-[var(--text-muted)]">{item.icon}</span>}
                    <span className="flex-1">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}

// Simple DropdownTrigger component
export function DropdownTrigger({
  children,
  className,
  'aria-label': ariaLabel,
}: {
  children: ReactNode;
  className?: string;
  'aria-label': string;
}) {
  return (
    <button
      className={cn(
        'inline-flex items-center gap-1.5',
        'text-body font-medium text-[var(--text-primary)]',
        'hover:text-[var(--accent-primary)]',
        'transition-colors duration-[var(--transition-fast)]',
        className,
      )}
      aria-label={ariaLabel}
      aria-haspopup="true"
      aria-expanded="false"
    >
      {children}
      <ChevronDown className="h-4 w-4 text-[var(--text-muted)] transition-transform duration-[var(--transition-fast)]" />
    </button>
  );
}