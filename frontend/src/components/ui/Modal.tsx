'use client';

import { ReactNode, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { Button } from './Button';
import { ModalPortal } from './Portal';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /** Optional explicit max width (e.g. "480px") applied on sm+ screens. */
  maxWidth?: string;
  showCloseButton?: boolean;
  closeOnOverlayClick?: boolean;
  closeOnEscape?: boolean;
  className?: string;
  footer?: ReactNode;
}

// Mobile: native-style bottom sheet. Desktop (sm+): centered dialog.
const sizeClasses = {
  sm: 'sm:max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
  full: 'sm:max-w-4xl sm:mx-4',
};

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  size = 'md',
  maxWidth,
  showCloseButton = true,
  closeOnOverlayClick = true,
  closeOnEscape = true,
  className,
  footer,
}: ModalProps) {
  const handleEscape = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape' && closeOnEscape) {
        onClose();
      }
    },
    [closeOnEscape, onClose],
  );

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener('keydown', handleEscape);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, handleEscape]);

  if (!isOpen) return null;

  const modalId = `modal-${title?.replace(/\s+/g, '-').toLowerCase() || 'unnamed'}`;

  return createPortal(
    <ModalPortal>
      <div
        className="fixed inset-0 z-[var(--z-modal)] flex items-end justify-center sm:items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? `${modalId}-title` : undefined}
        aria-describedby={description ? `${modalId}-description` : undefined}
      >
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-black/45 backdrop-blur-sm animate-fade-in"
          aria-hidden="true"
          onClick={closeOnOverlayClick ? onClose : undefined}
        />

        {/* Panel */}
        <div
          className={cn(
            'relative w-full max-w-none flex flex-col overflow-hidden',
            'bg-[var(--bg-elevated)] border border-[var(--border-card)]',
            'rounded-t-3xl sm:rounded-3xl',
            'shadow-[var(--shadow-xl)]',
            'max-h-[92dvh] sm:max-h-[85vh]',
            'animate-slide-up sm:animate-scale-in',
            sizeClasses[size],
            className,
          )}
          style={maxWidth ? { maxWidth } : undefined}
        >
          {/* Mobile drag indicator */}
          <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
            <div className="h-1.5 w-10 rounded-full bg-[var(--border-hover)]" />
          </div>

          {(title || showCloseButton || description) && (
            <div className="flex items-start justify-between gap-4 px-5 py-3.5 sm:px-6 sm:py-4 border-b border-[var(--border-secondary)] flex-shrink-0">
              <div className="min-w-0">
                {title && (
                  <h2
                    id={`${modalId}-title`}
                    className="text-heading-lg text-[var(--text-primary)] break-words"
                  >
                    {title}
                  </h2>
                )}
                {description && (
                  <p
                    id={`${modalId}-description`}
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
                    'flex-shrink-0 p-2 -m-1 rounded-full',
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

          <div className="px-5 py-4 sm:px-6 overflow-y-auto flex-1 min-h-0">
            {children}
          </div>

          {footer && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3 px-5 py-3.5 sm:px-6 sm:py-4 border-t border-[var(--border-secondary)] bg-[var(--bg-card)] flex-shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-4">
              {footer}
            </div>
          )}
          {!footer && (
            <div className="sm:hidden h-[env(safe-area-inset-bottom)] flex-shrink-0" aria-hidden="true" />
          )}
        </div>
      </div>
    </ModalPortal>,
    document.body,
  );
}

export interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info';
  isLoading?: boolean;
}

export function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Tasdiqlash',
  cancelText = 'Bekor qilish',
  variant = 'danger',
  isLoading = false,
}: ConfirmModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isLoading} className="w-full sm:w-auto">
            {cancelText}
          </Button>
          <Button
            variant={variant === 'danger' ? 'destructive' : variant === 'warning' ? 'secondary' : 'primary'}
            onClick={onConfirm}
            isLoading={isLoading}
            className="w-full sm:w-auto"
          >
            {confirmText}
          </Button>
        </>
      }
    >
      <p className="text-body text-[var(--text-secondary)]">{message}</p>
    </Modal>
  );
}
