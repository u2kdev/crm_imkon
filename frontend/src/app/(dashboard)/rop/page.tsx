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
import { PageHeader } from '@/components/dashboard/PageHeader';
import { KpiTile } from '@/components/dashboard/KpiTile';
import { ChartCard, EmptyState } from '@/components/dashboard/ChartCard';
import { DonutChart } from '@/components/dashboard/DonutChart';
import { StatusBadge } from '@/components/dashboard/StatusBadge';
import { PeriodSelector } from '@/components/dashboard/PeriodSelector';
import { formatDateShort, initials, timeAgo } from '@/components/dashboard/format';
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
    <div className="space-y-4">
      <Skeleton className="h-[96px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[128px] rounded-2xl" />)}
      </div>
      <div className="grid gap-4 xl:grid-cols-5">
        <Skeleton className="h-[320px] rounded-2xl xl:col-span-3" />
        <Skeleton className="h-[320px] rounded-2xl xl:col-span-2" />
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
        topOperators: [],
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
  // DESKTOP RENDER (existing)
  // ============================================================
  return (
    <div className="space-y-4 animate-fade-in sm:space-y-5">
      <PageHeader
        eyebrow="ROP boshqaruv paneli"
        title={`${greeting}${userName ? `, ${userName}` : ''}`}
        subtitle="Operatorlar va lidlar nazorati"
        icon={Headphones}
        actions={
          <>
            {lastUpdated && (
              <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] sm:inline-flex">
                <Activity className="h-3 w-3 text-[var(--econ-positive)]" />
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
              <Activity className={cn('h-4 w-4', refreshing && 'animate-spin')} />
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
        <KpiTile label="Yangi lidlar (bugun)" value={stats.newLeadsToday} icon={Target} tone="neutral" hint="Bugun qo'shilgan" />
        <KpiTile label="Tayinlanmagan" value={stats.unassignedLeads} icon={Users} tone="neutral" hint="Kutayotgan" />
        <KpiTile label="Muvaffaqiyatli" value={stats.successByOperator} icon={CheckCircle2} tone="positive" hint="Operatorlar tomonidan" />
        <KpiTile label="Adminlarga o'tkazilgan" value={stats.assignedToAdmin} icon={ArrowLeftRight} tone="neutral" hint="O'tkazilgan" />
        <KpiTile label="Operatorlarga tayinlangan" value={stats.assignedToOperator} icon={ArrowLeftRight} tone="neutral" hint="Tayinlangan" />
        <KpiTile label="Qayta ko'rib chiqish" value={stats.reprocessLeads} icon={Activity} tone="negative" hint="Qayta ishlash kerak" />
      </div>

      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <ChartCard title="Operatorlar KPI" subtitle={`${stats.topOperators.length} operator`} icon={BarChart3} className="xl:col-span-3">
          <DonutChart
            data={stats.topOperators
              .filter((o) => o.assigned > 0)
              .map((o, idx) => ({ name: o.fullName.split(' ')[0], value: o.assigned, color: CHART_RAMP[idx % CHART_RAMP.length] }))}
            centerLabel="Lidlar"
            centerValue={stats.assignedToOperator}
            height={240}
            emptyText="Ma'lumot yo'q"
          />
        </ChartCard>

        <ChartCard title="Foydalanuvchilar" subtitle={`${stats.totalActiveLinks} ta faol havola`} icon={LinkIcon} className="xl:col-span-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Operatorlar</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.totalOperators}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Faol havolalar</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{stats.totalActiveLinks}</p>
            </div>
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <ChartCard title="Top operatorlar" subtitle="Yuklangan lidlar bo'yicha" icon={TrendingUp} className="xl:col-span-3">
          {stats.topOperators.length > 0 ? (
            <div className="space-y-1 divide-y divide-[var(--border-primary)]">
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
        </ChartCard>

        <div className="space-y-3 sm:space-y-4 xl:col-span-2">
          <ChartCard title="So'nggi lidlar" subtitle={`${leads?.recent.length || 0} ta yozuv`} icon={Target} actions={<Link href="/rop/leads" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>} bodyClassName="p-0">
            {leads?.recent.length > 0 ? (
              <div className="divide-y divide-[var(--border-primary)]">
                {leads.recent.map((lead) => (
                  <Link key={lead.id} href={`/rop/leads/${lead.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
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

          <ChartCard title="Vazifalar" subtitle="Oxirgi tayinlangan" icon={ClipboardList} actions={<Link href="/rop/tasks" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>}>
            {tasks.length > 0 ? (
              <div className="space-y-1">
                {tasks.map((task: any) => (
                  <div key={task.id} className="flex items-center gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-[var(--bg-surface)]">
                    <Clock className="h-4 w-4 flex-shrink-0 text-[var(--text-muted)]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{task.title || task.message || 'Vazifa'}</p>
                      {task.assignedTo && <p className="truncate text-[10px] text-[var(--text-muted)]">{task.assignedTo.fullName}</p>}
                    </div>
                    <StatusBadge status={task.metadata?.taskStatus || task.status || 'pending'} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={ClipboardList} title="Vazifalar yo'q" compact />
            )}
          </ChartCard>
        </div>
      </div>
    </div>
  );
}