'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { ceoApi, getFileUrl } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  TrendingUp,
  Users,
  Award,
  Target,
  Medal,
  RefreshCw,
  Crown,
  BarChart3,
  ArrowUp,
  ArrowDown,
  Star,
  Percent,
  Hash,
  CheckCircle,
  XCircle,
  User,
  Shield,
  Calendar,
  DollarSign,
  Pencil,
  Check,
  X,
  Save,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

interface SalaryRule {
  months: number;
  amount: number;
}

interface OperatorKPI {
  id: string;
  fullName: string;
  avatar?: string;
  totalLeads: number;
  successLeads: number;
  blockedLeads: number;
  conversionRate: number;
  kpiScore: number;
  rank: number;
  salary: number;
  bonusPerLead: number;
  salaryRules: SalaryRule[];
  workMonths: number;
  monthSuccess: number;
  earnedThisMonth: number;
  workDays: number;
}

interface ROPKPI {
  id: string;
  fullName: string;
  avatar?: string;
  operatorsCount: number;
  totalLeads: number;
  successLeads: number;
  conversionRate: number;
  kpiScore: number;
  rank: number;
}

interface AdminKPI {
  id: string;
  fullName: string;
  avatar?: string;
  totalLeads: number;
  successLeads: number;
  blockedLeads: number;
  conversionRate: number;
  kpiScore: number;
  rank: number;
  salary: number;
  bonusPerLead: number;
  salaryRules: SalaryRule[];
  workMonths: number;
  monthSuccess: number;
  earnedThisMonth: number;
  workDays: number;
}

const DEFAULT_AVATAR = '/default-avatar.svg';

const formatMoney = (n: number) =>
  n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const tooltipStyleFlat = {
  borderRadius: '12px',
  border: '1px solid var(--border-primary)',
  background: 'var(--bg-card)',
  fontSize: '12px',
  color: 'var(--text-primary)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
  padding: '10px 14px',
};

function UserAvatar({
  src,
  name,
  size = 40,
  className = '',
  role,
}: {
  src?: string | null;
  name: string;
  size?: number;
  className?: string;
  role?: string;
}) {
  const [hasError, setHasError] = useState(false);
  const avatarUrl = src ? getFileUrl(src) : null;

  if (avatarUrl && !hasError) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        width={size}
        height={size}
        className={`rounded-full object-cover flex-shrink-0 border-2 border-[var(--border-primary)] ${className}`}
        style={{ width: size, height: size }}
        onError={() => setHasError(true)}
        loading="lazy"
      />
    );
  }

  // Role-based icon fallback
  const IconComp = role === 'admin' ? Shield : role === 'rop' ? BarChart3 : User;
  const bg = role === 'admin' ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)]' : role === 'rop' ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)]' : 'bg-[var(--accent-muted)] text-[var(--accent-primary)]';
  return (
    <div
      className={`rounded-full flex-shrink-0 flex items-center justify-center ${bg} border-2 border-[var(--border-primary)] ${className}`}
      style={{ width: size, height: size }}
    >
      <IconComp style={{ width: size * 0.45, height: size * 0.45 }} />
    </div>
  );
}

function KPIPageSkeleton() {
  return (
    <div className="space-y-3 animate-fade-in">
      <Skeleton className="h-4 w-48" />
      <div
        className="rounded-2xl border border-[var(--border-primary)] p-5"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <Skeleton className="w-11 h-11 rounded-xl" />
            <div>
              <Skeleton className="h-5 w-32 mb-2" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-8 w-8 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-10 w-72 rounded-xl" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[280px] rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-[320px] rounded-xl" />
    </div>
  );
}

export default function CEOKPIPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [operators, setOperators] = useState<OperatorKPI[]>([]);
  const [rops, setRops] = useState<ROPKPI[]>([]);
  const [admins, setAdmins] = useState<AdminKPI[]>([]);
  const [view, setView] = useState<'operators' | 'rops' | 'admins'>('operators');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSalary, setEditSalary] = useState('');
  const [editBonus, setEditBonus] = useState('');
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const fetchKPI = useCallback(async () => {
    setIsLoading(true);
    try {
      const [opRes, ropRes, adminRes] = await Promise.all([
        ceoApi.getOperatorKpi({}),
        ceoApi.getRopKpi({}),
        ceoApi.getAdminKpi({}),
      ]);
      setOperators(opRes.data?.data || []);
      setRops(ropRes.data?.data || []);
      setAdmins(adminRes.data?.data || []);
    } catch {
      toast.error("KPI ma'lumotlarini yuklashda xatolik");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKPI();
  }, [fetchKPI]);

  const startEdit = (person: OperatorKPI | AdminKPI) => {
    setEditingId(person.id);
    setEditSalary(String(person.salary || 0));
    setEditBonus(String(person.bonusPerLead || 0));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditSalary('');
    setEditBonus('');
  };

  const saveEdit = async (id: string) => {
    setSaving(true);
    try {
      await ceoApi.updateEmployee(id, {
        salary: Number(editSalary) || 0,
        bonusPerLead: Number(editBonus) || 0,
      });
      toast.success('Oylik to\'lov yangilandi');
      cancelEdit();
      fetchKPI();
    } catch {
      toast.error('Xatolik yuz berdi');
    } finally {
      setSaving(false);
    }
  };

  const getKPIColor = (score: number) => {
    if (score >= 80) return 'text-[var(--econ-positive)]';
    if (score >= 60) return 'text-[var(--warning)]';
    return 'text-[var(--econ-negative)]';
  };

  const getKPIGradient = (score: number) => {
    if (score >= 80) return 'bg-[var(--success)]';
    if (score >= 60) return 'bg-[var(--warning)]';
    return 'bg-[var(--error)]';
  };

  const getKPIBg = (score: number) => {
    if (score >= 80) return 'bg-[var(--success)]';
    if (score >= 60) return 'bg-[var(--warning)]';
    return 'bg-[var(--error)]';
  };

  if (isLoading) return <KPIPageSkeleton />;

  const avgKpi =
    operators.length > 0
      ? (
          operators.reduce((s, o) => s + o.kpiScore, 0) / operators.length
        ).toFixed(1)
      : '0';
  const topOperator = operators[0];
  const topRop = rops[0];
  const avgConversion =
    operators.length > 0
      ? (
          operators.reduce((s, o) => s + o.conversionRate, 0) / operators.length
        ).toFixed(1)
      : '0';
  const highPerformers = operators.filter((o) => o.kpiScore >= 80).length;
  const currentList = view === 'operators' ? operators : view === 'rops' ? rops : admins;

  return (
    <div className="space-y-3 animate-fade-in">
      <Breadcrumb
        items={[
          { label: 'Bosh sahifa', href: '/ceo' },
          { label: 'KPI & Reyting' },
        ]}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[var(--accent-primary)] flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  KPI & Reyting
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  {operators.length} operator &middot; {rops.length} ROP
                  &middot; {admins.length} admin &middot; O&apos;rtacha KPI:{' '}
                  <span className="text-[var(--accent)] font-semibold">
                    {avgKpi}%
                  </span>
                </p>
              </div>
            </div>
            <button
              onClick={fetchKPI}
              className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition"
              aria-label="Yangilash"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {[
          {
            label: "O'rtacha KPI",
            value: `${avgKpi}%`,
            icon: TrendingUp,
            color: 'bg-[var(--success)]',
            sub: `${highPerformers} ta yuqori darajali`,
          },
          {
            label: 'Eng yaxshi operator',
            value: topOperator?.fullName?.split(' ')[0] || '-',
            icon: Award,
            color: 'bg-[var(--warning)]',
            sub: `${topOperator?.kpiScore || 0}% KPI`,
          },
          {
            label: 'Operatorlar',
            value: String(operators.length),
            icon: Users,
            color: 'bg-[var(--accent-primary)]',
            sub: `${rops.length} ta ROP`,
          },
          {
            label: "O'rtacha konversiya",
            value: `${avgConversion}%`,
            icon: Target,
            color: 'bg-[var(--accent-primary)]',
            sub: `${operators.reduce((s, o) => s + o.totalLeads, 0)} ta lid`,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="relative overflow-hidden rounded-xl border border-[var(--border-primary)] p-4"
            style={{
              background: 'var(--bg-card)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div
              className={`absolute -right-2 -top-2 w-12 h-12 rounded-full ${card.color} opacity-[0.06]`}
            />
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
                {card.label}
              </span>
              <div
                className={`w-8 h-8 rounded-lg ${card.color} flex items-center justify-center shadow-sm`}
              >
                <card.icon className="h-3.5 w-3.5 text-white" />
              </div>
            </div>
            <p className="text-2xl font-black text-[var(--text-primary)] leading-none truncate">
              {card.value}
            </p>
            <p className="text-[10px] text-[var(--text-dim)] mt-1">
              {card.sub}
            </p>
          </div>
        ))}
      </div>
      <div
        className="inline-flex max-w-full flex-wrap p-1 rounded-xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-surface)' }}
      >
        <button
          onClick={() => setView('operators')}
          className={`flex items-center gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
            view === 'operators'
              ? 'bg-[var(--accent-primary)] text-white shadow-[var(--shadow-md)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          }`}
        >
          <Users className="hidden sm:block h-4 w-4" /> Operatorlar ({operators.length})
        </button>
        <button
          onClick={() => setView('rops')}
          className={`flex items-center gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
            view === 'rops'
              ? 'bg-[var(--accent-solid)] text-white shadow-[var(--shadow-md)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          }`}
        >
          <BarChart3 className="hidden sm:block h-4 w-4" /> ROPlar ({rops.length})
        </button>
        <button
          onClick={() => setView('admins')}
          className={`flex items-center gap-2 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
            view === 'admins'
              ? 'bg-[var(--accent-solid)] text-white shadow-[var(--shadow-md)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
          }`}
        >
          <Shield className="hidden sm:block h-4 w-4" /> Adminlar ({admins.length})
        </button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-3">
        <div
          className="lg:col-span-2 rounded-xl border border-[var(--border-primary)] p-5"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-[var(--warning-soft)] flex items-center justify-center">
              <Award className="h-4 w-4 text-[var(--warning)]" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                Top 3 {view === 'operators' ? 'Operator' : view === 'rops' ? 'ROP' : 'Admin'}
              </h3>
              <p className="text-[11px] text-[var(--text-dim)]">
                Eng yuqori KPI ko&apos;rsatkichlari
              </p>
            </div>
          </div>

          {currentList.length === 0 ? (
            <div className="py-12 text-center">
              <Award className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-2 opacity-40" />
              <p className="text-sm text-[var(--text-dim)]">
                Ma&apos;lumot yo&apos;q
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {currentList.slice(0, 3).map((person, idx) => {
                const medals = [
                  {
                    icon: Crown,
                    color: 'bg-[var(--warning)]',
                    shadow: '',
                    ring: '',
                  },
                  {
                    icon: Medal,
                    color: 'bg-[var(--text-secondary)]',
                    shadow: '',
                    ring: '',
                  },
                  {
                    icon: Medal,
                    color: 'bg-[var(--accent-solid)]',
                    shadow: '',
                    ring: '',
                  },
                ];
                const m = medals[idx];
                return (
                  <div
                    key={person.id}
                    className={`flex items-center gap-3.5 p-3.5 rounded-xl border transition ${
                      idx === 0
                        ? 'border-[var(--warning)]/40 bg-[var(--warning-soft)]'
                        : 'border-[var(--border-primary)] hover:bg-[var(--bg-surface)]/50'
                    }`}
                  >
                    <div className="relative">
                      <UserAvatar
                        src={person.avatar}
                        name={person.fullName}
                        size={44}
                        className={`ring-2 ${m.ring}`}
                        role={view === 'operators' ? 'operator' : view === 'rops' ? 'rop' : 'admin'}
                      />
                      <div
                        className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-md ${m.color} shadow-md flex items-center justify-center`}
                      >
                        <m.icon className="h-3 w-3 text-white" />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {person.fullName}
                      </p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="text-[10px] text-[var(--text-dim)] flex items-center gap-1">
                          <Target className="h-3 w-3" /> {person.totalLeads} lid
                        </span>
                        <span className="text-[10px] text-[var(--econ-positive)] flex items-center gap-1">
                          <CheckCircle className="h-3 w-3" />{' '}
                          {person.successLeads}
                        </span>
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p
                        className={`text-xl font-black ${getKPIColor(person.kpiScore)}`}
                      >
                        {person.kpiScore}%
                      </p>
                      <p className="text-[9px] text-[var(--text-dim)]">KPI</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div
          className="lg:col-span-3 rounded-xl border border-[var(--border-primary)] p-5"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="flex items-center gap-3 mb-5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-muted)] flex items-center justify-center">
              <BarChart3 className="h-4 w-4 text-[var(--accent-primary)]" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-[var(--text-primary)]">
                {view === 'operators' ? 'Operator' : view === 'rops' ? 'ROP' : 'Admin'} KPI taqqoslash
              </h3>
              <p className="text-[11px] text-[var(--text-dim)]">
                Top {Math.min(10, currentList.length)} xodim
              </p>
            </div>
          </div>
          {currentList.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={currentList.slice(0, 10).map((p) => ({
                  name: p.fullName.split(' ')[0],
                  kpi: p.kpiScore,
                  konversiya: p.conversionRate,
                }))}
                barCategoryGap="20%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="rgba(78,124,255,0.06)"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: 'var(--text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: 'var(--text-secondary)' }}
                  axisLine={false}
                  tickLine={false}
                  width={30}
                  domain={[0, 100]}
                />
                <Tooltip contentStyle={tooltipStyleFlat} />
                <Bar
                  dataKey="kpi"
                  fill="var(--accent-primary)"
                  radius={[6, 6, 0, 0]}
                  name="KPI %"
                />
                <Bar
                  dataKey="konversiya"
                  fill="var(--econ-positive)"
                  radius={[6, 6, 0, 0]}
                  name="Konversiya %"
                />
                <Legend
                  wrapperStyle={{
                    fontSize: '11px',
                    color: 'var(--text-secondary)',
                    paddingTop: '8px',
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[260px] flex items-center justify-center">
              <p className="text-sm text-[var(--text-dim)]">
                Ma&apos;lumot yo&apos;q
              </p>
            </div>
          )}
        </div>
      </div>
      <div
        className="rounded-xl border border-[var(--border-primary)] overflow-hidden"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-surface)]">
                <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider w-12">
                  #
                </th>
                <th className="text-left text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                  Xodim
                </th>
                <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                  Jami lidlar
                </th>
                <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                  Muvaffaqiyat
                </th>
                {(view === 'operators' || view === 'admins') && (
                  <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                    Bloklangan
                  </th>
                )}
                {view === 'rops' && (
                  <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                    Operatorlar
                  </th>
                )}
                <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                  Konversiya
                </th>
                <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                  KPI
                </th>
                {(view === 'operators' || view === 'admins') && (
                  <>
                    <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                      Oylik to&apos;lov
                    </th>
                    <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                      Yig&apos;gan (oy)
                    </th>
                    <th className="text-center text-[11px] font-semibold text-[var(--text-muted)] px-4 py-3 uppercase tracking-wider">
                      Ish kunlari
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-primary)]">
              {currentList.length === 0 ? (
                <tr>
                  <td colSpan={(view === 'operators' || view === 'admins') ? 10 : 7} className="px-5 py-16 text-center">
                    <Users className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-3 opacity-40" />
                    <p className="text-sm font-medium text-[var(--text-muted)]">
                      Ma&apos;lumot topilmadi
                    </p>
                  </td>
                </tr>
              ) : (
                currentList.map((person) => {
                  const isOpOrAdmin = view === 'operators' || view === 'admins';
                  const op = person as OperatorKPI;
                  const rop = person as ROPKPI;
                  const currentRole = view === 'operators' ? 'operator' : view === 'rops' ? 'rop' : 'admin';
                  const roleLabel = view === 'operators' ? 'Operator' : view === 'rops' ? 'ROP' : 'Admin';

                  return (
                    <tr
                      key={person.id}
                      className="hover:bg-[var(--bg-surface)]/50 transition-colors group"
                    >
                      <td className="px-4 py-3.5 text-center">
                        {person.rank <= 3 ? (
                          <div className="flex items-center justify-center">
                            {person.rank === 1 && (
                              <div className="w-7 h-7 rounded-lg bg-[var(--warning)] flex items-center justify-center">
                                <Crown className="h-3.5 w-3.5 text-white" />
                              </div>
                            )}
                            {person.rank === 2 && (
                              <div className="w-7 h-7 rounded-lg bg-[var(--text-secondary)] flex items-center justify-center">
                                <Medal className="h-3.5 w-3.5 text-white" />
                              </div>
                            )}
                            {person.rank === 3 && (
                              <div className="w-7 h-7 rounded-lg bg-[var(--accent-solid)] flex items-center justify-center">
                                <Medal className="h-3.5 w-3.5 text-white" />
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs font-bold text-[var(--text-dim)]">
                            {person.rank}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            src={person.avatar}
                            name={person.fullName}
                            size={36}
                            role={currentRole}
                          />
                          <div>
                            <p className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
                              {person.fullName}
                            </p>
                            <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
                              {roleLabel}
                              {person.rank <= 3 && (
                                <Star className="inline h-3 w-3 text-[var(--warning)] ml-1" />
                              )}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="text-sm font-semibold text-[var(--text-primary)]">
                          {person.totalLeads}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--econ-positive)]">
                          <ArrowUp className="h-3 w-3" />
                          {person.successLeads}
                        </span>
                      </td>
                      {isOpOrAdmin && (
                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--econ-negative)]">
                            <ArrowDown className="h-3 w-3" />
                            {op.blockedLeads}
                          </span>
                        </td>
                      )}
                      {!isOpOrAdmin && (
                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-primary)]">
                            <Users className="h-3 w-3" />
                            {rop.operatorsCount}
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`text-sm font-bold ${getKPIColor(person.conversionRate)}`}
                        >
                          {person.conversionRate}%
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex flex-col items-center">
                          <span className="text-sm font-black text-[var(--econ-positive)]">
                            {isOpOrAdmin
                              ? formatMoney(op.successLeads * (op.bonusPerLead || 0))
                              : formatMoney(person.successLeads * 0)}
                            <span className="text-[10px] text-[var(--text-dim)] ml-0.5">so'm</span>
                          </span>
                          {isOpOrAdmin && (
                            <span className="text-[10px] text-[var(--text-dim)]">
                              {op.successLeads} lid Г— {formatMoney(op.bonusPerLead || 0)}
                            </span>
                          )}
                        </div>
                      </td>
                      {isOpOrAdmin && (
                        <>
                          <td className="px-4 py-3.5">
                            {editingId === person.id ? (
                              <div className="flex flex-col items-center gap-1.5">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    value={editSalary}
                                    onChange={(e) => setEditSalary(e.target.value)}
                                    className="w-24 px-2 py-1 text-xs rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-center focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                                    placeholder="Maosh"
                                  />
                                </div>
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    value={editBonus}
                                    onChange={(e) => setEditBonus(e.target.value)}
                                    className="w-24 px-2 py-1 text-xs rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-center focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                                    placeholder="Bonus/lid"
                                  />
                                </div>
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => saveEdit(person.id)}
                                    disabled={saving}
                                    className="w-6 h-6 rounded-md bg-[var(--success-soft)] text-[var(--success)] hover:bg-[var(--success-soft)] flex items-center justify-center transition-colors"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={cancelEdit}
                                    className="w-6 h-6 rounded-md bg-[var(--error-soft)] text-[var(--error)] hover:bg-[var(--error-soft)] flex items-center justify-center transition-colors"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div
                                className="flex flex-col items-center gap-0.5 cursor-pointer group/salary"
                                onClick={() => startEdit(op)}
                              >
                                <span className="text-sm font-bold text-[var(--text-primary)]">
                                  {op.salary ? formatMoney(op.salary) : '0'}
                                  <span className="text-[10px] text-[var(--text-dim)] ml-0.5">so'm</span>
                                </span>
                                <span className="text-[10px] text-[var(--text-dim)]">
                                  +{op.bonusPerLead ? formatMoney(op.bonusPerLead) : '0'}/lid
                                </span>
                                <Pencil className="h-3 w-3 text-[var(--text-dim)] opacity-0 group-hover/salary:opacity-100 transition-opacity" />
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <div className="flex flex-col items-center">
                              <span className="text-sm font-bold text-[var(--econ-positive)]">
                                {op.earnedThisMonth ? formatMoney(op.earnedThisMonth) : '0'}
                                <span className="text-[10px] text-[var(--text-dim)] ml-0.5">so'm</span>
                              </span>
                              <span className="text-[10px] text-[var(--text-dim)]">
                                {op.monthSuccess} lid Г— {op.bonusPerLead ? formatMoney(op.bonusPerLead) : '0'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-primary)]">
                              {op.workDays} <span className="text-[10px] text-[var(--text-dim)]">kun</span>
                            </span>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
