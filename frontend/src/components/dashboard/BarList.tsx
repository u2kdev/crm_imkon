'use client';

import { formatNumber, percentOf } from './format';
import { CHART_RAMP } from './palette';

export interface BarListItem {
  key?: string;
  label: string;
  value: number;
  color?: string;
  /** Optional right-side suffix, e.g. "ta" */
  suffix?: string;
}

/** Compact horizontal ranking / distribution bars. */
export function BarList({
  items,
  total,
  colors = CHART_RAMP,
  showPercent = true,
  suffix,
}: {
  items: BarListItem[];
  total?: number;
  colors?: string[];
  showPercent?: boolean;
  /** Default suffix for items without their own `suffix`. */
  suffix?: string;
}) {
  const sum = total ?? items.reduce((s, i) => s + Number(i.value || 0), 0);
  const max = Math.max(...items.map((i) => Number(i.value || 0)), 0);

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const color = item.color || colors[idx % colors.length];
        const width = max > 0 ? (Number(item.value || 0) / max) * 100 : 0;
        const pct = percentOf(item.value, sum);
        return (
          <div key={item.key || item.label}>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[11.5px]">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-1.5 w-1.5 flex-shrink-0 rounded-sm"
                  style={{ background: color }}
                />
                <span className="truncate text-[var(--text-secondary)]">{item.label}</span>
              </span>
              <span className="flex flex-shrink-0 items-baseline gap-1.5 tabular-nums">
                <span className="font-semibold text-[var(--text-primary)]">
                  {formatNumber(item.value)}
                </span>
                {(item.suffix ?? suffix) && (
                  <span className="text-[10px] text-[var(--text-muted)]">
                    {item.suffix ?? suffix}
                  </span>
                )}
                {showPercent && (
                  <span className="w-8 text-right text-[10px] text-[var(--text-muted)]">
                    {pct.toFixed(0)}%
                  </span>
                )}
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${Math.max(width, item.value > 0 ? 2 : 0)}%`,
                  background: color,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
