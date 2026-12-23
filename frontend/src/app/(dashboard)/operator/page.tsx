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
  DollarSign,
  FileText,
  RefreshCw,
  ClipboardList,
  User,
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
import { useAuthStore } from '@/store';
import { useIsMobile } from '@/hooks/useIsMobile';
import {
  MobileKpiTile,
  MobileQuickActions,
  MobileChartPreview,
  MobileRecentList,
  MobileWelcomeStrip,
} from '@/components/mobile';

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
  name: string;
  calls: number;
  answered: number;
  success: number;
}

interface RecentLead {
  id: string;
  fullName: string;
  phone: string;
  status: string;
  createdAt: string;
}

interface CallbackItem {
  id: string;
  fullName: string;
  phone: string;
  scheduledAt: string;
  status: string;
}

function OperatorSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[96px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-[128px] rounded-2xl" />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Skeleton className="h-[320px] rounded-2xl xl:col-span-3" />
        <Skeleton className="h-[320px] rounded-2xl xl:col-span-2" />
      </div>
    </div>
  );
}

export default function OperatorDashboardPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [weeklyChart, setWeeklyChart] = useState<WeeklyChartData[]>([]);
  const [recentLeads, setRecentLeads] = useState<RecentLead[]>([]);
  const [callbacks, setCallbacks] = useState<CallbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const isMobile = useIsMobile();

  const fetchDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [statsRes, leadsRes, callbacksRes] = await Promise.all([
        operatorApi.getDashboard(),
        operatorApi.getLeads({ limit: 5 }).catch(() => ({ data: [] })),
        operatorApi.getCallbacks({ limit: 5 }).catch(() => ({ data: [] })),
      ]);
      const rawDashboard = statsRes.data || {};
      const dashboardStats = rawDashboard.stats || rawDashboard;
      setStats({
        totalLeads: 0,
        newAssigned: 0,
        reprocessDue: 0,
        reprocessPending: 0,
        processedToday: 0,
        successCount: 0,
        blockedCount: 0,
        noAnswerCount: 0,
        kpi: 0,
        unreadNotifications: 0,
        totalCalls: 0,
        answeredCalls: 0,
        missedCalls: 0,
        incomingCalls: 0,
        outgoingCalls: 0,
        avgCallDuration: 0,
        totalCallDuration: 0,
        ...dashboardStats,
      });
      setWeeklyChart(
        (Array.isArray(rawDashboard.weeklyChart) ? rawDashboard.weeklyChart : []).map(
          (d: any) => ({
            name: d?.day || d?.name || '',
            calls: Number(d?.calls ?? 0),
            answered: Number(d?.answered ?? d?.successful ?? 0),
            success: Number(d?.success ?? d?.successful ?? 0),
          }),
        ),
      );
      const rawLeads = leadsRes.data?.data || leadsRes.data || [];
      const leadItems = (Array.isArray(rawLeads) ? rawLeads : []).map((lead: any) => ({
        ...lead,
        fullName:
          lead.fullName ||
          `${lead.firstName || ''} ${lead.lastName || ''}`.trim() ||
          lead.phone ||
          '',
      }));
      const rawCallbacks = callbacksRes.data?.data || callbacksRes.data || [];
      const callbackItems = (Array.isArray(rawCallbacks) ? rawCallbacks : []).map((cb: any) => ({
        ...cb,
        fullName:
          cb.fullName ||
          `${cb.firstName || ''} ${cb.lastName || ''}`.trim() ||
          cb.phone ||
          '',
        scheduledAt: cb.scheduledAt || cb.nextContactDate || '',
      }));
      setRecentLeads(leadItems);
      setCallbacks(callbackItems);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Operator dashboard yuklashda xatolik:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    const interval = setInterval(() => fetchDashboard(true), 60000);
    return () => clearInterval(interval);
  }, [fetchDashboard]);

  const userName = user?.fullName?.split(' ')[0] || '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech';
  const todayFormatted = new Date().toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long' });

  if (loading) return <OperatorSkeleton />;

  if (!stats) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20">
        <Clock className="h-10 w-10 text-[var(--text-secondary)]" />
        <p className="text-sm text-[var(--text-muted)]">Ma'lumotlar yuklanmadi</p>
        <button type="button" onClick={() => fetchDashboard()} className="btn btn-primary text-sm">
          Qayta urinish
        </button>
      </div>
    );
  }

  // ============================================================
  // MOBILE RENDER
  // ============================================================
  if (isMobile === true) {
    const quickActions = [
      { label: 'Mening lidlar', href: '/operator/leads', icon: Target, tone: 'accent' as const },
      { label: 'Zavqlar', href: '/operator/calls', icon: Phone, tone: 'neutral' as const },
      { label: 'Kolbэклар', href: '/operator/callbacks', icon: PhoneCall, tone: 'neutral' as const },
      { label: 'Hujjatlar', href: '/operator/documents', icon: FileText, tone: 'neutral' as const },
    ];

    const kpiTiles = [
      { label: 'Mening lidlar', value: stats.totalLeads, icon: Users, tone: 'neutral' as const, hint: 'Jami' },
      { label: 'Yangi tayinlangan', value: stats.newAssigned, icon: Target, tone: 'neutral' as const, hint: 'Bugun' },
      { label: 'Muvaffaqiyatli', value: stats.successCount, icon: CheckCircle2, tone: 'positive' as const, hint: 'Yakunlangan' },
      { label: 'Qayta ishlash', value: stats.reprocessDue + stats.reprocessPending, icon: RefreshCw, tone: 'negative' as const, hint: 'Kutilmoqda' },
      { label: 'Zavqlar', value: stats.totalCalls, icon: Phone, tone: 'neutral' as const, hint: `Javob: ${stats.answeredCalls}` },
      { label: 'KPI', value: `${stats.kpi}%`, icon: TrendingUp, tone: stats.kpi >= 80 ? 'positive' : stats.kpi >= 50 ? 'neutral' : 'negative', hint: 'Ko\'rsatkich' },
    ];

    const recentLeadItems = recentLeads.slice(0, 5).map((lead) => ({
      title: lead.fullName,
      subtitle: lead.phone,
      meta: lead.status,
      href: `/operator/leads/${lead.id}`,
      icon: Target,
      tone: 'neutral' as const,
    }));

    const callbackItems = callbacks.slice(0, 4).map((cb) => ({
      title: cb.fullName,
      subtitle: cb.phone,
      meta: cb.scheduledAt,
      href: `/operator/callbacks/${cb.id}`,
      icon: PhoneCall,
      tone: 'neutral' as const,
    }));

    return (
      <div className="space-y-4 animate-fade-in">
        <MobileWelcomeStrip
          greeting={greeting}
          userName={userName}
          roleLabel="Operator"
          todayFormatted={todayFormatted}
          onRefresh={() => fetchDashboard(true)}
          refreshing={refreshing}
          icon={Headphones}
        />

        <MobileQuickActions items={quickActions} />

        <div className="grid grid-cols-2 gap-2.5">
          {kpiTiles.map((tile, idx) => (
            <MobileKpiTile key={tile.label + idx} {...tile} />
          ))}
        </div>

        <MobileChartPreview
          title="Zavqlar statistikasi"
          subtitle={`Javob: ${stats.answeredCalls} / Jami: ${stats.totalCalls}`}
          icon={Phone}
          action={{ label: 'Batafsil', href: '/operator/calls' }}
        >
          <DonutChart
            data={[
              { name: 'Javob berilgan', value: stats.answeredCalls, color: ACCENT },
              { name: 'Javob bermagan', value: stats.noAnswerCount, color: ECON_NEGATIVE },
              { name: 'Bloklangan', value: stats.blockedCount, color: CHART_RAMP[3] },
            ].filter((d) => d.value > 0)}
            centerLabel="Zavqlar"
            centerValue={stats.totalCalls}
            height={200}
            emptyText="Ma'lumot yo'q"
          />
        </MobileChartPreview>

        <MobileRecentList
          title="Mening lidlar"
          items={recentLeadItems}
          action={{ label: 'Barchasi', href: '/operator/leads' }}
          icon={Target}
          maxItems={4}
        />

        <MobileRecentList
          title="Kolbэklar"
          items={callbackItems}
          action={{ label: 'Barchasi', href: '/operator/callbacks' }}
          icon={PhoneCall}
          maxItems={4}
        />
      </div>
    );
  }

  // ============================================================
  // DESKTOP RENDER (existing)
  // ============================================================
  return (
    <div className="space-y-4 animate-fade-in sm:space-y-5">
      <PageHeader
        eyebrow="Operator paneli"
        title={`${greeting}${userName ? `, ${userName}` : ''}`}
        subtitle="Mening lidlarim va zavqlar"
        icon={Headphones}
        actions={
          <>
            {lastUpdated && (
              <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] sm:inline-flex">
                <Phone className="h-3 w-3 text-[var(--econ-positive)]" />
                {lastUpdated.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              onClick={() => fetchDashboard(true)}
              disabled={refreshing}
              className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] p-2 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              aria-label="Yangilash"
            >
              <Phone className={cn('h-4 w-4', refreshing && 'animate-spin')} />
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
        <KpiTile label="Mening lidlar" value={stats.totalLeads} icon={Users} tone="neutral" hint="Jami" href="/operator/leads" />
        <KpiTile label="Yangi tayinlangan" value={stats.newAssigned} icon={Target} tone="neutral" hint="Bugun" />
        <KpiTile label="Muvaffaqiyatli" value={stats.successCount} icon={CheckCircle2} tone="positive" hint="Yakunlangan" />
        <KpiTile label="Qayta ishlash" value={stats.reprocessDue + stats.reprocessPending} icon={RefreshCw} tone="negative" hint="Kutilmoqda" />
        <KpiTile label="Zavqlar" value={stats.totalCalls} icon={Phone} tone="neutral" hint={`Javob: ${stats.answeredCalls}`} href="/operator/calls" />
        <KpiTile label="KPI" value={`${stats.kpi}%`} icon={TrendingUp} tone={stats.kpi >= 80 ? 'positive' : stats.kpi >= 50 ? 'neutral' : 'negative'} hint="Ko'rsatkich" href="/operator/kpi" />
      </div>

      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <ChartCard title="Zavqlar statistikasi" subtitle={`Javob: ${stats.answeredCalls} / Jami: ${stats.totalCalls}`} icon={Phone} className="xl:col-span-3">
          <DonutChart
            data={[
              { name: 'Javob berilgan', value: stats.answeredCalls, color: ACCENT },
              { name: 'Javob bermagan', value: stats.noAnswerCount, color: ECON_NEGATIVE },
              { name: 'Bloklangan', value: stats.blockedCount, color: CHART_RAMP[3] },
            ].filter((d) => d.value > 0)}
            centerLabel="Zavqlar"
            centerValue={stats.totalCalls}
            height={240}
            emptyText="Ma'lumot yo'q"
          />
        </ChartCard>

        <ChartCard title="KPI dinamikasi" subtitle="Haftalik ko'rsatkich" icon={TrendingUp} className="xl:col-span-2">
          {weeklyChart.length > 0 ? (
            <TrendChart
              data={weeklyChart}
              xKey="name"
              height={200}
              series={[
                { key: 'calls', label: 'Zavqlar', color: ACCENT },
                { key: 'answered', label: 'Javob', color: ECON_POSITIVE },
                { key: 'success', label: 'Muvaffaqiyat', color: CHART_RAMP[2] },
              ]}
              emptyText="Ma'lumot yo'q"
            />
          ) : (
            <EmptyState icon={TrendingUp} title="Ma'lumot yo'q" compact />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <ChartCard title="Mening lidlar" subtitle={`${recentLeads.length} ta yozuv`} icon={Target} actions={<Link href="/operator/leads" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>} bodyClassName="p-0">
          {recentLeads.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {recentLeads.map((lead) => (
                <Link key={lead.id} href={`/operator/leads/${lead.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
                  <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>{initials(lead.fullName)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{lead.fullName}</p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">{lead.phone}</p>
                  </div>
                  <span className="flex-shrink-0 text-[11px] text-[var(--text-secondary)]">{lead.status}</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={Target} title="Lidlar yo'q" compact />
          )}
        </ChartCard>

        <div className="space-y-3 sm:space-y-4 xl:col-span-2">
          <ChartCard title="Kolbэklar" subtitle={`${callbacks.length} ta yozuv`} icon={PhoneCall} actions={<Link href="/operator/callbacks" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>} bodyClassName="p-0">
            {callbacks.length > 0 ? (
              <div className="divide-y divide-[var(--border-primary)]">
                {callbacks.map((cb) => (
                  <Link key={cb.id} href={`/operator/callbacks/${cb.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>{initials(cb.fullName)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{cb.fullName}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">{cb.phone} · {cb.scheduledAt}</p>
                    </div>
                    <span className="flex-shrink-0 text-[11px] text-[var(--text-secondary)]">{cb.status}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState icon={PhoneCall} title="Kolbэklar yo'q" compact />
            )}
          </ChartCard>

          <ChartCard title="To'lovlar" subtitle="Kelajakdagi to'lovlar" icon={DollarSign} actions={<Link href="/operator/payments" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>}>
            <p className="text-sm text-[var(--text-muted)]">To'lovlar ma'lumoti yuklanmoqda...</p>
          </ChartCard>
        </div>
      </div>
    </div>
  );
}