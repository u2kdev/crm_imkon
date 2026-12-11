'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { operatorApi } from '@/lib/api';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  Target,
  Phone,
  CheckCircle2,
  RefreshCw,
  Bell,
  ArrowRight,
  Users,
  BarChart3,
  Settings,
  BellRing,
  Headphones,
  AlertCircle,
  Calendar,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Timer,
  TrendingUp,
  Zap,
} from 'lucide-react';

/* ═══════════════ TYPES ═══════════════ */

interface DashboardStats {
  totalLeads: number;
  newAssigned: number;
  reprocessDue: number;
  reprocessPending: number;
  processedToday: number;
  successCount: number;
  blockedCount: number;
  noAnswerCount: number;
  kpi: number;
  unreadNotifications: number;
  totalCalls?: number;
  answeredCalls?: number;
  missedCalls?: number;
  incomingCalls?: number;
  outgoingCalls?: number;
  avgCallDuration?: number;
  totalCallDuration?: number;
}

interface WeeklyChartData {
  day: string;
  date: string;
  processed: number;
  successful: number;
  calls: number;
}


interface RecentLead {
  id: string;
  fullName: string;
  phone: string;
  status: string;
  targetCountry?: string;
  targetJob?: string;
  nextContactDate?: string;
  createdAt: string;
}

interface Reminder {
  id: string;
  leadId: string;
  leadName: string;
  phone: string;
  scheduledAt: string;
  note?: string;
}

type Period = 'today' | 'week' | 'month' | 'year' | 'custom';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Bugun' },
  { value: 'week', label: 'Hafta' },
  { value: 'month', label: 'Oy' },
  { value: 'year', label: 'Yil' },
];

const statusConfig: Record<
  string,
  { label: string; color: string; dot: string; hex: string }
> = {
  new: {
    label: 'Yangi',
    color: 'text-blue-400',
    dot: 'bg-blue-400',
    hex: '#3b82f6',
  },
  assigned_to_operator: {
    label: 'Tayinlangan',
    color: 'text-sky-400',
    dot: 'bg-sky-400',
    hex: '#0ea5e9',
  },
  no_answer: {
    label: "Javob yo'q",
    color: 'text-amber-400',
    dot: 'bg-amber-400',
    hex: '#f59e0b',
  },
  reprocess: {
    label: 'Qayta ishlash',
    color: 'text-orange-400',
    dot: 'bg-orange-400',
    hex: '#f97316',
  },
  blocked: {
    label: 'Bloklangan',
    color: 'text-red-400',
    dot: 'bg-red-400',
    hex: '#ef4444',
  },
  success_by_operator: {
    label: 'Muvaffaqiyatli',
    color: 'text-emerald-400',
    dot: 'bg-emerald-400',
    hex: '#10b981',
  },
};

/* ═══════════════ HELPERS ═══════════════ */

function getInitials(name: string): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0].substring(0, 2).toUpperCase();
}

function formatDuration(seconds?: number): string {
  if (!seconds || seconds === 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatMinutes(seconds?: number): string {
  if (!seconds || seconds === 0) return '0 daq';
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h > 0) return `${h} soat ${m} daq`;
  return `${m} daq`;
}

/* ═══════════════ SKELETON ═══════════════ */

function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[72px] rounded-2xl" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[110px] rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-[200px] rounded-2xl" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[110px] rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Skeleton className="h-[300px] rounded-2xl" />
        <Skeleton className="lg:col-span-2 h-[300px] rounded-2xl" />
      </div>
    </div>
  );
}

/* ═══════════════ MAIN COMPONENT ═══════════════ */

export default function OperatorDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentLeads, setRecentLeads] = useState<RecentLead[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [period, setPeriod] = useState<Period>('today');
  const [customDate, setCustomDate] = useState('');
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [weeklyChart, setWeeklyChart] = useState<WeeklyChartData[]>([]);

  const fetchStats = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setIsRefreshing(true);
      try {
        const params: { customDate?: string; period?: string } = {};
        if (period === 'custom' && customDate) {
          params.customDate = customDate;
        } else {
          params.period = period === 'custom' ? 'today' : period;
        }
        const response = await operatorApi.getDashboard(params);
        const data = response.data;
        setStats(data.stats || data);
        setRecentLeads(data.recentLeads || []);
        setReminders(data.todayReminders || data.reminders || []);
        setWeeklyChart(data.weeklyChart || []);
      } catch (err) {
        console.error('Stats yuklashda xatolik:', err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [period, customDate],
  );

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const conversionRate = useMemo(() => {
    if (!stats) return 0;
    const total = stats.totalLeads || 0;
    const success = stats.successCount || 0;
    if (total === 0) return 0;
    return Number(((success / total) * 100).toFixed(1));
  }, [stats]);

  const answerRate = useMemo(() => {
    if (!stats || !stats.totalCalls) return 0;
    return Math.round(((stats.answeredCalls || 0) / stats.totalCalls) * 100);
  }, [stats]);

  const chartData = useMemo(() => {
    if (!stats) return [];
    return [
      { name: 'Kiruvchi', value: stats.incomingCalls || 0, color: '#06b6d4' },
      { name: 'Chiquvchi', value: stats.outgoingCalls || 0, color: '#8b5cf6' },
      { name: 'Javob', value: stats.answeredCalls || 0, color: '#10b981' },
      { name: 'Javobsiz', value: stats.missedCalls || 0, color: '#f43f5e' },
    ];
  }, [stats]);

  if (isLoading) {
    return (
      <div className="space-y-4 p-1">
        <Breadcrumb
          items={[
            { label: 'Operator', href: '/operator' },
            { label: 'Dashboard' },
          ]}
        />
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[
          { label: 'Operator', href: '/operator' },
          { label: 'Dashboard' },
        ]}
      />

      {/* ═══════ HEADER + PERIOD FILTER ═══════ */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-blue-500/[0.04] to-indigo-500/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-indigo-500/[0.03] to-blue-500/[0.01]" />

        <div className="relative px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20 ring-2 ring-blue-500/10 flex-shrink-0">
                <Headphones className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none truncate">
                  Operator Dashboard
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium hidden sm:block">
                  Kunlik statistika va ko&apos;rsatkichlar
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl p-0.5">
                {PERIODS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => { setPeriod(p.value); setCustomDate(''); }}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all ${
                      period === p.value
                        ? 'bg-blue-500 text-white shadow-sm shadow-blue-500/25'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Kalendar */}
              <div className="relative flex items-center">
                <input
                  ref={dateInputRef}
                  type="date"
                  value={customDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomDate(val);
                    if (val) setPeriod('custom');
                    else setPeriod('today');
                  }}
                  className="absolute top-0 left-0 w-0 h-0 opacity-0 pointer-events-none"
                  tabIndex={-1}
                  style={{ colorScheme: 'dark' }}
                />
                <button
                  onClick={() => {
                    try { dateInputRef.current?.showPicker(); } catch(e) { dateInputRef.current?.click(); }
                  }}
                  className={`flex items-center gap-1.5 h-[32px] px-2.5 sm:px-3 rounded-xl text-[11px] sm:text-xs font-semibold border transition-all ${
                    period === 'custom'
                      ? 'bg-blue-500 text-white border-blue-500 shadow-sm shadow-blue-500/25'
                      : 'bg-[var(--bg-surface)] border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-blue-500/30'
                  }`}
                  title="Kalendar"
                >
                  <Calendar className="w-4 h-4" />
                  {period === 'custom' && customDate ? (
                    <span>
                      {new Date(customDate + 'T00:00:00').toLocaleDateString('uz-UZ', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </span>
                  ) : (
                    <span className="hidden sm:inline">Sana</span>
                  )}
                </button>
                {period === 'custom' && (
                  <button
                    onClick={() => { setCustomDate(''); setPeriod('today'); }}
                    className="ml-1 w-5 h-5 flex items-center justify-center rounded-full bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors"
                    title="Tozalash"
                  >
                    <span className="text-xs leading-none font-bold">✕</span>
                  </button>
                )}
              </div>

              <button
                onClick={() => fetchStats(true)}
                className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                aria-label="Yangilash"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════ CALL STATS (TOP ROW) ═══════ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 transition-all hover:border-cyan-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center">
              <PhoneIncoming className="w-4 h-4 sm:w-5 sm:h-5 text-cyan-400" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.incomingCalls || 0}
          </p>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 font-medium truncate">
            Kiruvchi qo&apos;ng&apos;iroqlar
          </p>
          <div className="absolute -right-3 -bottom-3 w-16 h-16 rounded-full bg-cyan-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 transition-all hover:border-violet-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-violet-500/10 flex items-center justify-center">
              <PhoneOutgoing className="w-4 h-4 sm:w-5 sm:h-5 text-violet-400" />
            </div>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.outgoingCalls || 0}
          </p>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 font-medium truncate">
            Chiquvchi qo&apos;ng&apos;iroqlar
          </p>
          <div className="absolute -right-3 -bottom-3 w-16 h-16 rounded-full bg-violet-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 transition-all hover:border-emerald-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
            </div>
            {stats?.totalCalls ? (
              <span className="text-[10px] sm:text-xs font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg">
                {answerRate}%
              </span>
            ) : null}
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.answeredCalls || 0}
          </p>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 font-medium truncate">
            Javob berilgan
          </p>
          <div className="absolute -right-3 -bottom-3 w-16 h-16 rounded-full bg-emerald-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 transition-all hover:border-blue-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <Timer className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400" />
            </div>
            {stats?.avgCallDuration ? (
              <span className="text-[10px] sm:text-xs font-medium text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-lg">
                O&apos;rt: {formatDuration(stats.avgCallDuration)}
              </span>
            ) : null}
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {formatMinutes(stats?.totalCallDuration)}
          </p>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 font-medium truncate">
            Gaplashilgan vaqt
          </p>
          <div className="absolute -right-3 -bottom-3 w-16 h-16 rounded-full bg-blue-500/[0.04]" />
        </div>
      </div>

      {/* ═══════ CALL ANALYTICS (CHART + PERFORMANCE) ═══════ */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3">
        {/* Bar Chart */}
        <div className="lg:col-span-3 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-4 py-3 flex items-center gap-2 border-b border-[var(--border-primary)]">
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <BarChart3 className="h-3.5 w-3.5 text-blue-400" />
            </div>
            <h2 className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">
              Qo&apos;ng&apos;iroqlar tahlili
            </h2>
          </div>
          <div className="p-3 sm:p-4">
            <div className="h-40 sm:h-48">
              {chartData.some((d) => d.value > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 5, right: 10, left: -15, bottom: 5 }}
                    barSize={32}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border-primary)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                      axisLine={{ stroke: 'var(--border-primary)' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--bg-card)',
                        border: '1px solid var(--border-primary)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: 'var(--text-primary)',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                      }}
                      cursor={{ fill: 'var(--bg-hover)', radius: 6 }}
                      formatter={(value: number) => [value, 'Soni']}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                      {chartData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center">
                    <BarChart3 className="w-8 h-8 mx-auto mb-2 text-[var(--text-dim)] opacity-40" />
                    <p className="text-sm text-[var(--text-dim)]">
                      Ma&apos;lumot yo&apos;q
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Performance Summary */}
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-4 py-3 flex items-center gap-2 border-b border-[var(--border-primary)]">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <h2 className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">
              Ko&apos;rsatkichlar
            </h2>
          </div>
          <div className="p-4 space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-[var(--text-muted)]">
                  Javob berilgan
                </span>
                <span className="text-xs font-bold text-emerald-400">
                  {answerRate}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500"
                  style={{ width: `${answerRate}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs text-[var(--text-muted)]">
                  Konversiya (KPI)
                </span>
                <span className="text-xs font-bold text-blue-400">
                  {conversionRate}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-400 transition-all duration-500"
                  style={{ width: `${Math.min(conversionRate, 100)}%` }}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-xl bg-[var(--bg-surface)] p-2.5 text-center">
                <p className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                  {stats?.totalCalls || 0}
                </p>
                <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
                  Jami qo&apos;ng&apos;iroq
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-2.5 text-center">
                <p className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                  {stats?.missedCalls || 0}
                </p>
                <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
                  O&apos;tkazib yuborilgan
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-2.5 text-center">
                <p className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                  {formatDuration(stats?.avgCallDuration)}
                </p>
                <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
                  O&apos;rtacha davomiylik
                </p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-2.5 text-center">
                <p className="text-lg sm:text-xl font-bold text-[var(--text-primary)]">
                  {stats?.processedToday || 0}
                </p>
                <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
                  Ishlangan lidlar
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═══════ LEAD STATS ═══════ */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 transition-all hover:border-blue-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <Target className="w-4 h-4 sm:w-5 sm:h-5 text-blue-400" />
            </div>
            <span className="text-[10px] sm:text-xs font-medium text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-lg">
              Yangi
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.newAssigned || 0}
          </p>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 font-medium">
            Tayinlangan lidlar
          </p>
          <div className="absolute -right-3 -bottom-3 w-16 h-16 rounded-full bg-blue-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 transition-all hover:border-emerald-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400" />
            </div>
            <span className="text-[10px] sm:text-xs font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg">
              {conversionRate}%
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.successCount || 0}
          </p>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 font-medium">
            Muvaffaqiyatli
          </p>
          <div className="absolute -right-3 -bottom-3 w-16 h-16 rounded-full bg-emerald-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 transition-all hover:border-amber-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <PhoneOff className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
            </div>
            <span className="text-[10px] sm:text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2 py-0.5 rounded-lg">
              {stats?.reprocessPending || 0} qayta
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.noAnswerCount || 0}
          </p>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 font-medium">
            Javob yo&apos;q
          </p>
          <div className="absolute -right-3 -bottom-3 w-16 h-16 rounded-full bg-amber-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-4 transition-all hover:border-indigo-500/20">
          <div className="flex items-center justify-between mb-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center">
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-400" />
            </div>
            <span className="text-[10px] sm:text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2 py-0.5 rounded-lg">
              {stats?.blockedCount || 0} bloklangan
            </span>
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.processedToday || 0}
          </p>
          <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 font-medium">
            Ishlangan lidlar
          </p>
          <div className="absolute -right-3 -bottom-3 w-16 h-16 rounded-full bg-indigo-500/[0.04]" />
        </div>
      </div>

      {/* ═══════ CALL STATISTICS + WEEKLY CHART ═══════ */}
      {/* Call Statistics */}
      {stats?.totalCalls !== undefined && stats.totalCalls > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
          <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-5 transition-all hover:border-cyan-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center">
                <Phone className="w-5 h-5 text-cyan-400" />
              </div>
              <span className="text-xs font-medium text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-lg">
                Jami
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
              {stats?.totalCalls || 0}
            </p>
            <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 sm:mt-1.5 font-medium">
              Jami qo&apos;ng&apos;iroqlar
            </p>
            <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-cyan-500/[0.04]" />
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-5 transition-all hover:border-green-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
                <PhoneIncoming className="w-5 h-5 text-green-400" />
              </div>
              <span className="text-xs font-medium text-green-400 bg-green-500/10 px-2.5 py-1 rounded-lg">
                Javob berilgan
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
              {stats?.answeredCalls || 0}
            </p>
            <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 sm:mt-1.5 font-medium">
              Javob berilgan
            </p>
            <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-green-500/[0.04]" />
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-5 transition-all hover:border-rose-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center">
                <PhoneOff className="w-5 h-5 text-rose-400" />
              </div>
              <span className="text-xs font-medium text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-lg">
                O&apos;tkazib yuborilgan
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
              {stats?.missedCalls || 0}
            </p>
            <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 sm:mt-1.5 font-medium">
              O&apos;tkazib yuborilgan
            </p>
            <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-rose-500/[0.04]" />
          </div>
          <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3 sm:p-5 transition-all hover:border-purple-500/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
                <Timer className="w-5 h-5 text-purple-400" />
              </div>
              <span className="text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2.5 py-1 rounded-lg">
                O&apos;rtacha
              </span>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] tracking-tight">
              {formatDuration(stats?.avgCallDuration)}
            </p>
            <p className="text-[10px] sm:text-xs text-[var(--text-muted)] mt-1 sm:mt-1.5 font-medium">
              O&apos;rtacha davomiylik
            </p>
            <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-purple-500/[0.04]" />
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
        <div className="px-4 py-3 sm:px-5 sm:py-4 flex items-center justify-between border-b border-[var(--border-primary)]">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
              <BarChart3 className="h-4 w-4 text-blue-400" />
            </div>
            <h2 className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">
              Haftalik faoliyat
            </h2>
          </div>
          <div className="flex items-center gap-3 sm:gap-4 text-[10px] sm:text-xs">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <span className="text-[var(--text-muted)]">Ishlangan</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-[var(--text-muted)]">Muvaffaqiyatli</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-[var(--text-muted)]">Qo&apos;ng&apos;iroqlar</span>
            </div>
          </div>
        </div>
        <div className="p-3 sm:p-5">
          <div className="h-48 sm:h-64">
            {weeklyChart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weeklyChart}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border-primary)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                    axisLine={{ stroke: 'var(--border-primary)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-card)',
                      border: '1px solid var(--border-primary)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: 'var(--text-primary)',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    }}
                    labelStyle={{
                      color: 'var(--text-primary)',
                      fontWeight: 600,
                    }}
                    formatter={(value: number, name: string) => [
                      value,
                      name === 'processed'
                        ? 'Ishlangan'
                        : name === 'successful'
                          ? 'Muvaffaqiyatli'
                          : "Qo'ng'iroqlar",
                    ]}
                  />
                  <Line
                    type="monotone"
                    dataKey="processed"
                    stroke="#3b82f6"
                    strokeWidth={2.5}
                    dot={{
                      r: 4,
                      fill: '#3b82f6',
                      strokeWidth: 2,
                      stroke: '#fff',
                    }}
                    activeDot={{
                      r: 6,
                      fill: '#3b82f6',
                      strokeWidth: 2,
                      stroke: '#fff',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="successful"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    dot={{
                      r: 4,
                      fill: '#10b981',
                      strokeWidth: 2,
                      stroke: '#fff',
                    }}
                    activeDot={{
                      r: 6,
                      fill: '#10b981',
                      strokeWidth: 2,
                      stroke: '#fff',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="calls"
                    stroke="#f59e0b"
                    strokeWidth={2.5}
                    dot={{
                      r: 4,
                      fill: '#f59e0b',
                      strokeWidth: 2,
                      stroke: '#fff',
                    }}
                    activeDot={{
                      r: 6,
                      fill: '#f59e0b',
                      strokeWidth: 2,
                      stroke: '#fff',
                    }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center">
                <div className="text-center">
                  <BarChart3 className="w-8 h-8 mx-auto mb-2 text-[var(--text-dim)] opacity-40" />
                  <p className="text-sm text-[var(--text-dim)]">
                    Ma&apos;lumot yo&apos;q
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-4 py-3 sm:px-5 sm:py-4 flex items-center justify-between border-b border-[var(--border-primary)]">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-rose-500/10 flex items-center justify-center">
                <Bell className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-rose-400" />
              </div>
              <h2 className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">
                Eslatmalar
              </h2>
            </div>
            <Link
              href="/operator/callbacks"
              className="flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 transition-colors"
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {reminders.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {reminders.slice(0, 5).map((r) => {
                const time = new Date(r.scheduledAt).toLocaleTimeString(
                  'uz-UZ',
                  { hour: '2-digit', minute: '2-digit' },
                );
                const isPast = new Date(r.scheduledAt) < new Date();
                return (
                  <Link
                    key={r.id}
                    href={`/operator/leads/${r.leadId}`}
                    className="flex items-center gap-3 px-4 py-2.5 sm:px-5 sm:py-3 hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isPast ? 'bg-red-500/10' : 'bg-amber-500/10'
                      }`}
                    >
                      {isPast ? (
                        <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                      ) : (
                        <Calendar className="w-3.5 h-3.5 text-amber-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                        {r.leadName || "Noma'lum"}
                      </p>
                      <p className="text-[11px] text-[var(--text-dim)] truncate">
                        {r.note || r.phone}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-mono flex-shrink-0 ${
                        isPast ? 'text-red-400' : 'text-[var(--text-dim)]'
                      }`}
                    >
                      {time}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center">
              <Bell className="h-7 w-7 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
              <p className="text-xs text-[var(--text-dim)]">
                Bugungi eslatmalar yo&apos;q
              </p>
            </div>
          )}
        </div>
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-4 py-3 sm:px-5 sm:py-4 flex items-center justify-between border-b border-[var(--border-primary)]">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-blue-400" />
              </div>
              <h2 className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">
                So&apos;nggi lidlar
              </h2>
            </div>
            <Link
              href="/operator/leads"
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {recentLeads.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {recentLeads.slice(0, 5).map((lead) => {
                const config = statusConfig[lead.status] || statusConfig.new;
                const time = new Date(lead.createdAt).toLocaleTimeString(
                  'uz-UZ',
                  { hour: '2-digit', minute: '2-digit' },
                );
                return (
                  <Link
                    key={lead.id}
                    href={`/operator/leads/${lead.id}`}
                    className="flex items-center gap-3 sm:gap-4 px-4 py-2.5 sm:px-5 sm:py-3 hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full p-[2px] flex-shrink-0"
                      style={{ background: config.hex }}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-[var(--bg-card)] flex items-center justify-center">
                        <span
                          className="text-[10px] sm:text-[11px] font-bold"
                          style={{ color: config.hex }}
                        >
                          {getInitials(lead.fullName)}
                        </span>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                        {lead.fullName || "Noma'lum"}
                      </p>
                      <p className="text-[11px] text-[var(--text-dim)]">
                        {lead.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div
                        className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-semibold ${config.color}`}
                        style={{
                          backgroundColor: `color-mix(in srgb, currentColor 10%, transparent)`,
                        }}
                      >
                        <div
                          className={`w-1.5 h-1.5 rounded-full ${config.dot}`}
                        />
                        {config.label}
                      </div>
                    </div>
                    <div className="text-[11px] text-[var(--text-dim)] flex-shrink-0 hidden sm:block">
                      {time}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="py-10 text-center">
              <Users className="h-7 w-7 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
              <p className="text-xs text-[var(--text-dim)]">
                Hozircha lidlar yo&apos;q
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
