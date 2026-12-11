'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { adminApi } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  Users,
  FileText,
  Globe,
  Briefcase,
  Clock,
  RefreshCw,
  TrendingUp,
  AlertTriangle,
  Calendar,
  ArrowRight,
  CheckCircle2,
  XOctagon,
  Bell,
  ShieldCheck,
  UserCheck,
  BarChart3,
  ExternalLink,
} from 'lucide-react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';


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
    operator?: string;
    paymentReceived?: boolean;
    paymentAmount?: number;
    assignedAt: string;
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


const statusConfig: Record<
  string,
  { label: string; color: string; dot: string }
> = {
  assigned_to_admin: {
    label: 'Yangi',
    color: 'text-blue-400',
    dot: 'bg-blue-400',
  },
  in_progress: {
    label: 'Jarayonda',
    color: 'text-indigo-400',
    dot: 'bg-indigo-400',
  },
  contract_given: {
    label: 'Shartnoma berildi',
    color: 'text-violet-400',
    dot: 'bg-violet-400',
  },
  deposit_paid: {
    label: "To'lov qilindi",
    color: 'text-teal-400',
    dot: 'bg-teal-400',
  },
  submitted_migration: {
    label: 'Migratsiya topshirildi',
    color: 'text-cyan-400',
    dot: 'bg-cyan-400',
  },
  permit_received: {
    label: 'Razreshenie olindi',
    color: 'text-lime-400',
    dot: 'bg-lime-400',
  },
  visa_submitted: {
    label: 'Viza topshirildi',
    color: 'text-orange-400',
    dot: 'bg-orange-400',
  },
  visa_ready: {
    label: 'Viza tayyor',
    color: 'text-pink-400',
    dot: 'bg-pink-400',
  },
  departed: {
    label: 'Jo\'natildi',
    color: 'text-emerald-400',
    dot: 'bg-emerald-400',
  },
  visa_rejected: {
    label: 'Viza rad etildi',
    color: 'text-rose-400',
    dot: 'bg-rose-400',
  },
  problematic: {
    label: 'Muammoli',
    color: 'text-amber-400',
    dot: 'bg-amber-400',
  },
  waiting_documents: {
    label: 'Hujjatlar',
    color: 'text-amber-400',
    dot: 'bg-amber-400',
  },
  successfully: {
    label: 'Yakunlangan',
    color: 'text-emerald-400',
    dot: 'bg-emerald-400',
  },
  reject_by_admin: {
    label: 'Rad etilgan',
    color: 'text-rose-400',
    dot: 'bg-rose-400',
  },
  success_by_operator: {
    label: 'Operator ✓',
    color: 'text-sky-400',
    dot: 'bg-sky-400',
  },
};

const PIE_COLORS = [
  '#3b82f6', // Yangi - blue
  '#6366f1', // Jarayonda - indigo
  '#8b5cf6', // Shartnoma berildi - violet
  '#14b8a6', // To'lov qilindi - teal
  '#06b6d4', // Migratsiya topshirildi - cyan
  '#84cc16', // Razreshenie olindi - lime
  '#f97316', // Viza topshirildi - orange
  '#ec4899', // Viza tayyor - pink
  '#10b981', // Jo'natildi - emerald
  '#ef4444', // Viza rad etildi - red
  '#f59e0b', // Muammoli - amber
];


function DashboardPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[130px] rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Skeleton className="lg:col-span-3 h-[340px] rounded-2xl" />
        <Skeleton className="lg:col-span-2 h-[340px] rounded-2xl" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Skeleton className="h-[320px] rounded-2xl" />
        <Skeleton className="lg:col-span-2 h-[320px] rounded-2xl" />
      </div>
    </div>
  );
}


const tooltipStyle = {
  borderRadius: '12px',
  border: '1px solid var(--border-primary)',
  background: 'var(--bg-card)',
  fontSize: '12px',
  color: 'var(--text-primary)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
  padding: '10px 14px',
};


type Period = 'today' | 'yesterday' | 'week' | 'month';

export default function AdminDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<DashboardData | null>(null);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(
    null,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [period, setPeriod] = useState<Period>('week');
  const toast = useToast();

  const fetchDashboard = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setIsRefreshing(true);
      try {
        const [dashRes, analyticsRes] = await Promise.all([
          adminApi.getDashboard({ period }),
          adminApi.getAnalytics(),
        ]);
        setData(dashRes.data);
        setAnalyticsData(analyticsRes.data);
      } catch {
        toast.error(
          'Dashboard xatolik',
          "Ma'lumotlarni yuklashda xatolik yuz berdi",
        );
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
      stats.assignedLeads +
      stats.inProgressLeads +
      stats.contractGiven +
      stats.depositPaid +
      stats.submittedMigration +
      stats.permitReceived +
      stats.visaSubmitted +
      stats.visaReady +
      stats.departedCount +
      stats.visaRejected +
      stats.problematicCount
    );
  }, [stats]);

  const conversionRate = useMemo(() => {
    if (!totalLeads || !stats) return 0;
    return Number(((stats.successCount / totalLeads) * 100).toFixed(1));
  }, [totalLeads, stats]);

  const pieData = useMemo(() => {
    if (!stats) return [];
    return [
      { name: 'Yangi', value: stats.assignedLeads, color: '#3b82f6' },
      { name: 'Jarayonda', value: stats.inProgressLeads, color: '#6366f1' },
      { name: 'Shartnoma berildi', value: stats.contractGiven, color: '#8b5cf6' },
      { name: "To'lov qilindi", value: stats.depositPaid, color: '#14b8a6' },
      { name: 'Migratsiya topshirildi', value: stats.submittedMigration, color: '#06b6d4' },
      { name: 'Razreshenie olindi', value: stats.permitReceived, color: '#84cc16' },
      { name: 'Viza topshirildi', value: stats.visaSubmitted, color: '#f97316' },
      { name: 'Viza tayyor', value: stats.visaReady, color: '#ec4899' },
      { name: "Jo'natildi", value: stats.departedCount, color: '#10b981' },
      { name: 'Viza rad etildi', value: stats.visaRejected, color: '#ef4444' },
      { name: 'Muammoli', value: stats.problematicCount, color: '#f59e0b' },
    ].filter((d) => d.value > 0);
  }, [stats]);

  const areaData = useMemo(() => {
    if (!analyticsData?.dailyStats) return [];
    return analyticsData.dailyStats;
  }, [analyticsData]);

  if (isLoading) {
    return (
      <div className="space-y-6 p-1">
        <Breadcrumb
          items={[{ label: 'Admin', href: '/admin' }, { label: 'Dashboard' }]}
        />
        <DashboardPageSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Breadcrumb
        items={[{ label: 'Admin', href: '/admin' }, { label: 'Dashboard' }]}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-blue-500/[0.04] to-sky-500/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-sky-500/[0.03] to-blue-500/[0.01]" />

        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center shadow-lg shadow-blue-500/20 ring-2 ring-blue-500/10">
                <BarChart3 className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Dashboard
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Umumiy ko&apos;rsatkichlar va tahlil
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-0.5 rounded-xl p-0.5 bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                {[
                  { key: 'today' as Period, label: 'Bugun' },
                  { key: 'week' as Period, label: 'Hafta' },
                  { key: 'month' as Period, label: 'Oy' },
                ].map((p) => (
                  <button
                    key={p.key}
                    onClick={() => setPeriod(p.key)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                      period === p.key
                        ? 'bg-[var(--accent)] text-white shadow-sm'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => fetchDashboard(true)}
                className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                aria-label="Yangilash"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 transition-all hover:border-blue-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2.5 py-1 rounded-lg">
              Konversiya: {conversionRate}%
            </span>
          </div>
          <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            {totalLeads}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 font-medium">
            Jami lidlar
          </p>
          <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-blue-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 transition-all hover:border-emerald-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-xs font-medium text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
              +{stats?.todayUserPanels || 0} bugun
            </span>
          </div>
          <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.successCount || 0}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 font-medium">
            Yakunlangan
          </p>
          <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-emerald-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 transition-all hover:border-indigo-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-indigo-400" />
            </div>
            <span className="text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2.5 py-1 rounded-lg">
              {stats?.waitingDocuments || 0} hujjat
            </span>
          </div>
          <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.inProgressLeads || 0}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 font-medium">
            Jarayonda
          </p>
          <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-indigo-500/[0.04]" />
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 transition-all hover:border-rose-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 flex items-center justify-center">
              <XOctagon className="w-5 h-5 text-rose-400" />
            </div>
            <span className="text-xs font-medium text-[var(--text-dim)] bg-[var(--bg-surface)] px-2.5 py-1 rounded-lg">
              {stats?.assignedLeads || 0} yangi
            </span>
          </div>
          <p className="text-3xl font-bold text-[var(--text-primary)] tracking-tight">
            {stats?.rejectCount || 0}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 font-medium">
            Rad etilgan
          </p>
          <div className="absolute -right-3 -bottom-3 w-20 h-20 rounded-full bg-rose-500/[0.04]" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-3 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-500/10 flex items-center justify-center">
                <BarChart3 className="h-4 w-4 text-blue-400" />
              </div>
              <div>
                <h2 className="font-semibold text-sm text-[var(--text-primary)]">
                  Status taqsimoti
                </h2>
                <p className="text-xs text-[var(--text-dim)]">
                  Lidlar status bo&apos;yicha
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-8">
            <div className="flex-shrink-0 w-[200px] h-[200px]">
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={90}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieData.map((entry, i) => (
                        <Cell key={`cell-${i}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number) => [`${value} ta`, '']}
                      contentStyle={tooltipStyle}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-full">
                  <div className="text-center">
                    <AlertTriangle className="w-6 h-6 text-[var(--text-dim)] mx-auto mb-2" />
                    <p className="text-xs text-[var(--text-dim)]">
                      Ma&apos;lumot yetarli emas
                    </p>
                  </div>
                </div>
              )}
            </div>
            <div className="flex-1 space-y-1.5 max-h-[200px] overflow-y-auto pr-1">
              {[
                {
                  name: 'Yangi',
                  value: stats?.assignedLeads || 0,
                  color: '#3b82f6',
                },
                {
                  name: 'Jarayonda',
                  value: stats?.inProgressLeads || 0,
                  color: '#6366f1',
                },
                {
                  name: 'Shartnoma berildi',
                  value: stats?.contractGiven || 0,
                  color: '#8b5cf6',
                },
                {
                  name: "To'lov qilindi",
                  value: stats?.depositPaid || 0,
                  color: '#14b8a6',
                },
                {
                  name: 'Migratsiya topshirildi',
                  value: stats?.submittedMigration || 0,
                  color: '#06b6d4',
                },
                {
                  name: 'Razreshenie olindi',
                  value: stats?.permitReceived || 0,
                  color: '#84cc16',
                },
                {
                  name: 'Viza topshirildi',
                  value: stats?.visaSubmitted || 0,
                  color: '#f97316',
                },
                {
                  name: 'Viza tayyor',
                  value: stats?.visaReady || 0,
                  color: '#ec4899',
                },
                {
                  name: "Jo'natildi",
                  value: stats?.departedCount || 0,
                  color: '#10b981',
                },
                {
                  name: 'Viza rad etildi',
                  value: stats?.visaRejected || 0,
                  color: '#ef4444',
                },
                {
                  name: 'Muammoli',
                  value: stats?.problematicCount || 0,
                  color: '#f59e0b',
                },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between py-0.5"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-xs text-[var(--text-secondary)]">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {item.value}
                    </span>
                    <span className="text-[10px] text-[var(--text-dim)]">
                      {totalLeads > 0
                        ? Math.round((item.value / totalLeads) * 100)
                        : 0}%
                    </span>
                  </div>
                </div>
              ))}

              <div className="pt-3 mt-3 border-t border-[var(--border-primary)]">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Jami
                  </span>
                  <span className="text-sm font-bold text-[var(--text-primary)]">
                    {totalLeads}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-semibold text-sm text-[var(--text-primary)]">
                Haftalik trend
              </h2>
              <p className="text-xs text-[var(--text-dim)]">Kunlik dinamika</p>
            </div>
          </div>

          {areaData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={areaData}>
                <defs>
                  <linearGradient id="gradLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradSuccess" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(78,124,255,0.06)"
                />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: '#5f7ea0' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#5f7ea0' }}
                  axisLine={false}
                  tickLine={false}
                  width={30}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="leads"
                  stroke="#3b82f6"
                  fill="url(#gradLeads)"
                  strokeWidth={2}
                  name="Lidlar"
                />
                <Area
                  type="monotone"
                  dataKey="success"
                  stroke="#10b981"
                  fill="url(#gradSuccess)"
                  strokeWidth={2}
                  name="Muvaffaqiyat"
                />
                <Legend
                  wrapperStyle={{
                    fontSize: '11px',
                    color: '#8ba3c7',
                    paddingTop: '8px',
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex flex-col items-center justify-center h-[220px]">
              <TrendingUp className="w-8 h-8 text-[var(--text-dim)] mb-2" />
              <p className="text-sm text-[var(--text-dim)]">
                Trend ma&apos;lumotlari yo&apos;q
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-[var(--border-primary)]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center">
                <Bell className="h-4 w-4 text-orange-400" />
              </div>
              <h2 className="font-semibold text-sm text-[var(--text-primary)]">
                Eslatmalar
              </h2>
            </div>
            <Link
              href="/admin/reminders"
              className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Barchasi
            </Link>
          </div>
          <div className="divide-y divide-[var(--border-primary)]">
            {data?.upcomingReminders && data.upcomingReminders.length > 0 ? (
              data.upcomingReminders.slice(0, 5).map((r) => {
                const isUrgent =
                  new Date(r.reminderDate).getTime() - Date.now() <
                  24 * 60 * 60 * 1000;
                return (
                  <div
                    key={r.id}
                    className="px-5 py-3 flex items-start gap-3 hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div
                      className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${isUrgent ? 'bg-rose-400' : 'bg-orange-400'}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                        {r.title}
                      </p>
                      <p className="text-[11px] text-[var(--text-dim)] flex items-center gap-1 mt-0.5">
                        <Clock className="h-3 w-3" />
                        {new Date(r.reminderDate).toLocaleDateString(
                          'uz-UZ',
                        )}{' '}
                        {new Date(r.reminderDate).toLocaleTimeString('uz-UZ', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="px-5 py-10 text-center">
                <Bell className="w-6 h-6 mx-auto mb-2 text-[var(--text-dim)] opacity-40" />
                <p className="text-sm text-[var(--text-dim)]">
                  Eslatmalar yo&apos;q
                </p>
              </div>
            )}
          </div>
        </div>
        <div className="lg:col-span-2 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-[var(--border-primary)]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Users className="h-4 w-4 text-blue-400" />
              </div>
              <h2 className="font-semibold text-sm text-[var(--text-primary)]">
                So&apos;nggi lidlar
              </h2>
            </div>
            <Link
              href="/admin/leads"
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 transition-colors"
            >
              Barchasi <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {data?.recentLeads && data.recentLeads.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {data.recentLeads.slice(0, 5).map((lead) => {
                const config =
                  statusConfig[lead.status] || statusConfig.assigned_to_admin;
                return (
                  <Link
                    key={lead.id}
                    href={`/admin/leads/${lead.id}`}
                    className="flex items-center gap-4 px-5 py-3 hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)] flex items-center justify-center overflow-hidden flex-shrink-0">
                      <img
                        src="/default-avatar.svg"
                        alt="Avatar"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                        {lead.fullName}
                      </p>
                      <p className="text-[11px] text-[var(--text-dim)]">
                        {lead.phone}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <div
                        className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold ${config.color}`}
                        style={{
                          backgroundColor: `color-mix(in srgb, currentColor 10%, transparent)`,
                        }}
                      >
                        <div
                          className={`w-1.5 h-1.5 rounded-full ${config.dot}`}
                        />
                        {config.label}
                      </div>
                    </div>
                    <div className="text-[11px] text-[var(--text-dim)] flex-shrink-0 hidden sm:block">
                      {lead.assignedAt &&
                        new Date(lead.assignedAt).toLocaleDateString('uz-UZ')}
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center">
              <Users className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
              <p className="text-sm text-[var(--text-dim)]">
                Hozircha lidlar yo&apos;q
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] overflow-hidden">
        <div className="px-5 py-3 border-b border-[var(--border-primary)]">
          <h2 className="font-semibold text-sm text-[var(--text-primary)]">
            Tezkor havolalar
          </h2>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 divide-x divide-[var(--border-primary)]">
          {[
            {
              label: 'Lidlar',
              href: '/admin/leads',
              icon: Users,
              color: 'text-blue-400',
              bg: 'bg-blue-500/10',
            },
            {
              label: 'Davlatlar',
              href: '/admin/countries',
              icon: Globe,
              color: 'text-emerald-400',
              bg: 'bg-emerald-500/10',
            },
            {
              label: 'Kasblar',
              href: '/admin/jobs',
              icon: Briefcase,
              color: 'text-amber-400',
              bg: 'bg-amber-500/10',
            },
            {
              label: 'Savollar',
              href: '/admin/questionnaires',
              icon: FileText,
              color: 'text-violet-400',
              bg: 'bg-violet-500/10',
            },
            {
              label: 'Panellar',
              href: '/admin/user-panels',
              icon: UserCheck,
              color: 'text-pink-400',
              bg: 'bg-pink-500/10',
            },
            {
              label: 'ROPlar',
              href: '/admin/rops',
              icon: ShieldCheck,
              color: 'text-indigo-400',
              bg: 'bg-indigo-500/10',
            },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex flex-col items-center gap-2 px-4 py-4 hover:bg-[var(--bg-hover)] transition-all group"
            >
              <div
                className={`w-9 h-9 rounded-xl ${link.bg} flex items-center justify-center group-hover:scale-110 transition-transform`}
              >
                <link.icon className={`h-4 w-4 ${link.color}`} />
              </div>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {link.label}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
