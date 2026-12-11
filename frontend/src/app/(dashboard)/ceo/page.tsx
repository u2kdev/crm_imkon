'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ceoApi, getFileUrl } from '@/lib/api';

import { useAuthStore } from '@/store';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  Users,
  TrendingUp,
  DollarSign,
  Target,
  Clock,
  RefreshCw,
  ArrowRight,
  CheckCircle2,
  Activity,
  BarChart3,
  UserCheck,
  Headphones,
  Phone,
  ClipboardList,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  Crown,
  Wifi,
  Briefcase,
  ListChecks,
  CheckSquare,
  Shield,
  UserCircle,
  ChevronDown,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';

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
  recentLeads: Array<{
    id: string;
    fullName: string;
    phone: string;
    status: string;
    createdAt: string;
  }>;
  ropLeads: Array<{
    id: string;
    fullName: string;
    phone: string;
    status: string;
    createdAt: string;
  }>;
  adminLeads: Array<{
    id: string;
    fullName: string;
    phone: string;
    status: string;
    createdAt: string;
  }>;
  employees: {
    total: number;
    byRole: Array<{ role: string; count: string }>;
  };
  leads: {
    total: number;
    newThisMonth: number;
    successful: number;
    byStatus: Array<{ status: string; count: string }>;
    successRate: string | number;
  };
  finance: {
    yearlyIncome: number;
    yearlyExpense: number;
    yearlyProfit: number;
    monthlyIncome: number;
    monthlyExpense: number;
    monthlyProfit: number;
  };
}

const statusConfig: Record<
  string,
  { label: string; color: string; dot: string }
> = {
  new: { label: 'Yangi', color: 'text-blue-400', dot: 'bg-blue-400' },
  assigned_to_operator: {
    label: 'Operatorga',
    color: 'text-cyan-400',
    dot: 'bg-cyan-400',
  },
  assigned_to_admin: {
    label: 'Adminga',
    color: 'text-sky-400',
    dot: 'bg-sky-400',
  },
  in_progress: {
    label: 'Jarayonda',
    color: 'text-indigo-400',
    dot: 'bg-indigo-400',
  },
  waiting_documents: {
    label: 'Hujjat kutilmoqda',
    color: 'text-amber-400',
    dot: 'bg-amber-400',
  },
  success_by_operator: {
    label: 'Operator tasdiqladi',
    color: 'text-teal-400',
    dot: 'bg-teal-400',
  },
  successfully: {
    label: 'Muvaffaqiyatli',
    color: 'text-green-400',
    dot: 'bg-green-400',
  },
  contract_given: {
    label: 'Shartnoma berilgan',
    color: 'text-emerald-400',
    dot: 'bg-emerald-400',
  },
  deposit_paid: {
    label: "To'lov qilingan",
    color: 'text-green-500',
    dot: 'bg-green-500',
  },
  submitted_migration: {
    label: 'Migratsiya topshirilgan',
    color: 'text-lime-400',
    dot: 'bg-lime-400',
  },
  permit_received: {
    label: 'Ruxsatnoma olingan',
    color: 'text-teal-500',
    dot: 'bg-teal-500',
  },
  visa_submitted: {
    label: 'Viza topshirilgan',
    color: 'text-cyan-500',
    dot: 'bg-cyan-500',
  },
  visa_ready: {
    label: 'Viza tayyor',
    color: 'text-sky-500',
    dot: 'bg-sky-500',
  },
  departed: {
    label: 'Jo\'natilgan',
    color: 'text-emerald-500',
    dot: 'bg-emerald-500',
  },
  reject_by_admin: {
    label: 'Admin rad etdi',
    color: 'text-rose-400',
    dot: 'bg-rose-400',
  },
  blocked: { label: 'Bloklangan', color: 'text-red-500', dot: 'bg-red-500' },
  reprocess: {
    label: 'Qayta ishlash',
    color: 'text-orange-400',
    dot: 'bg-orange-400',
  },
  no_answer: {
    label: "Javob yo'q",
    color: 'text-gray-400',
    dot: 'bg-gray-400',
  },
  cancelled: {
    label: 'Bekor qilingan',
    color: 'text-slate-400',
    dot: 'bg-slate-400',
  },
  assigned_to_rop: {
    label: 'ROPga',
    color: 'text-purple-400',
    dot: 'bg-purple-400',
  },
};

const PIE_COLORS = [
  '#3b82f6',
  '#8b5cf6',
  '#06b6d4',
  '#0ea5e9',
  '#6366f1',
  '#f59e0b',
  '#14b8a6',
  '#10b981',
  '#22c55e',
  '#ef4444',
  '#f43f5e',
  '#dc2626',
  '#f97316',
  '#6b7280',
];

const tooltipStyle = {
  borderRadius: '12px',
  border: '1px solid var(--border-primary)',
  background: 'var(--bg-card)',
  fontSize: '12px',
  color: 'var(--text-primary)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
  padding: '10px 14px',
};

const roleLabels: Record<string, string> = {
  ceo: 'CEO',
  rop: 'ROP',
  admin: 'Admin',
  operator: 'Operator',
};

function formatMoney(n: number): string {
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${abs.toLocaleString('uz-UZ')}`;
}

function DashboardSkeleton() {
  return (
    <div className="space-y-4 sm:space-y-5 animate-fade-in">
      <div
        className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4">
            <Skeleton className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl" />
            <div>
              <Skeleton className="h-5 sm:h-6 w-40 sm:w-48 mb-2" />
              <Skeleton className="h-3 w-52 sm:w-64" />
            </div>
          </div>
          <Skeleton className="h-9 sm:h-10 w-full sm:w-56 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-5"
            style={{ background: 'var(--bg-card)' }}
          >
            <Skeleton className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl mb-3 sm:mb-4" />
            <Skeleton className="h-7 sm:h-8 w-20 sm:w-24 mb-2" />
            <Skeleton className="h-3 w-28 sm:w-36" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
            style={{ background: 'var(--bg-card)' }}
          >
            <Skeleton className="h-4 sm:h-5 w-36 sm:w-44 mb-4 sm:mb-5" />
            <Skeleton className="h-44 sm:h-52 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function CeoDashboardPage() {
  const { user } = useAuthStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [employeesList, setEmployeesList] = useState<any[]>([]);
  const [financeBreakdown, setFinanceBreakdown] = useState<any>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedQuarter, setSelectedQuarter] = useState<number | null>(null);
  const [selectedYearly, setSelectedYearly] = useState(false);
  const [financeView, setFinanceView] = useState<'daromad' | 'xarajat' | null>(null);
  const [operatorPerf, setOperatorPerf] = useState<any>(null);
  const [perfPeriod, setPerfPeriod] = useState<string>('monthly');
  const [showTeamMembers, setShowTeamMembers] = useState(false);

  const fetchDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [dashRes, tasksRes, empRes, finRes, perfRes] = await Promise.all([
        ceoApi.getDashboard(),
        ceoApi.getTasks({ limit: 5 }).catch(() => ({ data: { data: [] } })),
        ceoApi.getEmployees({ limit: 5 }).catch(() => ({ data: { data: [] } })),
        ceoApi.getMonthlyBreakdown().catch(() => ({ data: null })),
        ceoApi.getOperatorPerformance('monthly').catch(() => ({ data: null })),
      ]);
      setData(dashRes.data);
      if (finRes.data) setFinanceBreakdown(finRes.data);
      if (perfRes.data) setOperatorPerf(perfRes.data);
      const taskItems = tasksRes?.data?.data || tasksRes?.data || [];
      setTasks(Array.isArray(taskItems) ? taskItems.slice(0, 5) : []);
      const empItems = empRes?.data?.data || empRes?.data || [];
      setEmployeesList(Array.isArray(empItems) ? empItems.slice(0, 5) : []);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Dashboard yuklashda xatolik:', err);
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
      console.error('Operator performance error:', err);
    }
  }, []);

  if (loading) return <DashboardSkeleton />;
  if (!data)
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <AlertTriangle className="w-10 h-10 text-amber-500" />
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {"Ma'lumotlar yuklanmadi"}
        </p>
        <button
          onClick={() => fetchDashboard()}
          className="px-4 py-2 text-sm rounded-lg bg-[var(--accent)] text-white"
        >
          Qayta urinish
        </button>
      </div>
    );

  const { stats, recentLeads, ropLeads, adminLeads, employees, leads, finance } = data;
  const successRate = parseFloat(String(stats.successRate)) || 0;
  const userName = user?.fullName?.split(' ')[0] || '';

  const pieData = (leads.byStatus || [])
    .map((s) => ({
      name: statusConfig[s.status]?.label || s.status,
      value: parseInt(s.count) || 0,
    }))
    .filter((d) => d.value > 0);

  const teamData = (employees.byRole || []).map((r) => ({
    name: roleLabels[r.role] || r.role,
    value: parseInt(r.count) || 0,
  }));

  const financeChartData = [
    {
      name: 'Daromad',
      oylik: finance.monthlyIncome,
      yillik: finance.yearlyIncome,
    },
    {
      name: 'Xarajat',
      oylik: finance.monthlyExpense,
      yillik: finance.yearlyExpense,
    },
    {
      name: 'Foyda',
      oylik: finance.monthlyProfit,
      yillik: finance.yearlyProfit,
    },
  ];

  const now = new Date();
  const greeting =
    now.getHours() < 12
      ? 'Xayrli tong'
      : now.getHours() < 18
        ? 'Xayrli kun'
        : 'Xayrli kech';

  return (
    <div className="space-y-3 sm:space-y-5 animate-fade-in">
      {/* Header Card */}
      <div
        className="rounded-2xl border border-[var(--border-primary)] overflow-hidden"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="relative p-4 sm:p-6 pb-4 sm:pb-5">
          <div className="absolute inset-0 bg-gradient-to-r from-amber-500/5 via-orange-500/5 to-rose-500/5" />
          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/25 flex-shrink-0">
                <Crown className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
              </div>
              <div className="min-w-0">
                <p
                  className="text-xs font-medium mb-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {greeting}
                  {userName ? `, ${userName}` : ''}
                </p>
                <h1
                  className="text-lg sm:text-xl font-bold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  CEO Boshqaruv Paneli
                </h1>
                <div className="flex items-center gap-2 mt-0.5">
                  <p
                    className="text-[10px] sm:text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Kompaniya faoliyatining real-vaqtdagi monitoringi
                  </p>
                  {lastUpdated && (
                    <span
                      className="hidden sm:flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full"
                      style={{
                        color: 'var(--text-dim)',
                        background: 'var(--bg-surface)',
                      }}
                    >
                      <Wifi className="w-2.5 h-2.5 text-emerald-500" />
                      {lastUpdated.toLocaleTimeString('uz-UZ', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 sm:gap-2.5">
              <button
                onClick={() => fetchDashboard(true)}
                disabled={refreshing}
                className="p-2 sm:p-2.5 rounded-xl border border-[var(--border-primary)] transition-all hover:bg-[var(--bg-hover)] hover:shadow-sm flex-shrink-0"
                style={{
                  background: 'var(--bg-surface)',
                  color: 'var(--text-muted)',
                }}
                title="Yangilash"
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
        {/* Lead Status Distribution */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-500/10 flex items-center justify-center">
                <Target className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-blue-500" />
              </div>
              <div>
                <h3
                  className="text-xs sm:text-sm font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Lidlar holati
                </h3>
                <p
                  className="text-[9px] sm:text-[10px] mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {"Status bo'yicha taqsimot"}
                </p>
              </div>
            </div>
            <Link
              href="/ceo/leads"
              className="text-[10px] sm:text-xs font-semibold flex items-center gap-1 hover:underline px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-all"
              style={{ color: 'var(--accent)' }}
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {pieData.length > 0 ? (
            <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
              <div className="w-36 h-36 sm:w-44 sm:h-44 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={32}
                      outerRadius={58}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:flex-1 grid grid-cols-2 sm:grid-cols-1 gap-1 sm:space-y-1 sm:overflow-y-auto sm:max-h-44 sm:pr-1">
                {pieData.map((d, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-[10px] sm:text-xs hover:bg-[var(--bg-hover)] px-2 py-1 rounded-lg transition-all"
                  >
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <div
                        className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full flex-shrink-0"
                        style={{
                          backgroundColor: PIE_COLORS[idx % PIE_COLORS.length],
                        }}
                      />
                      <span
                        className="truncate font-medium"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {d.name}
                      </span>
                    </div>
                    <span
                      className="font-bold tabular-nums ml-1"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {d.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div
              className="h-44 flex items-center justify-center text-xs sm:text-sm"
              style={{ color: 'var(--text-muted)' }}
            >
              {"Ma'lumot yo'q"}
            </div>
          )}
        </div>

        {/* Finance Overview */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-4 sm:mb-5">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                <DollarSign className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-emerald-500" />
              </div>
              <div>
                <h3
                  className="text-xs sm:text-sm font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {"Moliyaviy ko'rsatkichlar"}
                </h3>
                <p
                  className="text-[9px] sm:text-[10px] mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Oylik va yillik taqqoslash
                </p>
              </div>
            </div>
            <Link
              href="/ceo/finance"
              className="text-[10px] sm:text-xs font-semibold flex items-center gap-1 hover:underline px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-all"
              style={{ color: 'var(--accent)' }}
            >
              Batafsil <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="h-44 sm:h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financeChartData} barGap={6}>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="var(--border-primary)"
                  vertical={false}
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 9, fill: 'var(--text-muted)' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatMoney(v)}
                  width={50}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(v: number) => formatMoney(v)}
                />
                <Bar
                  dataKey="oylik"
                  name="Oylik"
                  fill="#10b981"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="yillik"
                  name="Yillik"
                  fill="#3b82f6"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={36}
                />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 10, paddingTop: 8 }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Moliya, Vazifalar, Jamoa Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
        {/* Moliya */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                <DollarSign className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-emerald-500" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>Moliya</h3>
                <p className="text-[9px] sm:text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>Oylik, choraklik, yillik</p>
              </div>
            </div>
            <Link href="/ceo/finance" className="text-[10px] sm:text-xs font-semibold flex items-center gap-1 hover:underline px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-all" style={{ color: 'var(--accent)' }}>
              Batafsil <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {financeBreakdown ? (
            <div className="space-y-1.5">
              {/* Months */}
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-1">
                {['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'].map((name, i) => {
                  const m = financeBreakdown.months?.[i];
                  const isActive = selectedMonth === i + 1 && !selectedQuarter && !selectedYearly;
                  return (
                    <button
                      key={i}
                      onClick={() => { setSelectedMonth(i + 1); setSelectedQuarter(null); setSelectedYearly(false); setFinanceView(null); }}
                      className={`px-1.5 py-1.5 rounded-lg text-[9px] sm:text-[10px] font-semibold transition-all text-center ${
                        isActive ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/30' : 'hover:bg-[var(--bg-hover)]'
                      }`}
                      style={!isActive ? { color: 'var(--text-secondary)', background: 'var(--bg-surface)' } : {}}
                    >
                      {name}
                      {m && m.income + m.expense > 0 && (
                        <div className={`text-[8px] mt-0.5 font-bold ${m.profit >= 0 ? 'text-emerald-500' : 'text-red-400'}`}>
                          {formatMoney(m.profit)}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Quarters + Yearly */}
              <div className="grid grid-cols-5 gap-1">
                {[1, 2, 3, 4].map((q) => {
                  const qd = financeBreakdown.quarters?.[q - 1];
                  const isActive = selectedQuarter === q && !selectedYearly;
                  return (
                    <button
                      key={q}
                      onClick={() => { setSelectedQuarter(q); setSelectedMonth(null); setSelectedYearly(false); setFinanceView(null); }}
                      className={`px-1.5 py-1.5 rounded-lg text-[9px] sm:text-[10px] font-semibold transition-all text-center ${
                        isActive ? 'bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/30' : 'hover:bg-[var(--bg-hover)]'
                      }`}
                      style={!isActive ? { color: 'var(--text-secondary)', background: 'var(--bg-surface)' } : {}}
                    >
                      {q}-chorak
                      {qd && qd.income + qd.expense > 0 && (
                        <div className={`text-[8px] mt-0.5 font-bold ${qd.profit >= 0 ? 'text-emerald-500' : 'text-red-400'}`}>
                          {formatMoney(qd.profit)}
                        </div>
                      )}
                    </button>
                  );
                })}
                <button
                  onClick={() => { setSelectedYearly(true); setSelectedMonth(null); setSelectedQuarter(null); setFinanceView(null); }}
                  className={`px-1.5 py-1.5 rounded-lg text-[9px] sm:text-[10px] font-semibold transition-all text-center ${
                    selectedYearly ? 'bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30' : 'hover:bg-[var(--bg-hover)]'
                  }`}
                  style={!selectedYearly ? { color: 'var(--text-secondary)', background: 'var(--bg-surface)' } : {}}
                >
                  Yillik
                  {financeBreakdown.yearly && (
                    <div className={`text-[8px] mt-0.5 font-bold ${financeBreakdown.yearly.profit >= 0 ? 'text-emerald-500' : 'text-red-400'}`}>
                      {formatMoney(financeBreakdown.yearly.profit)}
                    </div>
                  )}
                </button>
              </div>

              {/* Selected period detail */}
              {(() => {
                let periodData: { income: number; expense: number; profit: number } | null = null;
                let periodLabel = '';
                if (selectedMonth && financeBreakdown.months) {
                  periodData = financeBreakdown.months[selectedMonth - 1];
                  periodLabel = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'][selectedMonth - 1];
                } else if (selectedQuarter && financeBreakdown.quarters) {
                  periodData = financeBreakdown.quarters[selectedQuarter - 1];
                  periodLabel = `${selectedQuarter}-chorak`;
                } else if (selectedYearly && financeBreakdown.yearly) {
                  periodData = financeBreakdown.yearly;
                  periodLabel = `${financeBreakdown.year} yil`;
                }
                if (!periodData) return null;
                return (
                  <div className="mt-2 rounded-xl p-3" style={{ background: 'var(--bg-surface)' }}>
                    <p className="text-[10px] sm:text-xs font-bold mb-2" style={{ color: 'var(--text-primary)' }}>{periodLabel}</p>
                    <div className="space-y-1.5">
                      <button
                        onClick={() => setFinanceView(financeView === 'daromad' ? null : 'daromad')}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-emerald-500/5 transition-all"
                      >
                        <div className="flex items-center gap-2">
                          <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
                          <span className="text-[10px] sm:text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Daromad</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-bold text-emerald-500">{formatMoney(periodData.income)}</span>
                          <ChevronRight className={`w-3 h-3 text-[var(--text-dim)] transition-transform ${financeView === 'daromad' ? 'rotate-90' : ''}`} />
                        </div>
                      </button>
                      <button
                        onClick={() => setFinanceView(financeView === 'xarajat' ? null : 'xarajat')}
                        className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-red-500/5 transition-all"
                      >
                        <div className="flex items-center gap-2">
                          <ArrowDownRight className="w-3.5 h-3.5 text-red-400" />
                          <span className="text-[10px] sm:text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Xarajat</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-sm font-bold text-red-400">{formatMoney(periodData.expense)}</span>
                          <ChevronRight className={`w-3 h-3 text-[var(--text-dim)] transition-transform ${financeView === 'xarajat' ? 'rotate-90' : ''}`} />
                        </div>
                      </button>
                      <div className="flex items-center justify-between px-2.5 py-2 rounded-lg" style={{ background: 'var(--bg-card)' }}>
                        <div className="flex items-center gap-2">
                          <TrendingUp className={`w-3.5 h-3.5 ${periodData.profit >= 0 ? 'text-emerald-500' : 'text-red-500'}`} />
                          <span className="text-[10px] sm:text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Foyda</span>
                        </div>
                        <span className={`text-xs sm:text-sm font-bold ${periodData.profit >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>{formatMoney(periodData.profit)}</span>
                      </div>
                      {financeView && (
                        <div className="mt-1 text-center">
                          <Link
                            href={`/ceo/finance`}
                            className="text-[10px] sm:text-xs font-semibold hover:underline px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                            style={{ color: 'var(--accent)' }}
                          >
                            {financeView === 'daromad' ? 'Daromadlar' : 'Xarajatlar'} ro&#39;yxati <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="space-y-3">
              {[
                { label: 'Oylik daromad', value: finance.monthlyIncome, color: 'text-emerald-500', icon: ArrowUpRight },
                { label: 'Oylik xarajat', value: finance.monthlyExpense, color: 'text-red-400', icon: ArrowDownRight },
                { label: 'Oylik foyda', value: finance.monthlyProfit, color: finance.monthlyProfit >= 0 ? 'text-emerald-500' : 'text-red-500', icon: TrendingUp },
                { label: 'Yillik daromad', value: finance.yearlyIncome, color: 'text-blue-400', icon: ArrowUpRight },
                { label: 'Yillik foyda', value: finance.yearlyProfit, color: finance.yearlyProfit >= 0 ? 'text-emerald-500' : 'text-red-500', icon: TrendingUp },
              ].map((item, i) => (
                <div key={i} className="flex items-center justify-between px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl hover:bg-[var(--bg-hover)] transition-all" style={{ background: 'var(--bg-surface)' }}>
                  <div className="flex items-center gap-2">
                    <item.icon className={`w-3.5 h-3.5 ${item.color}`} />
                    <span className="text-[10px] sm:text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{item.label}</span>
                  </div>
                  <span className={`text-xs sm:text-sm font-bold tabular-nums ${item.color}`}>{formatMoney(item.value)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Vazifalar */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500/10 flex items-center justify-center">
                <ListChecks className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-amber-500" />
              </div>
              <div>
                <h3
                  className="text-xs sm:text-sm font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Vazifalar
                </h3>
                <p
                  className="text-[9px] sm:text-[10px] mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Oxirgi tayinlangan
                </p>
              </div>
            </div>
            <Link
              href="/ceo/tasks"
              className="text-[10px] sm:text-xs font-semibold flex items-center gap-1 hover:underline px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-all"
              style={{ color: 'var(--accent)' }}
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-1">
            {tasks.length > 0 ? (
              tasks.map((task: any) => {
                const priority = task.priority || task.category?.replace('task_priority_', '') || 'medium';
                const taskStatus = task.metadata?.taskStatus || task.status || 'pending';
                const priorityColors: Record<string, string> = {
                  high: 'bg-red-500',
                  medium: 'bg-amber-500',
                  low: 'bg-blue-400',
                };
                const statusLabels: Record<string, { label: string; color: string }> = {
                  pending: { label: 'Kutilmoqda', color: 'text-amber-400' },
                  in_progress: { label: 'Jarayonda', color: 'text-blue-400' },
                  completed: { label: 'Bajarildi', color: 'text-emerald-400' },
                  done: { label: 'Bajarildi', color: 'text-emerald-400' },
                };
                const sl = statusLabels[taskStatus] || statusLabels.pending;
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-2.5 sm:gap-3 p-2 sm:p-2.5 rounded-xl transition-all hover:bg-[var(--bg-hover)]"
                  >
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div className={`w-2 h-2 rounded-full ${priorityColors[priority] || 'bg-amber-500'}`} />
                      <CheckSquare className="w-4 h-4 text-amber-400 flex-shrink-0" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-[11px] sm:text-xs font-semibold truncate"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {task.title || task.message || 'Vazifa'}
                      </p>
                      <p
                        className="text-[9px] sm:text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {task.user ? `${task.user.firstName || ''} ${task.user.lastName || ''}`.trim() : ''}
                      </p>
                    </div>
                    <span className={`text-[9px] sm:text-[10px] font-semibold ${sl.color} flex-shrink-0`}>
                      {sl.label}
                    </span>
                  </div>
                );
              })
            ) : (
              <div
                className="text-center py-8 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <ListChecks className="w-8 h-8 mx-auto mb-2 opacity-30" />
                {"Vazifalar yo'q"}
              </div>
            )}
          </div>
        </div>

        {/* Jamoa tarkibi + Xodimlar (combined) */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-violet-500/10 flex items-center justify-center">
                <Users className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-violet-500" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Jamoa tarkibi
                </h3>
                <p className="text-[9px] sm:text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Jami: {employees.total} ta xodim
                </p>
              </div>
            </div>
            <Link
              href="/ceo/employees"
              className="text-[10px] sm:text-xs font-semibold flex items-center gap-1 hover:underline px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-all"
              style={{ color: 'var(--accent)' }}
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {/* Pie Chart + Role Stats */}
          {teamData.length > 0 ? (
            <div className="flex items-center gap-4 mb-3">
              <div className="w-24 h-24 sm:w-28 sm:h-28 flex-shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={teamData} cx="50%" cy="50%" innerRadius={20} outerRadius={40} paddingAngle={4} dataKey="value" stroke="none">
                      {teamData.map((_, idx) => (
                        <Cell key={idx} fill={['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b'][idx % 4]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex-1 space-y-1.5">
                {teamData.map((r, i) => {
                  const colors = ['#8b5cf6', '#3b82f6', '#10b981', '#f59e0b'];
                  const pct = employees.total > 0 ? ((r.value / employees.total) * 100).toFixed(0) : 0;
                  return (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors[i % 4] }} />
                        <span className="text-[10px] sm:text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{r.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] sm:text-xs font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>{r.value}</span>
                        <span className="text-[8px] sm:text-[9px] font-semibold px-1 py-0.5 rounded" style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}>{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Toggle button */}
          <button
            onClick={() => setShowTeamMembers(!showTeamMembers)}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-[10px] sm:text-xs font-semibold transition-all hover:bg-[var(--bg-surface)]"
            style={{ color: 'var(--text-muted)', background: showTeamMembers ? 'var(--bg-surface)' : 'transparent' }}
          >
            <Headphones className="w-3 h-3" />
            {showTeamMembers ? 'Yopish' : "Xodimlar ro'yxati"}
            <ChevronDown className={`w-3 h-3 transition-transform ${showTeamMembers ? 'rotate-180' : ''}`} />
          </button>

          {/* Employee list (expanded) */}
          {showTeamMembers && (
            <div className="mt-2 space-y-0.5 max-h-64 overflow-y-auto custom-scrollbar">
              {employeesList.length > 0 ? (
                employeesList.map((emp: any) => {
                  const avatarUrl = emp.avatar ? getFileUrl(emp.avatar) : null;
                  const roleIcon: Record<string, { icon: any; gradient: string }> = {
                    operator: { icon: Headphones, gradient: 'from-amber-500 to-orange-600' },
                    admin: { icon: Shield, gradient: 'from-emerald-500 to-green-600' },
                    rop: { icon: Crown, gradient: 'from-blue-500 to-sky-600' },
                    ceo: { icon: Crown, gradient: 'from-red-500 to-rose-600' },
                  };
                  const ri = roleIcon[emp.role] || { icon: Users, gradient: 'from-violet-500 to-purple-600' };
                  const RoleIcon = ri.icon;
                  return (
                    <Link key={emp.id} href={`/ceo/employees/${emp.id}`}>
                      <div className="flex items-center gap-2.5 p-2 rounded-xl transition-all hover:bg-[var(--bg-hover)] cursor-pointer group/emp">
                        {avatarUrl ? (
                          <img src={avatarUrl} alt={`${emp.firstName} ${emp.lastName}`} className="w-8 h-8 rounded-full object-cover flex-shrink-0 border-2 border-[var(--border-primary)] shadow-sm"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden'); }}
                          />
                        ) : null}
                        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white bg-gradient-to-br ${ri.gradient} shadow-sm flex-shrink-0 ${avatarUrl ? 'hidden' : ''}`}>
                          <RoleIcon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] sm:text-xs font-semibold truncate group-hover/emp:text-violet-400 transition-colors" style={{ color: 'var(--text-primary)' }}>{emp.firstName} {emp.lastName}</p>
                          <p className="text-[9px] sm:text-[10px]" style={{ color: 'var(--text-muted)' }}>{roleLabels[emp.role] || emp.role}</p>
                        </div>
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${emp.isActive !== false ? 'bg-emerald-500' : 'bg-gray-400'}`} title={emp.isActive !== false ? 'Faol' : 'Nofaol'} />
                      </div>
                    </Link>
                  );
                })
              ) : (
                <div className="text-center py-4 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <Users className="w-6 h-6 mx-auto mb-1 opacity-30" />
                  {"Xodimlar yo'q"}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Operator Performance + ROP Leads + Admin Leads */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {/* Operator Performance */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6 relative"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-500/10 flex items-center justify-center">
                <Headphones className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-blue-500" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Operatorlar natijasi
                </h3>
                <p className="text-[9px] sm:text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Qo&apos;ng&apos;iroqlar va adminga o&apos;tkazishlar
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {[
                { key: 'weekly', label: 'Hafta' },
                { key: 'monthly', label: 'Oy' },
                { key: 'quarterly', label: 'Chorak' },
                { key: 'yearly', label: 'Yil' },
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => fetchPerfByPeriod(p.key)}
                  className={`px-2 py-1 text-[9px] sm:text-[10px] font-semibold rounded-lg transition-all ${
                    perfPeriod === p.key
                      ? 'bg-blue-500 text-white'
                      : 'hover:bg-[var(--bg-surface)]'
                  }`}
                  style={perfPeriod !== p.key ? { color: 'var(--text-muted)' } : {}}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {operatorPerf?.operators && operatorPerf.operators.length > 0 ? (
            <div className="space-y-0">
              {/* Table header */}
              <div
                className="grid grid-cols-12 gap-1 px-2 py-1.5 rounded-lg text-[9px] sm:text-[10px] font-semibold mb-1"
                style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}
              >
                <div className="col-span-1">#</div>
                <div className="col-span-4">Operator</div>
                <div className="col-span-2 text-center">Javob</div>
                <div className="col-span-2 text-center">O&apos;tkazilgan</div>
                <div className="col-span-2 text-center">Muvaffaqiyat</div>
                <div className="col-span-1 text-center">Jami</div>
              </div>
              {/* Table rows */}
              <div className="max-h-60 overflow-y-auto space-y-0.5 custom-scrollbar">
                {operatorPerf.operators.map((op: any, idx: number) => (
                  <div
                    key={op.id}
                    className="grid grid-cols-12 gap-1 px-2 py-2 rounded-lg items-center text-[10px] sm:text-xs transition-colors hover:bg-[var(--bg-surface)]"
                    style={{ borderBottom: '1px solid var(--border-primary)' }}
                  >
                    <div className="col-span-1 font-bold" style={{ color: idx < 3 ? '#f59e0b' : 'var(--text-muted)' }}>
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                    </div>
                    <div className="col-span-4 font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {op.name}
                    </div>
                    <div className="col-span-2 text-center">
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-green-500/10 text-green-500 font-bold text-[10px]">
                        <Phone className="w-2.5 h-2.5" />
                        {op.answeredCalls}
                      </span>
                    </div>
                    <div className="col-span-2 text-center">
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-blue-500/10 text-blue-500 font-bold text-[10px]">
                        <ArrowRight className="w-2.5 h-2.5" />
                        {op.transferredToAdmin}
                      </span>
                    </div>
                    <div className="col-span-2 text-center">
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 font-bold text-[10px]">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        {op.successfulLeads}
                      </span>
                    </div>
                    <div className="col-span-1 text-center font-bold text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {op.totalCalls}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-xs" style={{ color: 'var(--text-muted)' }}>
              <Headphones className="w-8 h-8 mx-auto mb-2 opacity-30" />
              {"Ma'lumotlar yuklanmoqda..."}
            </div>
          )}
        </div>

        {/* ROP Leads */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-orange-500/10 flex items-center justify-center">
                <Clock className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-orange-500" />
              </div>
              <div>
                <h3
                  className="text-xs sm:text-sm font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  ROPdagi lidlar
                </h3>
                <p
                  className="text-[9px] sm:text-[10px] mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  ROP bosqichidagi lidlar ({(ropLeads || []).length})
                </p>
              </div>
            </div>
            <Link
              href="/ceo/leads"
              className="text-[10px] sm:text-xs font-semibold flex items-center gap-1 hover:underline px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-all"
              style={{ color: 'var(--accent)' }}
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-1">
            {(ropLeads || []).slice(0, 6).map((lead) => {
              const sc = statusConfig[lead.status] || statusConfig.new;
              return (
                <Link key={lead.id} href={`/ceo/leads/${lead.id}`}>
                  <div className="flex items-center gap-2.5 sm:gap-3 p-2 sm:p-2.5 rounded-xl transition-all hover:bg-[var(--bg-hover)] cursor-pointer group/lead">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-white bg-gradient-to-br from-orange-500 to-amber-600 shadow-sm flex-shrink-0">
                      <UserCircle className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-[11px] sm:text-xs font-semibold truncate group-hover/lead:text-orange-400 transition-colors"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {lead.fullName}
                      </p>
                      <p
                        className="text-[9px] sm:text-[10px] font-mono"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {lead.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <div className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                      <span
                        className={`text-[9px] sm:text-[10px] font-semibold ${sc.color} hidden sm:inline`}
                      >
                        {sc.label}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
            {(!ropLeads || ropLeads.length === 0) && (
              <div
                className="text-center py-8 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <Target className="w-8 h-8 mx-auto mb-2 opacity-30" />
                {"ROPda lidlar yo'q"}
              </div>
            )}
          </div>
        </div>

        {/* Admin Leads */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-indigo-500/10 flex items-center justify-center">
                <Clock className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-indigo-500" />
              </div>
              <div>
                <h3
                  className="text-xs sm:text-sm font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Admindagi lidlar
                </h3>
                <p
                  className="text-[9px] sm:text-[10px] mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Admin bosqichidagi lidlar ({(adminLeads || []).length})
                </p>
              </div>
            </div>
            <Link
              href="/ceo/leads"
              className="text-[10px] sm:text-xs font-semibold flex items-center gap-1 hover:underline px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg hover:bg-[var(--bg-hover)] transition-all"
              style={{ color: 'var(--accent)' }}
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="space-y-1">
            {(adminLeads || []).slice(0, 6).map((lead) => {
              const sc = statusConfig[lead.status] || statusConfig.new;
              return (
                <Link key={lead.id} href={`/ceo/leads/${lead.id}`}>
                  <div className="flex items-center gap-2.5 sm:gap-3 p-2 sm:p-2.5 rounded-xl transition-all hover:bg-[var(--bg-hover)] cursor-pointer group/lead">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-white bg-gradient-to-br from-blue-500 to-indigo-600 shadow-sm flex-shrink-0">
                      <UserCircle className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className="text-[11px] sm:text-xs font-semibold truncate group-hover/lead:text-blue-400 transition-colors"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {lead.fullName}
                      </p>
                      <p
                        className="text-[9px] sm:text-[10px] font-mono"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {lead.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <div className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                      <span
                        className={`text-[9px] sm:text-[10px] font-semibold ${sc.color} hidden sm:inline`}
                      >
                        {sc.label}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
            {(!adminLeads || adminLeads.length === 0) && (
              <div
                className="text-center py-8 text-xs"
                style={{ color: 'var(--text-muted)' }}
              >
                <Target className="w-8 h-8 mx-auto mb-2 opacity-30" />
                {"Adminda lidlar yo'q"}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile last updated */}
      {lastUpdated && (
        <div
          className="sm:hidden flex items-center justify-center gap-1.5 text-[10px] py-2"
          style={{ color: 'var(--text-dim)' }}
        >
          <Wifi className="w-2.5 h-2.5 text-emerald-500" />
          <span>
            Oxirgi yangilanish:{' '}
            {lastUpdated.toLocaleTimeString('uz-UZ', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
      )}
    </div>
  );
}
