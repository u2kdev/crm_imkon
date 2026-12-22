'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  ShieldCheck,
  UserCheck,
  Users,
  XOctagon,
} from 'lucide-react';
import { adminApi } from '@/lib/api';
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
import { CHART_RAMP, ACCENT, ECON_POSITIVE, ECON_NEGATIVE } from '@/components/dashboard/palette';

interface DashboardData {
  stats: {
    assignedLeads: number;
    inProgressLeads: number;
    contractGiven: number;
    depositPaid: number;
    submittedMigration: number;
    permitReceived: number;
    visaSubmitted: number;
    visaReady: number;
    departedCount: number;
    visaRejected: number;
    problematicCount: number;
    waitingDocuments: number;
    successCount: number;
    rejectCount: number;
    totalUserPanels: number;
    todayUserPanels: number;
    processedToday: number;
    unreadNotifications: number;
  };
  upcomingReminders: Array<{
    id: string;
    title: string;
    description?: string;
    reminderDate: string;
  }>;
  recentLeads: Array<{
    id: string;
    fullName: string;
    phone: string;
    status: string;
    operator?: string | null;
    paymentReceived?: boolean;
    paymentAmount?: number | null;
    assignedAt?: string | null;
  }>;
}

interface AnalyticsData {
  dailyStats: Array<{
    date: string;
    leads: number;
    success: number;
    reject: number;
  }>;
  summary: {
    totalProcessed: number;
    dateFrom: string;
    dateTo: string;
  };
}

type Period = 'today' | 'week' | 'month';

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Bugun' },
  { value: 'week', label: 'Hafta' },
  { value: 'month', label: 'Oy' },
];

const QUICK_LINKS: Array<{
  label: string;
  href: string;
  icon: React.ElementType;
}> = [
  { label: 'Lidlar', href: '/admin/leads', icon: Users },
  { label: 'Davlatlar', href: '/admin/countries', icon: Globe },
  { label: 'Kasblar', href: '/admin/jobs', icon: Briefcase },
  { label: 'Savollar', href: '/admin/questionnaires', icon: FileText },
  { label: 'Panellar', href: '/admin/user-panels', icon: UserCheck },
  { label: 'ROPlar', href: '/admin/rops', icon: ShieldCheck },
];

function AdminSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[96px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[132px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Skeleton className="h-[320px] rounded-2xl lg:col-span-3" />
        <Skeleton className="h-[320px] rounded-2xl lg:col-span-2" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[300px] rounded-2xl" />
        <Skeleton className="h-[300px] rounded-2xl lg:col-span-2" />
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [period, setPeriod] = useState<Period>('week');

  const fetchDashboard = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setIsRefreshing(true);
      try {
        const [dashRes, analyticsRes] = await Promise.all([
          adminApi.getDashboard({ period }),
          adminApi.getAnalytics(),
        ]);
        setData(dashRes.data);
        setAnalytics(analyticsRes.data);
      } catch (err) {
        console.error('Admin dashboard yuklashda xatolik:', err);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [period],
  );

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const stats = data?.stats;

  const totalLeads = useMemo(() => {
    if (!stats) return 0;
    return (
      (stats.assignedLeads || 0) +
      (stats.inProgressLeads || 0) +
      (stats.contractGiven || 0) +
      (stats.depositPaid || 0) +
      (stats.submittedMigration || 0) +
      (stats.permitReceived || 0) +
      (stats.visaSubmitted || 0) +
      (stats.visaReady || 0) +
      (stats.successCount || 0) +
      (stats.visaRejected || 0) +
      (stats.problematicCount || 0) +
      (stats.waitingDocuments || 0) +
      (stats.rejectCount || 0)
    );
  }, [stats]);

  const conversionRate = totalLeads > 0 ? percentOf(stats?.successCount ?? 0, totalLeads) : 0;

  const stageData = useMemo(() => {
    if (!stats) return [];
    return [
      { name: 'Yangi', value: stats.assignedLeads || 0, color: CHART_RAMP[0] },
      { name: 'Jarayonda', value: stats.inProgressLeads || 0, color: CHART_RAMP[1] },
      { name: 'Hujjat kutilmoqda', value: stats.waitingDocuments || 0, color: CHART_RAMP[2] },
      { name: 'Shartnoma berildi', value: stats.contractGiven || 0, color: CHART_RAMP[3] },
      { name: "To'lov qilindi", value: stats.depositPaid || 0, color: CHART_RAMP[4] },
      { name: 'Migratsiya topshirildi', value: stats.submittedMigration || 0, color: CHART_RAMP[5] },
      { name: 'Ruxsatnoma olindi', value: stats.permitReceived || 0, color: CHART_RAMP[6] },
      { name: 'Vizaga topshirildi', value: stats.visaSubmitted || 0, color: CHART_RAMP[7] },
      { name: 'Viza tayyor', value: stats.visaReady || 0, color: CHART_RAMP[8] },
      { name: 'Muvaffaqiyatli', value: stats.successCount || 0, color: ECON_POSITIVE },
      { name: 'Viza rad etildi', value: stats.visaRejected || 0, color: ECON_NEGATIVE },
      { name: 'Muammoli', value: stats.problematicCount || 0, color: CHART_RAMP[9] },
      { name: 'Rad etilgan', value: stats.rejectCount || 0, color: ECON_NEGATIVE },
    ];
  }, [stats]);

  if (isLoading) {
    return <AdminSkeleton />;
  }

  return (
    <div className="space-y-4 animate-fade-in sm:space-y-5">
      <PageHeader
        eyebrow="Admin"
        title="Administrator paneli"
        subtitle="Lidlar, hujjatlar va viza jarayoni nazorati"
        icon={ShieldCheck}
        actions={
          <PeriodSelector
            options={PERIOD_OPTIONS}
            value={period}
            onChange={(v) => setPeriod(v as Period)}
            onRefresh={() => fetchDashboard(true)}
            refreshing={isRefreshing}
          />
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile
          label="Jami lidlar"
          value={formatNumber(totalLeads)}
          icon={Users}
          tone="neutral"
          hint={`Konversiya: ${conversionRate.toFixed(1)}%`}
          href="/admin/leads"
        />
        <KpiTile
          label="Jarayonda"
          value={formatNumber(stats?.inProgressLeads ?? 0)}
          icon={Clock}
          tone="neutral"
          hint={`${stats?.waitingDocuments ?? 0} ta hujjat kutilmoqda`}
        />
        <KpiTile
          label="Muvaffaqiyatli"
          value={formatNumber(stats?.successCount ?? 0)}
          icon={CheckCircle2}
          tone="positive"
          hint={`+${stats?.todayUserPanels ?? 0} bugun yangi panel`}
        />
        <KpiTile
          label="Rad etilgan"
          value={formatNumber(stats?.rejectCount ?? 0)}
          icon={XOctagon}
          tone="negative"
          hint={`${stats?.problematicCount ?? 0} ta muammoli lid`}
        />
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-5">
        <ChartCard
          title="Status taqsimoti"
          subtitle={`${formatNumber(totalLeads)} ta lid · bo'limlar kesimida`}
          icon={BarChart3}
          className="lg:col-span-3"
        >
          <DonutChart
            data={stageData}
            centerLabel="Jami lid"
            centerValue={formatNumber(totalLeads)}
            height={230}
            emptyText="Status ma'lumotlari yo'q"
          />
        </ChartCard>

        <ChartCard
          title="Kunlik dinamika"
          subtitle={`Oxirgi 7 kun · ${formatNumber(analytics?.summary?.totalProcessed ?? 0)} amal`}
          icon={BarChart3}
          className="lg:col-span-2"
        >
          <TrendChart
            data={analytics?.dailyStats || []}
            xKey="date"
            height={230}
            emptyText="Trend ma'lumotlari yo'q"
            series={[
              { key: 'leads', label: 'Lidlar', color: ACCENT, type: 'area' },
              { key: 'success', label: 'Muvaffaqiyat', color: ECON_POSITIVE, type: 'bar' },
              { key: 'reject', label: 'Rad etilgan', color: ECON_NEGATIVE, type: 'line' },
            ]}
          />
        </ChartCard>
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        <ChartCard
          title="Eslatmalar"
          subtitle="Yaqin 3 kun ichida"
          icon={Bell}
          actions={
            <Link
              href="/admin/reminders"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Barchasi <ArrowRight className="h-3 w-3" />
            </Link>
          }
          bodyClassName="p-0"
        >
          {data?.upcomingReminders && data.upcomingReminders.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {data.upcomingReminders.slice(0, 5).map((r) => {
                const urgent =
                  new Date(r.reminderDate).getTime() - Date.now() < 24 * 60 * 60 * 1000;
                return (
                  <div key={r.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
                    <span
                      className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full"
                      style={{ background: urgent ? ECON_NEGATIVE : ECON_POSITIVE }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                        {r.title}
                      </p>
                      {r.description && (
                        <p className="truncate text-[11px] text-[var(--text-muted)]">
                          {r.description}
                        </p>
                      )}
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-dim)]">
                        <Clock className="h-3 w-3" />
                        {new Date(r.reminderDate).toLocaleDateString('uz-UZ')}{' '}
                        {new Date(r.reminderDate).toLocaleTimeString('uz-UZ', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    {urgent && (
                      <span className="flex-shrink-0 rounded-full bg-[var(--econ-negative-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--econ-negative)]">
                        Shoshilinch
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-4 pb-4">
              <EmptyState icon={Bell} title="Eslatmalar yo'q" compact />
            </div>
          )}
        </ChartCard>

        <ChartCard
          title="So'nggi lidlar"
          subtitle={`${data?.recentLeads?.length ?? 0} ta oxirgi yozuv`}
          icon={Users}
          className="lg:col-span-2"
          actions={
            <Link
              href="/admin/leads"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Barchasi <ArrowRight className="h-3 w-3" />
            </Link>
          }
          bodyClassName="p-0"
        >
          {data?.recentLeads && data.recentLeads.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {data.recentLeads.slice(0, 6).map((lead) => (
                <Link
                  key={lead.id}
                  href={`/admin/leads/${lead.id}`}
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
                      {lead.operator && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-dim)]">
                          <Users className="h-3 w-3" />
                          {lead.operator}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={lead.status} />
                    <span className="hidden text-[10px] text-[var(--text-dim)] sm:block">
                      {timeAgo(lead.assignedAt) || formatDateShort(lead.assignedAt || undefined)}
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
              <Briefcase className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Tezkor havolalar
            </h2>
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Bugun ishlangan:{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {stats?.processedToday ?? 0}
            </span>
            {stats?.unreadNotifications ? (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[var(--accent-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                <Bell className="h-3 w-3" />
                {stats.unreadNotifications}
              </span>
            ) : null}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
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

      {totalLeads === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
          <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 text-[var(--text-secondary)]" />
          Tanlangan davrda hozircha administratorga biriktirilgan lidlar yo&apos;q.
        </div>
      )}
    </div>
  );
}
