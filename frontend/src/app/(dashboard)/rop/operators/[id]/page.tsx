'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Card,
  Button,
  Badge,
  LoadingSpinner,
  VoicePlayer,
} from '@/components/ui';
import { ropApi, asteriskApi } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { STATUS_LABELS, STATUS_COLORS } from '@/lib/constants';
import {
  ArrowLeft,
  Headphones,
  Phone,
  Mail,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  MessageSquare,
  PhoneCall,
  PhoneOff,
  FileText,
  Music,
  User,
  Calendar,
  Activity,
  ArrowUpRight,
  ArrowDownLeft,
  Timer,
  PhoneMissed,
  Search,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Award,
  Wallet,
} from 'lucide-react';


interface OperatorDetail {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  isActive: boolean;
  createdAt: string;
  assigned: number;
  success: number;
  blocked: number;
  noAnswer: number;
  reprocess: number;
  total: number;
  kpi: number;
}

interface LeadNote {
  id: string;
  content: string;
  noteType: string;
  callDuration: number | null;
  callResult: string | null;
  audioUrl: string | null;
  createdAt: string;
  user: { id: string; fullName: string } | null;
}

interface LeadHistory {
  id: string;
  fromStatus: string;
  toStatus: string;
  comment: string | null;
  createdAt: string;
  changedBy: { id: string; fullName: string } | null;
}

interface OperatorLead {
  id: string;
  fullName: string;
  phone: string;
  age: number | null;
  status: string;
  description: string | null;
  country: { id: string; name: string; code?: string } | null;
  job: { id: string; title: string } | null;
  createdAt: string;
  updatedAt: string;
  notes: LeadNote[];
  history: LeadHistory[];
}

interface CallRecord {
  id: string;
  operatorId: string;
  operatorName: string;
  leadId?: string;
  leadName?: string;
  leadPhone: string;
  type: 'incoming' | 'outgoing';
  status: string;
  duration: number;
  recordingPath?: string;
  comment?: string;
  createdAt: string;
  operator?: { id: string; fullName: string };
  lead?: { id: string; firstName?: string; lastName?: string; phone?: string };
}


/** KPI rang — 0-25 qizil, 25-35 sariq, 35+ yashil */
function getKpiColor(kpi: number): string {
  if (kpi >= 35) return 'text-[var(--econ-positive)]';
  if (kpi >= 25) return 'text-[var(--warning)]';
  return 'text-[var(--econ-negative)]';
}

function getKpiBgColor(kpi: number): string {
  if (kpi >= 35) return 'bg-[var(--success-soft)]';
  if (kpi >= 25) return 'bg-[var(--warning-soft)]';
  return 'bg-[var(--error-soft)]';
}

function getKpiDotColor(kpi: number): string {
  if (kpi >= 35) return 'bg-[var(--success-soft)]';
  if (kpi >= 25) return 'bg-[var(--warning-soft)]';
  return 'bg-[var(--error-soft)]';
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/** Append JWT token to audio URL for authenticated playback */
function withAuthToken(url: string | null): string {
  if (!url) return '';
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('access_token') ||
        sessionStorage.getItem('access_token')
      : null;
  if (!token) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}token=${encodeURIComponent(token)}`;
}

/** Tab type */
type TabType = 'all' | 'talked' | 'no_answer' | 'calls';

/** Period type for date filter */
type PeriodType = 'all' | 'today' | 'month' | 'year' | 'custom';

const PERIOD_LABELS: Record<PeriodType, string> = {
  all: 'Barchasi',
  today: 'Bugun',
  month: 'Shu oy',
  year: 'Shu yil',
  custom: 'Tanlash',
};

const MONTH_NAMES = [
  'Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun',
  'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr',
];
const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

function CalendarPopup({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (date: string) => void;
  onClose: () => void;
}) {
  const today = new Date();
  const selected = value ? new Date(value) : null;
  const [viewYear, setViewYear] = useState(selected?.getFullYear() || today.getFullYear());
  const [viewMonth, setViewMonth] = useState(selected?.getMonth() || today.getMonth());
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const firstDay = new Date(viewYear, viewMonth, 1);
  // Monday=0 based
  const startDay = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < startDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); }
    else setViewMonth(viewMonth - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); }
    else setViewMonth(viewMonth + 1);
  };

  const isSelected = (d: number) => {
    if (!selected) return false;
    return selected.getFullYear() === viewYear && selected.getMonth() === viewMonth && selected.getDate() === d;
  };
  const isToday = (d: number) => {
    return today.getFullYear() === viewYear && today.getMonth() === viewMonth && today.getDate() === d;
  };

  const pick = (d: number) => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    onChange(`${viewYear}-${mm}-${dd}`);
    onClose();
  };

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full mt-2 z-50 bg-[var(--bg-card)] border border-border rounded-xl shadow-xl p-4 w-[300px] animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {/* Month/Year nav */}
      <div className="flex items-center justify-between mb-3">
        <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-border/50 transition text-text-muted hover:text-text-primary">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold text-text-primary">
          {MONTH_NAMES[viewMonth]} {viewYear}
        </span>
        <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-border/50 transition text-text-muted hover:text-text-primary">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 mb-1">
        {WEEKDAYS.map((w) => (
          <div key={w} className="text-center text-xs font-medium text-text-muted py-1">{w}</div>
        ))}
      </div>

      {/* Days */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => (
          <div key={i} className="aspect-square flex items-center justify-center">
            {d ? (
              <button
                onClick={() => pick(d)}
                className={`w-8 h-8 rounded-lg text-sm font-medium transition ${
                  isSelected(d)
                    ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                    : isToday(d)
                      ? 'bg-brand/15 text-brand font-bold'
                      : 'text-text-primary hover:bg-border/50'
                }`}
              >
                {d}
              </button>
            ) : null}
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <div className="flex gap-2 mt-3 pt-3 border-t border-border">
        <button
          onClick={() => { pick(today.getDate()); }}
          className="flex-1 text-xs py-1.5 rounded-lg bg-brand/10 text-brand font-medium hover:bg-brand/20 transition"
        >
          Bugun
        </button>
        {value && (
          <button
            onClick={() => { onChange(''); onClose(); }}
            className="flex-1 text-xs py-1.5 rounded-lg bg-[var(--error-soft)] text-[var(--econ-negative)] font-medium hover:bg-[var(--error-soft)] transition"
          >
            Tozalash
          </button>
        )}
      </div>
    </div>
  );
}

export default function OperatorDetailPage() {
  const params = useParams();
  const router = useRouter();
  const operatorId = params.id as string;

  const [isLoading, setIsLoading] = useState(true);
  const [operator, setOperator] = useState<OperatorDetail | null>(null);
  const [leads, setLeads] = useState<OperatorLead[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [expandedLead, setExpandedLead] = useState<string | null>(null);

  // Date filter
  const [period, setPeriod] = useState<PeriodType>('all');
  const [customDate, setCustomDate] = useState('');
  const [showCalendar, setShowCalendar] = useState(false);

  // Call history
  const [callRecords, setCallRecords] = useState<CallRecord[]>([]);
  const [callsTotal, setCallsTotal] = useState(0);
  const [callsPage, setCallsPage] = useState(1);
  const [callsLoading, setCallsLoading] = useState(false);
  const [callSearch, setCallSearch] = useState('');
  const callsLimit = 20;

  // Salary
  const [salaryData, setSalaryData] = useState<{ salary: number; bonusPerLead: number; successLeads: number; total: number } | null>(null);
  const [previousMonths, setPreviousMonths] = useState<
    { month: string; label: string; count: number; dateFrom: string; dateTo: string; bonusPerLead: number; total: number; salary: number }[]
  >([]);

  const getDateParams = useCallback(() => {
    const p: any = {};
    if (period === 'custom' && customDate) {
      p.customDate = customDate;
    } else if (period !== 'all') {
      p.period = period;
    }
    return p;
  }, [period, customDate]);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const dateParams = getDateParams();
      const [detailRes, leadsRes] = await Promise.all([
        ropApi.getOperatorDetail(operatorId, dateParams),
        ropApi.getOperatorLeads(operatorId, dateParams),
      ]);
      setOperator(detailRes.data);
      const leadsData = leadsRes.data?.data || leadsRes.data || [];
      setLeads(Array.isArray(leadsData) ? leadsData : []);
    } catch (err) {
      console.error("Operator ma'lumotlarini yuklashda xatolik:", err);
    } finally {
      setIsLoading(false);
    }
  }, [operatorId, getDateParams]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Fetch salary history
  useEffect(() => {
    const fetchSalary = async () => {
      try {
        const res = await ropApi.getOperatorSalaryHistory(operatorId);
        const months: any[] = res.data || [];
        if (months.length > 0) {
          const current = months.find((m: any) => m.isCurrent);
          if (current) {
            setSalaryData({
              salary: current.salary || 0,
              bonusPerLead: current.bonusPerLead || 0,
              successLeads: current.successCount || 0,
              total: current.total || 0,
            });
          }
          const prev = months
            .filter((m: any) => !m.isCurrent && m.successCount > 0)
            .map((m: any) => ({
              month: m.month,
              label: m.label,
              count: m.successCount,
              dateFrom: m.dateFrom,
              dateTo: m.dateTo,
              bonusPerLead: m.bonusPerLead,
              total: m.total,
              salary: m.salary,
            }));
          setPreviousMonths(prev);
        }
      } catch (err) {
        console.error('[salary-history] error:', err);
      }
    };
    fetchSalary();
  }, [operatorId]);

  const fetchCallRecords = useCallback(async () => {
    setCallsLoading(true);
    try {
      const p: any = { page: callsPage, limit: callsLimit, operatorId };
      if (callSearch.trim()) p.search = callSearch.trim();
      // Date filter for calls
      const dateParams = getDateParams();
      if (dateParams.customDate) p.dateFilter = dateParams.customDate;
      else if (dateParams.period) p.dateFilter = dateParams.period;
      const r = await asteriskApi.getRecentCalls(p);
      const d = r.data || {};
      const arr = Array.isArray(d) ? d : d.data || d.calls || [];
      setCallRecords(arr);
      setCallsTotal(d.total || arr.length);
    } catch {
      setCallRecords([]);
      setCallsTotal(0);
    } finally {
      setCallsLoading(false);
    }
  }, [callsPage, callSearch, operatorId, getDateParams]);

  useEffect(() => {
    if (activeTab === 'calls') fetchCallRecords();
  }, [activeTab, fetchCallRecords]);

  useEffect(() => {
    setCallsPage(1);
  }, [callSearch]);

  const filteredLeads = leads.filter((lead) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'talked') {
      // Lead bilan gaplashilgan — call type notes bor yoki success/reprocess/blocked
      return (
        lead.notes.some((n) => n.noteType === 'call' || n.callDuration) ||
        ['success_by_operator', 'blocked', 'reprocess'].includes(lead.status)
      );
    }
    if (activeTab === 'no_answer') {
      return lead.status === 'no_answer';
    }
    return true;
  });

  const talkedCount = leads.filter(
    (l) =>
      l.notes.some((n) => n.noteType === 'call' || n.callDuration) ||
      ['success_by_operator', 'blocked', 'reprocess'].includes(l.status),
  ).length;
  const noAnswerCount = leads.filter((l) => l.status === 'no_answer').length;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!operator) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Orqaga
        </Button>
        <Card className="p-8 text-center">
          <p className="text-text-muted">Operator topilmadi</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header — Orqaga tugma + Date filter */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-text-primary">
              {operator.fullName}
            </h1>
            <p className="text-text-muted text-sm">Operator profili</p>
          </div>
        </div>

        {/* Date Period Filter */}
        <div className="flex items-center gap-2 relative">
          {(Object.keys(PERIOD_LABELS) as PeriodType[]).filter((k) => k !== 'custom').map((key) => (
            <button
              key={key}
              onClick={() => {
                setPeriod(key);
                setCustomDate('');
                setShowCalendar(false);
              }}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                period === key
                  ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                  : 'bg-[var(--bg-surface)] text-text-muted hover:text-text-primary hover:bg-border/50'
              }`}
            >
              {PERIOD_LABELS[key]}
            </button>
          ))}
          {/* Calendar button */}
          <button
            onClick={() => {
              setPeriod('custom');
              setShowCalendar(!showCalendar);
            }}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors flex items-center gap-1.5 ${
              period === 'custom'
                ? 'bg-[var(--accent-primary)] text-white shadow-sm'
                : 'bg-[var(--bg-surface)] text-text-muted hover:text-text-primary hover:bg-border/50'
            }`}
          >
            <Calendar className="h-4 w-4" />
            {customDate ? (
              <span>{new Date(customDate).toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' })}</span>
            ) : null}
          </button>
          {showCalendar && (
            <CalendarPopup
              value={customDate}
              onChange={(d) => {
                setCustomDate(d);
                setPeriod('custom');
              }}
              onClose={() => setShowCalendar(false)}
            />
          )}
        </div>
      </div>

      {/* Operator info + KPI */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Operator Card */}
        <Card className="p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-16 h-16 bg-brand/10 rounded-full flex items-center justify-center">
              <Headphones className="h-8 w-8 text-brand" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-text-primary">
                {operator.fullName}
              </h2>
              <Badge variant={operator.isActive ? 'success' : 'error'}>
                {operator.isActive ? 'Faol' : 'Nofaol'}
              </Badge>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2 text-text-muted">
              <Mail className="h-4 w-4" />
              <span>{operator.email}</span>
            </div>
            <div className="flex items-center gap-2 text-text-muted">
              <Phone className="h-4 w-4" />
              <span>{operator.phone || '—'}</span>
            </div>
            <div className="flex items-center gap-2 text-text-muted">
              <Calendar className="h-4 w-4" />
              <span>Yaratilgan: {formatDate(operator.createdAt)}</span>
            </div>
          </div>
        </Card>

        {/* KPI Card */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="h-5 w-5 text-text-muted" />
            <h3 className="font-semibold text-text-primary">Konversiya</h3>
          </div>
          <div className="text-center mb-4">
            <div className={`text-5xl font-bold ${getKpiColor(operator.kpi)}`}>
              {operator.kpi}%
            </div>
            <div className="text-sm text-text-muted mt-1">
              Muvaffaqiyat darajasi
            </div>
          </div>
          <div className="w-full h-3 bg-border rounded-full overflow-hidden mb-4">
            <div
              className={`h-full rounded-full transition-[width] ${getKpiBgColor(operator.kpi)}`}
              style={{ width: `${Math.min(operator.kpi, 100)}%` }}
            />
          </div>
          {/* KPI ranglar uchun izoh */}
          <div className="flex justify-between text-xs text-text-muted">
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--error-soft)] inline-block" />
              0-25%
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--warning-soft)] inline-block" />
              25-35%
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-[var(--success-soft)] inline-block" />
              35%+
            </div>
          </div>
        </Card>

        {/* Stats Grid */}
        <Card className="p-6">
          <h3 className="font-semibold text-text-primary mb-4 flex items-center gap-2">
            <Activity className="h-5 w-5 text-text-muted" />
            Statistika
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[var(--accent-muted)] rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-[var(--accent-primary)]">
                {operator.assigned}
              </div>
              <div className="text-xs text-text-muted">Tayinlangan</div>
            </div>
            <div className="bg-[var(--success-soft)] rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-[var(--econ-positive)]">
                {operator.success}
              </div>
              <div className="text-xs text-text-muted">Muvaffaqiyatli</div>
            </div>
            <div className="bg-[var(--error-soft)] rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-[var(--econ-negative)]">
                {operator.blocked}
              </div>
              <div className="text-xs text-text-muted">Bloklangan</div>
            </div>
            <div className="bg-[var(--warning-soft)] rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-[var(--warning)]">
                {operator.noAnswer}
              </div>
              <div className="text-xs text-text-muted">Javob bermadi</div>
            </div>
            <div className="col-span-2 bg-[var(--accent-muted)] rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-[var(--accent-primary)]">
                {operator.total}
              </div>
              <div className="text-xs text-text-muted">Jami leadlar</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Oylik maosh */}
      {salaryData && (
        <Card className="p-0">
          <div className="p-6 border-b border-border">
            <h2 className="text-lg font-bold text-text-primary flex items-center gap-2">
              <Wallet className="w-5 h-5 text-[var(--accent-primary)]" />
              Oylik maosh
            </h2>
            <p className="text-sm text-text-muted mt-1">
              Operator maosh va KPI bonus ma&apos;lumotlari
            </p>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Fiksa maosh */}
              <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-border">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-2 rounded-lg bg-[var(--accent-muted)]">
                    <DollarSign className="w-5 h-5 text-[var(--accent-primary)]" />
                  </div>
                  <span className="text-sm font-medium text-text-muted">
                    Fiksa maosh
                  </span>
                </div>
                <p className="text-2xl font-bold text-text-primary tabular-nums">
                  {salaryData.salary.toLocaleString('uz-UZ')}
                  <span className="text-sm text-text-muted font-normal ml-1">
                    so&apos;m
                  </span>
                </p>
              </div>

              {/* KPI bonus */}
              <div className="p-5 rounded-xl bg-[var(--bg-surface)] border border-border">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-2 rounded-lg bg-[var(--warning-soft)]">
                    <TrendingUp className="w-5 h-5 text-[var(--warning)]" />
                  </div>
                  <div>
                    <span className="text-sm font-medium text-text-muted">
                      KPI bonus
                    </span>
                    <span className="text-[10px] text-text-muted ml-1.5">
                      ({MONTH_NAMES[new Date().getMonth()]})
                    </span>
                  </div>
                </div>
                <p className="text-2xl font-bold text-text-primary tabular-nums">
                  {salaryData.bonusPerLead.toLocaleString('uz-UZ')}
                  <span className="text-sm text-text-muted font-normal ml-1">
                    so&apos;m / lid
                  </span>
                </p>
                <p className="text-xs text-text-muted mt-2">
                  Muvaffaqiyatli lidlar:{' '}
                  <span className="font-bold text-[var(--econ-positive)]">{salaryData.successLeads}</span>
                  {salaryData.bonusPerLead > 0 && salaryData.successLeads > 0 && (
                    <>
                      {' '}={' '}
                      <span className="font-bold text-[var(--warning)]">
                        {(salaryData.bonusPerLead * salaryData.successLeads).toLocaleString('uz-UZ')} so&apos;m
                      </span>
                    </>
                  )}
                </p>
              </div>

              {/* Jami oylik */}
              <div className="p-5 rounded-xl bg-[var(--success)] border border-[var(--success)]/40">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-2 rounded-lg bg-[var(--success-soft)]">
                    <Award className="w-5 h-5 text-[var(--econ-positive)]" />
                  </div>
                  <span className="text-sm font-medium text-text-muted">
                    Jami oylik
                  </span>
                  <span className="text-[10px] text-text-muted ml-1.5">
                    ({MONTH_NAMES[new Date().getMonth()]})
                  </span>
                </div>
                <p className="text-2xl font-bold text-[var(--econ-positive)] tabular-nums">
                  {salaryData.total.toLocaleString('uz-UZ')}
                  <span className="text-sm text-[var(--econ-positive)] font-normal ml-1">
                    so&apos;m
                  </span>
                </p>
                <p className="text-xs text-text-muted mt-2">
                  {salaryData.salary.toLocaleString('uz-UZ')} + {salaryData.successLeads} × {salaryData.bonusPerLead.toLocaleString('uz-UZ')}
                </p>
              </div>
            </div>

            {/* Oldingi oylar */}
            {previousMonths.length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-text-muted mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-text-muted" />
                  Oldingi oylar
                </h3>
                <div className="space-y-2">
                  {previousMonths.map((m) => (
                    <div
                      key={m.month}
                      className="flex items-center justify-between p-4 rounded-xl bg-[var(--bg-surface)] border border-border"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-[var(--warning-soft)]">
                          <TrendingUp className="w-4 h-4 text-[var(--warning)]" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-text-primary">
                            {m.label}
                          </p>
                          <p className="text-xs text-text-muted">
                            Muvaffaqiyatli lidlar:{' '}
                            <span className="font-bold text-[var(--econ-positive)]">{m.count}</span>
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-[var(--econ-positive)] tabular-nums">
                          {m.total.toLocaleString('uz-UZ')}
                          <span className="text-[10px] text-[var(--econ-positive)] font-normal ml-1">so&apos;m</span>
                        </p>
                        <p className="text-[10px] text-text-muted">
                          {m.salary.toLocaleString('uz-UZ')} + {m.count} × {m.bonusPerLead.toLocaleString('uz-UZ')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Tabs */}
      <Card className="p-0">
        <div className="flex border-b border-border">
          <button
            onClick={() => setActiveTab('all')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'all'
                ? 'text-brand border-b-2 border-brand bg-brand/5'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <User className="h-4 w-4" />
              Barcha leadlar
              <span className="bg-border text-text-muted text-xs px-2 py-0.5 rounded-full">
                {leads.length}
              </span>
            </div>
          </button>
          <button
            onClick={() => setActiveTab('talked')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'talked'
                ? 'text-brand border-b-2 border-brand bg-brand/5'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <PhoneCall className="h-4 w-4" />
              Gaplashilgan
              <span className="bg-[var(--success-soft)] text-[var(--econ-positive)] text-xs px-2 py-0.5 rounded-full">
                {talkedCount}
              </span>
            </div>
          </button>
          <button
            onClick={() => setActiveTab('no_answer')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'no_answer'
                ? 'text-brand border-b-2 border-brand bg-brand/5'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <PhoneOff className="h-4 w-4" />
              Javob bermadi
              <span className="bg-[var(--error-soft)] text-[var(--econ-negative)] text-xs px-2 py-0.5 rounded-full">
                {noAnswerCount}
              </span>
            </div>
          </button>
          <button
            onClick={() => setActiveTab('calls')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'calls'
                ? 'text-brand border-b-2 border-brand bg-brand/5'
                : 'text-text-muted hover:text-text-primary'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <Phone className="h-4 w-4" />
              Qo&apos;ng&apos;iroqlar tarixi
              {callsTotal > 0 && (
                <span className="bg-[var(--accent-muted)] text-[var(--accent-primary)] text-xs px-2 py-0.5 rounded-full">
                  {callsTotal}
                </span>
              )}
            </div>
          </button>
        </div>

        {/* Lead List */}
        {activeTab !== 'calls' && (
          <div className="p-4">
            {filteredLeads.length === 0 ? (
              <div className="text-center py-8 text-text-muted">
                <PhoneOff className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p>Lead topilmadi</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredLeads.map((lead) => (
                  <div
                    key={lead.id}
                    className="border border-border rounded-xl overflow-hidden"
                  >
                    {/* Lead header */}
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-[var(--bg-surface)] transition-colors"
                      onClick={() =>
                        setExpandedLead(
                          expandedLead === lead.id ? null : lead.id,
                        )
                      }
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-brand/10 flex items-center justify-center text-sm font-bold text-brand">
                          {lead.fullName
                            .split(' ')
                            .map((w) => w[0])
                            .join('')
                            .toUpperCase()
                            .slice(0, 2)}
                        </div>
                        <div>
                          <h4 className="font-semibold text-text-primary text-sm">
                            {lead.fullName}
                          </h4>
                          <div className="flex items-center gap-2 text-xs text-text-muted">
                            <Phone className="h-3 w-3" />
                            <span>{lead.phone}</span>
                            {lead.country && (
                              <>
                                <span className="text-border">•</span>
                                <span>{lead.country.name}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {/* Call/notes indicator */}
                        {lead.notes.some(
                          (n) => n.noteType === 'call' || n.callDuration,
                        ) && (
                          <span className="text-xs bg-[var(--success-soft)] text-[var(--econ-positive)] px-2 py-0.5 rounded-full flex items-center gap-1">
                            <PhoneCall className="h-3 w-3" />
                            Gaplashilgan
                          </span>
                        )}
                        {lead.notes.length > 0 && (
                          <span className="text-xs bg-[var(--accent-muted)] text-[var(--accent-primary)] px-2 py-0.5 rounded-full flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" />
                            {lead.notes.length}
                          </span>
                        )}
                        <Badge
                          variant={STATUS_COLORS[lead.status] || 'default'}
                        >
                          {STATUS_LABELS[lead.status] || lead.status}
                        </Badge>
                        <span className="text-xs text-text-muted">
                          {formatDate(lead.updatedAt)}
                        </span>
                      </div>
                    </div>

                    {/* Expanded section */}
                    {expandedLead === lead.id && (
                      <div className="border-t border-border bg-[var(--bg-surface)] p-4 space-y-4">
                        {/* Lead info */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                          <div>
                            <span className="text-text-muted block text-xs">
                              Ism
                            </span>
                            <span className="text-text-primary font-medium">
                              {lead.fullName}
                            </span>
                          </div>
                          <div>
                            <span className="text-text-muted block text-xs">
                              Telefon
                            </span>
                            <span className="text-text-primary font-medium">
                              {lead.phone}
                            </span>
                          </div>
                          {lead.age && (
                            <div>
                              <span className="text-text-muted block text-xs">
                                Yosh
                              </span>
                              <span className="text-text-primary font-medium">
                                {lead.age}
                              </span>
                            </div>
                          )}
                          {lead.country && (
                            <div>
                              <span className="text-text-muted block text-xs">
                                Davlat
                              </span>
                              <span className="text-text-primary font-medium">
                                {lead.country.name}
                              </span>
                            </div>
                          )}
                          {lead.job && (
                            <div>
                              <span className="text-text-muted block text-xs">
                                Kasb
                              </span>
                              <span className="text-text-primary font-medium">
                                {lead.job.title}
                              </span>
                            </div>
                          )}
                          <div>
                            <span className="text-text-muted block text-xs">
                              Status
                            </span>
                            <Badge
                              variant={STATUS_COLORS[lead.status] || 'default'}
                            >
                              {STATUS_LABELS[lead.status] || lead.status}
                            </Badge>
                          </div>
                        </div>

                        {/* Description (operator yozgan izoh) */}
                        {lead.description && (
                          <div className="bg-[var(--bg-card)] rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <FileText className="h-4 w-4 text-text-muted" />
                              <span className="text-sm font-medium text-text-primary">
                                Izoh / Tavsif
                              </span>
                            </div>
                            <p className="text-sm text-text-muted">
                              {lead.description}
                            </p>
                          </div>
                        )}

                        {/* Notes — qo'ng'iroq natijalari va izohlar */}
                        {lead.notes.length > 0 && (
                          <div>
                            <h5 className="text-sm font-medium text-text-primary mb-3 flex items-center gap-2">
                              <MessageSquare className="h-4 w-4 text-text-muted" />
                              Izohlar va qo&apos;ng&apos;iroq natijalari (
                              {lead.notes.length})
                            </h5>
                            <div className="space-y-2">
                              {lead.notes.map((note) => (
                                <div
                                  key={note.id}
                                  className="bg-[var(--bg-card)] rounded-xl p-3"
                                >
                                  <div className="flex items-start justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                      {note.noteType === 'call' ||
                                      note.callDuration ? (
                                        <PhoneCall className="h-4 w-4 text-[var(--econ-positive)]" />
                                      ) : note.noteType === 'payment' ? (
                                        <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
                                      ) : note.noteType === 'status_change' ? (
                                        <Activity className="h-4 w-4 text-[var(--accent-primary)]" />
                                      ) : (
                                        <MessageSquare className="h-4 w-4 text-text-muted" />
                                      )}
                                      <span className="text-xs font-medium text-text-primary">
                                        {note.noteType === 'call'
                                          ? "Qo'ng'iroq"
                                          : note.noteType === 'payment'
                                            ? "To'lov"
                                            : note.noteType === 'status_change'
                                              ? "Status o'zgarishi"
                                              : 'Izoh'}
                                      </span>
                                      {note.callDuration != null &&
                                        note.callDuration > 0 && (
                                          <span className="text-xs bg-[var(--success-soft)] text-[var(--econ-positive)] px-1.5 py-0.5 rounded">
                                            <Clock className="h-3 w-3 inline mr-1" />
                                            {formatDuration(note.callDuration)}
                                          </span>
                                        )}
                                      {note.callResult && (
                                        <span className="text-xs bg-[var(--accent-muted)] text-[var(--accent-primary)] px-1.5 py-0.5 rounded">
                                          {note.callResult}
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-xs text-text-muted">
                                      {formatDate(note.createdAt)}
                                    </span>
                                  </div>
                                  <p className="text-sm text-text-muted mt-1">
                                    {note.content}
                                  </p>
                                  {note.audioUrl && (
                                    <div className="mt-2">
                                      <audio
                                        controls
                                        preload="none"
                                        className="w-full h-8"
                                        src={withAuthToken(note.audioUrl)}
                                      >
                                        Audio
                                      </audio>
                                    </div>
                                  )}
                                  {note.user && (
                                    <span className="text-xs text-text-muted mt-1 block">
                                      — {note.user.fullName}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Audio — qo'ng'iroq yozuvlari */}
                        {lead.notes.some(
                          (n) =>
                            (n.noteType === 'call' || n.callDuration) &&
                            n.audioUrl,
                        ) && (
                          <div className="bg-[var(--bg-card)] rounded-xl p-4">
                            <div className="flex items-center gap-2 mb-3">
                              <Music className="h-4 w-4 text-text-muted" />
                              <span className="text-sm font-medium text-text-primary">
                                Qo&apos;ng&apos;iroq audiolari
                              </span>
                            </div>
                            <div className="space-y-2">
                              {lead.notes
                                .filter(
                                  (n) =>
                                    (n.noteType === 'call' || n.callDuration) &&
                                    n.audioUrl,
                                )
                                .map((note) => (
                                  <div
                                    key={`audio-${note.id}`}
                                    className="flex items-center gap-3 bg-[var(--bg-surface)] rounded-lg p-3"
                                  >
                                    <div className="w-10 h-10 bg-brand/10 rounded-full flex items-center justify-center flex-shrink-0">
                                      <Music className="h-5 w-5 text-brand" />
                                    </div>
                                    <div className="flex-1">
                                      <div className="flex items-center justify-between mb-1">
                                        <span className="text-sm text-text-primary font-medium">
                                          Qo&apos;ng&apos;iroq —{' '}
                                          {formatDate(note.createdAt)}
                                        </span>
                                        {note.callDuration != null &&
                                          note.callDuration > 0 && (
                                            <span className="text-xs text-text-muted">
                                              {formatDuration(
                                                note.callDuration,
                                              )}
                                            </span>
                                          )}
                                      </div>
                                      <audio
                                        controls
                                        preload="none"
                                        className="w-full h-8"
                                        src={withAuthToken(note.audioUrl)}
                                      >
                                        Brauzeringiz audio elementni
                                        qo&apos;llab-quvvatlamaydi.
                                      </audio>
                                    </div>
                                  </div>
                                ))}
                            </div>
                          </div>
                        )}

                        {/* History */}
                        {lead.history.length > 0 && (
                          <div>
                            <h5 className="text-sm font-medium text-text-primary mb-3 flex items-center gap-2">
                              <Clock className="h-4 w-4 text-text-muted" />
                              Tarix ({lead.history.length})
                            </h5>
                            <div className="space-y-1">
                              {lead.history.slice(0, 5).map((h) => (
                                <div
                                  key={h.id}
                                  className="flex items-center gap-2 text-xs text-text-muted"
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-border flex-shrink-0" />
                                  <span>
                                    {STATUS_LABELS[h.fromStatus] ||
                                      h.fromStatus}{' '}
                                    → {STATUS_LABELS[h.toStatus] || h.toStatus}
                                  </span>
                                  {h.comment && (
                                    <span className="text-text-muted/60 truncate max-w-[200px]">
                                      — {h.comment}
                                    </span>
                                  )}
                                  <span className="ml-auto flex-shrink-0">
                                    {formatDate(h.createdAt)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Calls Tab */}
        {activeTab === 'calls' && (
          <div className="p-4 space-y-4">
            {/* Search */}
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]" />
              <input
                type="text"
                placeholder="Ism, telefon..."
                value={callSearch}
                onChange={(e) => setCallSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-[var(--border-primary)] dark:border-[var(--border-primary)] bg-white dark:bg-[var(--bg-surface)] text-[var(--text-secondary)] dark:text-white placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
              />
            </div>

            {callsLoading ? (
              <div className="flex justify-center py-12">
                <LoadingSpinner />
              </div>
            ) : callRecords.length === 0 ? (
              <div className="text-center py-12 text-text-muted">
                <Phone className="h-10 w-10 mx-auto mb-3 opacity-40" />
                <p>Qo&apos;ng&apos;iroqlar topilmadi</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-xl border border-[var(--border-primary)] dark:border-[var(--border-primary)]">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[var(--bg-elevated)] dark:bg-[var(--bg-surface)] text-left">
                        <th className="px-4 py-3 font-medium text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                          Vaqt
                        </th>
                        <th className="px-4 py-3 font-medium text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                          Tur
                        </th>
                        <th className="px-4 py-3 font-medium text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                          Status
                        </th>
                        <th className="px-4 py-3 font-medium text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                          Telefon / Lead
                        </th>
                        <th className="px-4 py-3 font-medium text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                          Davomiylik
                        </th>
                        <th className="px-4 py-3 font-medium text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                          Yozuv
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {callRecords.map((c) => {
                        const dateStr = c.createdAt
                          ? new Date(c.createdAt).toLocaleDateString('uz-UZ')
                          : '—';
                        const timeStr = c.createdAt
                          ? new Date(c.createdAt).toLocaleTimeString('uz-UZ', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '';
                        const dur = c.duration || 0;
                        const mins = Math.floor(dur / 60);
                        const secs = dur % 60;
                        const durStr = `${mins}:${secs.toString().padStart(2, '0')}`;
                        const phone = c.leadPhone || '—';
                        const name =
                          c.leadName ||
                          (c.lead
                            ? `${c.lead.firstName || ''} ${c.lead.lastName || ''}`.trim()
                            : '');
                        return (
                          <tr
                            key={c.id}
                            className="hover:bg-[var(--bg-elevated)] dark:hover:bg-[var(--bg-surface)] transition"
                          >
                            <td className="px-4 py-3">
                              <div className="text-[var(--text-secondary)] dark:text-white text-xs font-medium">
                                {dateStr}
                              </div>
                              <div className="text-[var(--text-secondary)] text-xs">
                                {timeStr}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {c.type === 'incoming' ? (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] dark:text-[var(--accent-primary)]">
                                  <ArrowDownLeft className="w-3 h-3" /> Kiruvchi
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--econ-positive)] dark:text-[var(--econ-positive)]">
                                  <ArrowUpRight className="w-3 h-3" /> Chiquvchi
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              {c.status === 'answered' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-[var(--success-soft)] dark:bg-[var(--success-soft)] text-[var(--econ-positive)] dark:text-[var(--econ-positive)]">
                                  <PhoneCall className="w-3 h-3" /> Javob
                                  berildi
                                </span>
                              ) : c.status === 'missed' ||
                                c.status === 'no_answer' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-[var(--error-soft)] dark:bg-[var(--error-soft)] text-[var(--econ-negative)] dark:text-[var(--econ-negative)]">
                                  <PhoneMissed className="w-3 h-3" />{' '}
                                  {c.status === 'missed'
                                    ? "O'tkazib yuborildi"
                                    : 'Javob bermadi'}
                                </span>
                              ) : c.status === 'busy' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-[var(--warning-soft)] dark:bg-[var(--warning-soft)] text-[var(--warning)] dark:text-[var(--warning)]">
                                  <PhoneOff className="w-3 h-3" /> Band
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full bg-[var(--bg-elevated)] dark:bg-[var(--bg-surface)] text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                                  {c.status}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-[var(--text-secondary)] dark:text-white font-medium">
                                {phone}
                              </div>
                              {name && (
                                <div className="text-xs text-[var(--text-secondary)] truncate max-w-[160px]">
                                  {name}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className="inline-flex items-center gap-1 text-[var(--text-secondary)] dark:text-[var(--text-primary)]">
                                <Timer className="w-3 h-3" /> {durStr}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {c.duration > 0 &&
                              (c.recordingPath || c.status === 'answered') ? (
                                <div className="max-w-[280px]">
                                  <VoicePlayer
                                    callId={c.id}
                                    recordingPath={c.recordingPath}
                                    duration={c.duration}
                                  />
                                </div>
                              ) : (
                                <span className="text-xs text-[var(--text-secondary)]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {callsTotal > callsLimit && (
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm text-[var(--text-secondary)] dark:text-[var(--text-secondary)]">
                      {callsTotal} ta qo&apos;ng&apos;iroq
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        disabled={callsPage <= 1}
                        onClick={() => setCallsPage((p) => p - 1)}
                        className="p-2 rounded-lg border border-[var(--border-primary)] dark:border-[var(--border-primary)] disabled:opacity-40 hover:bg-[var(--bg-elevated)] dark:hover:bg-[var(--bg-surface)] transition"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-sm text-[var(--text-secondary)] dark:text-[var(--text-primary)]">
                        {callsPage} / {Math.ceil(callsTotal / callsLimit)}
                      </span>
                      <button
                        disabled={
                          callsPage >= Math.ceil(callsTotal / callsLimit)
                        }
                        onClick={() => setCallsPage((p) => p + 1)}
                        className="p-2 rounded-lg border border-[var(--border-primary)] dark:border-[var(--border-primary)] disabled:opacity-40 hover:bg-[var(--bg-elevated)] dark:hover:bg-[var(--bg-surface)] transition"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
