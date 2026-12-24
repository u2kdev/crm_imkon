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
  RefreshCw,
  ClipboardList,
} from 'lucide-react';
import { ropApi } from '@/lib/api';
import { FlagIcon } from '@/components/ui/FlagIcon';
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
}

interface RopLeadsData {
  recent: RecentLead[];
  ropLeads: RecentLead[];
  adminLeads: RecentLead[];
  total: number;
}

function RopSkeleton() {
  return (
    <div className="space-y-4 animate-fade-in">
      <Skeleton className="h-[96px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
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

export default function RopDashboardPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [leads, setLeads] = useState<RopLeadsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const isMobile = useIsMobile();

  const fetchDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [statsRes, leadsRes, tasksRes] = await Promise.all([
        ropApi.getDashboard(),
        ropApi.getLeads({ limit: 5 }).catch(() => null),
        ropApi.getTasks({ limit: 5 }).catch(() => null),
      ]);
      const rawDashboard = statsRes.data || {};
      const dashboardStats = rawDashboard.stats || rawDashboard;
      setStats({
        newLeadsToday: 0,
        unassignedLeads: 0,
        successByOperator: 0,
        assignedToAdmin: 0,
        assignedToOperator: 0,
        reprocessLeads: 0,
        totalOperators: 0,
        totalActiveLinks: 0,
        ...dashboardStats,
        topOperators: Array.isArray(rawDashboard.topOperators)
          ? rawDashboard.topOperators
          : Array.isArray(dashboardStats.topOperators)
            ? dashboardStats.topOperators
            : [],
      });
      const rawLeads = leadsRes?.data;
      const leadList = Array.isArray(rawLeads?.data)
        ? rawLeads.data
        : Array.isArray(rawLeads)
          ? rawLeads
          : [];
      setLeads({
        recent: leadList.slice(0, 5),
        ropLeads: [],
        adminLeads: [],
        total: rawLeads?.meta?.total ?? leadList.length,
      });
      const taskRaw = tasksRes?.data;
      const taskItems = Array.isArray(taskRaw) ? taskRaw : taskRaw?.data;
      setTasks(Array.isArray(taskItems) ? taskItems.slice(0, 5) : []);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('ROP dashboard yuklashda xatolik:', err);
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

  if (loading) return <RopSkeleton />;

  if (!stats) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20">
        <Activity className="h-10 w-10 text-[var(--text-secondary)]" />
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
      { label: 'Lidlar', href: '/rop/leads', icon: Target, tone: 'accent' as const },
      { label: 'Operatorlar', href: '/rop/operators', icon: Headphones, tone: 'neutral' as const },
      { label: 'Zavqlar', href: '/rop/calls', icon: Phone, tone: 'neutral' as const },
      { label: 'Vazifalar', href: '/rop/tasks', icon: ClipboardList, tone: 'neutral' as const },
    ];

    const kpiTiles = [
      { label: 'Yangi lidlar', value: stats.newLeadsToday, icon: Target, tone: 'neutral' as const, hint: 'Bugun qo\'shilgan' },
      { label: 'Tayinlanmagan', value: stats.unassignedLeads, icon: Users, tone: 'neutral' as const, hint: 'Kutayotgan' },
      { label: 'Muvaffaqiyatli', value: stats.successByOperator, icon: CheckCircle2, tone: 'positive' as const, hint: 'Operatorlar tomonidan' },
      { label: 'Adminlarga', value: stats.assignedToAdmin, icon: ArrowLeftRight, tone: 'neutral' as const, hint: 'O\'tkazilgan' },
      { label: 'Operatorlarga', value: stats.assignedToOperator, icon: ArrowLeftRight, tone: 'neutral' as const, hint: 'Tayinlangan' },
      { label: 'Qayta ishlash', value: stats.reprocessLeads, icon: RefreshCw, tone: 'negative' as const, hint: 'Qayta ko\'rib chiqish' },
    ];

    const recentLeadItems = leads?.recent?.slice(0, 5).map((lead) => ({
      title: lead.fullName,
      subtitle: lead.phone,
      meta: lead.status,
      href: `/rop/leads/${lead.id}`,
      icon: Target,
      tone: 'neutral' as const,
    })) || [];

    const recentTaskItems = tasks.slice(0, 5).map((task: any) => ({
      title: task.title || task.message || 'Vazifa',
      subtitle: task.assignedTo?.fullName || 'Tayinlanmagan',
      meta: task.metadata?.taskStatus || task.status || 'pending',
      href: `/rop/tasks/${task.id}`,
      icon: ClipboardList,
      tone: 'neutral' as const,
    }));

    return (
      <div className="space-y-4 animate-fade-in">
        <MobileWelcomeStrip
          greeting={greeting}
          userName={userName}
          roleLabel="ROP"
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
          title="Operatorlar KPI"
          subtitle={`${stats.topOperators.length} operator`}
          icon={BarChart3}
          action={{ label: 'Batafsil', href: '/rop/operators' }}
        >
          <DonutChart
            data={stats.topOperators
              .filter((o) => o.assigned > 0)
              .map((o, idx) => ({ name: o.fullName.split(' ')[0], value: o.assigned, color: CHART_RAMP[idx % CHART_RAMP.length] }))}
            centerLabel="Lidlar"
            centerValue={stats.assignedToOperator}
            height={200}
            emptyText="Ma'lumot yo'q"
          />
        </MobileChartPreview>

        <MobileRecentList
          title="So'nggi lidlar"
          items={recentLeadItems}
          action={{ label: 'Barchasi', href: '/rop/leads' }}
          icon={Target}
          maxItems={4}
        />

        <MobileRecentList
          title="Vazifalar"
          items={recentTaskItems}
          action={{ label: 'Barchasi', href: '/rop/tasks' }}
          icon={ClipboardList}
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
          <p className="mt-1 text-body text-[var(--text-secondary)]">Operatorlar va lidlar nazorati</p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-muted)] sm:inline-flex">
              <Activity className="h-3 w-3 text-[var(--econ-positive)]" />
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
            <Activity className={cn('h-5 w-5', refreshing && 'animate-spin')} />
          </IconButton>
        </div>
      </div>

      {/* KPI Grid - 6 tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Yangi lidlar (bugun)</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.newLeadsToday}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Bugun qo'shilgan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Target className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Tayinlanmagan</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.unassignedLeads}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Kutayotgan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Muvaffaqiyatli</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.successByOperator}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--econ-positive)]">Operatorlar tomonidan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Adminlarga o'tkazilgan</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.assignedToAdmin}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">O'tkazilgan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Operatorlarga tayinlangan</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.assignedToOperator}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Tayinlangan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Qayta ko'rib chiqish</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{stats.reprocessLeads}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Qayta ishlash kerak</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--error-soft)] text-[var(--error)]">
              <Activity className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        {/* Operator KPI Donut + Users */}
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<BarChart3 className="h-5 w-5" />}
              subtitle={`${stats.topOperators.length} operator`}
            >
              Operatorlar KPI
            </CardTitle>
            <Link href="/rop/operators" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <DonutChart
              data={stats.topOperators
                .filter((o) => o.assigned > 0)
                .map((o, idx) => ({ name: o.fullName.split(' ')[0], value: o.assigned, color: CHART_RAMP[idx % CHART_RAMP.length] }))}
              centerLabel="Lidlar"
              centerValue={stats.assignedToOperator}
              height={260}
              emptyText="Ma'lumot yo'q"
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<LinkIcon className="h-5 w-5" />}
              subtitle={`${stats.totalActiveLinks} ta faol havola`}
            >
              Foydalanuvchilar
            </CardTitle>
            <Link href="/rop/user-panels" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Operatorlar</p>
                <p className="mt-1 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.totalOperators}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Faol havolalar</p>
                <p className="mt-1 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.totalActiveLinks}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Operators + Recent Leads + Tasks */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<TrendingUp className="h-5 w-5" />}
              subtitle="Yuklangan lidlar bo'yicha"
            >
              Top operatorlar
            </CardTitle>
            <Link href="/rop/operators" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Barchasi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {stats.topOperators.length > 0 ? (
              <div className="divide-y divide-[var(--border-primary)]">
                {stats.topOperators.map((op) => (
                  <Link key={op.id} href={`/rop/operators/${op.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
                    <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl text-[11px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
                      {initials(op.fullName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{op.fullName}</p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">{op.email}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 text-right">
                      <span className="text-xs font-semibold text-[var(--accent-primary)]">{op.assigned} lid</span>
                      <span className="text-[10px] text-[var(--econ-positive)]">{op.completed} bajarilgan</span>
                      <span className="text-[10px] text-[var(--econ-negative)]">{op.rejected} rad etilgan</span>
                      <span className="text-[10px] text-[var(--text-muted)]">KPI: {op.kpi}%</span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState icon={TrendingUp} title="Operatorlar ma'lumoti yo'q" compact />
            )}
          </CardContent>
        </Card>

        <div className="space-y-3 sm:space-y-4 xl:col-span-2">
          <Card className="p-0">
            <CardHeader className="p-4 pb-2">
              <CardTitle
                icon={<Target className="h-5 w-5" />}
                subtitle={`${leads?.recent.length || 0} ta yozuv`}
              >
                So'nggi lidlar
              </CardTitle>
              <Link href="/rop/leads" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
                Barchasi <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {(leads?.recent.length ?? 0) > 0 ? (
                <div className="divide-y divide-[var(--border-primary)]">
                  {leads?.recent.map((lead) => (
                    <Link key={lead.id} href={`/rop/leads/${lead.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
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

          <Card className="p-4">
            <CardHeader>
              <CardTitle icon={<ClipboardList className="h-5 w-5" />} subtitle="Oxirgi tayinlangan">Vazifalar</CardTitle>
              <Link href="/rop/tasks" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3.5 w-3.5" /></Link>
            </CardHeader>
            <CardContent>
              {tasks.length > 0 ? (
                <div className="space-y-1">
                  {tasks.map((task: any) => (
                    <div key={task.id} className="flex items-center gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-[var(--bg-surface)]">
                      <Clock className="h-4 w-4 flex-shrink-0 text-[var(--text-muted)]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{task.title || task.message || 'Vazifa'}</p>
                        {task.assignedTo && <p className="truncate text-[10px] text-[var(--text-muted)]">{task.assignedTo.fullName}</p>}
                      </div>
                      <StatusBadge status={task.metadata?.taskStatus || task.status || 'pending'} size="sm" />
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState icon={ClipboardList} title="Vazifalar yo'q" compact />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}