'use client';

import { ArrowDown } from 'lucide-react';
import { formatNumber, percentOf } from './format';

export interface FunnelStep {
  label: string;
  value: number;
  color: string;
  hint?: string;
}

/** Horizontal funnel: bars scaled to the first step + conversion between stages. */
export function FunnelBars({ steps }: { steps: FunnelStep[] }) {
  const total = Number(steps[0]?.value || 0);
  return (
    <div className="space-y-2">
      {steps.map((step, idx) => {
        const width = total > 0 ? percentOf(step.value, total) : 0;
        const prev = idx > 0 ? steps[idx - 1] : null;
        const stageConversion = prev && prev.value > 0 ? percentOf(step.value, prev.value) : null;
        return (
          <div key={step.label}>
            {prev && (
              <div className="flex items-center gap-1 py-1 pl-0.5 text-[10px] text-[var(--text-dim)]">
                <ArrowDown className="h-3 w-3" />
                <span className="tabular-nums">{stageConversion!.toFixed(1)}%</span>
                <span>oldingi bosqichdan o&apos;tish</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <span className="flex items-center gap-2 font-medium text-[var(--text-secondary)]">
                <span
                  className="h-1.5 w-1.5 flex-shrink-0 rounded-sm"
                  style={{ background: step.color }}
                />
                {step.label}
              </span>
              <span className="flex flex-shrink-0 items-baseline gap-1.5 tabular-nums">
                <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                  {formatNumber(step.value)}
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">{width.toFixed(0)}%</span>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${Math.max(width, step.value > 0 ? 2 : 0)}%`,
                  background: step.color,
                }}
              />
            </div>
            {step.hint && (
              <p className="mt-1 text-[10px] text-[var(--text-dim)]">{step.hint}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
