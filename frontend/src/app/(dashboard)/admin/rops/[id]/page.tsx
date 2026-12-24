'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { adminApi, getFileUrl } from '@/lib/api';
import {
  ArrowLeft,
  Users,
  TrendingUp,
  BarChart3,
  Target,
  Phone,
  Mail,
  Calendar,
  Clock,
  Shield,
  CheckCircle2,
  XCircle,
  Activity,
  Award,
  Zap,
  UserCheck,
  AlertTriangle,
  ChevronRight,
} from 'lucide-react';


interface OperatorStats {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  isActive: boolean;
  avatar?: string;
  lastLoginAt?: string;
  createdAt: string;
  totalLeads: number;
  successLeads: number;
  activeLeads: number;
  conversionRate: number;
}

interface RopDetail {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  avatar?: string;
  isActive: boolean;
  salary?: number;
  lastLoginAt?: string;
  createdAt: string;
  operators: OperatorStats[];
  totalOperators: number;
  activeOperators: number;
}

interface RopStats {
  totalLeads: number;
  successfulLeads: number;
  activeLeads: number;
  blockedLeads: number;
  rejectedLeads: number;
  conversionRate: number;
  monthlyData: {
    month: string;
    label: string;
    total: number;
    success: number;
  }[];
  statusBreakdown: {
    status: string;
    count: number;
  }[];
}


const STATUS_LABELS: Record<
  string,
  { label: string; color: string; bg: string }
> = {
  new: { label: 'Yangi', color: 'var(--accent-primary)', bg: 'var(--accent-primary)15' },
  assigned_to_operator: {
    label: 'Operatorga',
    color: 'var(--accent-primary)',
    bg: 'var(--accent-primary)15',
  },
  no_answer: { label: "Javob yo'q", color: 'var(--text-muted)', bg: 'var(--text-muted)15' },
  reprocess: { label: 'Qayta ishlash', color: 'var(--text-secondary)', bg: 'var(--text-secondary)15' },
  blocked: { label: 'Bloklangan', color: 'var(--econ-negative)', bg: 'var(--econ-negative)15' },
  success_by_operator: {
    label: 'Operator muvaffaq',
    color: 'var(--econ-positive)',
    bg: 'var(--econ-positive)15',
  },
  assigned_to_admin: { label: 'Adminga', color: 'var(--accent-primary)', bg: 'var(--accent-primary)15' },
  in_progress: { label: 'Jarayonda', color: 'var(--text-secondary)', bg: 'var(--text-secondary)15' },
  waiting_documents: {
    label: 'Hujjat kutilmoqda',
    color: 'var(--text-muted)',
    bg: 'var(--text-muted)15',
  },
  reject_by_admin: { label: 'Rad etilgan', color: 'var(--econ-negative)', bg: 'var(--econ-negative)15' },
  successfully: { label: 'Muvaffaqiyatli', color: 'var(--econ-positive)', bg: 'var(--econ-positive)15' },
};

function formatDate(d: string) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('uz-UZ', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function timeAgo(d: string) {
  if (!d) return 'Hech qachon';
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} soat oldin`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} kun oldin`;
  return formatDate(d);
}


function MiniBarChart({
  data,
}: {
  data: { label: string; total: number; success: number }[];
}) {
  const maxVal = Math.max(...data.map((d) => d.total), 1);

  return (
    <div className="flex items-end gap-2 h-40 px-2">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1">
          <div
            className="w-full flex flex-col items-center gap-0.5 relative"
            style={{ height: '120px' }}
          >
            {/* Total bar */}
            <div
              className="w-full flex items-end justify-center"
              style={{ height: '120px' }}
            >
              <div
                className="w-full max-w-[32px] rounded-t-md bg-[var(--accent)]/15 relative overflow-hidden transition-[height] duration-500"
                style={{ height: `${Math.max((d.total / maxVal) * 100, 4)}%` }}
              >
                {/* Success portion */}
                <div
                  className="absolute bottom-0 left-0 right-0 bg-[var(--accent)] rounded-t-md transition-[height] duration-500"
                  style={{
                    height:
                      d.total > 0 ? `${(d.success / d.total) * 100}%` : '0%',
                  }}
                />
              </div>
            </div>
          </div>
          <div className="text-[10px] text-[var(--text-dim)] font-medium">
            {d.label}
          </div>
          <div className="text-[10px] text-[var(--text-muted)] font-semibold">
            {d.total}
          </div>
        </div>
      ))}
    </div>
  );
}


function StatusGrid({ data }: { data: { status: string; count: number }[] }) {
  const total = data.reduce((s, d) => s + d.count, 0);
  if (total === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-sm text-[var(--text-dim)]">
        Ma&apos;lumot yo&apos;q
      </div>
    );
  }

  const sorted = [...data].sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-2">
      {sorted.map((d, i) => {
        const info = STATUS_LABELS[d.status] || {
          label: d.status,
          color: '#888',
          bg: '#88815',
        };
        const pct = Math.round((d.count / total) * 100);
        return (
          <div key={i} className="flex items-center gap-3">
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {info.label}
                </span>
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  {d.count}{' '}
                  <span className="text-[var(--text-dim)]">({pct}%)</span>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{ width: `${pct}%`, backgroundColor: info.color }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}


export default function RopDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { error: toastError } = useToast();

  const [rop, setRop] = useState<RopDetail | null>(null);
  const [stats, setStats] = useState<RopStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'operators'>(
    'overview',
  );

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [detailRes, statsRes] = await Promise.all([
        adminApi.getRop(id),
        adminApi.getRopStats(id),
      ]);
      setRop(detailRes.data?.data || detailRes.data);
      setStats(statsRes.data?.data || statsRes.data);
    } catch {
      toastError("ROP ma'lumotlarini yuklashda xatolik");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchData();
  }, [id, fetchData]);

  if (isLoading) {
    return (
      <div className="space-y-6 p-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64 lg:col-span-2" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  if (!rop) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="text-center space-y-3">
          <XCircle className="w-12 h-12 text-[var(--text-dim)] mx-auto opacity-40" />
          <p className="text-lg font-medium text-[var(--text-muted)]">
            ROP topilmadi
          </p>
          <button
            onClick={() => router.push('/admin/rops')}
            className="text-sm text-[var(--accent)] hover:underline"
          >
            Orqaga qaytish
          </button>
        </div>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Jami lidlar',
      value: stats?.totalLeads ?? 0,
      icon: Target,
      color: 'text-[var(--accent-primary)]',
      bg: 'bg-[var(--accent-muted)]',
    },
    {
      label: 'Muvaffaqiyatli',
      value: stats?.successfulLeads ?? 0,
      icon: CheckCircle2,
      color: 'text-[var(--econ-positive)]',
      bg: 'bg-[var(--success-soft)]',
    },
    {
      label: 'Faol lidlar',
      value: stats?.activeLeads ?? 0,
      icon: Activity,
      color: 'text-[var(--warning)]',
      bg: 'bg-[var(--warning-soft)]',
    },
    {
      label: 'Konversiya',
      value: `${stats?.conversionRate ?? 0}%`,
      icon: TrendingUp,
      color: 'text-[var(--accent-primary)]',
      bg: 'bg-[var(--accent-muted)]',
    },
  ];

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/admin/rops')}
            className="p-2 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-dim)] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <Breadcrumb
              items={[
                { label: 'ROPlar', href: '/admin/rops' },
                { label: `${rop.firstName} ${rop.lastName}` },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Identity Card + Quick Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Identity Card */}
        <div className="crm-card rounded-2xl p-6 relative overflow-hidden">
          {/* Decorative gradient */}
          <div className="absolute top-0 left-0 right-0 h-20 bg-gradient-to-br from-[var(--accent)]/10 via-[var(--accent)]/5 to-transparent" />

          <div className="relative flex flex-col items-center text-center pt-2">
            {/* Avatar */}
            <div className="relative mb-4">
              {rop.avatar ? (
                <img
                  src={getFileUrl(rop.avatar)}
                  alt={`${rop.firstName} ${rop.lastName}`}
                  className="w-20 h-20 rounded-2xl object-cover ring-3 ring-[var(--accent)]/20"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-hover)] flex items-center justify-center text-white text-2xl font-bold ring-3 ring-[var(--accent)]/20">
                  {rop.firstName.charAt(0)}
                  {rop.lastName.charAt(0)}
                </div>
              )}
              <div
                className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-[var(--bg-card)] ${
                  rop.isActive ? 'bg-[var(--success-soft)]' : 'bg-[var(--bg-elevated)]'
                }`}
              />
            </div>

            {/* Name & Role */}
            <h2 className="text-lg font-bold text-[var(--text-primary)] mb-0.5">
              {rop.firstName} {rop.lastName}
            </h2>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[var(--accent-muted)] text-[var(--accent)] text-xs font-semibold mb-4">
              <Shield className="w-3 h-3" />
              ROP
            </div>

            {/* Contact Info */}
            <div className="w-full space-y-2.5 text-left">
              <div className="flex items-center gap-2.5 text-sm">
                <div className="w-8 h-8 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                  <Mail className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                </div>
                <span className="text-[var(--text-muted)] truncate text-xs">
                  {rop.email}
                </span>
              </div>
              {rop.phone && (
                <div className="flex items-center gap-2.5 text-sm">
                  <div className="w-8 h-8 rounded-lg bg-[var(--success-soft)] flex items-center justify-center flex-shrink-0">
                    <Phone className="w-3.5 h-3.5 text-[var(--econ-positive)]" />
                  </div>
                  <span className="text-[var(--text-muted)] text-xs">
                    {rop.phone}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2.5 text-sm">
                <div className="w-8 h-8 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center flex-shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                </div>
                <span className="text-[var(--text-muted)] text-xs">
                  Ro&apos;yxatdan: {formatDate(rop.createdAt)}
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-sm">
                <div className="w-8 h-8 rounded-lg bg-[var(--warning-soft)] flex items-center justify-center flex-shrink-0">
                  <Clock className="w-3.5 h-3.5 text-[var(--warning)]" />
                </div>
                <span className="text-[var(--text-muted)] text-xs">
                  Oxirgi kirish: {timeAgo(rop.lastLoginAt || '')}
                </span>
              </div>
            </div>

            {/* Team summary */}
            <div className="w-full mt-5 pt-4 border-t border-[var(--border-primary)]">
              <div className="grid grid-cols-2 gap-3">
                <div className="text-center p-2.5 rounded-xl bg-[var(--bg-surface)]">
                  <div className="text-lg font-bold text-[var(--text-primary)]">
                    {rop.totalOperators}
                  </div>
                  <div className="text-[10px] text-[var(--text-dim)] font-medium">
                    Operatorlar
                  </div>
                </div>
                <div className="text-center p-2.5 rounded-xl bg-[var(--bg-surface)]">
                  <div className="text-lg font-bold text-[var(--econ-positive)]">
                    {rop.activeOperators}
                  </div>
                  <div className="text-[10px] text-[var(--text-dim)] font-medium">
                    Faol
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Stats Cards + Monthly Chart */}
        <div className="lg:col-span-2 space-y-5">
          {/* Stat Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {statCards.map((card, i) => (
              <div
                key={i}
                className="crm-card rounded-xl p-4 hover:!border-[var(--accent)]/15 transition"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <div
                    className={`w-8 h-8 rounded-lg ${card.bg} flex items-center justify-center`}
                  >
                    <card.icon className={`w-4 h-4 ${card.color}`} />
                  </div>
                </div>
                <div className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                  {card.value}
                </div>
                <div className="text-[11px] text-[var(--text-dim)] font-medium mt-0.5">
                  {card.label}
                </div>
              </div>
            ))}
          </div>

          {/* Monthly Trend Chart */}
          <div className="crm-card rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[var(--text-dim)]" />
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Oylik dinamika
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[10px]">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)]/20" />
                  <span className="text-[var(--text-dim)]">Jami</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
                  <span className="text-[var(--text-dim)]">Muvaffaq</span>
                </span>
              </div>
            </div>
            {stats?.monthlyData && stats.monthlyData.length > 0 ? (
              <MiniBarChart data={stats.monthlyData} />
            ) : (
              <div className="flex items-center justify-center h-40 text-sm text-[var(--text-dim)]">
                Ma&apos;lumot yo&apos;q
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[var(--border-primary)]">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
            activeTab === 'overview'
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-dim)] hover:text-[var(--text-muted)]'
          }`}
        >
          Umumiy ko&apos;rinish
        </button>
        <button
          onClick={() => setActiveTab('operators')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px flex items-center gap-1.5 ${
            activeTab === 'operators'
              ? 'border-[var(--accent)] text-[var(--accent)]'
              : 'border-transparent text-[var(--text-dim)] hover:text-[var(--text-muted)]'
          }`}
        >
          Operatorlar
          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--bg-surface)] text-[var(--text-dim)]">
            {rop.totalOperators}
          </span>
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Status Breakdown */}
          <div className="crm-card rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-4 h-4 text-[var(--text-dim)]" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Status bo&apos;yicha taqsimot
              </h3>
            </div>
            <StatusGrid data={stats?.statusBreakdown ?? []} />
          </div>

          {/* Additional Stats */}
          <div className="crm-card rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Award className="w-4 h-4 text-[var(--text-dim)]" />
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Qo&apos;shimcha ko&apos;rsatkichlar
              </h3>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between py-2 border-b border-[var(--border-primary)]/50">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[var(--error-soft)] flex items-center justify-center">
                    <XCircle className="w-3.5 h-3.5 text-[var(--econ-negative)]" />
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    Bloklangan
                  </span>
                </div>
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {stats?.blockedLeads ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--border-primary)]/50">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[var(--error-soft)] flex items-center justify-center">
                    <AlertTriangle className="w-3.5 h-3.5 text-[var(--econ-negative)]" />
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    Rad etilgan
                  </span>
                </div>
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {stats?.rejectedLeads ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[var(--border-primary)]/50">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center">
                    <Users className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    Jami operatorlar
                  </span>
                </div>
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {rop.totalOperators}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[var(--success-soft)] flex items-center justify-center">
                    <UserCheck className="w-3.5 h-3.5 text-[var(--econ-positive)]" />
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">
                    Faol operatorlar
                  </span>
                </div>
                <span className="text-sm font-semibold text-[var(--econ-positive)]">
                  {rop.activeOperators}
                </span>
              </div>
            </div>
          </div>

          {/* Top 3 Operators */}
          {rop.operators.length > 0 && (
            <div className="lg:col-span-2 crm-card rounded-xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[var(--warning)]" />
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Top operatorlar
                  </h3>
                </div>
                <button
                  onClick={() => setActiveTab('operators')}
                  className="text-xs text-[var(--accent)] hover:underline flex items-center gap-0.5"
                >
                  Barchasini ko&apos;rish <ChevronRight className="w-3 h-3" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[...rop.operators]
                  .sort((a, b) => b.totalLeads - a.totalLeads)
                  .slice(0, 3)
                  .map((op, i) => (
                    <div
                      key={op.id}
                      className="p-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)]/50 hover:border-[var(--accent)]/20 transition"
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className="relative">
                          {op.avatar ? (
                            <img
                              src={getFileUrl(op.avatar)}
                              alt={`${op.firstName} ${op.lastName}`}
                              className="w-10 h-10 rounded-xl object-cover"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[var(--accent)]/80 to-[var(--accent)] flex items-center justify-center text-white text-sm font-bold">
                              {op.firstName.charAt(0)}
                            </div>
                          )}
                          <div className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-[var(--bg-card)] border-2 border-[var(--bg-card)] flex items-center justify-center">
                            <span
                              className={`text-[10px] font-bold ${i === 0 ? 'text-[var(--warning)]' : i === 1 ? 'text-[var(--text-secondary)]' : 'text-[var(--warning)]'}`}
                            >
                              {i + 1}
                            </span>
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {op.firstName} {op.lastName}
                          </p>
                          <p className="text-[10px] text-[var(--text-dim)]">
                            {op.isActive ? 'Faol' : 'Nofaol'}
                          </p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <div className="text-sm font-bold text-[var(--text-primary)]">
                            {op.totalLeads}
                          </div>
                          <div className="text-[9px] text-[var(--text-dim)]">
                            Jami
                          </div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[var(--econ-positive)]">
                            {op.successLeads}
                          </div>
                          <div className="text-[9px] text-[var(--text-dim)]">
                            Muvaffaq
                          </div>
                        </div>
                        <div>
                          <div className="text-sm font-bold text-[var(--accent)]">
                            {op.conversionRate}%
                          </div>
                          <div className="text-[9px] text-[var(--text-dim)]">
                            Konversiya
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Operators Tab */
        <div className="space-y-3">
          {rop.operators.length === 0 ? (
            <div className="crm-card rounded-xl p-10 text-center">
              <Users className="w-10 h-10 text-[var(--text-dim)] mx-auto mb-3 opacity-40" />
              <p className="text-sm text-[var(--text-muted)]">
                Operatorlar topilmadi
              </p>
              <p className="text-xs text-[var(--text-dim)] mt-1">
                Bu ROP hali birorta operator boshqarmaydi
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[...rop.operators]
                .sort((a, b) => b.totalLeads - a.totalLeads)
                .map((op) => (
                  <div
                    key={op.id}
                    className="crm-card rounded-xl p-4 hover:!border-[var(--accent)]/15 transition"
                  >
                    <div className="flex items-start gap-3">
                      {/* Avatar */}
                      {op.avatar ? (
                        <img
                          src={getFileUrl(op.avatar)}
                          alt={`${op.firstName} ${op.lastName}`}
                          className="w-11 h-11 rounded-xl object-cover flex-shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[var(--accent)]/70 to-[var(--accent)] flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                          {op.firstName.charAt(0)}
                          {op.lastName.charAt(0)}
                        </div>
                      )}

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {op.firstName} {op.lastName}
                          </h4>
                          <span
                            className={`flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                              op.isActive
                                ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <span
                              className={`w-1 h-1 rounded-full ${op.isActive ? 'bg-[var(--success-soft)]' : 'bg-[var(--bg-elevated)]'}`}
                            />
                            {op.isActive ? 'Faol' : 'Nofaol'}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-[var(--text-dim)] mb-3">
                          <span className="flex items-center gap-1">
                            <Mail className="w-3 h-3" /> {op.email}
                          </span>
                          {op.phone && (
                            <span className="flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {op.phone}
                            </span>
                          )}
                        </div>

                        {/* Stats row */}
                        <div className="grid grid-cols-4 gap-2">
                          <div className="text-center p-2 rounded-lg bg-[var(--bg-surface)]">
                            <div className="text-sm font-bold text-[var(--text-primary)]">
                              {op.totalLeads}
                            </div>
                            <div className="text-[9px] text-[var(--text-dim)]">
                              Jami
                            </div>
                          </div>
                          <div className="text-center p-2 rounded-lg bg-[var(--bg-surface)]">
                            <div className="text-sm font-bold text-[var(--econ-positive)]">
                              {op.successLeads}
                            </div>
                            <div className="text-[9px] text-[var(--text-dim)]">
                              Muvaffaq
                            </div>
                          </div>
                          <div className="text-center p-2 rounded-lg bg-[var(--bg-surface)]">
                            <div className="text-sm font-bold text-[var(--warning)]">
                              {op.activeLeads}
                            </div>
                            <div className="text-[9px] text-[var(--text-dim)]">
                              Faol
                            </div>
                          </div>
                          <div className="text-center p-2 rounded-lg bg-[var(--bg-surface)]">
                            <div className="text-sm font-bold text-[var(--accent)]">
                              {op.conversionRate}%
                            </div>
                            <div className="text-[9px] text-[var(--text-dim)]">
                              Konversiya
                            </div>
                          </div>
                        </div>

                        {/* Last login */}
                        <div className="flex items-center gap-1 mt-2 text-[10px] text-[var(--text-dim)]">
                          <Clock className="w-3 h-3" />
                          Oxirgi kirish: {timeAgo(op.lastLoginAt || '')}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
