'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { ropApi } from '@/lib/api';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  Users,
  Target,
  CheckCircle2,
  Clock,
  TrendingUp,
  RefreshCw,
  ArrowRight,
  Activity,
  Headphones,
  Phone,
  Briefcase,
  Link as LinkIcon,
  Bell,
  Star,
  BarChart3,
  Calendar,
  X,
} from 'lucide-react';
import { FlagIcon } from '@/components/ui/FlagIcon';


interface DashboardStats {
  newLeadsToday: number;
  unassignedLeads: number;
  successByOperator: number;
  assignedToAdmin: number;
  assignedToOperator: number;
  reprocessLeads: number;
  totalOperators: number;
  totalActiveLinks: number;
  topOperators: {
    id: string;
    fullName: string;
    email: string;
    assigned: number;
    completed: number;
    rejected: number;
    kpi: number;
    isActive: boolean;
  }[];
}

interface RecentLead {
  id: string;
  fullName: string;
  phone: string;
  status: string;
  createdAt: string;
  targetCountry?: string;
  targetJob?: string;
  country?: { name: string; code?: string; flagUrl?: string };
  job?: { title: string };
  operator?: { id: string; fullName: string } | string | null;
}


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
  no_answer: {
    label: "Javob yo'q",
    color: 'text-amber-400',
    dot: 'bg-amber-400',
    hex: '#f59e0b',
  },
  assigned_to_operator: {
    label: 'Operatorda',
    color: 'text-sky-400',
    dot: 'bg-sky-400',
    hex: '#0ea5e9',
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
  assigned_to_admin: {
    label: 'Adminda',
    color: 'text-violet-400',
    dot: 'bg-violet-400',
    hex: '#8b5cf6',
  },
  reject_by_admin: {
    label: 'Rad etilgan',
    color: 'text-rose-400',
    dot: 'bg-rose-400',
    hex: '#f43f5e',
  },
};

const DEFAULT_AVATAR = '/default-avatar.svg';


function DashboardSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[130px] rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Skeleton className="h-[340px] rounded-2xl" />
        <Skeleton className="lg:col-span-2 h-[340px] rounded-2xl" />
      </div>
      <Skeleton className="h-[80px] rounded-2xl" />
    </div>
  );
}


type Period = 'today' | 'week' | 'month' | 'year' | 'custom';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Bugun' },
  { value: 'week', label: 'Hafta' },
  { value: 'month', label: 'Oy' },
  { value: 'year', label: 'Yil' },
];

export default function RopDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentLeads, setRecentLeads] = useState<RecentLead[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [period, setPeriod] = useState<Period>('today');
  const [customDate, setCustomDate] = useState('');
  const dateInputRef = useRef<HTMLInputElement>(null);

  const fetchStats = useCallback(async (showRefresh = false) => {
    if (showRefresh) setIsRefreshing(true);
    try {
      const params: { period?: string; customDate?: string } = {};
      if (period === 'custom' && customDate) {
        params.customDate = customDate;
      } else {
        params.period = period === 'custom' ? 'today' : period;
      }
      const response = await ropApi.getDashboard(params);
      const data = response.data;
      const dashStats = {
        ...data.stats,
        topOperators: data.topOperators || data.operatorStats || [],
      };
      setStats(dashStats);
      setRecentLeads(data.recentLeads || []);
    } catch (err) {
      console.error('Stats yuklashda xatolik:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [period, customDate]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const operatorEfficiency = useMemo(() => {
    if (!stats?.topOperators?.length) return 0;
    const totalCompleted = stats.topOperators.reduce(
      (sum, op) => sum + op.completed,
      0,
    );
    const totalAll = stats.topOperators.reduce(
      (sum, op) => sum + op.assigned + op.completed + op.rejected,
      0,
    );
    return totalAll > 0
      ? Number(((totalCompleted / totalAll) * 100).toFixed(1))
      : 0;
  }, [stats?.topOperators]);

  if (isLoading) {
    return (
      <div className="space-y-4 p-1">
        <Breadcrumb
          items={[{ label: 'ROP', href: '/rop' }, { label: 'Dashboard' }]}
        />
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[{ label: 'ROP', href: '/rop' }, { label: 'Dashboard' }]}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-indigo-500/[0.04] to-blue-500/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-blue-500/[0.03] to-indigo-500/[0.01]" />

        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 ring-2 ring-indigo-500/10">
                <BarChart3 className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  ROP Dashboard
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Operatorlar nazorati va lead boshqaruvi
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {PERIODS.map((p) => (
                <button
                  key={p.value}
                  onClick={() => {
                    setPeriod(p.value);
                    setCustomDate('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    period === p.value && !customDate
                      ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/25'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              <div className="relative flex items-center">
                <div
                  className={`relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    customDate
                      ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/25'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                  }`}
                  onClick={() => {
                    try { dateInputRef.current?.showPicker(); } catch { dateInputRef.current?.focus(); dateInputRef.current?.click(); }
                  }}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{customDate || 'Sana'}</span>
                  <input
                    ref={dateInputRef}
                    type="date"
                    className="absolute inset-0 opacity-0 cursor-pointer"
                    style={{ colorScheme: 'dark' }}
                    value={customDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomDate(val);
                      if (val) setPeriod('custom');
                      else setPeriod('today');
                    }}
                  />
                </div>
                {customDate && (
                  <button
                    onClick={() => {
                      setCustomDate('');
                      setPeriod('today');
                    }}
                    className="ml-1 p-1 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors"
                  >
                    <X className="w-3 h-3" />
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

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 transition-all hover:border-blue-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <Target className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-xs font-medium text-blue-400 bg-blue-500/10 px-2.5 py-1 rounded-lg">
              +{stats?.newLeadsToday || 0} bugun
            </span>
          </div>
          <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.unassignedLeads || 0}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 font-medium">
            Yangi lidlar
          </p>
          <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-blue-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 transition-all hover:border-indigo-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center">
              <Headphones className="w-5 h-5 text-indigo-400" />
            </div>
            <span className="text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2.5 py-1 rounded-lg">
              {stats?.assignedToOperator || 0} biriktirilgan
            </span>
          </div>
          <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.totalOperators || 0}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 font-medium">
            Faol operatorlar
          </p>
          <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-indigo-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 transition-all hover:border-emerald-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-xs font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
              {operatorEfficiency}% konversiya
            </span>
          </div>
          <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.successByOperator || 0}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 font-medium">
            Muvaffaqiyatli
          </p>
          <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-emerald-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 transition-all hover:border-amber-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <ArrowRight className="w-5 h-5 text-amber-400" />
            </div>
            <span className="text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2.5 py-1 rounded-lg">
              {stats?.reprocessLeads || 0} qayta ishlash
            </span>
          </div>
          <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.assignedToAdmin || 0}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 font-medium">
            Adminga yuborilgan
          </p>
          <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-amber-500/[0.04]" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-[var(--border-primary)]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Star className="h-4 w-4 text-amber-400" />
              </div>
              <h2 className="font-semibold text-sm text-[var(--text-primary)]">
                Top Operatorlar
              </h2>
            </div>
            <Link
              href="/rop/operators"
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Barchasi
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-primary)]">
            {(stats?.topOperators || []).slice(0, 5).map((op, idx) => {
              const kpiColor =
                op.kpi >= 35
                  ? 'text-emerald-400'
                  : op.kpi >= 25
                    ? 'text-amber-400'
                    : 'text-rose-400';
              const kpiBg =
                op.kpi >= 35
                  ? 'bg-emerald-500/10'
                  : op.kpi >= 25
                    ? 'bg-amber-500/10'
                    : 'bg-rose-500/10';
              return (
                <div
                  key={op.id}
                  className="px-5 py-3 flex items-center gap-3 hover:bg-[var(--bg-hover)] transition-colors"
                >
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold flex-shrink-0 ${
                      idx === 0
                        ? 'bg-amber-500/20 text-amber-400'
                        : idx === 1
                          ? 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                          : idx === 2
                            ? 'bg-orange-500/20 text-orange-400'
                            : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                      {op.fullName}
                    </p>
                    <p className="text-[11px] text-[var(--text-dim)]">
                      {op.completed}/{op.assigned + op.completed + op.rejected}{' '}
                      lid
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold px-2 py-0.5 rounded-md ${kpiColor} ${kpiBg}`}
                  >
                    {op.kpi}%
                  </span>
                </div>
              );
            })}
            {(!stats?.topOperators || stats.topOperators.length === 0) && (
              <div className="px-5 py-10 text-center">
                <Headphones className="w-6 h-6 mx-auto mb-2 text-[var(--text-dim)] opacity-40" />
                <p className="text-sm text-[var(--text-dim)]">
                  Operator ma&apos;lumotlari yo&apos;q
                </p>
              </div>
            )}
          </div>
        </div>
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-[var(--border-primary)]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Users className="h-4 w-4 text-blue-400" />
              </div>
              <h2 className="font-semibold text-sm text-[var(--text-primary)]">
                So&apos;nggi lidlar
              </h2>
            </div>
            <Link
              href="/rop/leads"
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {recentLeads.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {recentLeads.slice(0, 6).map((lead) => {
                const config = statusConfig[lead.status] || statusConfig.new;
                const country =
                  lead.targetCountry || lead.country?.name || null;
                const flagIso = lead.country?.code?.toLowerCase() || null;
                const operatorName =
                  typeof lead.operator === 'string'
                    ? lead.operator
                    : lead.operator?.fullName || null;

                return (
                  <Link
                    key={lead.id}
                    href={`/rop/leads/${lead.id}`}
                    className="flex items-center gap-4 px-5 py-3 hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div
                      className="w-9 h-9 rounded-full p-[2px] flex-shrink-0"
                      style={{ background: config.hex }}
                    >
                      <div className="w-full h-full rounded-full overflow-hidden bg-[var(--bg-card)] flex items-center justify-center">
                        <img
                          src={DEFAULT_AVATAR}
                          alt="Avatar"
                          className="w-full h-full object-cover dark:brightness-[1.35] dark:contrast-[0.95]"
                        />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                        {lead.fullName || "Noma'lum"}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-[var(--text-dim)]">
                        <span>{lead.phone}</span>
                        {country && (
                          <>
                            <span className="opacity-30">·</span>
                            <span className="flex items-center gap-1">
                              {flagIso && <FlagIcon code={flagIso} size={12} />}
                              {country}
                            </span>
                          </>
                        )}
                        {operatorName && (
                          <>
                            <span className="opacity-30">·</span>
                            <span>{operatorName.split(' ')[0]}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div
                        className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold ${config.color}`}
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
                      {new Date(lead.createdAt).toLocaleDateString('uz-UZ', { timeZone: 'Asia/Tashkent' })}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center">
              <Users className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
              <p className="text-sm text-[var(--text-dim)]">
                Hozircha lidlar yo&apos;q
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border-primary)]">
          <h2 className="font-semibold text-sm text-[var(--text-primary)]">
            Tezkor havolalar
          </h2>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-7 divide-x divide-[var(--border-primary)]">
          {[
            {
              label: 'Lidlar',
              href: '/rop/leads',
              icon: Target,
              color: 'text-blue-400',
              bg: 'bg-blue-500/10',
            },
            {
              label: 'Operatorlar',
              href: '/rop/operators',
              icon: Headphones,
              color: 'text-indigo-400',
              bg: 'bg-indigo-500/10',
            },
            {
              label: 'KPI',
              href: '/rop/kpi-settings',
              icon: TrendingUp,
              color: 'text-emerald-400',
              bg: 'bg-emerald-500/10',
            },
            {
              label: 'Vakansiyalar',
              href: '/rop/vacancies',
              icon: Briefcase,
              color: 'text-amber-400',
              bg: 'bg-amber-500/10',
            },
            {
              label: 'Linklar',
              href: '/rop/links',
              icon: LinkIcon,
              color: 'text-violet-400',
              bg: 'bg-violet-500/10',
            },
            {
              label: "Qo'ng'iroqlar",
              href: '/rop/calls',
              icon: Phone,
              color: 'text-rose-400',
              bg: 'bg-rose-500/10',
            },
            {
              label: 'Xabarlar',
              href: '/rop/notifications',
              icon: Bell,
              color: 'text-cyan-400',
              bg: 'bg-cyan-500/10',
            },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex flex-col items-center gap-2 px-4 py-4 hover:bg-[var(--bg-hover)] transition-all group"
            >
              <div
                className={`w-9 h-9 rounded-xl ${link.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}
              >
                <link.icon className={`h-4 w-4 ${link.color}`} />
              </div>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {link.label}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
