'use client';

import { useState, useRef, useEffect, ReactNode, cloneElement, isValidElement } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  className?: string;
  disabled?: boolean;
}

export function Tooltip({
  content,
  children,
  position = 'top',
  delay = 200,
  className,
  disabled = false,
}: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout>();

  const updatePosition = () => {
    if (!triggerRef.current || !tooltipRef.current) return;

    const triggerRect = triggerRef.current.getBoundingClientRect();
    const tooltipRect = tooltipRef.current.getBoundingClientRect();
    const gap = 8;
    let top = 0;
    let left = 0;

    switch (position) {
      case 'top':
        top = triggerRect.top - tooltipRect.height - gap;
        left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
        break;
      case 'bottom':
        top = triggerRect.bottom + gap;
        left = triggerRect.left + (triggerRect.width - tooltipRect.width) / 2;
        break;
      case 'left':
        top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
        left = triggerRect.left - tooltipRect.width - gap;
        break;
      case 'right':
        top = triggerRect.top + (triggerRect.height - tooltipRect.height) / 2;
        left = triggerRect.right + gap;
        break;
    }

    // Keep within viewport
    const padding = 12;
    left = Math.max(padding, Math.min(left, window.innerWidth - tooltipRect.width - padding));
    top = Math.max(padding, Math.min(top, window.innerHeight - tooltipRect.height - padding));

    setTooltipPosition({ top, left });
  };

  const showTooltip = () => {
    if (disabled) return;
    timeoutRef.current = setTimeout(() => {
      setIsVisible(true);
      // Position after render
      requestAnimationFrame(updatePosition);
    }, delay);
  };

  const hideTooltip = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    setIsVisible(false);
  };

  const handleKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Escape') hideTooltip();
  };

  useEffect(() => {
    if (isVisible) {
      window.addEventListener('scroll', updatePosition, { passive: true });
      window.addEventListener('resize', updatePosition);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('scroll', updatePosition);
      window.removeEventListener('resize', updatePosition);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isVisible]);

  const childWithRef = typeof children === 'function'
    ? (children as (props: Record<string, unknown>) => ReactNode)({
        ref: triggerRef,
        onMouseEnter: showTooltip,
        onMouseLeave: hideTooltip,
        onFocus: showTooltip,
        onBlur: hideTooltip,
      })
    : isValidElement(children)
      ? cloneElement(children as React.ReactElement, {
          ref: triggerRef,
          onMouseEnter: showTooltip,
          onMouseLeave: hideTooltip,
          onFocus: showTooltip,
          onBlur: hideTooltip,
        })
      : children;

  const tooltip = isVisible && createPortal(
    <div
      ref={tooltipRef}
      style={{ top: tooltipPosition.top, left: tooltipPosition.left }}
      className={cn(
        'fixed z-[var(--z-tooltip)]',
        'px-3 py-1.5 rounded-lg',
        'bg-[var(--bg-elevated)] border border-[var(--border-card)]',
        'shadow-[var(--shadow-lg)]',
        'text-body-sm text-[var(--text-primary)]',
        'whitespace-nowrap',
        'animate-fade-in',
        className,
      )}
      role="tooltip"
    >
      {content}
    </div>,
    document.body,
  );

  return (
    <>
      {childWithRef}
      {tooltip}
    </>
  );
}

// Simple tooltip wrapper for common use cases
export function TooltipTrigger({
  children,
  label,
  position = 'top',
  ...props
}: {
  children: ReactNode;
  label: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
} & Omit<TooltipProps, 'content' | 'children'>) {
  return (
    <Tooltip content={label} position={position} {...props}>
      {children}
    </Tooltip>
  );
}