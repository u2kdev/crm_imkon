'use client';

import { cn } from '@/lib/utils';
import { getStatusMeta } from './status';

export function StatusBadge({
  status,
  label,
  color,
  className,
  showDot = true,
}: {
  status?: string | null;
  /** Optional explicit label/color to avoid extra imports in callers */
  label?: string;
  color?: string;
  className?: string;
  showDot?: boolean;
}) {
  const meta = label && color ? { label, color } : getStatusMeta(status);
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-[10.5px] font-medium leading-none',
        className,
      )}
      style={{
        color: meta.color,
        background: `${meta.color}14`,
        border: `1px solid ${meta.color}2E`,
      }}
      title={meta.label}
    >
      {showDot && (
        <span
          className="h-1.5 w-1.5 flex-shrink-0 rounded-[2px]"
          style={{ background: meta.color }}
        />
      )}
      <span className="truncate">{meta.label}</span>
    </span>
  );
}
