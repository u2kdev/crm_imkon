'use client';

import Link from 'next/link';
import { ReactNode } from 'react';
import { LucideIcon, ArrowUpRight, ArrowDownRight, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ACCENT, ECON_NEGATIVE, ECON_POSITIVE, MUTED } from './palette';

/**
 * Tones:
 *  - accent / cyan / blue: single signal accent
 *  - neutral / slate / legacy names: steel neutral (rainbow names are ignored)
 *  - positive / negative: ECONOMICS ONLY
 */
export type KpiTone =
  | 'accent'
  | 'neutral'
  | 'positive'
  | 'negative'
  | 'cyan'
  | 'blue'
  | 'violet'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'slate';

interface ToneStyle {
  color: string;
  soft: string;
  border: string;
  econ?: boolean;
}

const TONES: Record<string, ToneStyle> = {
  accent: { color: ACCENT, soft: 'rgba(34,196,238,0.10)', border: 'rgba(34,196,238,0.22)' },
  cyan: { color: ACCENT, soft: 'rgba(34,196,238,0.10)', border: 'rgba(34,196,238,0.22)' },
  blue: { color: ACCENT, soft: 'rgba(34,196,238,0.10)', border: 'rgba(34,196,238,0.22)' },
  neutral: { color: 'var(--text-secondary)', soft: 'var(--bg-surface)', border: 'var(--border-primary)' },
  slate: { color: 'var(--text-secondary)', soft: 'var(--bg-surface)', border: 'var(--border-primary)' },
  violet: { color: 'var(--text-secondary)', soft: 'var(--bg-surface)', border: 'var(--border-primary)' },
  emerald: { color: 'var(--text-secondary)', soft: 'var(--bg-surface)', border: 'var(--border-primary)' },
  amber: { color: 'var(--text-secondary)', soft: 'var(--bg-surface)', border: 'var(--border-primary)' },
  rose: { color: 'var(--text-secondary)', soft: 'var(--bg-surface)', border: 'var(--border-primary)' },
  positive: {
    color: ECON_POSITIVE,
    soft: 'var(--econ-positive-soft)',
    border: 'var(--econ-positive-line)',
    econ: true,
  },
  negative: {
    color: ECON_NEGATIVE,
    soft: 'var(--econ-negative-soft)',
    border: 'var(--econ-negative-line)',
    econ: true,
  },
};

export interface KpiTileProps {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: KpiTone;
  hint?: ReactNode;
  /** Optional delta badge (only colored green/red for econ tones) */
  delta?: { value: string; positive?: boolean };
  /** 0..100 progress bar under the value */
  progress?: number;
  href?: string;
  /** Override value color (used for economics) */
  valueClassName?: string;
}

export function KpiTile({
  label,
  value,
  icon: Icon,
  tone = 'neutral',
  hint,
  delta,
  progress,
  href,
  valueClassName,
}: KpiTileProps) {
  const t = TONES[tone] || TONES.neutral;
  const Wrapper: any = href ? Link : 'div';
  const wrapperProps = href ? { href } : {};

  return (
    <Wrapper
      {...wrapperProps}
      className={cn(
        'group relative flex flex-col rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 transition-colors duration-200',
        'hover:border-[var(--border-hover)] hover:bg-[var(--bg-card-hover)]',
        href && 'cursor-pointer',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="pt-0.5 text-[11.5px] font-medium leading-snug text-[var(--text-muted)]">
          {label}
        </p>
        <span
          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border"
          style={{ background: t.soft, color: t.color, borderColor: t.border }}
        >
          <Icon className="h-[15px] w-[15px]" />
        </span>
      </div>

      <div className="mt-2 flex items-end gap-2">
        <p
          className={cn(
            'text-[27px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-[var(--text-primary)]',
            valueClassName,
          )}
        >
          {value}
        </p>
        {delta && (
          <span
            className={cn(
              'mb-0.5 inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums',
              t.econ
                ? delta.positive === false
                  ? 'bg-[var(--econ-negative-soft)] text-[var(--econ-negative)]'
                  : 'bg-[var(--econ-positive-soft)] text-[var(--econ-positive)]'
                : delta.positive === false
                  ? 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  : 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
            )}
          >
            {delta.positive === false ? (
              <ArrowDownRight className="h-3 w-3" />
            ) : (
              <ArrowUpRight className="h-3 w-3" />
            )}
            {delta.value}
          </span>
        )}
      </div>

      {typeof progress === 'number' && (
        <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{
              width: `${Math.max(0, Math.min(100, progress))}%`,
              background: t.color,
            }}
          />
        </div>
      )}
      {hint && (
        <p className="mt-2 truncate text-[11.5px] text-[var(--text-muted)]">{hint}</p>
      )}
    </Wrapper>
  );
}

export interface QuickLink {
  href: string;
  label: string;
  description?: string;
  icon: LucideIcon;
  tone?: KpiTone;
}

export function QuickLinks({ items }: { items: QuickLink[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.href + item.label}
            href={item.href}
            className="group flex items-center gap-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 transition-colors hover:border-[var(--border-hover)]"
          >
            <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors group-hover:border-[var(--border-active)] group-hover:text-[var(--accent-primary)]">
              <Icon className="h-[16px] w-[16px]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium text-[var(--text-primary)]">
                {item.label}
              </span>
              {item.description && (
                <span className="block truncate text-[10.5px] text-[var(--text-muted)]">
                  {item.description}
                </span>
              )}
            </span>
            <ChevronRight className="h-3.5 w-3.5 flex-shrink-0 text-[var(--text-dim)] transition-transform group-hover:translate-x-0.5" />
          </Link>
        );
      })}
    </div>
  );
}
