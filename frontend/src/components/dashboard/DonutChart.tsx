'use client';

import { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Sector, Tooltip } from 'recharts';
import { PieChart as PieIcon } from 'lucide-react';
import { EmptyState } from './ChartCard';
import { formatNumber, percentOf } from './format';

export interface DonutDatum {
  key?: string;
  name: string;
  value: number;
  color: string;
}

export interface DonutChartProps {
  data: DonutDatum[];
  centerLabel?: string;
  centerValue?: string | number;
  height?: number;
  legend?: boolean;
  emptyText?: string;
}

function renderActiveShape(props: any) {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={innerRadius}
      outerRadius={outerRadius + 4}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
      cornerRadius={4}
    />
  );
}

function DonutTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null;
  const p = payload[0];
  const d: DonutDatum = p.payload;
  return (
    <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-elevated)] px-3 py-2 shadow-[var(--shadow-lg)]">
      <div className="flex items-center gap-2 text-[11px]">
        <span className="h-1.5 w-1.5 rounded-sm" style={{ background: d.color }} />
        <span className="font-medium text-[var(--text-primary)]">{d.name}</span>
      </div>
      <p className="mt-1 text-[13px] font-semibold text-[var(--text-primary)] tabular-nums">
        {formatNumber(d.value)}
        <span className="ml-1 text-[11px] font-normal text-[var(--text-muted)]">
          ({percentOf(d.value, payload[0]?.payload?.__total || 0).toFixed(0)}%)
        </span>
      </p>
    </div>
  );
}

export function DonutChart({
  data,
  centerLabel = 'Jami',
  centerValue,
  height = 220,
  legend = true,
  emptyText = "Ma'lumot yo'q",
}: DonutChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | undefined>(undefined);
  const total = useMemo(
    () => data.reduce((s, d) => s + Number(d.value || 0), 0),
    [data],
  );
  const chartData = useMemo(
    () => data.filter((d) => Number(d.value) > 0).map((d) => ({ ...d, __total: total })),
    [data, total],
  );

  if (!chartData.length) {
    return <EmptyState icon={PieIcon} title={emptyText} compact />;
  }

  return (
    <div className={legend ? 'flex flex-col gap-4 sm:flex-row sm:items-center' : ''}>
      <div
        className="relative mx-auto w-full flex-shrink-0"
        style={{ height, maxWidth: legend ? 200 : undefined }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius="68%"
              outerRadius="90%"
              paddingAngle={2}
              cornerRadius={4}
              stroke="transparent"
              activeIndex={activeIndex}
              activeShape={renderActiveShape}
              onMouseEnter={(_, index) => setActiveIndex(index)}
              onMouseLeave={() => setActiveIndex(undefined)}
              isAnimationActive
              animationDuration={600}
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`${entry.name}-${index}`}
                  fill={entry.color}
                  opacity={activeIndex === undefined || activeIndex === index ? 1 : 0.3}
                  style={{ outline: 'none', cursor: 'pointer', transition: 'opacity .2s' }}
                />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[22px] font-semibold leading-none tracking-[-0.03em] text-[var(--text-primary)] tabular-nums">
            {centerValue !== undefined ? centerValue : formatNumber(total)}
          </span>
          <span className="mt-1.5 text-[9.5px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
            {centerLabel}
          </span>
        </div>
      </div>

      {legend && (
        <ul className="min-w-0 flex-1 space-y-0.5">
          {chartData.map((d, idx) => {
            const dim = activeIndex !== undefined && activeIndex !== idx;
            return (
              <li
                key={`${d.name}-${idx}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(undefined)}
                className="flex cursor-default items-center justify-between gap-2 rounded-md px-2 py-1.5 text-[11.5px] transition-colors"
                style={{
                  background:
                    activeIndex === idx ? 'var(--bg-surface)' : 'transparent',
                  opacity: dim ? 0.5 : 1,
                }}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-1.5 w-1.5 flex-shrink-0 rounded-sm"
                    style={{ background: d.color }}
                  />
                  <span className="truncate text-[var(--text-secondary)]">{d.name}</span>
                </span>
                <span className="flex flex-shrink-0 items-baseline gap-1.5 tabular-nums">
                  <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                    {formatNumber(d.value)}
                  </span>
                  <span className="w-8 text-right text-[10px] text-[var(--text-muted)] tabular-nums">
                    {percentOf(d.value, total).toFixed(0)}%
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
