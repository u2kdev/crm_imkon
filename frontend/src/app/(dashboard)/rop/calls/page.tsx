'use client';

import { useEffect, useState, useCallback } from 'react';
import { LoadingSpinner, VoicePlayer } from '@/components/ui';
import { ropApi, asteriskApi } from '@/lib/api';
import { useUrlFilters, readUrlFilters, parseUrlPage } from '@/lib/use-url-filters';
import { usePhoneOptional } from '@/contexts/PhoneContext';
import { useT } from '@/contexts/LangContext';
import {
  Phone,
  PhoneCall,
  PhoneOff,
  PhoneMissed,
  Search,
  RefreshCw,
  Clock,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  ArrowDownLeft,
  Timer,
  CheckCircle2,
  AlertCircle,
  PhoneForwarded,
  Headphones,
  XCircle,
} from 'lucide-react';
interface CallRecord {
  id: string;
  operatorId: string;
  operatorName: string;
  leadId: string;
  leadName: string;
  leadPhone: string;
  type: 'incoming' | 'outgoing';
  status:
    | 'ringing'
    | 'answered'
    | 'missed'
    | 'busy'
    | 'failed'
    | 'no_answer'
    | 'cancelled';
  duration: number;
  recordingPath: string | null;
  comment: string | null;
  createdAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  callbackStatus?: 'none' | 'pending' | 'called_back' | 'not_needed';
  callbackOperatorId?: string;
  callbackAt?: string;
  operator?: { id: string; fullName: string };
  lead?: { id: string; firstName: string; lastName: string; phone: string; operator?: { firstName?: string; lastName?: string } };
}

interface CallStats {
  total: number;
  answered: number;
  missed: number;
  busy: number;
  incoming: number;
  outgoing: number;
  avgDuration: number;
  totalDuration: number;
}

interface Operator {
  id: string;
  fullName: string;
}

type TabType = 'all' | 'missed';
function fmtDur(s: number): string {
  if (!s) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

function fmtTime(d: string): string {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Tashkent',
  });
}

function fmtDate(d: string): string {
  if (!d) return '';
  const date = new Date(d);
  // Toshkent vaqt zonasida bugun/kechani aniqlash
  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
  const dateStr = date.toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = yesterdayDate.toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' });
  if (dateStr === todayStr) return 'Bugun';
  if (dateStr === yesterdayStr) return 'Kecha';
  return date.toLocaleDateString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Tashkent',
  });
}

function fmtPhone(phone: string): string {
  if (!phone) return "Noma'lum raqam";
  if (
    phone === '<unknown>' ||
    phone.toLowerCase() === 'unknown' ||
    phone.toLowerCase() === 'anonymous' ||
    phone === 'unavailable'
  ) {
    return "Noma'lum raqam";
  }
  const c = phone.replace(/[^0-9]/g, '');
  if (c.length >= 9) {
    const n = c.slice(-9);
    return `+998 ${n.slice(0, 2)} ${n.slice(2, 5)}-${n.slice(5, 7)}-${n.slice(7)}`;
  }
  return phone;
}

function isUnknownPhone(phone: string): boolean {
  if (!phone) return true;
  return (
    phone === '<unknown>' ||
    phone.toLowerCase() === 'unknown' ||
    phone.toLowerCase() === 'anonymous' ||
    phone === 'unavailable'
  );
}

function timeAgo(d: string): string {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'hozirgina';
  if (m < 60) return `${m} daq oldin`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} soat oldin`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days} kun oldin`;
  return `${Math.floor(days / 7)} hafta oldin`;
}

const STATUS_CONFIG: Record<
  string,
  { label: string; cls: string; icon: React.ReactNode }
> = {
  ringing: {
    label: 'rop_calls_status_ringing',
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800',
    icon: <Phone className="w-3.5 h-3.5" />,
  },
  answered: {
    label: 'rop_calls_status_answered',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800',
    icon: <PhoneCall className="w-3.5 h-3.5" />,
  },
  missed: {
    label: 'rop_calls_status_missed',
    cls: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800',
    icon: <PhoneMissed className="w-3.5 h-3.5" />,
  },
  busy: {
    label: 'rop_calls_status_busy',
    cls: 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/20 dark:text-orange-300 dark:border-orange-800',
    icon: <PhoneOff className="w-3.5 h-3.5" />,
  },
  no_answer: {
    label: 'rop_calls_status_no_answer',
    cls: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/40 dark:text-slate-400 dark:border-slate-700',
    icon: <PhoneOff className="w-3.5 h-3.5" />,
  },
  failed: {
    label: 'rop_calls_status_failed',
    cls: 'bg-red-50 text-red-600 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800',
    icon: <AlertCircle className="w-3.5 h-3.5" />,
  },
  cancelled: {
    label: 'rop_calls_status_cancelled',
    cls: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/40 dark:text-slate-400 dark:border-slate-700',
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

const CALLBACK_CONFIG: Record<string, { label: string; cls: string }> = {
  pending: {
    label: 'rop_calls_cb_pending',
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800',
  },
  called_back: {
    label: 'rop_calls_cb_called_back',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800',
  },
  not_needed: {
    label: 'rop_calls_cb_not_needed',
    cls: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/40 dark:text-slate-400 dark:border-slate-700',
  },
};

function StatCard({
  icon,
  label,
  value,
  bg,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  bg: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-4">
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center ${bg} shadow-sm`}
        >
          {icon}
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            {value}
          </p>
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-0.5">
            {label}
          </p>
        </div>
      </div>
    </div>
  );
}
export default function RopCallHistoryPage() {
  const phone = usePhoneOptional();
  const t = useT();
  const [activeTab, setActiveTab] = useState<TabType>('all');

  // All calls
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [callsTotal, setCallsTotal] = useState(0);
  const [callsPage, setCallsPage] = useState(1);
  const [callsLoading, setCallsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [operatorFilter, setOperatorFilter] = useState('');

  // Stats
  const [stats, setStats] = useState<CallStats | null>(null);

  // Missed calls
  const [missedCalls, setMissedCalls] = useState<CallRecord[]>([]);
  const [missedTotal, setMissedTotal] = useState(0);
  const [missedPage, setMissedPage] = useState(1);
  const [missedLoading, setMissedLoading] = useState(true);
  const [callbackFilter, setCallbackFilter] = useState('');

  // Operators
  const [operators, setOperators] = useState<Operator[]>([]);
  const [cbLoadingId, setCbLoadingId] = useState<string | null>(null);

  const limit = 20;

  // Stage 6.5: hydrate calls filters from the URL and mirror changes back.
  useEffect(() => {
    const u = readUrlFilters([
      'tab',
      'q',
      'status',
      'type',
      'date',
      'operator',
      'page',
      'mpage',
      'cb',
    ] as const);
    if (u.tab === 'all' || u.tab === 'missed') setActiveTab(u.tab);
    if (u.q) setSearchQuery(u.q);
    if (u.status) setStatusFilter(u.status);
    if (u.type) setTypeFilter(u.type);
    if (u.date) setDateFilter(u.date);
    if (u.operator) setOperatorFilter(u.operator);
    if (u.page) setCallsPage(parseUrlPage(u.page));
    if (u.mpage) setMissedPage(parseUrlPage(u.mpage));
    if (u.cb) setCallbackFilter(u.cb);
  }, []);
  useUrlFilters({
    tab: activeTab === 'all' ? '' : activeTab,
    q: searchQuery,
    status: statusFilter,
    type: typeFilter,
    date: dateFilter !== 'all' ? dateFilter : '',
    operator: operatorFilter,
    page: callsPage > 1 ? callsPage : '',
    mpage: missedPage > 1 ? missedPage : '',
    cb: callbackFilter,
  });

  const fetchOps = useCallback(async () => {
    try {
      const r = await ropApi.getOperators();
      const d = r.data;
      const arr = Array.isArray(d) ? d : d?.data || d?.operators || [];
      setOperators(
        arr.map((o: any) => ({
          id: o.id,
          fullName: o.fullName || o.username || '',
        })),
      );
    } catch {
      setOperators([]);
    }
  }, []);

  const fetchCalls = useCallback(async () => {
    setCallsLoading(true);
    try {
      const p: any = { page: callsPage, limit };
      if (searchQuery.trim()) p.search = searchQuery.trim();
      if (statusFilter) p.status = statusFilter;
      if (typeFilter) p.type = typeFilter;
      if (operatorFilter) p.operatorId = operatorFilter;
      if (dateFilter !== 'all') p.dateFilter = dateFilter;
      const r = await asteriskApi.getRecentCalls(p);
      const d = r.data || {};
      const arr = Array.isArray(d) ? d : d.data || d.calls || [];
      setCalls(arr);
      setCallsTotal(d.total || arr.length);
    } catch {
      setCalls([]);
      setCallsTotal(0);
    } finally {
      setCallsLoading(false);
    }
  }, [
    callsPage,
    searchQuery,
    statusFilter,
    typeFilter,
    operatorFilter,
    dateFilter,
  ]);

  const fetchStats = useCallback(async () => {
    try {
      const r = await asteriskApi.getCallStats(operatorFilter || undefined);
      setStats(r.data || null);
    } catch {
      setStats(null);
    }
  }, [operatorFilter]);

  const fetchMissed = useCallback(async () => {
    setMissedLoading(true);
    try {
      const p: any = { page: missedPage, limit };
      if (callbackFilter) p.callbackStatus = callbackFilter;
      const r = await asteriskApi.getMissedCalls(p);
      const d = r.data || {};
      const arr = Array.isArray(d) ? d : d.data || [];
      setMissedCalls(arr);
      setMissedTotal(d.total || arr.length);
    } catch {
      setMissedCalls([]);
      setMissedTotal(0);
    } finally {
      setMissedLoading(false);
    }
  }, [missedPage, callbackFilter]);

  const markCb = async (id: string) => {
    setCbLoadingId(id);
    try {
      await asteriskApi.markCallbackDone(id);
      fetchMissed();
    } catch {
    } finally {
      setCbLoadingId(null);
    }
  };

  const callBack = (c: CallRecord) => {
    if (!phone?.isRegistered || phone.callState !== 'idle') return;
    if (isUnknownPhone(c.leadPhone)) return;
    const n =
      c.leadName ||
      (c.lead
        ? `${c.lead.firstName || ''} ${c.lead.lastName || ''}`.trim()
        : '');
    phone.call(c.leadPhone, c.leadId || undefined, n);
    // Mark callback done only after call is initiated (not before)
    // Small delay to ensure the call starts before marking
    setTimeout(() => markCb(c.id), 2000);
  };

  useEffect(() => {
    fetchOps();
  }, [fetchOps]);
  useEffect(() => {
    if (activeTab === 'all') {
      fetchCalls();
      fetchStats();
    }
  }, [fetchCalls, fetchStats, activeTab]);
  useEffect(() => {
    if (activeTab === 'missed') fetchMissed();
  }, [fetchMissed, activeTab]);
  useEffect(() => {
    setCallsPage(1);
  }, [searchQuery, statusFilter, typeFilter, operatorFilter, dateFilter]);
  useEffect(() => {
    setMissedPage(1);
  }, [callbackFilter]);

  const tp = Math.ceil(callsTotal / limit) || 1;
  const mtp = Math.ceil(missedTotal / limit) || 1;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Headphones className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
              {t('rop_calls_title')}
                </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {t('rop_calls_subtitle')}
                </p>
          </div>
        </div>
        <button
          onClick={() => {
            fetchCalls();
            fetchStats();
            fetchMissed();
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-750 transition shadow-sm hover:shadow-md"
        >
          <RefreshCw className="w-4 h-4" /> {t('rop_calls_refresh')}
        </button>
      </div>
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard
            icon={<Phone className="w-5 h-5 text-blue-600" />}
            label={t('rop_calls_stat_total')}
            value={stats.total}
            bg="bg-blue-100 dark:bg-blue-900/30"
          />
          <StatCard
            icon={<PhoneCall className="w-5 h-5 text-emerald-600" />}
            label={t('rop_calls_stat_answered')}
            value={stats.answered}
            bg="bg-emerald-100 dark:bg-emerald-900/30"
          />
          <StatCard
            icon={<PhoneMissed className="w-5 h-5 text-red-500" />}
            label={t('rop_calls_stat_missed')}
            value={stats.missed}
            bg="bg-red-100 dark:bg-red-900/30"
          />
          <StatCard
            icon={<ArrowDownLeft className="w-5 h-5 text-indigo-600" />}
            label={t('rop_calls_stat_incoming')}
            value={stats.incoming}
            bg="bg-indigo-100 dark:bg-indigo-900/30"
          />
          <StatCard
            icon={<ArrowUpRight className="w-5 h-5 text-violet-600" />}
            label={t('rop_calls_stat_outgoing')}
            value={stats.outgoing}
            bg="bg-violet-100 dark:bg-violet-900/30"
          />
          <StatCard
            icon={<Timer className="w-5 h-5 text-purple-600" />}
            label={t('rop_calls_stat_avg')}
            value={fmtDur(stats.avgDuration)}
            bg="bg-purple-100 dark:bg-purple-900/30"
          />
        </div>
      )}
      <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <div className="flex border-b border-gray-100 dark:border-gray-800 px-2 pt-2">
          <button
            onClick={() => setActiveTab('all')}
            className={`flex items-center gap-2.5 px-5 py-3 text-sm font-semibold rounded-t-xl transition ${
              activeTab === 'all'
                ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-b-2 border-blue-500'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50'
            }`}
          >
            <Phone className="w-4 h-4" />
            {t('rop_calls_tab_all')}
              <span
              className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                activeTab === 'all'
                  ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                  : 'bg-gray-100 dark:bg-gray-800 text-gray-500'
              }`}
            >
              {callsTotal}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('missed')}
            className={`flex items-center gap-2.5 px-5 py-3 text-sm font-semibold rounded-t-xl transition ${
              activeTab === 'missed'
                ? 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-b-2 border-red-500'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/50'
            }`}
          >
            <PhoneMissed className="w-4 h-4" />
            {t('rop_calls_tab_missed')}
              {missedTotal > 0 && (
              <span
                className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                  activeTab === 'missed'
                    ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300'
                    : 'bg-red-50 dark:bg-red-900/30 text-red-500'
                }`}
              >
                {missedTotal}
              </span>
            )}
          </button>
        </div>
        {activeTab === 'all' && (
          <div className="p-5">
            <div className="flex flex-wrap gap-3 mb-5">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder={t('rop_calls_search_ph')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-11 pr-4 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
                />
              </div>
              <select
                value={operatorFilter}
                onChange={(e) => setOperatorFilter(e.target.value)}
                className="px-4 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white cursor-pointer hover:border-gray-300 dark:hover:border-gray-600 transition"
              >
                <option value="">{t('rop_calls_all_operators')}</option>
                {operators.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.fullName}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-4 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white cursor-pointer hover:border-gray-300 dark:hover:border-gray-600 transition"
              >
                <option value="">{t('rop_calls_all_statuses')}</option>
                <option value="answered">{t('rop_calls_status_answered')}</option>
                <option value="missed">{t('rop_calls_status_missed')}</option>
                <option value="no_answer">{t('rop_calls_status_no_answer')}</option>
                <option value="busy">{t('rop_calls_status_busy')}</option>
                <option value="failed">{t('rop_calls_status_failed')}</option>
                <option value="cancelled">{t('rop_calls_status_cancelled')}</option>
              </select>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-4 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white cursor-pointer hover:border-gray-300 dark:hover:border-gray-600 transition"
              >
                <option value="">{t('rop_calls_all_types')}</option>
                <option value="incoming">{t('rop_calls_type_incoming')}</option>
                <option value="outgoing">{t('rop_calls_type_outgoing')}</option>
              </select>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-4 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white cursor-pointer hover:border-gray-300 dark:hover:border-gray-600 transition"
              >
                <option value="all">{t('rop_calls_all_time')}</option>
                <option value="today">{t('rop_calls_today')}</option>
                <option value="week">{t('rop_calls_week')}</option>
                <option value="month">{t('rop_calls_month')}</option>
              </select>
            </div>

            {callsLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <LoadingSpinner />
                <p className="text-sm text-gray-400">{t('rop_calls_loading')}</p>
              </div>
            ) : calls.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                  <Phone className="w-7 h-7 text-gray-300 dark:text-gray-600" />
                </div>
                <p className="text-gray-500 dark:text-gray-400 font-medium">
                  {t('rop_calls_not_found')}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  {t('rop_calls_filter_change')}
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50/80 dark:bg-gray-800/60">
                          <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Vaqt
                          </th>
                          <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Tur
                          </th>
                          <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Holat
                          </th>
                          <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Operator
                          </th>
                          <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Abonent
                          </th>
                          <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Davomiylik
                          </th>
                          <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Audio yozuv
                          </th>
                          <th className="px-4 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Izoh
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60">
                        {calls.map((c) => {
                          const sc =
                            STATUS_CONFIG[c.status] || STATUS_CONFIG.failed;
                          const operName =
                            c.operatorName || c.operator?.fullName || '';
                          const leadName =
                            c.leadName ||
                            (c.lead
                              ? `${c.lead.firstName || ''} ${c.lead.lastName || ''}`.trim()
                              : '');
                          const hasRec =
                            c.duration > 0 &&
                            (c.recordingPath || c.status === 'answered');

                          return (
                            <tr
                              key={c.id}
                              className="hover:bg-blue-50/30 dark:hover:bg-gray-800/30 transition-colors"
                            >
                              <td className="px-4 py-3.5">
                                <div className="text-sm font-medium text-gray-900 dark:text-white">
                                  {fmtDate(c.createdAt)}
                                </div>
                                <div className="text-xs text-gray-400 mt-0.5">
                                  {fmtTime(c.createdAt)}
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                {c.type === 'incoming' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-blue-50 text-blue-700 border border-blue-100 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800">
                                    <ArrowDownLeft className="w-3.5 h-3.5" />{' '}
                                    {t('rop_calls_type_incoming')}
              </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800">
                                    <ArrowUpRight className="w-3.5 h-3.5" />{' '}
                                    {t('rop_calls_type_outgoing')}
              </span>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border ${sc.cls}`}
                                >
                                  {sc.icon} {t(sc.label as Parameters<typeof t>[0])}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                {operName ? (
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-xs font-bold shadow-sm">
                                      {operName
                                        .split(' ')
                                        .map((w: string) => w[0])
                                        .join('')
                                        .slice(0, 2)
                                        .toUpperCase()}
                                    </div>
                                    <span className="text-sm text-gray-800 dark:text-gray-200 font-medium truncate max-w-[120px]">
                                      {operName}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-400 italic">
                                    {t('rop_calls_unassigned')}
            </span>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <div
                                  className={`text-sm font-semibold ${isUnknownPhone(c.leadPhone) ? 'text-gray-400 dark:text-gray-500 italic' : 'text-gray-900 dark:text-white'}`}
                                >
                                  {fmtPhone(c.leadPhone)}
                                </div>
                                {leadName && (
                                  <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate max-w-[180px]">
                                    {leadName}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 text-sm font-mono ${c.duration > 0 ? 'text-gray-800 dark:text-gray-200' : 'text-gray-400'}`}
                                >
                                  <Timer className="w-3.5 h-3.5 text-gray-400" />
                                  {fmtDur(c.duration)}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                {hasRec ? (
                                  <div className="max-w-[280px]">
                                    <VoicePlayer
                                      callId={c.id}
                                      recordingPath={c.recordingPath}
                                      duration={c.duration}
                                    />
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-300 dark:text-gray-600">
                                    —
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[120px] block">
                                  {c.comment || '—'}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-5">
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    <span className="font-semibold text-gray-700 dark:text-gray-300">
                      {(callsPage - 1) * limit + 1}–
                      {Math.min(callsPage * limit, callsTotal)}
                    </span>{' '}
                    / {callsTotal} {t('rop_calls_pagination')}
                    </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setCallsPage((p) => Math.max(1, p - 1))}
                      disabled={callsPage <= 1}
                      className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-gray-750 transition shadow-sm disabled:shadow-none"
                    >
                      <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                    </button>
                    <span className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 min-w-[70px] text-center">
                      {callsPage} / {tp}
                    </span>
                    <button
                      onClick={() => setCallsPage((p) => Math.min(tp, p + 1))}
                      disabled={callsPage >= tp}
                      className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-gray-750 transition shadow-sm disabled:shadow-none"
                    >
                      <ChevronRight className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
        {activeTab === 'missed' && (
          <div className="p-5">
            <div className="flex items-center gap-3 mb-5">
              <select
                value={callbackFilter}
                onChange={(e) => setCallbackFilter(e.target.value)}
                className="px-4 py-2.5 text-sm rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white cursor-pointer hover:border-gray-300 dark:hover:border-gray-600 transition"
              >
                <option value="">{t('rop_calls_all_callbacks')}</option>
                <option value="pending">{t('rop_calls_cb_pending')}</option>
                <option value="called_back">{t('rop_calls_cb_called_back')}</option>
              </select>
              <button
                onClick={fetchMissed}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-750 transition shadow-sm"
              >
                <RefreshCw className="w-4 h-4" /> {t('rop_calls_refresh')}
              </button>
            </div>

            {missedLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <LoadingSpinner />
                <p className="text-sm text-gray-400">{t('rop_calls_loading')}</p>
              </div>
            ) : missedCalls.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-900/20 flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7 text-emerald-400" />
                </div>
                <p className="text-gray-500 dark:text-gray-400 font-medium">
                  {t('rop_calls_no_missed')}
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  {t('rop_calls_all_answered')}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {missedCalls.map((c) => {
                  const isPending = c.callbackStatus === 'pending';
                  const isDone = c.callbackStatus === 'called_back';
                  const leadName =
                    c.leadName ||
                    (c.lead
                      ? `${c.lead?.firstName || ''} ${c.lead?.lastName || ''}`.trim()
                      : '');
                  const assignedOperator = c.lead?.operator
                    ? `${c.lead.operator.firstName || ''} ${c.lead.operator.lastName || ''}`.trim()
                    : '';
                  const cbCfg =
                    c.callbackStatus && c.callbackStatus !== 'none'
                      ? CALLBACK_CONFIG[c.callbackStatus]
                      : null;

                  return (
                    <div
                      key={c.id}
                      className={`group relative rounded-2xl border transition hover:shadow-md ${
                        isPending
                          ? 'border-amber-200 dark:border-amber-800/60 bg-gradient-to-r from-amber-50/80 to-white dark:from-amber-900/10 dark:to-gray-900'
                          : isDone
                            ? 'border-emerald-200 dark:border-emerald-800/60 bg-gradient-to-r from-emerald-50/60 to-white dark:from-emerald-900/10 dark:to-gray-900'
                            : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900'
                      }`}
                    >
                      <div className="flex items-center gap-4 p-5">
                        <div
                          className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center shadow-sm ${
                            isPending
                              ? 'bg-gradient-to-br from-red-400 to-red-600'
                              : isDone
                                ? 'bg-gradient-to-br from-emerald-400 to-emerald-600'
                                : 'bg-gradient-to-br from-gray-300 to-gray-500'
                          }`}
                        >
                          <PhoneMissed className="w-5 h-5 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 flex-wrap">
                            <span
                              className={`text-base font-bold ${isUnknownPhone(c.leadPhone) ? 'text-gray-400 italic' : 'text-gray-900 dark:text-white'}`}
                            >
                              {fmtPhone(c.leadPhone)}
                            </span>
                            {leadName && (
                              <span className="text-sm text-gray-500 dark:text-gray-400">
                                — {leadName}
                              </span>
                            )}
                            {assignedOperator && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20">
                                <Headphones className="w-3 h-3" />
                                {assignedOperator}
                              </span>
                            )}
                            {cbCfg && (
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cbCfg.cls}`}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="w-3 h-3" />
                                ) : (
                                  <Clock className="w-3 h-3" />
                                )}
                                {t(cbCfg.label as Parameters<typeof t>[0])}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-4 mt-2 text-xs text-gray-500 dark:text-gray-400">
                            <span className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" />
                              {fmtDate(c.createdAt)} {fmtTime(c.createdAt)}
                            </span>
                            <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                            <span className="text-gray-400">
                              {timeAgo(c.createdAt)}
                            </span>
                            {c.callbackAt && isDone && (
                              <>
                                <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-gray-600" />
                                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 font-medium">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {t('rop_calls_cb_called_back')}: {fmtDate(c.callbackAt)}{' '}
                                  {fmtTime(c.callbackAt)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 flex-shrink-0">
                          {isPending &&
                            phone?.isRegistered &&
                            phone.callState === 'idle' &&
                            !isUnknownPhone(c.leadPhone) && (
                              <button
                                onClick={() => callBack(c)}
                                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white transition shadow-md shadow-emerald-500/20 hover:shadow-lg hover:shadow-emerald-500/30 active:scale-95"
                              >
                                <PhoneForwarded className="w-4 h-4" />{' '}
                                {t('rop_calls_connect')}
          </button>
                            )}
                          {isPending && (
                            <button
                              onClick={() => markCb(c.id)}
                              disabled={cbLoadingId === c.id}
                              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-750 disabled:opacity-40 transition shadow-sm"
                            >
                              {cbLoadingId === c.id ? (
                                <LoadingSpinner />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                              )}
                              {t('rop_calls_mark_connected')}
      </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                {missedTotal > limit && (
                  <div className="flex items-center justify-between pt-4">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      <span className="font-semibold text-gray-700 dark:text-gray-300">
                        {missedTotal}
                      </span>{' '}
                      {t('rop_calls_pagination')}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setMissedPage((p) => Math.max(1, p - 1))}
                        disabled={missedPage <= 1}
                        className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-gray-750 transition shadow-sm"
                      >
                        <ChevronLeft className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                      </button>
                      <span className="px-4 py-2 text-sm font-semibold text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 min-w-[70px] text-center">
                        {missedPage} / {mtp}
                      </span>
                      <button
                        onClick={() =>
                          setMissedPage((p) => Math.min(mtp, p + 1))
                        }
                        disabled={missedPage >= mtp}
                        className="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 disabled:opacity-30 hover:bg-gray-50 dark:hover:bg-gray-750 transition shadow-sm"
                      >
                        <ChevronRight className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
