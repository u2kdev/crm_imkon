'use client';

import { ReactNode, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { ModalPortal } from './Portal';

export interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'full';
  showHandle?: boolean;
  showCloseButton?: boolean;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
  className?: string;
  snapPoints?: number[];
  defaultSnap?: number;
}

export function BottomSheet({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = 'lg',
  showHandle = true,
  showCloseButton = true,
  closeOnOverlayClick = true,
  closeOnEscape = true,
  className,
}: BottomSheetProps) {
  const handleEscape = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape' && closeOnEscape) {
        onClose();
      }
    },
    [closeOnEscape, onClose],
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, handleEscape]);

  if (!isOpen) return null;

  const sheetId = `sheet-${title?.replace(/\s+/g, '-').toLowerCase() || 'unnamed'}`;

  const sizeStyles = {
    sm: 'max-h-[45dvh]',
    md: 'max-h-[65dvh]',
    lg: 'max-h-[88dvh]',
    full: 'max-h-[95dvh]',
  };

  return createPortal(
    <ModalPortal>
      <div
        className="fixed inset-0 z-[var(--z-sheet)] flex items-end justify-center"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? `${sheetId}-title` : undefined}
        aria-describedby={description ? `${sheetId}-description` : undefined}
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm animate-fade-in"
          aria-hidden="true"
          onClick={closeOnOverlayClick ? onClose : undefined}
        />

        {/* Sheet */}
        <div
          className={cn(
            'w-full',
            'bg-[var(--bg-secondary)]',
            'rounded-4xl rounded-b-none',
            'shadow-[var(--shadow-sheet)]',
            'animate-slide-up',
            'flex flex-col',
            sizeStyles[size],
            className,
          )}
        >
          {/* Handle */}
          {showHandle && (
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1.5 rounded-full bg-[var(--border-hover)]" />
            </div>
          )}

          {/* Header */}
          {(title || showCloseButton) && (
            <div className="flex items-start justify-between gap-4 px-6 py-3 border-b border-[var(--border-card)] sticky top-0 bg-[var(--bg-secondary)]/95 backdrop-blur supports-[backdrop-filter]:bg-[var(--bg-secondary)]/80 z-10">
              <div>
                {title && (
                  <h2
                    id={`${sheetId}-title`}
                    className="text-heading-md text-[var(--text-primary)]"
                  >
                    {title}
                  </h2>
                )}
                {description && (
                  <p
                    id={`${sheetId}-description`}
                    className="text-body-sm text-[var(--text-secondary)] mt-1"
                  >
                    {description}
                  </p>
                )}
              </div>
              {showCloseButton && (
                <button
                  onClick={onClose}
                  aria-label="Yopish"
                  className={cn(
                    'flex-shrink-0 p-2 rounded-xl',
                    'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                    'hover:bg-[var(--bg-hover)] transition-colors',
                    'focus-visible:outline-[2px] focus-visible:outline-[var(--accent-primary)]',
                  )}
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-5 py-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
            {children}
          </div>
        </div>
      </div>
    </ModalPortal>,
    document.body,
  );
}

// ActionSheet - simplified bottom sheet for action lists
export interface ActionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  actions: Array<{
    label: string;
    onClick: () => void;
    icon?: ReactNode;
    variant?: 'default' | 'destructive';
    disabled?: boolean;
  }>;
  cancelLabel?: string;
  className?: string;
}

export function ActionSheet({ isOpen, onClose, title, actions, cancelLabel = 'Bekor qilish', className }: ActionSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="md"
      className={className}
    >
      <div className="space-y-2">
        {actions.map((action, index) => (
          <button
            key={index}
            onClick={() => {
              action.onClick();
              onClose();
            }}
            disabled={action.disabled}
            className={cn(
              'w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl',
              'text-body font-medium transition-colors',
              'focus-visible:outline-[2px] focus-visible:outline-[var(--accent-primary)]',
              action.variant === 'destructive'
                ? 'text-[var(--error)] hover:bg-[var(--error-soft)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-hover)]',
              action.disabled && 'opacity-40 cursor-not-allowed',
            )}
          >
            {action.icon && <span className="h-5 w-5 flex-shrink-0">{action.icon}</span>}
            {action.label}
          </button>
        ))}
        <button
          onClick={onClose}
          className={cn(
            'w-full flex items-center justify-center gap-3 px-4 py-3.5 rounded-2xl',
            'text-body font-semibold text-[var(--accent-primary)]',
            'hover:bg-[var(--accent-muted)] transition-colors',
            'mt-2',
          )}
        >
          {cancelLabel}
        </button>
      </div>
    </BottomSheet>
  );
}