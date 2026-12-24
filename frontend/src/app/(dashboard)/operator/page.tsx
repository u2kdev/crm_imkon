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
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatNumber, initials } from '@/components/dashboard/format';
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
import { DonutChart } from '@/components/dashboard/DonutChart';
import { TrendChart } from '@/components/dashboard/TrendChart';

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
    <div className="space-y-4 animate-fade-in">
      <Skeleton className="h-[96px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-[112px] rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <Skeleton className="h-[280px] rounded-2xl xl:col-span-3" />
        <Skeleton className="h-[280px] rounded-2xl xl:col-span-2" />
      </div>
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <Skeleton className="h-[280px] rounded-2xl xl:col-span-3" />
        <Skeleton className="h-[280px] rounded-2xl xl:col-span-2" />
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
        <Button variant="primary" size="sm" onClick={() => fetchDashboard()}>
          Qayta urinish
        </Button>
      </div>
    );
  }

  // ============================================================
  // MOBILE RENDER (max-width: 767px)
  // ============================================================
  if (isMobile === true) {
    const quickActions = [
      { label: 'Mening lidlar', href: '/operator/leads', icon: Target, tone: 'accent' as const },
      { label: "Qo'ng'iroqlar", href: '/operator/calls', icon: Phone, tone: 'neutral' as const },
      { label: "Qayta qo'ng'iroqlar", href: '/operator/callbacks', icon: PhoneCall, tone: 'neutral' as const },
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
          title="Qayta qo'ng'iroqlar"
          items={callbackItems}
          action={{ label: 'Barchasi', href: '/operator/callbacks' }}
          icon={PhoneCall}
          maxItems={4}
        />
      </div>
    );
  }

  // ============================================================
  // DESKTOP RENDER (>= 768px)
  // ============================================================
  return (
    <div className="space-y-4 animate-fade-in sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-page-title text-[var(--text-primary)]">
            {greeting}{userName ? `, ${userName}` : ''}
          </h1>
          <p className="mt-1 text-body text-[var(--text-secondary)]">Mening lidlarim va zavqlar</p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-muted)] sm:inline-flex">
              <Phone className="h-3 w-3 text-[var(--econ-positive)]" />
              <span className="tabular-nums">{lastUpdated.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}</span>
            </span>
          )}
          <IconButton
            onClick={() => fetchDashboard(true)}
            disabled={refreshing}
            aria-label="Yangilash"
            variant="ghost"
            size="md"
          >
            <Phone className={cn('h-5 w-5', refreshing && 'animate-spin')} />
          </IconButton>
        </div>
      </div>

      {/* KPI Grid - 6 tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Card className="p-4 hoverable" onClick={() => window.location.href = '/operator/leads'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Mening lidlar</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.totalLeads}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Jami</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Yangi tayinlangan</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.newAssigned}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Bugun</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Target className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Muvaffaqiyatli</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.successCount}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--econ-positive)]">Yakunlangan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Qayta ishlash</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.reprocessDue + stats.reprocessPending}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Kutilmoqda</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--error-soft)] text-[var(--error)]">
              <RefreshCw className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 hoverable" onClick={() => window.location.href = '/operator/calls'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Zavqlar</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.totalCalls}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Javob: {stats.answeredCalls}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Phone className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 hoverable" onClick={() => window.location.href = '/operator/kpi'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">KPI</p>
              <p className="mt-1 text-2xl font-bold tabular-nums" style={{ color: stats.kpi >= 80 ? 'var(--econ-positive)' : stats.kpi >= 50 ? 'var(--accent-primary)' : 'var(--econ-negative)' }}>
                {stats.kpi}%
              </p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Ko'rsatkich</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: stats.kpi >= 80 ? 'var(--success-soft)' : stats.kpi >= 50 ? 'var(--accent-muted)' : 'var(--error-soft)' }}>
              <TrendingUp className="h-5 w-5" style={{ color: stats.kpi >= 80 ? 'var(--success)' : stats.kpi >= 50 ? 'var(--accent-primary)' : 'var(--error)' }} />
            </div>
          </div>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        {/* Calls Donut + KPI Trend */}
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<Phone className="h-5 w-5" />}
              subtitle={`Javob: ${stats.answeredCalls} / Jami: ${stats.totalCalls}`}
            >
              Zavqlar statistikasi
            </CardTitle>
            <Link href="/operator/calls" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <DonutChart
              data={[
                { name: 'Javob berilgan', value: stats.answeredCalls, color: ACCENT },
                { name: 'Javob bermagan', value: stats.noAnswerCount, color: ECON_NEGATIVE },
                { name: 'Bloklangan', value: stats.blockedCount, color: CHART_RAMP[3] },
              ].filter((d) => d.value > 0)}
              centerLabel="Zavqlar"
              centerValue={stats.totalCalls}
              height={260}
              emptyText="Ma'lumot yo'q"
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<TrendingUp className="h-5 w-5" />}
              subtitle="Haftalik ko'rsatkich"
            >
              KPI dinamikasi
            </CardTitle>
            <Link href="/operator/kpi" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {weeklyChart.length > 0 ? (
              <TrendChart
                data={weeklyChart}
                xKey="name"
                height={220}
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
          </CardContent>
        </Card>
      </div>

      {/* Leads + Callbacks + Payments */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<Target className="h-5 w-5" />}
              subtitle={`${recentLeads.length} ta yozuv`}
            >
              Mening lidlar
            </CardTitle>
            <Link href="/operator/leads" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Barchasi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {recentLeads.length > 0 ? (
              <div className="divide-y divide-[var(--border-primary)]">
                {recentLeads.map((lead) => (
                  <Link key={lead.id} href={`/operator/leads/${lead.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
                      {initials(lead.fullName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{lead.fullName}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">{lead.phone}</p>
                    </div>
                    <StatusBadge status={lead.status} size="sm" />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState icon={Target} title="Lidlar yo'q" compact />
            )}
          </CardContent>
        </Card>

        <div className="space-y-3 sm:space-y-4 xl:col-span-2">
          <Card className="p-0">
            <CardHeader className="p-4 pb-2">
              <CardTitle
                icon={<PhoneCall className="h-5 w-5" />}
                subtitle={`${callbacks.length} ta yozuv`}
              >
                "Qayta qo'ng'iroqlar"
              </CardTitle>
              <Link href="/operator/callbacks" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
                Barchasi <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {callbacks.length > 0 ? (
                <div className="divide-y divide-[var(--border-primary)]">
                  {callbacks.map((cb) => (
                    <Link key={cb.id} href={`/operator/callbacks/${cb.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
                      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
                        {initials(cb.fullName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{cb.fullName}</p>
                        <p className="truncate text-[11px] text-[var(--text-muted)]">{cb.phone} · {cb.scheduledAt}</p>
                      </div>
                      <StatusBadge status={cb.status} size="sm" />
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState icon={PhoneCall} title="Qayta qo'ng'iroqlar yo'q" compact />
              )}
            </CardContent>
          </Card>

          <Card className="p-4">
            <CardHeader>
              <CardTitle icon={<DollarSign className="h-5 w-5" />} subtitle="Kelajakdagi to'lovlar">To'lovlar</CardTitle>
              <Link href="/operator/payments" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3.5 w-3.5" /></Link>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-[var(--text-muted)]">To'lovlar ma'lumoti yuklanmoqda...</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}