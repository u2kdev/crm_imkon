'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Bell,
  Briefcase,
  CheckCircle2,
  Clock,
  Headphones,
  Link as LinkIcon,
  Phone,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { ropApi } from '@/lib/api';
import { FlagIcon } from '@/components/ui/FlagIcon';
import { Skeleton } from '@/components/ui/Skeleton';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { KpiTile } from '@/components/dashboard/KpiTile';
import { ChartCard, EmptyState } from '@/components/dashboard/ChartCard';
import { DonutChart } from '@/components/dashboard/DonutChart';
import { StatusBadge } from '@/components/dashboard/StatusBadge';
import { PeriodSelector } from '@/components/dashboard/PeriodSelector';
import { formatDateShort, initials, timeAgo } from '@/components/dashboard/format';
import { CHART_RAMP, ACCENT, ECON_POSITIVE, ECON_NEGATIVE } from '@/components/dashboard/palette';

interface OperatorRow {
  id: string;
  fullName: string;
  email: string;
  assigned: number;
  completed: number;
  rejected: number;
  kpi: number;
  isActive: boolean;
}

interface DashboardStats {
  newLeadsToday: number;
  unassignedLeads: number;
  successByOperator: number;
  assignedToAdmin: number;
  assignedToOperator: number;
  reprocessLeads: number;
  totalOperators: number;
  totalActiveLinks: number;
  topOperators: OperatorRow[];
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

type Period = 'today' | 'week' | 'month' | 'year';

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Bugun' },
  { value: 'week', label: 'Hafta' },
  { value: 'month', label: 'Oy' },
  { value: 'year', label: 'Yil' },
];

const PERIOD_TITLES: Record<Period, string> = {
  today: 'Bugungi holat',
  week: 'Haftalik holat',
  month: 'Oylik holat',
  year: 'Yillik holat',
};

const QUICK_LINKS: Array<{
  label: string;
  href: string;
  icon: React.ElementType;
}> = [
  { label: 'Lidlar', href: '/rop/leads', icon: Target },
  { label: 'Operatorlar', href: '/rop/operators', icon: Headphones },
  { label: 'KPI', href: '/rop/kpi-settings', icon: TrendingUp },
  { label: 'Vakansiyalar', href: '/rop/vacancies', icon: Briefcase },
  { label: 'Linklar', href: '/rop/links', icon: LinkIcon },
  { label: "Qo'ng'iroqlar", href: '/rop/calls', icon: Phone },
  { label: 'Xabarlar', href: '/rop/notifications', icon: Bell },
];

function RopSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[96px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[132px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[320px] rounded-2xl" />
        <Skeleton className="h-[320px] rounded-2xl lg:col-span-2" />
      </div>
      <Skeleton className="h-[300px] rounded-2xl" />
    </div>
  );
}

export default function RopDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentLeads, setRecentLeads] = useState<RecentLead[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [period, setPeriod] = useState<Period>('today');
  const [customDate, setCustomDate] = useState('');

  const fetchStats = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setIsRefreshing(true);
      try {
        const params: { period?: string; customDate?: string } = {};
        if (customDate) params.customDate = customDate;
        else params.period = period;
        const response = await ropApi.getDashboard(params);
        const data = response.data || {};
        setStats({
          ...data.stats,
          topOperators: data.topOperators || data.operatorStats || [],
        });
        setRecentLeads(data.recentLeads || []);
      } catch (err) {
        console.error('ROP dashboard yuklashda xatolik:', err);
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

  const operators = stats?.topOperators || [];

  const operatorEfficiency = useMemo(() => {
    if (!operators.length) return 0;
    const completed = operators.reduce((s, o) => s + (o.completed || 0), 0);
    const total = operators.reduce(
      (s, o) => s + (o.assigned || 0) + (o.completed || 0) + (o.rejected || 0),
      0,
    );
    return total > 0 ? Number(((completed / total) * 100).toFixed(1)) : 0;
  }, [operators]);

  const stageData = useMemo(() => {
    if (!stats) return [];
    return [
      { name: "Biriktirilmagan", value: stats.unassignedLeads || 0, color: CHART_RAMP[0] },
      { name: "Operatorlarda", value: stats.assignedToOperator || 0, color: CHART_RAMP[1] },
      { name: "Adminga yuborilgan", value: stats.assignedToAdmin || 0, color: CHART_RAMP[2] },
      { name: "Muvaffaqiyatli", value: stats.successByOperator || 0, color: ECON_POSITIVE },
      { name: "Qayta ishlash", value: stats.reprocessLeads || 0, color: CHART_RAMP[3] },
    ];
  }, [stats]);

  if (isLoading) {
    return <RopSkeleton />;
  }

  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      <PageHeader
        eyebrow="ROP"
        title="ROP boshqaruv paneli"
        subtitle="Operatorlar nazorati va lidlar oqimi"
        icon={BarChart3}
        actions={
          <PeriodSelector
            options={PERIOD_OPTIONS}
            value={customDate ? 'custom' : period}
            onChange={(v) => {
              setCustomDate('');
              setPeriod(v as Period);
            }}
            customDate={customDate}
            onCustomDateChange={(v) => setCustomDate(v)}
            onRefresh={() => fetchStats(true)}
            refreshing={isRefreshing}
          />
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile
          label="Kutilayotgan lidlar"
          value={stats?.unassignedLeads ?? 0}
          icon={Target}
          tone="neutral"
          hint={`+${stats?.newLeadsToday ?? 0} yangi lid ${PERIOD_TITLES[period].toLowerCase()}`}
          href="/rop/leads"
        />
        <KpiTile
          label="Faol operatorlar"
          value={stats?.totalOperators ?? 0}
          icon={Headphones}
          tone="neutral"
          hint={`${stats?.assignedToOperator ?? 0} lid operatorlarda`}
          href="/rop/operators"
        />
        <KpiTile
          label="Muvaffaqiyatli"
          value={stats?.successByOperator ?? 0}
          icon={CheckCircle2}
          tone="positive"
          hint={`Operatorlar konversiyasi: ${operatorEfficiency}%`}
          progress={operatorEfficiency}
        />
        <KpiTile
          label="Adminga yuborilgan"
          value={stats?.assignedToAdmin ?? 0}
          icon={ArrowLeftRight}
          tone="negative"
          hint={`${stats?.reprocessLeads ?? 0} ta qayta ishlashda`}
        />
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        <ChartCard
          title="Lidlar holati"
          subtitle={PERIOD_TITLES[period]}
          icon={Activity}
        >
          <DonutChart
            data={stageData}
            centerLabel="Lidlar"
            height={210}
            emptyText="Lidlar ma'lumoti yo'q"
          />
        </ChartCard>

        <ChartCard
          title="Top operatorlar"
          subtitle={`${operators.length} ta operator`}
          icon={Headphones}
          className="lg:col-span-2"
          actions={
            <Link
              href="/rop/operators"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Barchasi <ArrowRight className="h-3 w-3" />
            </Link>
          }
        >
          {operators.length === 0 ? (
            <EmptyState
              icon={Headphones}
              title="Operator ma'lumotlari yo'q"
              compact
            />
          ) : (
            <div className="space-y-2">
              {operators.slice(0, 5).map((op, idx) => {
                const total = (op.assigned || 0) + (op.completed || 0) + (op.rejected || 0);
                const donePct = total > 0 ? (op.completed / total) * 100 : 0;
                const kpi = Number(op.kpi) || 0;
                const kpiColor =
                  kpi >= 35 ? ECON_POSITIVE : kpi >= 25 ? '#8FA1B3' : kpi >= 1 ? ECON_NEGATIVE : '#8595A6';
                return (
                  <div
                    key={op.id}
                    className="flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition-colors hover:border-[var(--border-primary)] hover:bg-[var(--bg-surface)]"
                  >
                    <span
                      className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                      style={{
                        background: idx === 0 ? 'rgba(251,191,36,0.16)' : 'var(--bg-surface)',
                        color: idx === 0 ? ACCENT : 'var(--text-secondary)',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                      style={{ background: 'var(--gradient-primary)' }}
                    >
                      {initials(op.fullName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                          {op.fullName || op.email || 'Operator'}
                        </p>
                        <span
                          className="flex-shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-bold tabular-nums"
                          style={{ color: kpiColor, background: `${kpiColor}1A` }}
                        >
                          KPI {kpi}%
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--bg-surface)]">
                          <div
                            className="h-full rounded-full transition-[width] duration-700"
                            style={{
                              width: `${Math.min(100, donePct)}%`,
                              background: ACCENT,
                            }}
                          />
                        </div>
                        <span className="flex-shrink-0 text-[10px] text-[var(--text-muted)] tabular-nums">
                          {op.completed}/{total} lid
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ChartCard>
      </div>

      <ChartCard
        title="So'nggi lidlar"
        subtitle={`${recentLeads.length} ta oxirgi yozuv`}
        icon={Users}
        actions={
          <Link
            href="/rop/leads"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
          >
            Barchasi <ArrowRight className="h-3 w-3" />
          </Link>
        }
        bodyClassName="p-0"
      >
        {recentLeads.length === 0 ? (
          <div className="px-4 pb-4">
            <EmptyState icon={Users} title="Hozircha lidlar yo'q" compact />
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-primary)]">
            {recentLeads.slice(0, 8).map((lead) => {
              const flagCode = lead.country?.code?.toLowerCase() || null;
              const country = lead.targetCountry || lead.country?.name || null;
              const job = lead.targetJob || lead.job?.title || null;
              const operatorName =
                typeof lead.operator === 'string'
                  ? lead.operator
                  : lead.operator?.fullName || null;
              return (
                <Link
                  key={lead.id}
                  href={`/rop/leads/${lead.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:gap-4 sm:px-5"
                >
                  <span
                    className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white"
                    style={{ background: 'var(--gradient-primary)' }}
                  >
                    {initials(lead.fullName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                      {lead.fullName || "Noma'lum"}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                      <span className="tabular-nums">{lead.phone}</span>
                      {country && (
                        <span className="inline-flex items-center gap-1">
                          {flagCode && <FlagIcon code={flagCode} size={12} />}
                          {country}
                        </span>
                      )}
                      {job && <span className="truncate">{job}</span>}
                      {operatorName && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-dim)]">
                          <Headphones className="h-3 w-3" />
                          {operatorName}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={lead.status} />
                    <span className="hidden items-center gap-1 text-[10px] text-[var(--text-dim)] sm:inline-flex">
                      <Clock className="h-3 w-3" />
                      {timeAgo(lead.createdAt) || formatDateShort(lead.createdAt)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </ChartCard>

      <section className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-sm)] sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ background: 'var(--accent-muted)', color: 'var(--accent-primary)' }}
            >
              <Briefcase className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Tezkor havolalar
            </h2>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Faol linklar: <span className="font-semibold text-[var(--text-primary)]">{stats?.totalActiveLinks ?? 0}</span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2.5 transition hover:-translate-y-0.5 hover:border-[var(--border-hover)] hover:shadow-[var(--shadow-md)]"
              >
                <span
                  className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--accent-primary)] transition-transform group-hover:scale-105"
                >
                  <Icon className="h-4 w-4" strokeWidth={1.9} />
                </span>
                <span className="truncate text-xs font-medium text-[var(--text-secondary)]">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
