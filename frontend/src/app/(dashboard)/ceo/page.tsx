'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Briefcase,
  CheckCircle2,
  CheckSquare,
  Clock,
  ClipboardList,
  Crown,
  DollarSign,
  FileText,
  Filter,
  Globe,
  Headphones,
  PieChart as PieChartIcon,
  RefreshCw,
  Target,
  TrendingUp,
  Users,
  Wallet,
  Wifi,
  XOctagon,
} from 'lucide-react';
import { ceoApi } from '@/lib/api';
import { useAuthStore } from '@/store';
import { Skeleton } from '@/components/ui/Skeleton';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { ListRow, ListSection } from '@/components/ui/ListRow';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Avatar, AvatarGroup } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Tabs, TabPanels, TabPanel } from '@/components/ui/Tabs';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadingState } from '@/components/ui/LoadingState';
import { Divider } from '@/components/ui/Divider';
import { formatMoney, formatNumber, initials, percentOf, timeAgo } from '@/components/dashboard/format';
import { cn } from '@/lib/utils';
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
import { FunnelBars } from '@/components/dashboard/FunnelBars';
import { BarList } from '@/components/dashboard/BarList';
import { groupStatusCounts } from '@/components/dashboard/status';

interface LeadRow {
  id: string;
  fullName: string;
  phone: string;
  status: string;
  createdAt: string;
}

interface DashboardData {
  stats: {
    totalLeads: number;
    newLeads: number;
    inProgress: number;
    completed: number;
    rejected: number;
    totalEmployees: number;
    successRate: string | number;
  };
  recentLeads: LeadRow[];
  ropLeads: LeadRow[];
  adminLeads: LeadRow[];
  employees: {
    total: number;
    byRole: Array<{ role: string; count: string }>;
  };
  leads: {
    total: number;
    newThisMonth: number;
    successful: number;
    byStatus: Record<string, number>;
  };
  finance: {
    monthlyIncome: number;
    monthlyExpense: number;
    monthlyProfit: number;
    yearlyIncome: number;
    yearlyExpense: number;
    yearlyProfit: number;
    byCurrency?: {
      monthly: { income: Record<string, number>; expense: Record<string, number> };
      yearly: { income: Record<string, number>; expense: Record<string, number> };
    };
  };
}

interface AnalyticsData {
  funnel?: {
    total: number;
    operatorProcessed: number;
    successful: number;
    conversionRate: number;
  };
  byCountry?: Array<{ country: string; count: number }>;
}

interface CurrencyEntry {
  currency: string;
  total: number;
}

interface CurrencyRow {
  currency: string;
  income: number;
  expense: number;
  profit: number;
}

interface FinanceBreakdown {
  year: number;
  months: Array<{ income: CurrencyEntry[]; expense: CurrencyEntry[] }>;
  quarters?: Array<{ income: CurrencyEntry[]; expense: CurrencyEntry[] }>;
  yearly?: { income: CurrencyEntry[]; expense: CurrencyEntry[] };
}

interface FinanceSelection {
  kind: 'month' | 'quarter' | 'year';
  value?: number;
}

interface OperatorPerf {
  period: string;
  operators: Array<{
    id: string;
    name: string;
    answeredCalls: number;
    transferredToAdmin: number;
    successfulLeads: number;
    totalCalls: number;
  }>;
}

const ROLE_LABELS: Record<string, string> = {
  ceo: 'CEO',
  rop: 'ROP',
  admin: 'Admin',
  operator: 'Operator',
  user: 'Mijoz',
};

const CHART_RAMP = [
  'var(--accent-primary)', '#007AFF', 'var(--text-secondary)', 'var(--accent-primary-hover)', '#5E8FBF', '#B8C7D9', 'var(--accent-solid)', 'var(--text-muted)',
];

const MONTHS_SHORT = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
const MONTHS_FULL = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
  'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr',
];
const QUARTERS = ['I chorak', 'II chorak', 'III chorak', 'IV chorak'];

const TASK_STATUS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Kutilmoqda', color: 'var(--text-muted)' },
  in_progress: { label: 'Jarayonda', color: 'var(--accent-primary)' },
  completed: { label: 'Bajarildi', color: 'var(--econ-positive)' },
  done: { label: 'Bajarildi', color: 'var(--econ-positive)' },
};

const PRIORITY_COLORS: Record<string, string> = {
  high: 'var(--econ-negative)',
  medium: 'var(--warning)',
  low: 'var(--accent-primary)',
};

const PERF_OPTIONS = [
  { value: 'weekly', label: 'Hafta' },
  { value: 'monthly', label: 'Oy' },
  { value: 'quarterly', label: 'Chorak' },
  { value: 'yearly', label: 'Yil' },
];

const LEAD_TABS = [
  { value: 'recent' as const, label: "So'nggi lidlar" },
  { value: 'rop' as const, label: 'ROP lidlari' },
  { value: 'admin' as const, label: 'Admin lidlari' },
];

const QUICK_LINKS = [
  { label: 'Lidlar', href: '/ceo/leads', icon: Target },
  { label: 'Xodimlar', href: '/ceo/employees', icon: Users },
  { label: 'Operatorlar', href: '/ceo/operators', icon: Headphones },
  { label: 'Moliya', href: '/ceo/finance', icon: DollarSign },
  { label: 'KPI', href: '/ceo/kpi', icon: TrendingUp },
  { label: 'Hisobotlar', href: '/ceo/reports', icon: FileText },
  { label: 'Vazifalar', href: '/ceo/tasks', icon: ClipboardList },
  { label: 'Eslatmalar', href: '/ceo/reminders', icon: Bell },
];

const ACCENT = 'var(--accent-primary)';
const ECON_POSITIVE = 'var(--econ-positive)';
const ECON_NEGATIVE = 'var(--econ-negative)';

function toCurrencyRows(income: CurrencyEntry[] = [], expense: CurrencyEntry[] = []): CurrencyRow[] {
  const map = new Map<string, { income: number; expense: number }>();
  const ensure = (currency: string) => {
    const key = currency || 'UZS';
    if (!map.has(key)) map.set(key, { income: 0, expense: 0 });
    return map.get(key)!;
  };
  (income || []).forEach((e) => {
    ensure(e.currency).income += Number(e.total) || 0;
  });
  (expense || []).forEach((e) => {
    ensure(e.currency).expense += Number(e.total) || 0;
  });
  return Array.from(map.entries())
    .map(([currency, v]) => ({
      currency,
      income: v.income,
      expense: v.expense,
      profit: v.income - v.expense,
    }))
    .sort((a, b) => (a.currency === 'UZS' ? -1 : b.currency === 'UZS' ? 1 : a.currency.localeCompare(b.currency)));
}

function mapToCurrencyRows(
  incomeMap: Record<string, number> = {},
  expenseMap: Record<string, number> = {},
): CurrencyRow[] {
  const entries = (map: Record<string, number> = {}): CurrencyEntry[] =>
    Object.entries(map || {}).map(([currency, total]) => ({ currency, total: Number(total) || 0 }));
  return toCurrencyRows(entries(incomeMap), entries(expenseMap));
}

function sumCurrency(entries: CurrencyEntry[] | undefined, currency: string): number {
  return (entries || [])
    .filter((e) => (e.currency || 'UZS') === currency)
    .reduce((s, e) => s + (Number(e.total) || 0), 0);
}

function CeoSkeleton() {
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
        <Skeleton className="h-[380px] rounded-2xl xl:col-span-3" />
        <Skeleton className="h-[380px] rounded-2xl xl:col-span-2" />
      </div>
    </div>
  );
}

export default function CeoDashboardPage() {
  const { user } = useAuthStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [employeesList, setEmployeesList] = useState<any[]>([]);
  const [financeBreakdown, setFinanceBreakdown] = useState<FinanceBreakdown | null>(null);
  const [finSel, setFinSel] = useState<FinanceSelection>({
    kind: 'month',
    value: new Date().getMonth() + 1,
  });
  const [operatorPerf, setOperatorPerf] = useState<OperatorPerf | null>(null);
  const [perfPeriod, setPerfPeriod] = useState('monthly');
  const [leadTab, setLeadTab] = useState<'recent' | 'rop' | 'admin'>('recent');
  const isMobile = useIsMobile();

  const fetchDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [dashRes, tasksRes, empRes, finRes, perfRes, analyticsRes] = await Promise.all([
        ceoApi.getDashboard(),
        ceoApi.getTasks({ limit: 5 }).catch(() => null),
        ceoApi.getEmployees({ limit: 5 }).catch(() => null),
        ceoApi.getMonthlyBreakdown().catch(() => null),
        ceoApi.getOperatorPerformance('monthly').catch(() => null),
        ceoApi.getLeadAnalytics().catch(() => null),
      ]);
      setData(dashRes.data);
      if (finRes?.data) setFinanceBreakdown(finRes.data);
      if (perfRes?.data) setOperatorPerf(perfRes.data);
      if (analyticsRes?.data) setAnalytics(analyticsRes.data);

      const taskRaw = tasksRes?.data;
      const taskItems = Array.isArray(taskRaw) ? taskRaw : taskRaw?.data;
      setTasks(Array.isArray(taskItems) ? taskItems.slice(0, 5) : []);

      const empRaw = empRes?.data;
      const empItems = Array.isArray(empRaw) ? empRaw : empRaw?.data;
      setEmployeesList(Array.isArray(empItems) ? empItems.slice(0, 5) : []);

      setLastUpdated(new Date());
    } catch (err) {
      console.error('CEO dashboard yuklashda xatolik:', err);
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

  const fetchPerfByPeriod = useCallback(async (period: string) => {
    setPerfPeriod(period);
    try {
      const res = await ceoApi.getOperatorPerformance(period);
      if (res.data) setOperatorPerf(res.data);
    } catch (err) {
      console.error('Operator performance xatolik:', err);
    }
  }, []);

  const successRate = Number(String(data?.stats?.successRate ?? 0)) || 0;
  const userName = user?.fullName?.split(' ')[0] || '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech';
  const todayFormatted = new Date().toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long' });

  const statusData = useMemo(
    () => groupStatusCounts(data?.leads?.byStatus),
    [data?.leads?.byStatus],
  );

  const teamData = useMemo(() => {
    const rows = data?.employees?.byRole || [];
    return rows
      .map((r, idx) => ({
        name: ROLE_LABELS[r.role] || r.role,
        value: Number(r.count) || 0,
        color: CHART_RAMP[idx % CHART_RAMP.length],
      }))
      .filter((r) => r.value > 0);
  }, [data?.employees?.byRole]);

  const countryItems = useMemo(
    () =>
      (analytics?.byCountry || [])
        .map((c) => ({ label: c.country, value: Number(c.count) || 0 }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 6),
    [analytics?.byCountry],
  );

  const funnelSteps = useMemo(() => {
    const f = analytics?.funnel;
    if (!f) return [];
    return [
      {
        label: 'Jami lidlar',
        value: Number(f.total) || 0,
        color: CHART_RAMP[0],
        hint: 'Tizimga kirgan barcha lidlar',
      },
      {
        label: 'Operator ishlagan',
        value: Number(f.operatorProcessed) || 0,
        color: CHART_RAMP[1],
        hint: 'Qo\'ng\'iroq qilingan va qayta ishlangan',
      },
      {
        label: 'Muvaffaqiyatli',
        value: Number(f.successful) || 0,
        color: ECON_POSITIVE,
        hint: `Umumiy konversiya: ${Number(f.conversionRate || 0).toFixed(1)}%`,
      },
    ];
  }, [analytics?.funnel]);

  const monthlySummary = useMemo<CurrencyRow[]>(() => {
    const fin = data?.finance;
    if (!fin) return [];
    const bc = fin.byCurrency?.monthly;
    if (bc && (Object.keys(bc.income || {}).length || Object.keys(bc.expense || {}).length)) {
      return mapToCurrencyRows(bc.income, bc.expense);
    }
    return [
      {
        currency: 'UZS',
        income: fin.monthlyIncome || 0,
        expense: fin.monthlyExpense || 0,
        profit: fin.monthlyProfit || 0,
      },
    ];
  }, [data?.finance]);

  const yearlySummary = useMemo<CurrencyRow[]>(() => {
    const fin = data?.finance;
    if (!fin) return [];
    const bc = fin.byCurrency?.yearly;
    if (bc && (Object.keys(bc.income || {}).length || Object.keys(bc.expense || {}).length)) {
      return mapToCurrencyRows(bc.income, bc.expense);
    }
    return [
      {
        currency: 'UZS',
        income: fin.yearlyIncome || 0,
        expense: fin.yearlyExpense || 0,
        profit: fin.yearlyProfit || 0,
      },
    ];
  }, [data?.finance]);

  const primaryCurrency = useMemo(() => {
    const currencies = new Set<string>();
    monthlySummary.forEach((r) => currencies.add(r.currency));
    yearlySummary.forEach((r) => currencies.add(r.currency));
    financeBreakdown?.yearly?.income?.forEach((e) => currencies.add(e.currency || 'UZS'));
    if (currencies.has('UZS')) return 'UZS';
    return Array.from(currencies)[0] || 'UZS';
  }, [monthlySummary, yearlySummary, financeBreakdown]);

  const monthlyChart = useMemo(() => {
    if (!financeBreakdown?.months) return [];
    return financeBreakdown.months.map((m, idx) => {
      const income = sumCurrency(m.income, primaryCurrency);
      const expense = sumCurrency(m.expense, primaryCurrency);
      return {
        name: MONTHS_SHORT[idx],
        income,
        expense,
        profit: income - expense,
      };
    });
  }, [financeBreakdown, primaryCurrency]);

  const selectedFinance = useMemo<{ title: string; rows: CurrencyRow[] } | null>(() => {
    if (!financeBreakdown || !finSel) return null;
    if (finSel.kind === 'month' && finSel.value) {
      const m = financeBreakdown.months?.[finSel.value - 1];
      return {
        title: `${MONTHS_FULL[finSel.value - 1]} ${financeBreakdown.year}`,
        rows: toCurrencyRows(m?.income, m?.expense),
      };
    }
    if (finSel.kind === 'quarter' && finSel.value) {
      const q = financeBreakdown.quarters?.[finSel.value - 1];
      return {
        title: `${QUARTERS[finSel.value - 1]} ${financeBreakdown.year}`,
        rows: toCurrencyRows(q?.income, q?.expense),
      };
    }
    return {
      title: `${financeBreakdown.year} yil yakuni`,
      rows: toCurrencyRows(financeBreakdown.yearly?.income, financeBreakdown.yearly?.expense),
    };
  }, [financeBreakdown, finSel]);

  const leadTabsWithCount = useMemo(
    () =>
      LEAD_TABS.map((t) => ({
        ...t,
        label: `${t.label} (${data ? (t.value === 'recent' ? data.recentLeads.length : t.value === 'rop' ? data.ropLeads.length : data.adminLeads.length) : 0})`,
      })),
    [data],
  );

  const activeLeads = useMemo(() => {
    if (!data) return [];
    if (leadTab === 'rop') return data.ropLeads || [];
    if (leadTab === 'admin') return data.adminLeads || [];
    return data.recentLeads || [];
  }, [data, leadTab]);

  const perfOperators = operatorPerf?.operators || [];

  if (loading) return <CeoSkeleton />;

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

  const { stats, employees, finance, leads } = data;

  // ============================================================
  // MOBILE RENDER (max-width: 767px)
  // ============================================================
  if (isMobile === true) {
    const quickActions = [
      { label: 'Lidlar', href: '/ceo/leads', icon: Target, tone: 'accent' as const },
      { label: 'Xodimlar', href: '/ceo/employees', icon: Users, tone: 'neutral' as const },
      { label: 'Vazifalar', href: '/ceo/tasks', icon: ClipboardList, tone: 'neutral' as const },
      { label: 'Moliya', href: '/ceo/finance', icon: DollarSign, tone: 'neutral' as const },
    ];

    const kpiTiles = [
      { label: 'Jami lidlar', value: formatNumber(leads.total), icon: Users, tone: 'neutral' as const, hint: `+${stats.newLeads} bu oy`, href: '/ceo/leads' },
      { label: 'Muvaffaqiyatli', value: formatNumber(stats.completed), icon: CheckCircle2, tone: 'positive' as const, progress: successRate, hint: `Konversiya: ${successRate.toFixed(1)}%` },
      { label: 'Jarayonda', value: formatNumber(stats.inProgress), icon: Clock, tone: 'neutral' as const, hint: 'Faol ishlanayotgan' },
      { label: 'Rad etilgan', value: formatNumber(stats.rejected), icon: XOctagon, tone: 'negative' as const, hint: 'Bloklangan' },
      { label: 'Xodimlar', value: formatNumber(stats.totalEmployees), icon: Users, tone: 'neutral' as const, hint: `${employees.byRole?.length ?? 0} lavozim`, href: '/ceo/employees' },
      { label: 'Oylik foyda', value: formatMoney(finance.monthlyProfit), icon: Wallet, tone: (finance.monthlyProfit >= 0 ? 'positive' : 'negative'), hint: `Daromad: ${formatMoney(finance.monthlyIncome)}`, href: '/ceo/finance' },
    ];

    const recentLeadItems = data.recentLeads.slice(0, 5).map((lead) => ({
      title: lead.fullName,
      subtitle: lead.phone,
      meta: lead.status,
      href: `/ceo/leads/${lead.id}`,
      icon: Target,
      tone: 'neutral' as const,
    }));

    return (
      <div className="space-y-4 animate-fade-in">
        <MobileWelcomeStrip
          greeting={greeting}
          userName={userName}
          roleLabel="CEO"
          todayFormatted={todayFormatted}
          onRefresh={() => fetchDashboard(true)}
          refreshing={refreshing}
          icon={Crown}
        />

        <MobileQuickActions items={quickActions} />

        <div className="grid grid-cols-2 gap-2.5">
          {kpiTiles.map((tile, idx) => (
            <MobileKpiTile key={tile.label + idx} {...tile} />
          ))}
        </div>

        <MobileChartPreview
          title="Lidlar holati"
          subtitle={`${formatNumber(leads.total)} ta lid · bosqichlar`}
          icon={PieChartIcon}
          action={{ label: 'Batafsil', href: '/ceo/leads' }}
        >
          <DonutChart
            data={statusData}
            centerLabel="Jami"
            centerValue={formatNumber(leads.total)}
            height={200}
            emptyText="Lidlar ma'lumoti yo'q"
          />
        </MobileChartPreview>

        <MobileChartPreview
          title="Konversiya funneli"
          subtitle="Bosqichlar bo'yicha o'tish"
          icon={Filter}
          action={{ label: 'Batafsil', href: '/ceo/kpi' }}
        >
          {funnelSteps.length > 0 ? (
            <div className="h-full">
              <FunnelBars steps={funnelSteps} />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[var(--ios-bg-surface)] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-[var(--ios-text-muted)]">Konversiya</p>
                  <p className="mt-0.5 text-lg font-bold text-[var(--ios-success)] tabular-nums">
                    {Number(analytics?.funnel?.conversionRate || 0).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--ios-bg-surface)] px-3 py-2">
                  <p className="text-[10px] uppercase tracking-wide text-[var(--ios-text-muted)]">Operator qamrovi</p>
                  <p className="mt-0.5 text-lg font-bold text-[var(--ios-accent-primary)] tabular-nums">
                    {percentOf(analytics?.funnel?.operatorProcessed ?? 0, analytics?.funnel?.total ?? 0).toFixed(0)}%
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState icon={Filter} title="Funnel ma'lumotlari yo'q" compact />
          )}
        </MobileChartPreview>

        <MobileRecentList
          title="So'nggi lidlar"
          items={recentLeadItems}
          action={{ label: 'Barchasi', href: '/ceo/leads' }}
          icon={Target}
          maxItems={5}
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
          <p className="mt-1 text-body text-[var(--text-secondary)]">Kompaniya faoliyatining real-vaqt monitoringi</p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-muted)] sm:inline-flex">
              <Wifi className="h-3 w-3 text-[var(--econ-positive)]" />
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
            <RefreshCw className={cn('h-5 w-5', refreshing && 'animate-spin')} />
          </IconButton>
        </div>
      </div>

      {/* KPI Grid - 6 tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Card className="p-4 hoverable" onClick={() => window.location.href = '/ceo/leads'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Jami lidlar</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(leads.total)}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--econ-positive)]">+{stats.newLeads} bu oy</p>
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
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(stats.completed)}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--econ-positive)]">Konversiya: {successRate.toFixed(1)}%</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Jarayonda</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(stats.inProgress)}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Faol ishlanayotgan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--warning-soft)] text-[var(--warning)]">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Rad etilgan</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(stats.rejected)}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Bloklangan</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--error-soft)] text-[var(--error)]">
              <XOctagon className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 hoverable" onClick={() => window.location.href = '/ceo/employees'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Xodimlar</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{formatNumber(stats.totalEmployees)}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">{employees.byRole?.length ?? 0} xil lavozim</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 hoverable" onClick={() => window.location.href = '/ceo/finance'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Oylik foyda</p>
              <p className="mt-1 text-2xl font-bold tabular-nums" style={{ color: finance.monthlyProfit >= 0 ? 'var(--econ-positive)' : 'var(--econ-negative)' }}>
                {formatMoney(finance.monthlyProfit)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Daromad: {formatMoney(finance.monthlyIncome)}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: finance.monthlyProfit >= 0 ? 'var(--success-soft)' : 'var(--error-soft)' }}>
              <Wallet className="h-5 w-5" style={{ color: finance.monthlyProfit >= 0 ? 'var(--success)' : 'var(--error)' }} />
            </div>
          </div>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        {/* Status Donut + Funnel */}
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<PieChartIcon className="h-5 w-5" />}
              subtitle={`${formatNumber(leads.total)} ta lid · bosqichlar`}
            >
              Lidlar holati
            </CardTitle>
            <Link href="/ceo/leads" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <DonutChart
              data={statusData}
              centerLabel="Jami"
              centerValue={formatNumber(leads.total)}
              height={260}
              emptyText="Lidlar ma'lumoti yo'q"
            />
          </CardContent>
        </Card>

        <Card className="xl:col-span-2 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<Filter className="h-5 w-5" />}
              subtitle="Lidlarning bosqichlar bo'yicha o'tishi"
            >
              Konversiya funneli
            </CardTitle>
            <Link href="/ceo/kpi" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {funnelSteps.length > 0 ? (
              <div className="space-y-5">
                <FunnelBars steps={funnelSteps} />
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Konversiya</p>
                    <p className="mt-1 text-lg font-bold text-[var(--econ-positive)] tabular-nums">
                      {Number(analytics?.funnel?.conversionRate || 0).toFixed(1)}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Operator qamrovi</p>
                    <p className="mt-1 text-lg font-bold text-[var(--accent-primary)] tabular-nums">
                      {percentOf(analytics?.funnel?.operatorProcessed ?? 0, analytics?.funnel?.total ?? 0).toFixed(0)}%
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState icon={Filter} title="Funnel ma'lumotlari yo'q" compact />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Finance + Team */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<Wallet className="h-5 w-5" />}
              subtitle={`${financeBreakdown?.year ?? new Date().getFullYear()} yil · ${primaryCurrency}`}
            >
              Moliya
            </CardTitle>
            <Link href="/ceo/finance" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Batafsil <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-4">
            {/* Summary Cards */}
            <div className="grid gap-2 sm:grid-cols-3 mb-4">
              {[
                { label: 'Oylik daromad', rows: monthlySummary, pick: 'income' as const, color: 'var(--accent-primary)' },
                { label: 'Oylik xarajat', rows: monthlySummary, pick: 'expense' as const, color: 'var(--econ-negative)' },
                { label: 'Oylik foyda', rows: monthlySummary, pick: 'profit' as const, color: 'var(--econ-positive)' },
              ].map((card) => {
                const primaryRow = card.rows.find((r) => r.currency === 'UZS') || card.rows[0];
                return (
                  <div key={card.label} className="rounded-xl bg-[var(--bg-surface)] p-3">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">{card.label}</p>
                    <p className="mt-1 truncate text-lg font-bold tabular-nums" style={{ color: card.color }}>
                      {primaryRow ? formatMoney(primaryRow[card.pick]) : '0'}
                    </p>
                    {primaryRow && <p className="text-[10px] text-[var(--text-dim)]">{primaryRow.currency}</p>}
                  </div>
                );
              })}
            </div>

            {/* Yearly Summary */}
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
              <span className="font-semibold text-[var(--text-secondary)]">Yillik:</span>
              {yearlySummary.length > 0 ? (
                yearlySummary.map((r) => (
                  <span key={r.currency} className="inline-flex items-center gap-1 tabular-nums">
                    <span style={{ color: 'var(--econ-positive)' }}>{formatMoney(r.income)}</span>
                    <span className="text-[var(--text-dim)]">daromad</span>
                    <span className="text-[var(--text-dim)]">·</span>
                    <span style={{ color: 'var(--econ-negative)' }}>{formatMoney(r.expense)}</span>
                    <span className="text-[var(--text-dim)]">xarajat</span>
                    <span className="rounded bg-[var(--bg-surface)] px-1 text-[10px]">{r.currency}</span>
                  </span>
                ))
              ) : (
                <span>0</span>
              )}
            </div>

            {/* Monthly Trend Chart */}
            <div className="border-t border-[var(--border-primary)] pt-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">Oylar kesimida ({primaryCurrency})</h3>
                <span className="text-[10px] text-[var(--text-muted)]">daromad / xarajat / foyda</span>
              </div>
              <TrendChart
                data={monthlyChart}
                xKey="name"
                height={200}
                yFormatter={(v) => formatMoney(v)}
                emptyText="Moliyaviy yozuvlar yo'q"
                series={[
                  { key: 'income', label: 'Daromad', color: 'var(--accent-primary)', type: 'area' },
                  { key: 'expense', label: 'Xarajat', color: 'var(--econ-negative)', type: 'bar' },
                  { key: 'profit', label: 'Foyda', color: 'var(--econ-positive)', type: 'line' },
                ]}
              />
            </div>

            {/* Period Selector */}
            <div className="mt-4 border-t border-[var(--border-primary)] pt-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--text-primary)]">Davr tafsiloti</h3>
                {selectedFinance && (
                  <span className="text-xs font-semibold text-[var(--accent-primary)]">{selectedFinance.title}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {MONTHS_SHORT.map((label, idx) => {
                  const active = finSel?.kind === 'month' && finSel.value === idx + 1;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setFinSel({ kind: 'month', value: idx + 1 })}
                      className={cn(
                        'rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors',
                        active
                          ? 'text-white bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-solid)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {QUARTERS.map((label, idx) => {
                  const active = finSel?.kind === 'quarter' && finSel.value === idx + 1;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setFinSel({ kind: 'quarter', value: idx + 1 })}
                      className={cn(
                        'rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors',
                        active
                          ? 'text-white bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-solid)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setFinSel({ kind: 'year' })}
                  className={cn(
                    'rounded-lg px-2 py-1 text-[10px] font-semibold transition-colors',
                    finSel?.kind === 'year'
                      ? 'text-white bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-solid)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)]',
                  )}
                >
                  Yillik
                </button>
              </div>

              {selectedFinance && selectedFinance.rows.length > 0 ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[300px] text-xs">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                        <th className="pb-1.5 text-left font-medium">Valyuta</th>
                        <th className="pb-1.5 text-right font-medium">Daromad</th>
                        <th className="pb-1.5 text-right font-medium">Xarajat</th>
                        <th className="pb-1.5 text-right font-medium">Foyda</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedFinance.rows.map((r) => (
                        <tr key={r.currency} className="border-t border-[var(--border-primary)]">
                          <td className="py-1.5 font-semibold text-[var(--text-secondary)]">{r.currency}</td>
                          <td className="py-1.5 text-right font-semibold text-[var(--accent-primary)] tabular-nums">{formatMoney(r.income)}</td>
                          <td className="py-1.5 text-right font-semibold text-[var(--econ-negative)] tabular-nums">{formatMoney(r.expense)}</td>
                          <td className={cn('py-1.5 text-right font-semibold tabular-nums', r.profit >= 0 ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]')}>{formatMoney(r.profit)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="mt-2 rounded-lg bg-[var(--bg-surface)] px-3 py-2 text-[11px] text-[var(--text-muted)]">Bu davr uchun moliyaviy yozuvlar mavjud emas.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3 sm:space-y-4 xl:col-span-2">
          <Card className="p-0">
            <CardHeader className="p-4 pb-2">
              <CardTitle
                icon={<Globe className="h-5 w-5" />}
                subtitle="Lidlar geografiyasi"
              >
                Davlatlar bo'yicha
              </CardTitle>
              <Link href="/ceo/leads" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
                Barchasi <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              {countryItems.length > 0 ? (
                <BarList items={countryItems} suffix="ta" />
              ) : (
                <EmptyState icon={Globe} title="Davlatlar ma'lumoti yo'q" compact />
              )}
            </CardContent>
          </Card>

          <Card className="p-0">
            <CardHeader className="p-4 pb-2">
              <CardTitle
                icon={<Users className="h-5 w-5" />}
                subtitle={`Jami: ${employees.total} ta xodim`}
              >
                Jamoa tarkibi
              </CardTitle>
              <Link href="/ceo/employees" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
                Barchasi <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="p-4">
              {teamData.length > 0 ? (
                <DonutChart
                  data={teamData}
                  centerLabel="Xodim"
                  centerValue={formatNumber(employees.total)}
                  height={180}
                />
              ) : (
                <EmptyState icon={Users} title="Xodimlar ma'lumoti yo'q" compact />
              )}
              {employeesList.length > 0 && (
                <div className="mt-3 space-y-1 border-t border-[var(--border-primary)] pt-3">
                  {employeesList.map((emp: any) => (
                    <Link
                      key={emp.id}
                      href={`/ceo/employees/${emp.id}`}
                      className="group flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-[var(--bg-surface)]"
                    >
                      <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
                        {initials(`${emp.firstName || ''} ${emp.lastName || ''}`)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-[var(--text-primary)]">
                          {`${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email}
                        </span>
                        <span className="block text-[10px] text-[var(--text-muted)]">{ROLE_LABELS[emp.role] || emp.role}</span>
                      </span>
                      <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ background: emp.isActive !== false ? 'var(--econ-positive)' : 'var(--text-muted)' }} title={emp.isActive !== false ? 'Faol' : 'Nofaol'} />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Operator Performance + Tasks */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<Headphones className="h-5 w-5" />}
              subtitle={`${perfOperators.length} operator · ${operatorPerf?.period || perfPeriod} davri`}
            >
              Operatorlar natijasi
            </CardTitle>
            <SegmentedControl
              options={PERF_OPTIONS}
              value={perfPeriod}
              onChange={fetchPerfByPeriod}
              size="sm"
            />
          </CardHeader>
          <CardContent className="p-4 overflow-x-auto">
            {perfOperators.length > 0 ? (
              <table className="w-full min-w-[480px] text-xs">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                    <th className="pb-2 text-left font-medium">#</th>
                    <th className="pb-2 text-left font-medium">Operator</th>
                    <th className="pb-2 text-center font-medium">Javob</th>
                    <th className="pb-2 text-center font-medium">O'tkazilgan</th>
                    <th className="pb-2 text-center font-medium">Muvaffaqiyat</th>
                    <th className="pb-2 text-center font-medium">Jami</th>
                  </tr>
                </thead>
                <tbody>
                  {perfOperators.map((op, idx) => (
                    <tr key={op.id} className="border-t border-[var(--border-primary)] transition-colors hover:bg-[var(--bg-surface)]">
                      <td className="py-2.5 text-[11px] font-bold text-[var(--text-muted)]">{idx + 1}</td>
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: 'var(--gradient-primary)' }}>
                            {initials(op.name)}
                          </span>
                          <span className="truncate font-semibold text-[var(--text-primary)]">{op.name}</span>
                        </div>
                      </td>
                      <td className="py-2.5 text-center font-semibold text-[var(--text-primary)] tabular-nums">{op.answeredCalls}</td>
                      <td className="py-2.5 text-center font-semibold text-[var(--accent-primary)] tabular-nums">{op.transferredToAdmin}</td>
                      <td className="py-2.5 text-center font-semibold text-[var(--econ-positive)] tabular-nums">{op.successfulLeads}</td>
                      <td className="py-2.5 text-center font-semibold text-[var(--text-secondary)] tabular-nums">{op.totalCalls}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState icon={Headphones} title="Operator natijalari yo'q" compact />
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-2 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<ClipboardList className="h-5 w-5" />}
              subtitle="Oxirgi tayinlangan vazifalar"
            >
              Vazifalar
            </CardTitle>
            <Link href="/ceo/tasks" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">
              Barchasi <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-4">
            {tasks.length > 0 ? (
              <div className="space-y-1">
                {tasks.map((task: any) => {
                  const priority = task.priority || task.category?.replace('task_priority_', '') || 'medium';
                  const taskStatus = task.metadata?.taskStatus || task.status || 'pending';
                  const sl = TASK_STATUS[taskStatus] || TASK_STATUS.pending;
                  return (
                    <div key={task.id} className="flex items-center gap-2.5 rounded-xl px-2 py-2 transition-colors hover:bg-[var(--bg-surface)]">
                      <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: PRIORITY_COLORS[priority] || 'var(--text-muted)' }} />
                      <CheckSquare className="h-4 w-4 flex-shrink-0 text-[var(--text-muted)]" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[var(--text-primary)]">{task.title || task.message || 'Vazifa'}</p>
                        {task.user && <p className="truncate text-[10px] text-[var(--text-muted)]">{`${task.user.firstName || ''} ${task.user.lastName || ''}`.trim()}</p>}
                      </div>
                      <Badge variant="default" size="sm" className="capitalize" style={{ color: sl.color, backgroundColor: `${sl.color}26` }}>
                        {sl.label}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon={ClipboardList} title="Vazifalar yo'q" compact />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Leads Flow + Reminders + Quick Links */}
      <div className="grid gap-3 sm:gap-4 xl:grid-cols-5">
        <Card className="xl:col-span-3 p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle
              icon={<Users className="h-5 w-5" />}
              subtitle={`${activeLeads.length} ta yozuv`}
            >
              Lidlar oqimi
            </CardTitle>
            <Tabs
              value={leadTab}
              onChange={(v) => setLeadTab(v as typeof leadTab)}
              items={leadTabsWithCount}
              variant="default"
            />
          </CardHeader>
          <CardContent className="p-0">
            {activeLeads.length > 0 ? (
              <div className="divide-y divide-[var(--border-primary)]">
                {activeLeads.slice(0, 8).map((lead) => (
                  <Link key={lead.id} href={`/ceo/leads/${lead.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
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
              <EmptyState icon={Users} title="Lidlar yo'q" compact />
            )}
          </CardContent>
        </Card>

        <div className="space-y-3 sm:space-y-4 xl:col-span-2">
          <Card className="p-4">
            <CardHeader>
              <CardTitle icon={<Bell className="h-5 w-5" />} subtitle="Kelajakdagi voqealar">Eslatmalar</CardTitle>
              <Link href="/ceo/reminders" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3.5 w-3.5" /></Link>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-[var(--text-muted)]">Eslatmalar yuklanmoqda...</p>
            </CardContent>
          </Card>

          <Card className="p-4">
            <CardHeader>
              <CardTitle icon={<ArrowRight className="h-5 w-5" />} subtitle="Asosiy bo'limlarga kirish">Tezkor havolalar</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {QUICK_LINKS.map((link) => {
                  const Icon = link.icon;
                  return (
                    <Link key={link.href + link.label} href={link.href} className="group flex flex-col items-center gap-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 transition-colors hover:border-[var(--border-hover)]">
                      <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors group-hover:border-[var(--border-active)] group-hover:text-[var(--accent-primary)]">
                        <Icon className="h-[16px] w-[16px]" />
                      </span>
                      <span className="text-[11px] font-medium text-center text-[var(--text-primary)]">{link.label}</span>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}