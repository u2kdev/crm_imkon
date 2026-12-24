'use client';

import { useCallback, useEffect, useState } from 'react';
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
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatNumber, initials, timeAgo } from '@/components/dashboard/format';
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
import { DonutChart } from '@/components/dashboard/DonutChart';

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
        <Button variant="primary" size="sm" onClick={() => fetchDashboard()}>
          Qayta urinish
        </Button>
      </div>
    );
  }

  const { stats } = data;

  // ============================================================
  // MOBILE RENDER (max-width: 767px)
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
          <p className="mt-1 text-body text-[var(--text-secondary)]">Lidlar, mijozlar va ROP nazorati</p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-muted)] sm:inline-flex">
              <Bell className="h-3 w-3 text-[var(--econ-positive)]" />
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
            <AlertTriangle className={cn('h-5 w-5', refreshing && 'animate-spin')} />
          </IconButton>
        </div>
      </div>

      {/* KPI Grid - 6 tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Tayinlangan lidlar</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.assignedLeads}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Adminlarga</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Target className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Jarayondagi</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.inProgressLeads}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Ishlanmoqda</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Shartnoma</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.contractGiven}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--econ-positive)]">Berilgan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
              <FileText className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Depozit</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.depositPaid}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--econ-positive)]">To'langan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
              <DollarSign className="h-5 w-5" />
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
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Rad etilgan</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.rejectCount}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Viza rad etilgan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--error-soft)] text-[var(--error)]">
              <XOctagon className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        {/* Status Donut + Users */}
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<BarChart3 className="h-5 w-5" />}
              subtitle={`Tayinlangan: ${stats.assignedLeads}`}
            >
              Lidlar holati
            </CardTitle>
            <Link href="/admin/leads" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-4 pb-4">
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
              height={260}
              emptyText="Ma'lumot yo'q"
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<Users className="h-5 w-5" />}
              subtitle={`${stats.totalUserPanels} ta panel`}
            >
              Foydalanuvchilar
            </CardTitle>
            <Link href="/admin/user-panels" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Jami panellar</p>
                <p className="mt-1 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.totalUserPanels}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Bugun qo'shilgan</p>
                <p className="mt-1 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.todayUserPanels}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Bugun qayta ishlangan</p>
                <p className="mt-1 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.processedToday}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Leads + Messages + ROP List */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<Target className="h-5 w-5" />}
              subtitle={`${data.recentLeads?.length || 0} ta yozuv`}
            >
              So'nggi lidlar
            </CardTitle>
            <Link href="/admin/leads" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Barchasi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentLeads?.length > 0 ? (
              <div className="divide-y divide-[var(--border-primary)]">
                {data.recentLeads?.map((lead) => (
                  <Link key={lead.id} href={`/admin/leads/${lead.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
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
                icon={<MessageSquare className="h-5 w-5" />}
                subtitle="Oxirgi xabarlar"
              >
                Chatlar
              </CardTitle>
              <Link href="/admin/messages" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
                Barchasi <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="p-0">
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
            </CardContent>
          </Card>

          <Card className="p-4">
            <CardHeader>
              <CardTitle icon={<UserCog className="h-5 w-5" />} subtitle={`${data.rops?.length || 0} ta ROP`}>ROP ro'yxati</CardTitle>
              <Link href="/admin/rops" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3.5 w-3.5" /></Link>
            </CardHeader>
            <CardContent>
              {data.rops?.length > 0 ? (
                <div className="space-y-1 divide-y divide-[var(--border-primary)]">
                  {data.rops?.map((rop) => (
                    <Link key={rop.id} href={`/admin/rops/${rop.id}`} className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-[var(--bg-surface)]">
                      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
                        {initials(rop.fullName)}
                      </span>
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
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}