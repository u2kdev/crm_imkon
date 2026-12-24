'use client';

import { ReactNode } from 'react';

export function ProgressRing({
  value,
  progress,
  size = 96,
  stroke,
  strokeWidth,
  color = 'var(--accent-primary)',
  showLabel,
  label,
  children,
}: {
  /** 0..100 */
  value?: number;
  /** Alias of `value` for convenience. */
  progress?: number;
  size?: number;
  stroke?: number;
  /** Alias of `stroke`. */
  strokeWidth?: number;
  color?: string;
  showLabel?: boolean;
  label?: string;
  children?: ReactNode;
}) {
  const raw = value ?? progress ?? 0;
  const ringStroke = stroke ?? strokeWidth ?? 8;
  const clamped = Math.max(0, Math.min(100, Number.isFinite(raw) ? raw : 0));
  const r = (size - ringStroke) / 2;
  const c = 2 * Math.PI * r;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--bg-surface)"
          strokeWidth={ringStroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={ringStroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(0.4, 0, 0.2, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children ?? (
          <>
            <span className="text-lg font-bold text-[var(--text-primary)] tabular-nums">
              {Math.round(clamped)}%
            </span>
            {(showLabel || label) && label && (
              <span className="mt-0.5 max-w-[85%] truncate text-[9.5px] font-medium uppercase tracking-[0.08em] text-[var(--text-muted)]">
                {label}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}
