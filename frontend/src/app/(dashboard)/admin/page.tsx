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
  MessageSquare,
  UserCog,
  DollarSign,
  RefreshCw,
  User,
  ClipboardList,
  Target,
  Phone,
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
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store';
import { useIsMobile } from '@/hooks/useIsMobile';
import {
  MobileKpiTile,
  MobileQuickActions,
  MobileChartPreview,
  MobileRecentList,
  MobileWelcomeStrip,
} from '@/components/mobile';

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
    date: string;
    type: string;
  }>;
  recentLeads: Array<{
    id: string;
    fullName: string;
    phone: string;
    status: string;
    createdAt: string;
  }>;
  recentMessages: Array<{
    id: string;
    subject: string;
    sender: string;
    createdAt: string;
  }>;
  rops: Array<{
    id: string;
    fullName: string;
    email: string;
    leadsCount: number;
    activeOperators: number;
  }>;
}

function AdminSkeleton() {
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

export default function AdminDashboardPage() {
  const { user } = useAuthStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const isMobile = useIsMobile();

  const fetchDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await adminApi.getDashboard();
      setData(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Admin dashboard yuklashda xatolik:', err);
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

  if (loading) return <AdminSkeleton />;

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20">
        <AlertTriangle className="h-10 w-10 text-[var(--text-secondary)]" />
        <p className="text-sm text-[var(--text-muted)]">Ma'lumotlar yuklanmadi</p>
        <button type="button" onClick={() => fetchDashboard()} className="btn btn-primary text-sm">
          Qayta urinish
        </button>
      </div>
    );
  }

  const { stats } = data;

  // ============================================================
  // MOBILE RENDER
  // ============================================================
  if (isMobile === true) {
    const quickActions = [
      { label: 'Lidlar', href: '/admin/leads', icon: Target, tone: 'accent' as const },
      { label: 'Chatlar', href: '/admin/messages', icon: MessageSquare, tone: 'neutral' as const },
      { label: 'ROP', href: '/admin/rops', icon: UserCog, tone: 'neutral' as const },
      { label: 'Zavqlar', href: '/admin/voip', icon: Phone, tone: 'neutral' as const },
    ];

    const kpiTiles = [
      { label: 'Tayinlangan', value: stats.assignedLeads, icon: Target, tone: 'neutral' as const, hint: 'Adminlarga' },
      { label: 'Jarayonda', value: stats.inProgressLeads, icon: Clock, tone: 'neutral' as const, hint: 'Ishlanmoqda' },
      { label: 'Shartnoma', value: stats.contractGiven, icon: FileText, tone: 'positive' as const, hint: 'Berilgan' },
      { label: 'Depozit', value: stats.depositPaid, icon: DollarSign, tone: 'positive' as const, hint: 'To\'langan' },
      { label: 'Muvaffaqiyat', value: stats.successCount, icon: CheckCircle2, tone: 'positive' as const, hint: 'Yakunlangan' },
      { label: 'Rad etilgan', value: stats.rejectCount, icon: XOctagon, tone: 'negative' as const, hint: 'Viza rad etilgan' },
    ];

    const recentLeadItems = (data.recentLeads ?? []).slice(0, 5).map((lead) => ({
      title: lead.fullName,
      subtitle: lead.phone,
      meta: lead.status,
      href: `/admin/leads/${lead.id}`,
      icon: Target,
      tone: 'neutral' as const,
    }));

    const recentMessageItems = (data.recentMessages ?? []).slice(0, 4).map((msg) => ({
      title: msg.subject,
      subtitle: msg.sender,
      meta: timeAgo(msg.createdAt),
      href: `/admin/messages/${msg.id}`,
      icon: MessageSquare,
      tone: 'neutral' as const,
    }));

    return (
      <div className="space-y-4 animate-fade-in">
        <MobileWelcomeStrip
          greeting={greeting}
          userName={userName}
          roleLabel="Admin"
          todayFormatted={todayFormatted}
          onRefresh={() => fetchDashboard(true)}
          refreshing={refreshing}
          icon={Users}
        />

        <MobileQuickActions items={quickActions} />

        <div className="grid grid-cols-2 gap-2.5">
          {kpiTiles.map((tile, idx) => (
            <MobileKpiTile key={tile.label + idx} {...tile} />
          ))}
        </div>

        <MobileChartPreview
          title="Lidlar holati"
          subtitle={`Tayinlangan: ${stats.assignedLeads}`}
          icon={BarChart3}
          action={{ label: 'Batafsil', href: '/admin/leads' }}
        >
          <DonutChart
            data={[
              { name: 'Jarayonda', value: stats.inProgressLeads, color: ACCENT },
              { name: 'Shartnoma', value: stats.contractGiven, color: ECON_POSITIVE },
              { name: 'Depozit', value: stats.depositPaid, color: CHART_RAMP[2] },
              { name: 'Muvaffaqiyat', value: stats.successCount, color: ECON_POSITIVE },
              { name: 'Rad etilgan', value: stats.rejectCount, color: ECON_NEGATIVE },
              { name: 'Kutilmoqda', value: stats.waitingDocuments, color: CHART_RAMP[4] },
            ].filter((d) => d.value > 0)}
            centerLabel="Lidlar"
            centerValue={stats.assignedLeads}
            height={200}
            emptyText="Ma'lumot yo'q"
          />
        </MobileChartPreview>

        <MobileRecentList
          title="So'nggi lidlar"
          items={recentLeadItems}
          action={{ label: 'Barchasi', href: '/admin/leads' }}
          icon={Target}
          maxItems={4}
        />

        <MobileRecentList
          title="Chatlar"
          items={recentMessageItems}
          action={{ label: 'Barchasi', href: '/admin/messages' }}
          icon={MessageSquare}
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
        eyebrow="Administrator paneli"
        title={`${greeting}${userName ? `, ${userName}` : ''}`}
        subtitle="Lidlar, mijozlar va ROP nazorati"
        icon={Users}
        actions={
          <>
            {lastUpdated && (
              <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] sm:inline-flex">
                <Bell className="h-3 w-3 text-[var(--econ-positive)]" />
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
              <AlertTriangle className={cn('h-4 w-4', refreshing && 'animate-spin')} />
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-6">
        <KpiTile label="Tayinlangan lidlar" value={stats.assignedLeads} icon={Target} tone="neutral" hint="Adminlarga tayinlangan" />
        <KpiTile label="Jarayondagi" value={stats.inProgressLeads} icon={Clock} tone="neutral" hint="Ishlanayotgan" />
        <KpiTile label="Shartnoma berilgan" value={stats.contractGiven} icon={FileText} tone="positive" hint="Shartnoma topshirilgan" />
        <KpiTile label="Depozit to'langan" value={stats.depositPaid} icon={DollarSign} tone="positive" hint="Depozit qabul qilingan" />
        <KpiTile label="Muvaffaqiyatli" value={stats.successCount} icon={CheckCircle2} tone="positive" hint="To'liq yakunlangan" />
        <KpiTile label="Rad etilgan" value={stats.rejectCount} icon={XOctagon} tone="negative" hint="Viza rad etilgan" />
      </div>

      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <ChartCard title="Lidlar holati" subtitle={`Tayinlangan: ${stats.assignedLeads}`} icon={BarChart3} className="xl:col-span-3">
          <DonutChart
            data={[
              { name: 'Jarayonda', value: stats.inProgressLeads, color: ACCENT },
              { name: 'Shartnoma', value: stats.contractGiven, color: ECON_POSITIVE },
              { name: 'Depozit', value: stats.depositPaid, color: CHART_RAMP[2] },
              { name: 'Muvaffaqiyat', value: stats.successCount, color: ECON_POSITIVE },
              { name: 'Rad etilgan', value: stats.rejectCount, color: ECON_NEGATIVE },
              { name: 'Kutilmoqda', value: stats.waitingDocuments, color: CHART_RAMP[4] },
            ].filter((d) => d.value > 0)}
            centerLabel="Lidlar"
            centerValue={stats.assignedLeads}
            height={240}
            emptyText="Ma'lumot yo'q"
          />
        </ChartCard>

        <ChartCard title="Foydalanuvchilar" subtitle={`${stats.totalUserPanels} ta panel`} icon={Users} className="xl:col-span-2">
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Jami panellar</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.totalUserPanels}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Bugun qo'shilgan</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.todayUserPanels}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Bugun qayta ishlangan</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.processedToday}</p>
            </div>
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <ChartCard title="So'nggi lidlar" subtitle={`${data.recentLeads?.length || 0} ta yozuv`} icon={Target} actions={<Link href="/admin/leads" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>} bodyClassName="p-0">
          {data.recentLeads?.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {data.recentLeads?.map((lead) => (
                <Link key={lead.id} href={`/admin/leads/${lead.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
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
          <ChartCard title="Chatlar" subtitle="Oxirgi xabarlar" icon={MessageSquare} actions={<Link href="/admin/messages" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>} bodyClassName="p-0">
            {data.recentMessages?.length > 0 ? (
              <div className="divide-y divide-[var(--border-primary)]">
                {data.recentMessages?.map((msg) => (
                  <Link key={msg.id} href={`/admin/messages/${msg.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
                    <MessageSquare className="h-8 w-8 flex-shrink-0 text-[var(--accent-primary)]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{msg.subject}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">{msg.sender} · {timeAgo(msg.createdAt)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState icon={MessageSquare} title="Xabarlar yo'q" compact />
            )}
          </ChartCard>

          <ChartCard title="ROP ro'yxati" subtitle={`${data.rops?.length || 0} ta ROP`} icon={UserCog} actions={<Link href="/admin/rops" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>}>
            {data.rops?.length > 0 ? (
              <div className="space-y-1 divide-y divide-[var(--border-primary)]">
                {data.rops?.map((rop) => (
                  <Link key={rop.id} href={`/admin/rops/${rop.id}`} className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-[var(--bg-surface)]">
                    <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>{initials(rop.fullName)}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{rop.fullName}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">{rop.email}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold text-[var(--accent-primary)]">{rop.leadsCount} lid</p>
                      <p className="text-[10px] text-[var(--text-muted)]">{rop.activeOperators} operator</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState icon={UserCog} title="ROP yo'q" compact />
            )}
          </ChartCard>
        </div>
      </div>
    </div>
  );
}