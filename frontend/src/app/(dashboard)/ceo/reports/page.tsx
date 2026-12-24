'use client';

import { useEffect, useState, useCallback } from 'react';
import { ceoApi } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui';
import {
  FileText,
  Download,
  RefreshCw,
  Users,
  DollarSign,
  TrendingUp,
  TrendingDown,
  BarChart3,
  Target,
  CheckCircle2,
  XOctagon,
  Calendar,
  Medal,
  Crown,
  Award,
  Percent,
  ArrowUpRight,
  ArrowDownRight,
  Globe,
  Phone,
  PhoneIncoming,
  Clock,
  Activity,
  Layers,
  Filter,
  ChevronDown,
  ChevronUp,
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
  BarChart,
  Bar,
  Legend,
} from 'recharts';

// --- CONSTANTS ---

const statusLabels: Record<string, string> = {
  new: 'Yangi',
  assigned_to_operator: 'Operatorga tayinlangan',
  assigned_to_admin: 'Adminga tayinlangan',
  success_by_operator: 'Operator tasdiqladi',
  successfully: 'Muvaffaqiyatli',
  reject_by_admin: 'Admin rad etdi',
  blocked: 'Bloklangan',
  reprocess: 'Qayta ishlash',
  no_answer: "Javob yo'q",
  in_progress: 'Jarayonda',
  waiting_documents: 'Hujjat kutilmoqda',
};

const statusColors: Record<string, string> = {
  new: 'var(--accent-primary)',
  assigned_to_operator: 'var(--accent-primary)',
  assigned_to_admin: 'var(--text-secondary)',
  success_by_operator: 'var(--accent-primary)',
  successfully: 'var(--econ-positive)',
  reject_by_admin: 'var(--econ-negative)',
  blocked: 'var(--text-secondary)',
  reprocess: 'var(--text-muted)',
  no_answer: 'var(--text-secondary)',
  in_progress: 'var(--accent-solid)',
  waiting_documents: 'var(--text-muted)',
};

const PIE_COLORS = [
  'var(--accent-primary)',
  'var(--text-secondary)',
  'var(--text-muted)',
  'var(--econ-positive)',
  'var(--econ-negative)',
  'var(--text-secondary)',
  'var(--text-secondary)',
  'var(--text-secondary)',
  'var(--accent-primary)',
  'var(--accent-solid)',
  'var(--accent-primary-hover)',
  'var(--text-secondary)',
];

const categoryLabels: Record<string, string> = {
  salary: 'Maosh',
  rent: 'Ijara',
  service: 'Xizmat',
  lead: 'Lead',
  bonus: 'Bonus',
  marketing: 'Marketing',
  equipment: 'Jihozlar',
  utilities: 'Kommunal',
  other: 'Boshqa',
};

const sourceLabels: Record<string, string> = {
  website: 'Veb-sayt',
  telegram: 'Telegram',
  instagram: 'Instagram',
  facebook: 'Facebook',
  referral: 'Tavsiya',
  manual: "Qo'lda",
  other: 'Boshqa',
};

const monthLabels: Record<string, string> = {
  '01': 'Yan',
  '02': 'Fev',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'May',
  '06': 'Iyun',
  '07': 'Iyul',
  '08': 'Avg',
  '09': 'Sen',
  '10': 'Okt',
  '11': 'Noy',
  '12': 'Dek',
};

const COUNTRY_TO_ISO: Record<string, string> = {
  uzbekistan: 'uz',
  russia: 'ru',
  'south korea': 'kr',
  korea: 'kr',
  japan: 'jp',
  germany: 'de',
  turkey: 'tr',
  usa: 'us',
  canada: 'ca',
  poland: 'pl',
  czech: 'cz',
  'czech republic': 'cz',
  finland: 'fi',
  latvia: 'lv',
  lithuania: 'lt',
  hungary: 'hu',
  romania: 'ro',
  italy: 'it',
  spain: 'es',
  france: 'fr',
  uk: 'gb',
  uae: 'ae',
  china: 'cn',
  kazakhstan: 'kz',
  malaysia: 'my',
  australia: 'au',
  germaniya: 'de',
  polsha: 'pl',
  chekhiya: 'cz',
  chexiya: 'cz',
  slovakiya: 'sk',
  "o'zbekiston": 'uz',
  rossiya: 'ru',
  xitoy: 'cn',
  yaponiya: 'jp',
  turkiya: 'tr',
  fransiya: 'fr',
  ispaniya: 'es',
  italiya: 'it',
  angliya: 'gb',
  qozogiston: 'kz',
  koreya: 'kr',
  'janubiy koreya': 'kr',
  kanada: 'ca',
  aqsh: 'us',
  de: 'de',
  pl: 'pl',
  cz: 'cz',
  sk: 'sk',
  uz: 'uz',
  ru: 'ru',
  kz: 'kz',
  tr: 'tr',
  kr: 'kr',
  jp: 'jp',
  cn: 'cn',
  us: 'us',
  gb: 'gb',
  fr: 'fr',
  it: 'it',
  es: 'es',
  at: 'at',
  mongolia: 'mn',
  mongoliya: 'mn',
  mn: 'mn',
  mng: 'mn',
};

function getCountryIso(name: string | null | undefined): string | null {
  if (!name) return null;
  return COUNTRY_TO_ISO[name.toLowerCase()] || null;
}

function FlagImage({ iso, size = 20 }: { iso: string; size?: number }) {
  const [err, setErr] = useState(false);
  if (err)
    return (
      <Globe
        className="flex-shrink-0 text-[var(--text-dim)]"
        style={{ width: size, height: size }}
      />
    );
  return (
    <img
      src={`/proxy/flags/w40/${iso}.png`}
      alt={iso.toUpperCase()}
      width={size}
      height={Math.round(size * 0.75)}
      className="rounded-[2px] object-cover flex-shrink-0 border border-black/15 dark:border-white/20"
      style={{ width: size, height: Math.round(size * 0.75) }}
      onError={() => setErr(true)}
      loading="lazy"
    />
  );
}

const tooltipStyle = {
  contentStyle: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border-primary)',
    borderRadius: 12,
    fontSize: 12,
    boxShadow: 'var(--shadow-md)',
    padding: '8px 12px',
  },
  itemStyle: { color: 'var(--text-secondary)', fontSize: 12 },
  labelStyle: {
    color: 'var(--text-primary)',
    fontWeight: 600,
    marginBottom: 4,
    fontSize: 12,
  },
};

// --- HELPERS ---

function formatCurrency(val: number) {
  if (!val) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(0)}K`;
  return val.toLocaleString();
}

function formatDuration(seconds: number): string {
  if (!seconds) return '0 daq';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h} soat ${m} daq`;
  return `${m} daq`;
}

function formatChange(val: number): { text: string; positive: boolean } {
  const positive = val >= 0;
  return { text: `${positive ? '+' : ''}${val}%`, positive };
}

function formatMonthLabel(month: string): string {
  const parts = month.split('-');
  return monthLabels[parts[1]] || month;
}

// --- SKELETON ---

function ReportsPageSkeleton() {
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
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20 rounded-lg" />
            <Skeleton className="h-8 w-16 rounded-lg" />
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Skeleton className="h-[300px] rounded-xl" />
        <Skeleton className="h-[300px] rounded-xl" />
      </div>
    </div>
  );
}

// --- STAT CARD ---

function StatCard({
  icon: Icon,
  label,
  value,
  subValue,
  change,
  color,
  bgColor,
}: {
  icon: any;
  label: string;
  value: string | number;
  subValue?: string;
  change?: number;
  color: string;
  bgColor: string;
}) {
  const ch = change !== undefined ? formatChange(change) : null;
  return (
    <div
      className="relative overflow-hidden p-4 rounded-xl border"
      style={{ borderColor: `${color}33`, background: bgColor }}
    >
      <div
        className="absolute -right-2 -top-2 w-12 h-12 rounded-full"
        style={{ background: `${color}15` }}
      />
      <div className="relative">
        <div className="flex items-center gap-2 mb-2">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: `${color}25` }}
          >
            <Icon className="h-4 w-4" style={{ color }} />
          </div>
          <span className="text-[11px] text-[var(--text-muted)] font-medium">
            {label}
          </span>
        </div>
        <p className="text-2xl font-black" style={{ color }}>
          {value}
        </p>
        <div className="flex items-center justify-between mt-1">
          {subValue && (
            <span className="text-[10px] text-[var(--text-dim)]">
              {subValue}
            </span>
          )}
          {ch && (
            <span
              className={`text-[10px] font-bold flex items-center gap-0.5 ${ch.positive ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'}`}
            >
              {ch.positive ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {ch.text}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// --- SECTION CARD ---

function SectionCard({
  title,
  icon: Icon,
  iconColor,
  children,
  className = '',
}: {
  title: string;
  icon: any;
  iconColor: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-[var(--border-primary)] p-5 ${className}`}
      style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
    >
      <div className="flex items-center gap-2 mb-4">
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center"
          style={{ background: `${iconColor}20` }}
        >
          <Icon className="h-3.5 w-3.5" style={{ color: iconColor }} />
        </div>
        <h4 className="text-sm font-semibold text-[var(--text-primary)]">
          {title}
        </h4>
      </div>
      {children}
    </div>
  );
}

// --- MAIN COMPONENT ---

export default function CEOReportsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [period, setPeriod] = useState('month');
  const [activeTab, setActiveTab] = useState('overview');
  const [isExporting, setIsExporting] = useState(false);
  const toast = useToast();

  const getDateRange = useCallback(() => {
    const now = new Date();
    let start: Date;
    switch (period) {
      case 'week':
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7);
        break;
      case 'quarter':
        start = new Date(
          now.getFullYear(),
          Math.floor(now.getMonth() / 3) * 3,
          1,
        );
        break;
      case 'year':
        start = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        start = new Date(now.getFullYear(), now.getMonth(), 1);
    }
    return { startDate: start.toISOString(), endDate: now.toISOString() };
  }, [period]);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const dateRange = getDateRange();
      const res = await ceoApi.getReportsEnhanced(dateRange);
      setData(res.data);
    } catch {
      toast.error('Hisobotni yuklashda xatolik');
    } finally {
      setIsLoading(false);
    }
  }, [period, getDateRange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleExport = async (format: string) => {
    setIsExporting(true);
    try {
      const dateRange = getDateRange();
      const res = await ceoApi.exportReport(format, {
        type: 'overview',
        ...dateRange,
      });
      if (res.data instanceof Blob) {
        const url = URL.createObjectURL(res.data);
        const a = document.createElement('a');
        a.href = url;
        a.download = `hisobot-${format}.${format === 'excel' ? 'xlsx' : format}`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Hisobot yuklab olindi');
      } else {
        toast.info('Export funksiyasi tayyorlanmoqda');
      }
    } catch {
      toast.error('Export xatolik');
    } finally {
      setIsExporting(false);
    }
  };

  const periodLabel =
    period === 'week'
      ? 'Bu hafta'
      : period === 'quarter'
        ? 'Bu chorak'
        : period === 'year'
          ? 'Bu yil'
          : 'Bu oy';

  if (isLoading) return <ReportsPageSkeleton />;
  if (!data)
    return (
      <div className="text-center py-20 text-[var(--text-dim)]">
        Ma&apos;lumot topilmadi
      </div>
    );

  const TABS = [
    { key: 'overview', label: 'Umumiy', icon: BarChart3 },
    { key: 'leads', label: 'Lidlar', icon: Target },
    { key: 'finance', label: 'Moliya', icon: DollarSign },
    { key: 'kpi', label: 'KPI', icon: TrendingUp },
    { key: 'calls', label: "Qo'ng'iroqlar", icon: Phone },
  ];

  return (
    <div className="space-y-3 animate-fade-in">
      <Breadcrumb
        items={[
          { label: 'Bosh sahifa', href: '/ceo' },
          { label: 'Hisobotlar' },
        ]}
      />

      {/* Header */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[var(--accent-primary)] flex items-center justify-center">
                <FileText className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Hisobotlar
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Batafsil statistika va tahlillar · {periodLabel}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-xs h-8"
              >
                <option value="week">Hafta</option>
                <option value="month">Oy</option>
                <option value="quarter">Chorak</option>
                <option value="year">Yil</option>
              </select>
              <Button
                variant="outline"
                onClick={() => handleExport('excel')}
                disabled={isExporting}
                className="h-8 text-xs border-[var(--border-primary)]"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                Excel
              </Button>
              <button
                onClick={fetchData}
                className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition whitespace-nowrap ${
              activeTab === key
                ? 'bg-[var(--accent-primary)] text-white shadow-[var(--shadow-md)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-secondary)]'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* ========== OVERVIEW TAB ========== */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <StatCard
              icon={Target}
              label="Jami lidlar"
              value={data.leads?.total || 0}
              change={data.leads?.change}
              color="var(--accent-primary)"
              bgColor="rgba(34,196,238,0.05)"
            />
            <StatCard
              icon={CheckCircle2}
              label="Muvaffaqiyatli"
              value={data.leads?.successful || 0}
              subValue={`${data.leads?.conversionRate || 0}% konversiya`}
              color="var(--econ-positive)"
              bgColor="rgba(47,174,110,0.05)"
            />
            <StatCard
              icon={DollarSign}
              label="Daromad"
              value={formatCurrency(data.finance?.income || 0)}
              subValue="so'm"
              change={data.finance?.incomeChange}
              color="var(--econ-positive)"
              bgColor="rgba(47,174,110,0.05)"
            />
            <StatCard
              icon={DollarSign}
              label="Xarajat"
              value={formatCurrency(data.finance?.expense || 0)}
              subValue="so'm"
              color="var(--econ-negative)"
              bgColor="rgba(226,91,85,0.05)"
            />
            <StatCard
              icon={TrendingUp}
              label="Foyda"
              value={formatCurrency(data.finance?.profit || 0)}
              subValue="so'm"
              color={data.finance?.profit >= 0 ? 'var(--accent-primary)' : 'var(--econ-negative)'}
              bgColor={
                data.finance?.profit >= 0
                  ? 'rgba(34,196,238,0.05)'
                  : 'rgba(226,91,85,0.05)'
              }
            />
          </div>

          {/* Daily leads trend + Funnel */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <SectionCard
              title="Kunlik lidlar trendi"
              icon={Activity}
              iconColor="var(--accent-primary)"
              className="lg:col-span-2"
            >
              {data.dailyLeads?.length > 0 ? (
                <ResponsiveContainer width="100%" height={250}>
                  <AreaChart
                    data={data.dailyLeads.map((d: any) => ({
                      ...d,
                      date: d.date?.slice(5),
                      total: parseInt(d.total),
                      success: parseInt(d.success),
                    }))}
                  >
                    <defs>
                      <linearGradient
                        id="gradTotal"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="var(--accent-primary)"
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--accent-primary)"
                          stopOpacity={0}
                        />
                      </linearGradient>
                      <linearGradient
                        id="gradSuccess"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="5%"
                          stopColor="var(--econ-positive)"
                          stopOpacity={0.3}
                        />
                        <stop
                          offset="95%"
                          stopColor="var(--econ-positive)"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border-primary)"
                      strokeOpacity={0.5}
                    />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip {...tooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="var(--accent-primary)"
                      strokeWidth={2}
                      fill="url(#gradTotal)"
                      name="Jami"
                    />
                    <Area
                      type="monotone"
                      dataKey="success"
                      stroke="var(--econ-positive)"
                      strokeWidth={2}
                      fill="url(#gradSuccess)"
                      name="Muvaffaqiyatli"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[250px] text-[var(--text-dim)] text-sm">
                  Ma&apos;lumot yo&apos;q
                </div>
              )}
            </SectionCard>

            <SectionCard
              title="Konversiya huni"
              icon={Layers}
              iconColor="var(--text-secondary)"
            >
              <div className="space-y-3">
                {[
                  {
                    label: 'Jami lidlar',
                    value: data.funnel?.total || 0,
                    pct: 100,
                    color: 'var(--accent-primary)',
                  },
                  {
                    label: 'Operator ishlagan',
                    value: data.funnel?.operatorProcessed || 0,
                    pct:
                      data.funnel?.total > 0
                        ? (data.funnel.operatorProcessed / data.funnel.total) *
                          100
                        : 0,
                    color: 'var(--text-secondary)',
                  },
                  {
                    label: 'Muvaffaqiyatli',
                    value: data.funnel?.successful || 0,
                    pct:
                      data.funnel?.total > 0
                        ? (data.funnel.successful / data.funnel.total) * 100
                        : 0,
                    color: 'var(--econ-positive)',
                  },
                ].map((item, idx) => (
                  <div key={idx}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-[var(--text-secondary)]">
                        {item.label}
                      </span>
                      <span className="font-bold text-[var(--text-primary)]">
                        {item.value}{' '}
                        <span className="text-[var(--text-dim)] font-normal">
                          ({item.pct.toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-6 bg-[var(--bg-surface)] rounded-lg overflow-hidden">
                      <div
                        className="h-full rounded-lg transition-[width] flex items-center justify-end pr-2"
                        style={{
                          width: `${Math.max(item.pct, 3)}%`,
                          background: item.color,
                        }}
                      >
                        {item.pct > 15 && (
                          <span className="text-[10px] font-bold text-white">
                            {item.pct.toFixed(0)}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 pt-3 border-t border-[var(--border-primary)]">
                <div className="text-center">
                  <span className="text-xs text-[var(--text-dim)]">
                    Umumiy konversiya
                  </span>
                  <p className="text-3xl font-black text-[var(--econ-positive)]">
                    {data.funnel?.conversionRate || 0}%
                  </p>
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Quick finance + calls + staff */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div
              className="p-4 rounded-xl border border-[var(--econ-positive-line)]"
              style={{ background: 'rgba(47,174,110,0.05)' }}
            >
              <div className="flex items-center gap-2 mb-2">
                <ArrowUpRight className="h-4 w-4 text-[var(--econ-positive)]" />
                <span className="text-xs text-[var(--econ-positive)]">Daromad</span>
              </div>
              <p className="text-xl font-black text-[var(--econ-positive)]">
                {formatCurrency(data.finance?.income || 0)}
              </p>
              {data.finance?.prevIncome > 0 && (
                <p className="text-[10px] text-[var(--text-dim)] mt-1">
                  Oldingi: {formatCurrency(data.finance.prevIncome)}
                </p>
              )}
            </div>
            <div
              className="p-4 rounded-xl border border-[var(--econ-negative-line)]"
              style={{ background: 'rgba(226,91,85,0.05)' }}
            >
              <div className="flex items-center gap-2 mb-2">
                <ArrowDownRight className="h-4 w-4 text-[var(--econ-negative)]" />
                <span className="text-xs text-[var(--econ-negative)]">Xarajat</span>
              </div>
              <p className="text-xl font-black text-[var(--econ-negative)]">
                {formatCurrency(data.finance?.expense || 0)}
              </p>
              {data.finance?.prevExpense > 0 && (
                <p className="text-[10px] text-[var(--text-dim)] mt-1">
                  Oldingi: {formatCurrency(data.finance.prevExpense)}
                </p>
              )}
            </div>
            <div
              className="p-4 rounded-xl border border-[var(--border-active)]"
              style={{ background: 'rgba(34,196,238,0.05)' }}
            >
              <div className="flex items-center gap-2 mb-2">
                <Phone className="h-4 w-4 text-[var(--accent-primary)]" />
                <span className="text-xs text-[var(--accent-primary)]">
                  Qo&apos;ng&apos;iroqlar
                </span>
              </div>
              <p className="text-xl font-black text-[var(--accent-primary)]">
                {data.callStats?.totalCalls || 0}
              </p>
              <p className="text-[10px] text-[var(--text-dim)] mt-1">
                {data.callStats?.answerRate || 0}% javob berilgan
              </p>
            </div>
            <div
              className="p-4 rounded-xl border border-[var(--border-active)]"
              style={{ background: 'rgba(112,148,184,0.05)' }}
            >
              <div className="flex items-center gap-2 mb-2">
                <Users className="h-4 w-4 text-[var(--accent-primary)]" />
                <span className="text-xs text-[var(--accent-primary)]">Faol xodimlar</span>
              </div>
              <p className="text-xl font-black text-[var(--accent-primary)]">
                {data.activeStaff || 0}
              </p>
              <p className="text-[10px] text-[var(--text-dim)] mt-1">
                barcha lavozimlar
              </p>
            </div>
          </div>

          {/* Rentabellik */}
          {data.finance?.income > 0 && (
            <div
              className="rounded-xl border border-[var(--border-primary)] p-4"
              style={{ background: 'var(--bg-card)' }}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  Rentabellik
                </span>
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  {((data.finance.profit / data.finance.income) * 100).toFixed(
                    1,
                  )}
                  %
                </span>
              </div>
              <div className="h-3 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-[width] ${data.finance.profit >= 0 ? 'bg-[var(--econ-positive)]' : 'bg-[var(--econ-negative)]'}`}
                  style={{
                    width: `${Math.max(0, Math.min(100, (data.finance.profit / data.finance.income) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========== LEADS TAB ========== */}
      {activeTab === 'leads' && (
        <div className="space-y-4">
          {/* Lead stat cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon={Target}
              label="Jami"
              value={data.leads?.total || 0}
              change={data.leads?.change}
              color="var(--accent-primary)"
              bgColor="rgba(34,196,238,0.05)"
            />
            <StatCard
              icon={CheckCircle2}
              label="Muvaffaqiyatli"
              value={data.leads?.successful || 0}
              color="var(--econ-positive)"
              bgColor="rgba(47,174,110,0.05)"
            />
            <StatCard
              icon={Clock}
              label="Jarayonda"
              value={data.leads?.inProgress || 0}
              color="var(--text-secondary)"
              bgColor="rgba(112,148,184,0.05)"
            />
            <StatCard
              icon={XOctagon}
              label="Rad etilgan"
              value={data.leads?.rejected || 0}
              color="var(--econ-negative)"
              bgColor="rgba(226,91,85,0.05)"
            />
          </div>

          {/* Trend chart */}
          <SectionCard
            title="Kunlik dinamika"
            icon={Activity}
            iconColor="var(--accent-primary)"
          >
            {data.dailyLeads?.length > 0 ? (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart
                  data={data.dailyLeads.map((d: any) => ({
                    ...d,
                    date: d.date?.slice(5),
                    total: parseInt(d.total),
                    success: parseInt(d.success),
                  }))}
                >
                  <defs>
                    <linearGradient id="gradTotal2" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--accent-primary)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--accent-primary)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient
                      id="gradSuccess2"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="var(--econ-positive)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--econ-positive)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border-primary)"
                    strokeOpacity={0.5}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip {...tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    stroke="var(--accent-primary)"
                    strokeWidth={2}
                    fill="url(#gradTotal2)"
                    name="Jami lidlar"
                  />
                  <Area
                    type="monotone"
                    dataKey="success"
                    stroke="var(--econ-positive)"
                    strokeWidth={2}
                    fill="url(#gradSuccess2)"
                    name="Muvaffaqiyatli"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[280px] text-[var(--text-dim)] text-sm">
                Ma&apos;lumot yo&apos;q
              </div>
            )}
          </SectionCard>

          {/* Status pie + Country list */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard
              title="Status bo'yicha"
              icon={BarChart3}
              iconColor="var(--text-secondary)"
            >
              {data.byStatus?.length > 0 ? (
                <div className="flex items-center gap-4">
                  <div className="w-[160px] h-[160px] flex-shrink-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.byStatus.map((s: any) => ({
                            name: statusLabels[s.status] || s.status,
                            value: parseInt(s.count),
                          }))}
                          cx="50%"
                          cy="50%"
                          innerRadius={40}
                          outerRadius={70}
                          dataKey="value"
                          stroke="none"
                          paddingAngle={2}
                        >
                          {data.byStatus.map((_: any, idx: number) => (
                            <Cell
                              key={idx}
                              fill={
                                statusColors[data.byStatus[idx].status] ||
                                PIE_COLORS[idx % PIE_COLORS.length]
                              }
                            />
                          ))}
                        </Pie>
                        <Tooltip {...tooltipStyle} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex-1 space-y-1 max-h-[200px] overflow-y-auto">
                    {data.byStatus.map((s: any, idx: number) => {
                      const total = data.byStatus.reduce(
                        (sum: number, st: any) => sum + parseInt(st.count),
                        0,
                      );
                      const pct =
                        total > 0
                          ? ((parseInt(s.count) / total) * 100).toFixed(0)
                          : '0';
                      return (
                        <div
                          key={s.status}
                          className="flex items-center justify-between text-xs p-1.5 rounded-lg hover:bg-[var(--bg-surface)] transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <div
                              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                              style={{
                                background:
                                  statusColors[s.status] ||
                                  PIE_COLORS[idx % PIE_COLORS.length],
                              }}
                            />
                            <span className="text-[var(--text-secondary)] truncate">
                              {statusLabels[s.status] || s.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-[var(--text-dim)]">
                              {pct}%
                            </span>
                            <span className="font-bold text-[var(--text-primary)] w-8 text-right">
                              {s.count}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-dim)] py-8 text-center">
                  Ma&apos;lumot yo&apos;q
                </p>
              )}
            </SectionCard>

            <SectionCard
              title="Davlat bo'yicha"
              icon={Globe}
              iconColor="var(--econ-positive)"
            >
              <div className="space-y-2 max-h-[240px] overflow-y-auto">
                {data.byCountry?.length > 0 ? (
                  data.byCountry.map((c: any, idx: number) => {
                    const total = data.byCountry.reduce(
                      (sum: number, ct: any) => sum + parseInt(ct.count),
                      0,
                    );
                    const pct =
                      total > 0 ? (parseInt(c.count) / total) * 100 : 0;
                    const iso = c.code || getCountryIso(c.country);
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--bg-surface)] transition-colors"
                        style={{ background: 'var(--bg-surface)' }}
                      >
                        <div className="flex items-center gap-2.5">
                          {iso ? (
                            <FlagImage iso={iso} size={20} />
                          ) : (
                            <Globe className="w-5 h-5 text-[var(--text-dim)]" />
                          )}
                          <span className="text-sm font-medium text-[var(--text-secondary)]">
                            {c.country || "Noma'lum"}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="w-16 h-1.5 bg-[var(--bg-card)] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[var(--econ-positive)] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-sm font-bold text-[var(--text-primary)] w-10 text-right">
                            {c.count}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-[var(--text-dim)] py-8 text-center">
                    Ma&apos;lumot yo&apos;q
                  </p>
                )}
              </div>
            </SectionCard>
          </div>

          {/* Source breakdown */}
          {data.bySource?.length > 0 && (
            <SectionCard
              title="Manba bo'yicha"
              icon={Layers}
              iconColor="var(--text-muted)"
            >
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {data.bySource.map((s: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-[var(--border-primary)]"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    <div className="text-xs text-[var(--text-muted)] mb-1">
                      {sourceLabels[s.source] || s.source}
                    </div>
                    <div className="text-lg font-black text-[var(--text-primary)]">
                      {s.count}
                    </div>
                    <div className="mt-1.5 h-1 bg-[var(--bg-card)] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${(parseInt(s.count) / data.leads.total) * 100}%`,
                          background: PIE_COLORS[idx % PIE_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}
        </div>
      )}

      {/* ========== FINANCE TAB ========== */}
      {activeTab === 'finance' && (
        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon={ArrowUpRight}
              label="Daromad"
              value={formatCurrency(data.finance?.income || 0)}
              subValue="so'm"
              change={data.finance?.incomeChange}
              color="var(--econ-positive)"
              bgColor="rgba(47,174,110,0.05)"
            />
            <StatCard
              icon={ArrowDownRight}
              label="Xarajat"
              value={formatCurrency(data.finance?.expense || 0)}
              subValue="so'm"
              color="var(--econ-negative)"
              bgColor="rgba(226,91,85,0.05)"
            />
            <StatCard
              icon={TrendingUp}
              label="Foyda"
              value={formatCurrency(data.finance?.profit || 0)}
              subValue="so'm"
              color={data.finance?.profit >= 0 ? 'var(--accent-primary)' : 'var(--econ-negative)'}
              bgColor={
                data.finance?.profit >= 0
                  ? 'rgba(34,196,238,0.05)'
                  : 'rgba(226,91,85,0.05)'
              }
            />
            <StatCard
              icon={Percent}
              label="Rentabellik"
              value={
                data.finance?.income > 0
                  ? `${((data.finance.profit / data.finance.income) * 100).toFixed(1)}%`
                  : '0%'
              }
              color="var(--accent-solid)"
              bgColor="rgba(10,124,159,0.05)"
            />
          </div>

          {/* Monthly trend */}
          <SectionCard title="Oylik trend" icon={Activity} iconColor="var(--accent-primary)">
            {data.monthlyTrend?.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={data.monthlyTrend.map((m: any) => ({
                    ...m,
                    month: formatMonthLabel(m.month),
                  }))}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border-primary)"
                    strokeOpacity={0.5}
                  />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: 'var(--text-dim)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => formatCurrency(v)}
                  />
                  <Tooltip
                    {...tooltipStyle}
                    formatter={(v: number) => formatCurrency(v)}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="income"
                    fill="var(--econ-positive)"
                    name="Daromad"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="expense"
                    fill="var(--econ-negative)"
                    name="Xarajat"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="profit"
                    fill="var(--accent-primary)"
                    name="Foyda"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-[var(--text-dim)] text-sm">
                Ma&apos;lumot yo&apos;q
              </div>
            )}
          </SectionCard>

          {/* Category breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SectionCard
              title="Daromad kategoriyalari"
              icon={ArrowUpRight}
              iconColor="var(--econ-positive)"
            >
              <div className="space-y-2">
                {data.financeByCategory?.income?.length > 0 ? (
                  data.financeByCategory.income.map((c: any) => {
                    const maxTotal = Math.max(
                      ...data.financeByCategory.income.map((i: any) =>
                        Number(i.total),
                      ),
                    );
                    const pct =
                      maxTotal > 0 ? (Number(c.total) / maxTotal) * 100 : 0;
                    return (
                      <div
                        key={c.category}
                        className="flex items-center justify-between p-3 rounded-xl"
                        style={{ background: 'var(--bg-surface)' }}
                      >
                        <span className="text-sm text-[var(--text-secondary)]">
                          {categoryLabels[c.category] || c.category}
                        </span>
                        <div className="flex items-center gap-3">
                          <div className="w-20 h-1.5 bg-[var(--bg-card)] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[var(--econ-positive)] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-sm font-bold text-[var(--econ-positive)] w-20 text-right">
                            {formatCurrency(Number(c.total))}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-[var(--text-dim)] py-4 text-center">
                    Ma&apos;lumot yo&apos;q
                  </p>
                )}
              </div>
            </SectionCard>

            <SectionCard
              title="Xarajat kategoriyalari"
              icon={ArrowDownRight}
              iconColor="var(--econ-negative)"
            >
              <div className="space-y-2">
                {data.financeByCategory?.expense?.length > 0 ? (
                  data.financeByCategory.expense.map((c: any) => {
                    const maxTotal = Math.max(
                      ...data.financeByCategory.expense.map((i: any) =>
                        Number(i.total),
                      ),
                    );
                    const pct =
                      maxTotal > 0 ? (Number(c.total) / maxTotal) * 100 : 0;
                    return (
                      <div
                        key={c.category}
                        className="flex items-center justify-between p-3 rounded-xl"
                        style={{ background: 'var(--bg-surface)' }}
                      >
                        <span className="text-sm text-[var(--text-secondary)]">
                          {categoryLabels[c.category] || c.category}
                        </span>
                        <div className="flex items-center gap-3">
                          <div className="w-20 h-1.5 bg-[var(--bg-card)] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[var(--econ-negative)] rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-sm font-bold text-[var(--econ-negative)] w-20 text-right">
                            {formatCurrency(Number(c.total))}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-sm text-[var(--text-dim)] py-4 text-center">
                    Ma&apos;lumot yo&apos;q
                  </p>
                )}
              </div>
            </SectionCard>
          </div>

          {/* Comparison with previous period */}
          {(data.finance?.prevIncome > 0 || data.finance?.prevExpense > 0) && (
            <SectionCard
              title="Oldingi davr bilan taqqoslash"
              icon={BarChart3}
              iconColor="var(--text-secondary)"
            >
              <div className="grid grid-cols-3 gap-4">
                <div
                  className="text-center p-4 rounded-xl"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <p className="text-xs text-[var(--text-dim)] mb-2">
                    Daromad o&apos;zgarishi
                  </p>
                  <p
                    className={`text-2xl font-black ${data.finance.incomeChange >= 0 ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'}`}
                  >
                    {data.finance.incomeChange >= 0 ? '+' : ''}
                    {data.finance.incomeChange}%
                  </p>
                  <p className="text-[10px] text-[var(--text-dim)] mt-1">
                    {formatCurrency(data.finance.prevIncome)} →{' '}
                    {formatCurrency(data.finance.income)}
                  </p>
                </div>
                <div
                  className="text-center p-4 rounded-xl"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <p className="text-xs text-[var(--text-dim)] mb-2">
                    Xarajat o&apos;zgarishi
                  </p>
                  {(() => {
                    const ch =
                      data.finance.prevExpense > 0
                        ? (
                            ((data.finance.expense - data.finance.prevExpense) /
                              data.finance.prevExpense) *
                            100
                          ).toFixed(1)
                        : 0;
                    return (
                      <>
                        <p
                          className={`text-2xl font-black ${Number(ch) <= 0 ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'}`}
                        >
                          {Number(ch) >= 0 ? '+' : ''}
                          {ch}%
                        </p>
                        <p className="text-[10px] text-[var(--text-dim)] mt-1">
                          {formatCurrency(data.finance.prevExpense)} →{' '}
                          {formatCurrency(data.finance.expense)}
                        </p>
                      </>
                    );
                  })()}
                </div>
                <div
                  className="text-center p-4 rounded-xl"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <p className="text-xs text-[var(--text-dim)] mb-2">
                    Foyda o&apos;zgarishi
                  </p>
                  {(() => {
                    const prevProfit = data.finance.prevProfit || 0;
                    const ch =
                      prevProfit !== 0
                        ? (
                            ((data.finance.profit - prevProfit) /
                              Math.abs(prevProfit)) *
                            100
                          ).toFixed(1)
                        : 0;
                    return (
                      <>
                        <p
                          className={`text-2xl font-black ${Number(ch) >= 0 ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'}`}
                        >
                          {Number(ch) >= 0 ? '+' : ''}
                          {ch}%
                        </p>
                        <p className="text-[10px] text-[var(--text-dim)] mt-1">
                          {formatCurrency(prevProfit)} →{' '}
                          {formatCurrency(data.finance.profit)}
                        </p>
                      </>
                    );
                  })()}
                </div>
              </div>
            </SectionCard>
          )}
        </div>
      )}

      {/* ========== KPI TAB ========== */}
      {activeTab === 'kpi' && (
        <div className="space-y-4">
          {/* KPI overview bar chart */}
          {data.kpi?.operators?.length > 0 && (
            <SectionCard
              title="Operator KPI taqqoslash"
              icon={BarChart3}
              iconColor="var(--accent-primary)"
            >
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={data.kpi.operators.slice(0, 10).map((op: any) => ({
                    name: op.fullName?.split(' ')[0] || 'N/A',
                    kpi: op.kpiScore,
                    konversiya: op.conversionRate,
                  }))}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border-primary)"
                    strokeOpacity={0.5}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'var(--text-dim)' }}
                    axisLine={false}
                    tickLine={false}
                    domain={[0, 100]}
                  />
                  <Tooltip {...tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar
                    dataKey="kpi"
                    fill="var(--accent-primary)"
                    name="KPI ball"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="konversiya"
                    fill="var(--econ-positive)"
                    name="Konversiya %"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </SectionCard>
          )}

          {/* Top operators */}
          <SectionCard
            title="Eng yaxshi operatorlar"
            icon={Award}
            iconColor="var(--text-muted)"
          >
            <div className="space-y-2">
              {data.kpi?.operators?.length > 0 ? (
                data.kpi.operators.map((op: any, idx: number) => {
                  const getGradient = () => {
                    if (op.kpiScore >= 80)
                      return 'bg-[var(--success)]';
                    if (op.kpiScore >= 60)
                      return 'bg-[var(--warning)]';
                    return 'bg-[var(--error)]';
                  };
                  return (
                    <div
                      key={op.id || idx}
                      className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-primary)] hover:border-[var(--warning)]/50 transition"
                      style={{
                        background:
                          idx < 3
                            ? 'var(--accent-subtle)'
                            : 'var(--bg-surface)',
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold ${
                            idx === 0
                              ? 'bg-[var(--warning)] text-white'
                              : idx === 1
                                ? 'bg-[var(--text-secondary)] text-white'
                                : idx === 2
                                  ? 'bg-[var(--accent-solid)] text-white'
                                  : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
                          }`}
                        >
                          {idx < 3 ? (
                            <Crown className="h-4 w-4" />
                          ) : (
                            <span>#{idx + 1}</span>
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            {op.fullName}
                          </p>
                          <p className="text-xs text-[var(--text-dim)]">
                            {op.totalLeads} lid · {op.successLeads}{' '}
                            muvaffaqiyatli ·{' '}
                            {op.conversionRate?.toFixed(0) || 0}%
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-20 h-2 bg-[var(--bg-card)] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${getGradient()}`}
                            style={{ width: `${op.kpiScore}%` }}
                          />
                        </div>
                        <span
                          className={`text-sm font-black w-12 text-right ${op.kpiScore >= 80 ? 'text-[var(--econ-positive)]' : op.kpiScore >= 60 ? 'text-[var(--warning)]' : 'text-[var(--econ-negative)]'}`}
                        >
                          {op.kpiScore}%
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-[var(--text-dim)] py-4 text-center">
                  Ma&apos;lumot yo&apos;q
                </p>
              )}
            </div>
          </SectionCard>

          {/* Top ROPs */}
          {data.kpi?.rops?.length > 0 && (
            <SectionCard
              title="Eng yaxshi ROPlar"
              icon={Medal}
              iconColor="var(--accent-solid)"
            >
              <div className="space-y-2">
                {data.kpi.rops.map((rop: any, idx: number) => {
                  const getGradient = () => {
                    if (rop.kpiScore >= 80)
                      return 'bg-[var(--success)]';
                    if (rop.kpiScore >= 60)
                      return 'bg-[var(--warning)]';
                    return 'bg-[var(--error)]';
                  };
                  return (
                    <div
                      key={rop.id || idx}
                      className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-primary)] hover:border-[var(--border-active)] transition"
                      style={{
                        background:
                          idx < 3
                            ? 'rgba(112,148,184,0.03)'
                            : 'var(--bg-surface)',
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold ${
                            idx === 0
                              ? 'bg-[var(--warning)] text-white'
                              : idx === 1
                                ? 'bg-[var(--text-secondary)] text-white'
                                : idx === 2
                                  ? 'bg-[var(--accent-solid)] text-white'
                                  : 'bg-[var(--bg-card)] text-[var(--text-muted)]'
                          }`}
                        >
                          {idx < 3 ? (
                            <Medal className="h-4 w-4" />
                          ) : (
                            <span>#{idx + 1}</span>
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[var(--text-primary)]">
                            {rop.fullName}
                          </p>
                          <p className="text-xs text-[var(--text-dim)]">
                            {rop.operatorsCount} operator · {rop.totalLeads} lid
                            · {rop.conversionRate?.toFixed(0) || 0}%
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-20 h-2 bg-[var(--bg-card)] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${getGradient()}`}
                            style={{ width: `${rop.kpiScore}%` }}
                          />
                        </div>
                        <span
                          className={`text-sm font-black w-12 text-right ${rop.kpiScore >= 80 ? 'text-[var(--econ-positive)]' : rop.kpiScore >= 60 ? 'text-[var(--warning)]' : 'text-[var(--econ-negative)]'}`}
                        >
                          {rop.kpiScore}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>
          )}
        </div>
      )}

      {/* ========== CALLS TAB ========== */}
      {activeTab === 'calls' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              icon={Phone}
              label="Jami qo'ng'iroqlar"
              value={data.callStats?.totalCalls || 0}
              color="var(--accent-primary)"
              bgColor="rgba(34,196,238,0.05)"
            />
            <StatCard
              icon={PhoneIncoming}
              label="Javob berilgan"
              value={data.callStats?.answeredCalls || 0}
              subValue={`${data.callStats?.answerRate || 0}%`}
              color="var(--econ-positive)"
              bgColor="rgba(47,174,110,0.05)"
            />
            <StatCard
              icon={Clock}
              label="Umumiy davomiylik"
              value={formatDuration(data.callStats?.totalDuration || 0)}
              color="var(--text-secondary)"
              bgColor="rgba(112,148,184,0.05)"
            />
            <StatCard
              icon={Percent}
              label="Javob darajasi"
              value={`${data.callStats?.answerRate || 0}%`}
              color="var(--text-muted)"
              bgColor="rgba(143,161,179,0.05)"
            />
          </div>

          {/* Call answer rate visual */}
          <SectionCard
            title="Qo'ng'iroqlar statistikasi"
            icon={Phone}
            iconColor="var(--accent-primary)"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Donut chart */}
              <div className="flex items-center gap-6">
                <div className="w-[180px] h-[180px] flex-shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          {
                            name: 'Javob berilgan',
                            value: data.callStats?.answeredCalls || 0,
                          },
                          {
                            name: 'Javobsiz',
                            value: Math.max(
                              0,
                              (data.callStats?.totalCalls || 0) -
                                (data.callStats?.answeredCalls || 0),
                            ),
                          },
                        ]}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        dataKey="value"
                        stroke="none"
                        paddingAngle={3}
                      >
                        <Cell fill="var(--econ-positive)" />
                        <Cell fill="var(--econ-negative)" />
                      </Pie>
                      <Tooltip {...tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-[var(--success)]" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {data.callStats?.answeredCalls || 0}
                      </p>
                      <p className="text-xs text-[var(--text-dim)]">
                        Javob berilgan
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full bg-[var(--error)]" />
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {Math.max(
                          0,
                          (data.callStats?.totalCalls || 0) -
                            (data.callStats?.answeredCalls || 0),
                        )}
                      </p>
                      <p className="text-xs text-[var(--text-dim)]">Javobsiz</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Summary block */}
              <div className="space-y-4">
                <div
                  className="p-4 rounded-xl"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-[var(--text-secondary)]">
                      O&apos;rtacha suhbat
                    </span>
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      {data.callStats?.answeredCalls > 0
                        ? formatDuration(
                            Math.round(
                              (data.callStats?.totalDuration || 0) /
                                data.callStats.answeredCalls,
                            ),
                          )
                        : '0 daq'}
                    </span>
                  </div>
                  <div className="h-1.5 bg-[var(--bg-card)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-primary)] rounded-full"
                      style={{
                        width: `${Math.min(100, data.callStats?.answerRate || 0)}%`,
                      }}
                    />
                  </div>
                </div>
                <div
                  className="p-4 rounded-xl"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <div className="text-xs text-[var(--text-dim)] mb-1">
                    Umumiy suhbat vaqti
                  </div>
                  <div className="text-2xl font-black text-[var(--text-primary)]">
                    {formatDuration(data.callStats?.totalDuration || 0)}
                  </div>
                </div>
                <div
                  className="p-4 rounded-xl"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <div className="text-xs text-[var(--text-dim)] mb-1">
                    Javob berish samaradorligi
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className="text-2xl font-black"
                      style={{
                        color:
                          (data.callStats?.answerRate || 0) >= 70
                            ? 'var(--econ-positive)'
                            : (data.callStats?.answerRate || 0) >= 50
                              ? 'var(--text-muted)'
                              : 'var(--econ-negative)',
                      }}
                    >
                      {data.callStats?.answerRate || 0}%
                    </div>
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        (data.callStats?.answerRate || 0) >= 70
                          ? 'bg-[var(--success-soft)] text-[var(--success)]'
                          : (data.callStats?.answerRate || 0) >= 50
                            ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                            : 'bg-[var(--error-soft)] text-[var(--error)]'
                      }`}
                    >
                      {(data.callStats?.answerRate || 0) >= 70
                        ? 'Yaxshi'
                        : (data.callStats?.answerRate || 0) >= 50
                          ? "O'rtacha"
                          : 'Past'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </SectionCard>
        </div>
      )}
    </div>
  );
}
