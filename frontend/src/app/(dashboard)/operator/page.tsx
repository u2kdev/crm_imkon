'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Clock,
  Headphones,
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  Settings,
  Target,
  Timer,
  TrendingUp,
  Users,
} from 'lucide-react';
import { operatorApi } from '@/lib/api';
import { Skeleton } from '@/components/ui/Skeleton';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { KpiTile } from '@/components/dashboard/KpiTile';
import { ChartCard, EmptyState } from '@/components/dashboard/ChartCard';
import { DonutChart } from '@/components/dashboard/DonutChart';
import { TrendChart } from '@/components/dashboard/TrendChart';
import { StatusBadge } from '@/components/dashboard/StatusBadge';
import { PeriodSelector } from '@/components/dashboard/PeriodSelector';
import {
  formatDateShort,
  formatNumber,
  initials,
  percentOf,
  timeAgo,
} from '@/components/dashboard/format';
import { cn } from '@/lib/utils';
import { CHART_RAMP, ACCENT, ECON_POSITIVE, ECON_NEGATIVE } from '@/components/dashboard/palette';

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
  totalCalls: number;
  answeredCalls: number;
  missedCalls: number;
  incomingCalls: number;
  outgoingCalls: number;
  avgCallDuration: number;
  totalCallDuration: number;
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
  nextContactDate?: string | null;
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

type Period = 'today' | 'week' | 'month' | 'year';

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Bugun' },
  { value: 'week', label: 'Hafta' },
  { value: 'month', label: 'Oy' },
  { value: 'year', label: 'Yil' },
];

const QUICK_LINKS: Array<{
  label: string;
  href: string;
  icon: React.ElementType;
}> = [
  { label: 'Lidlarim', href: '/operator/leads', icon: Target },
  { label: "Qo'ng'iroqlar", href: '/operator/calls', icon: Phone },
  { label: 'Eslatmalar', href: '/operator/callbacks', icon: BellRing },
  { label: 'Xabarlar', href: '/operator/notifications', icon: BellRing },
  { label: 'Sozlamalar', href: '/operator/settings', icon: Settings },
];

function formatDuration(seconds?: number): string {
  const s = Number(seconds) || 0;
  if (s <= 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function formatMinutes(seconds?: number): string {
  const s = Number(seconds) || 0;
  if (s <= 0) return '0 daq';
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h > 0) return `${h} soat ${m} daq`;
  return `${m} daq`;
}

function OperatorSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[96px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[132px] rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[132px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[320px] rounded-2xl lg:col-span-2" />
        <Skeleton className="h-[320px] rounded-2xl" />
      </div>
    </div>
  );
}

export default function OperatorDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentLeads, setRecentLeads] = useState<RecentLead[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [weeklyChart, setWeeklyChart] = useState<WeeklyChartData[]>([]);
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
        const response = await operatorApi.getDashboard(params);
        const data = response.data || {};
        setStats(data.stats || data);
        setRecentLeads(data.recentLeads || []);
        setReminders(data.todayReminders || data.reminders || []);
        setWeeklyChart(data.weeklyChart || []);
      } catch (err) {
        console.error('Operator dashboard yuklashda xatolik:', err);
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

  const conversionRate = percentOf(stats?.successCount ?? 0, stats?.totalLeads ?? 0);
  const answerRate = percentOf(stats?.answeredCalls ?? 0, stats?.totalCalls ?? 0);

  const trendData = useMemo(
    () =>
      (weeklyChart || []).map((w) => ({
        label: `${w.day} · ${w.date}`,
        processed: Number(w.processed) || 0,
        successful: Number(w.successful) || 0,
        calls: Number(w.calls) || 0,
      })),
    [weeklyChart],
  );

  const callResultData = useMemo(() => {
    if (!stats) return [];
    const total = stats.totalCalls || 0;
    const answered = stats.answeredCalls || 0;
    const missed = stats.missedCalls || 0;
    const other = Math.max(0, total - answered - missed);
    return [
      { name: 'Javob berilgan', value: answered, color: ECON_POSITIVE },
      { name: 'Javobsiz', value: missed, color: ECON_NEGATIVE },
      { name: 'Boshqa', value: other, color: CHART_RAMP[5] },
    ].filter((d) => d.value > 0);
  }, [stats]);

  if (isLoading) {
    return <OperatorSkeleton />;
  }

  const kpiValue = Number(stats?.kpi) || 0;

  return (
    <div className="space-y-4 animate-fade-in sm:space-y-5">
      <PageHeader
        eyebrow="Operator"
        title="Operator paneli"
        subtitle="Kunlik reja, qo'ng'iroqlar va lidlar"
        icon={Headphones}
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
          label="Mening lidlarim"
          value={formatNumber(stats?.totalLeads ?? 0)}
          icon={Users}
          tone="neutral"
          hint={`+${stats?.newAssigned ?? 0} yangi tayinlangan`}
          href="/operator/leads"
        />
        <KpiTile
          label="Muvaffaqiyatli"
          value={formatNumber(stats?.successCount ?? 0)}
          icon={CheckCircle2}
          tone="positive"
          progress={conversionRate}
          hint={`Konversiya: ${conversionRate.toFixed(1)}%`}
        />
        <KpiTile
          label="KPI ball"
          value={`${kpiValue}%`}
          icon={TrendingUp}
          tone="neutral"
          progress={kpiValue}
          hint={`Bugun ishlangan: ${stats?.processedToday ?? 0} lid`}
        />
        <KpiTile
          label="Qayta ishlash"
          value={formatNumber(stats?.reprocessPending ?? 0)}
          icon={Clock}
          tone="negative"
          hint={`Bugun muddati kelgan: ${stats?.reprocessDue ?? 0}`}
        />
      </div>

      <section className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 shadow-[var(--shadow-sm)] sm:p-4">
        <div className="mb-3 flex items-center gap-2 px-1">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg"
            style={{ background: 'var(--accent-muted)', color: 'var(--accent-primary)' }}
          >
            <PhoneCall className="h-3.5 w-3.5" />
          </span>
          <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
            Qo&apos;ng&apos;iroqlar statistikasi
          </h2>
          <span className="ml-auto text-[11px] text-[var(--text-muted)]">
            Jami:{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {formatNumber(stats?.totalCalls ?? 0)}
            </span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <KpiTile
            label="Kiruvchi"
            value={formatNumber(stats?.incomingCalls ?? 0)}
            icon={PhoneIncoming}
            tone="neutral"
          />
          <KpiTile
            label="Chiquvchi"
            value={formatNumber(stats?.outgoingCalls ?? 0)}
            icon={PhoneOutgoing}
            tone="neutral"
          />
          <KpiTile
            label="Javob berilgan"
            value={formatNumber(stats?.answeredCalls ?? 0)}
            icon={PhoneCall}
            tone="positive"
            progress={answerRate}
            hint={`Javob darajasi: ${answerRate.toFixed(0)}%`}
          />
          <KpiTile
            label="Gaplashilgan vaqt"
            value={formatMinutes(stats?.totalCallDuration)}
            icon={Timer}
            tone="neutral"
            hint={`O'rtacha: ${formatDuration(stats?.avgCallDuration)}`}
          />
        </div>
      </section>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        <ChartCard
          title="Haftalik faoliyat"
          subtitle="Ishlangan lidlar, muvaffaqiyat va qo'ng'iroqlar"
          icon={TrendingUp}
          className="lg:col-span-2"
        >
          <TrendChart
            data={trendData}
            xKey="label"
            height={250}
            emptyText="Haftalik ma'lumot yo'q"
            series={[
              { key: 'processed', label: 'Ishlangan', color: ACCENT, type: 'area' },
              { key: 'successful', label: 'Muvaffaqiyatli', color: ECON_POSITIVE, type: 'bar' },
              { key: 'calls', label: "Qo'ng'iroqlar", color: CHART_RAMP[3], type: 'line' },
            ]}
          />
        </ChartCard>

        <ChartCard
          title="Qo'ng'iroqlar natijasi"
          subtitle={`${formatNumber(stats?.totalCalls ?? 0)} ta qo'ng'iroq`}
          icon={Phone}
        >
          {callResultData.length > 0 ? (
            <>
              <DonutChart
                data={callResultData}
                centerLabel="Jami"
                centerValue={formatNumber(stats?.totalCalls ?? 0)}
                height={200}
                legend
              />
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                    Javobsiz
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[var(--econ-negative)] tabular-nums">
                    {formatNumber(stats?.missedCalls ?? 0)}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                    O&apos;rtacha davomiylik
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[var(--text-primary)] tabular-nums">
                    {formatDuration(stats?.avgCallDuration)}
                  </p>
                </div>
              </div>
            </>
          ) : (
            <EmptyState icon={Phone} title="Qo'ng'iroqlar yo'q" compact />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        <ChartCard
          title="Bugungi eslatmalar"
          subtitle="Callback va qayta aloqalar"
          icon={BellRing}
          actions={
            <Link
              href="/operator/callbacks"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Barchasi <ArrowRight className="h-3 w-3" />
            </Link>
          }
          bodyClassName="p-0"
        >
          {reminders.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {reminders.slice(0, 5).map((r) => {
                const isPast = new Date(r.scheduledAt).getTime() < Date.now();
                const time = new Date(r.scheduledAt).toLocaleTimeString('uz-UZ', {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <Link
                    key={r.id}
                    href={`/operator/leads/${r.leadId}`}
                    className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)]"
                  >
                    <span
                      className={cn(
                        'flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl',
                        isPast ? 'bg-[var(--econ-negative-soft)] text-[var(--econ-negative)]' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                      )}
                    >
                      <Clock className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[var(--text-primary)]">
                        {r.leadName || 'Lid'}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {r.phone}
                        {r.note ? ` · ${r.note}` : ''}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'flex-shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold tabular-nums',
                        isPast
                          ? 'bg-[var(--econ-negative-soft)] text-[var(--econ-negative)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                      )}
                    >
                      {time}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="px-4 pb-4">
              <EmptyState icon={BellRing} title="Bugungi eslatmalar yo'q" compact />
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="So'nggi lidlar"
          subtitle={`${recentLeads.length} ta oxirgi yozuv`}
          icon={Users}
          className="lg:col-span-2"
          actions={
            <Link
              href="/operator/leads"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Barchasi <ArrowRight className="h-3 w-3" />
            </Link>
          }
          bodyClassName="p-0"
        >
          {recentLeads.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {recentLeads.slice(0, 6).map((lead) => (
                <Link
                  key={lead.id}
                  href={`/operator/leads/${lead.id}`}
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
                      {lead.targetCountry && <span>{lead.targetCountry}</span>}
                      {lead.targetJob && (
                        <span className="truncate text-[var(--text-dim)]">{lead.targetJob}</span>
                      )}
                      {lead.nextContactDate && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                          <Clock className="h-3 w-3" />
                          {formatDateShort(lead.nextContactDate)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={lead.status} />
                    <span className="hidden text-[10px] text-[var(--text-dim)] sm:block">
                      {timeAgo(lead.createdAt)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="px-4 pb-4">
              <EmptyState icon={Users} title="Hozircha lidlar yo'q" compact />
            </div>
          )}
        </ChartCard>
      </div>

      <section className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-sm)] sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ background: 'var(--accent-muted)', color: 'var(--accent-primary)' }}
            >
              <Target className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Tezkor havolalar</h2>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            O&apos;qilmagan xabarlar:{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {stats?.unreadNotifications ?? 0}
            </span>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center gap-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2.5 transition hover:-translate-y-0.5 hover:border-[var(--border-hover)] hover:shadow-[var(--shadow-md)]"
              >
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--bg-card)] text-[var(--accent-primary)] transition-transform group-hover:scale-105">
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
