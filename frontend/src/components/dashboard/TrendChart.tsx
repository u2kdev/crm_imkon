'use client';

import { useId, useMemo } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { EmptyState } from './ChartCard';
import { formatNumber } from './format';

export interface TrendSeries {
  key: string;
  label: string;
  color: string;
  type?: 'area' | 'bar' | 'line';
}

export interface TrendChartProps {
  data: Array<Record<string, any>>;
  xKey: string;
  series: TrendSeries[];
  height?: number;
  stacked?: boolean;
  yFormatter?: (v: number) => string;
  yAllowDecimals?: boolean;
  emptyText?: string;
  showLegend?: boolean;
}

function ChartTooltip({ active, payload, label, yFormatter }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-elevated)] px-3 py-2 shadow-[var(--shadow-lg)]">
      <p className="mb-1 text-[11px] font-semibold text-[var(--text-secondary)]">{label}</p>
      <div className="space-y-0.5">
        {payload.map((p: any) => (
          <div key={p.dataKey} className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
              {p.name}
            </span>
            <span className="font-semibold text-[var(--text-primary)] tabular-nums">
              {yFormatter ? yFormatter(Number(p.value)) : formatNumber(p.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TrendChart({
  data,
  xKey,
  series,
  height = 260,
  stacked = false,
  yFormatter,
  yAllowDecimals = true,
  emptyText = "Ma'lumot yo'q",
  showLegend = true,
}: TrendChartProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const hasData = useMemo(
    () =>
      (data || []).some((row) =>
        series.some((s) => Number(row[s.key] || 0) !== 0),
      ),
    [data, series],
  );

  if (!data?.length || !hasData) {
    return <EmptyState icon={BarChart3} title={emptyText} compact />;
  }

  return (
    <div>
      {showLegend && (
        <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          {series.map((s) => (
            <span key={s.key} className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </span>
          ))}
        </div>
      )}
      <div style={{ height, width: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <defs>
              {series.map((s) => (
                <linearGradient
                  key={s.key}
                  id={`grad-${uid}-${s.key}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.18} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0.02} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="var(--border-secondary)"
              strokeDasharray="2 4"
            />
            <XAxis
              dataKey={xKey}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--text-secondary)', fontSize: 10 }}
              dy={6}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--text-secondary)', fontSize: 10 }}
              width={40}
              allowDecimals={yAllowDecimals}
              tickFormatter={(v) => (yFormatter ? yFormatter(Number(v)) : formatNumber(v))}
            />
            <Tooltip
              cursor={{ stroke: 'var(--border-hover)', strokeWidth: 1 }}
              contentStyle={{ borderRadius: 'var(--radius-md)', padding: 'var(--space-3)' }}
              content={<ChartTooltip yFormatter={yFormatter} />}
            />
            {series.map((s) => {
              if (s.type === 'bar') {
                return (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    fill={s.color}
                    radius={[3, 3, 0, 0]}
                    maxBarSize={28}
                    stackId={stacked ? 'stack' : undefined}
                    fillOpacity={0.88}
                  />
                );
              }
              if (s.type === 'line') {
                return (
                  <Line
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={1.9}
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-card)' }}
                  />
                );
              }
              return (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={1.9}
                  fill={`url(#grad-${uid}-${s.key})`}
                  stackId={stacked ? 'stack' : undefined}
                  activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-card)' }}
                />
              );
            })}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
