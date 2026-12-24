'use client';

import { useEffect, useState, useCallback } from 'react';
import { LoadingSpinner, VoicePlayer } from '@/components/ui';
import { asteriskApi, ceoApi } from '@/lib/api';
import { useUrlFilters, readUrlFilters, parseUrlPage } from '@/lib/use-url-filters';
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
  AlertCircle,
  Headphones,
  XCircle,
  CheckCircle2,
} from 'lucide-react';

interface CallRecord {
  id: string;
  operatorId?: string;
  operatorName?: string;
  leadId?: string;
  leadName?: string;
  leadPhone: string;
  type: 'incoming' | 'outgoing';
  status: string;
  duration: number;
  recordingPath?: string | null;
  comment?: string | null;
  createdAt: string;
  answeredAt?: string | null;
  endedAt?: string | null;
  callbackStatus?: string;
  operator?: { id: string; fullName: string };
  lead?: { id: string; firstName?: string; lastName?: string; phone?: string };
}

interface CallStats {
  total: number;
  answered: number;
  missed: number;
  busy?: number;
  incoming?: number;
  outgoing?: number;
  avgDuration: number;
  totalDuration: number;
}

interface Operator {
  id: string;
  fullName: string;
}

type TabType = 'all' | 'missed';

/* helpers */
function fmtDur(s: number): string {
  if (!s) return '\u2014';
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

function fmtTime(d: string): string {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtDate(d: string): string {
  if (!d) return '';
  const date = new Date(d);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Bugun';
  if (date.toDateString() === yesterday.toDateString()) return 'Kecha';
  return date.toLocaleDateString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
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

/* status config */
const STATUS_CONFIG: Record<
  string,
  { label: string; cls: string; icon: React.ReactNode }
> = {
  ringing: {
    label: 'ceo_calls_status_ringing',
    cls: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/40',
    icon: <Phone className="w-3.5 h-3.5" />,
  },
  answered: {
    label: 'ceo_calls_status_answered',
    cls: 'bg-[var(--success-soft)] text-[var(--econ-positive)] border-[var(--success)]/40',
    icon: <PhoneCall className="w-3.5 h-3.5" />,
  },
  missed: {
    label: 'ceo_calls_status_missed',
    cls: 'bg-[var(--error-soft)] text-[var(--econ-negative)] border-[var(--error)]/40',
    icon: <PhoneMissed className="w-3.5 h-3.5" />,
  },
  busy: {
    label: 'ceo_calls_status_busy',
    cls: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/40',
    icon: <PhoneOff className="w-3.5 h-3.5" />,
  },
  no_answer: {
    label: 'ceo_calls_status_no_answer',
    cls: 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-primary)]',
    icon: <PhoneOff className="w-3.5 h-3.5" />,
  },
  failed: {
    label: 'ceo_calls_status_failed',
    cls: 'bg-[var(--error-soft)] text-[var(--econ-negative)] border-[var(--error)]/40',
    icon: <AlertCircle className="w-3.5 h-3.5" />,
  },
  cancelled: {
    label: 'ceo_calls_status_cancelled',
    cls: 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-primary)]',
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

const CALLBACK_CONFIG: Record<string, { label: string; cls: string }> = {
  pending: {
    label: 'ceo_calls_cb_pending',
    cls: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/40',
  },
  called_back: {
    label: 'ceo_calls_cb_called_back',
    cls: 'bg-[var(--success-soft)] text-[var(--econ-positive)] border-[var(--success)]/40',
  },
  not_needed: {
    label: 'ceo_calls_cb_not_needed',
    cls: 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-primary)]',
  },
};

/* stat card */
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
    <div className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-4">
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center ${bg} shadow-sm`}
        >
          {icon}
        </div>
        <div>
          <p className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
            {value}
          </p>
          <p className="text-xs font-medium text-[var(--text-secondary)] mt-0.5">
            {label}
          </p>
        </div>
      </div>
    </div>
  );
}

/* main page */
export default function CeoCallsPage() {
  const t = useT();
  const [activeTab, setActiveTab] = useState<TabType>('all');

  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [callsTotal, setCallsTotal] = useState(0);
  const [callsPage, setCallsPage] = useState(1);
  const [callsLoading, setCallsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [operatorFilter, setOperatorFilter] = useState('');

  const [stats, setStats] = useState<CallStats | null>(null);

  const [missedCalls, setMissedCalls] = useState<CallRecord[]>([]);
  const [missedTotal, setMissedTotal] = useState(0);
  const [missedPage, setMissedPage] = useState(1);
  const [missedLoading, setMissedLoading] = useState(true);

  const [operators, setOperators] = useState<Operator[]>([]);

  const limit = 25;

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
    ] as const);
    if (u.tab === 'all' || u.tab === 'missed') setActiveTab(u.tab);
    if (u.q) setSearchQuery(u.q);
    if (u.status) setStatusFilter(u.status);
    if (u.type) setTypeFilter(u.type);
    if (u.date) setDateFilter(u.date);
    if (u.operator) setOperatorFilter(u.operator);
    if (u.page) setCallsPage(parseUrlPage(u.page));
    if (u.mpage) setMissedPage(parseUrlPage(u.mpage));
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
  });

  const fetchOperators = useCallback(async () => {
    try {
      const r = await ceoApi.getOperators();
      const d = r.data?.data || r.data || [];
      setOperators(
        Array.isArray(d)
          ? d.map((o: any) => ({
              id: o.id,
              fullName: o.fullName || o.username || '',
            }))
          : [],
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
      const r = await asteriskApi.getCallStats(
        operatorFilter || undefined,
        dateFilter !== 'all' ? dateFilter : undefined,
      );
      const d = r.data || {};
      setStats({
        total: d.total || d.totalCalls || 0,
        answered: d.answered || d.answeredCalls || 0,
        missed: d.missed || d.missedCalls || 0,
        incoming: d.incoming || 0,
        outgoing: d.outgoing || 0,
        avgDuration: d.avgDuration || d.averageDuration || 0,
        totalDuration: d.totalDuration || 0,
      });
    } catch {
      setStats(null);
    }
  }, [operatorFilter, dateFilter]);

  const fetchMissed = useCallback(async () => {
    setMissedLoading(true);
    try {
      const p: any = { page: missedPage, limit };
      if (dateFilter !== 'all') p.dateFilter = dateFilter;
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
  }, [missedPage, dateFilter]);

  useEffect(() => {
    fetchOperators();
  }, [fetchOperators]);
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
  }, [dateFilter]);

  const tp = Math.ceil(callsTotal / limit) || 1;
  const mtp = Math.ceil(missedTotal / limit) || 1;

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[var(--success)] to-[var(--success)] flex items-center justify-center shadow-lg ">
            <Headphones className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">
              {t('ceo_calls_title')}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              {t('ceo_calls_subtitle')}
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            fetchCalls();
            fetchStats();
            fetchMissed();
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition shadow-sm hover:shadow-md"
        >
          <RefreshCw className="w-4 h-4" /> {t('ceo_calls_refresh')}
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard
            icon={<Phone className="w-5 h-5 text-[var(--accent-primary)]" />}
            label={t('ceo_calls_stat_total')}
            value={stats.total}
            bg="bg-[var(--accent-muted)]"
          />
          <StatCard
            icon={<PhoneCall className="w-5 h-5 text-[var(--econ-positive)]" />}
            label={t('ceo_calls_stat_answered')}
            value={stats.answered}
            bg="bg-[var(--success-soft)]"
          />
          <StatCard
            icon={<PhoneMissed className="w-5 h-5 text-[var(--econ-negative)]" />}
            label={t('ceo_calls_stat_missed')}
            value={stats.missed}
            bg="bg-[var(--error-soft)]"
          />
          <StatCard
            icon={<ArrowDownLeft className="w-5 h-5 text-[var(--accent-primary)]" />}
            label={t('ceo_calls_stat_incoming')}
            value={stats.incoming || 0}
            bg="bg-[var(--accent-muted)]"
          />
          <StatCard
            icon={<ArrowUpRight className="w-5 h-5 text-[var(--accent-primary)]" />}
            label={t('ceo_calls_stat_outgoing')}
            value={stats.outgoing || 0}
            bg="bg-[var(--accent-muted)]"
          />
          <StatCard
            icon={<Timer className="w-5 h-5 text-[var(--accent-primary)]" />}
            label={t('ceo_calls_stat_avg')}
            value={fmtDur(stats.avgDuration)}
            bg="bg-[var(--accent-muted)]"
          />
        </div>
      )}

      {/* Tabs + Content */}
      <div
        className="rounded-2xl border border-[var(--border-primary)] overflow-hidden"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="flex border-b border-[var(--border-primary)] px-3 pt-2">
          <button
            onClick={() => setActiveTab('all')}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition ${activeTab === 'all' ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] border-b-2 border-[var(--accent-primary)]/40' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'}`}
          >
            <Phone className="w-4 h-4" />
            {t('ceo_calls_tab_all')}
            <span
              className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${activeTab === 'all' ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)]' : 'bg-[var(--bg-surface)] text-[var(--text-dim)]'}`}
            >
              {callsTotal}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('missed')}
            className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-t-xl transition ${activeTab === 'missed' ? 'bg-[var(--error-soft)] text-[var(--econ-negative)] border-b-2 border-[var(--error)]/40' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'}`}
          >
            <PhoneMissed className="w-4 h-4" />
            {t('ceo_calls_tab_missed')}
            {missedTotal > 0 && (
              <span
                className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${activeTab === 'missed' ? 'bg-[var(--error-soft)] text-[var(--econ-negative)]' : 'bg-[var(--error-soft)] text-[var(--econ-negative)]'}`}
              >
                {missedTotal}
              </span>
            )}
          </button>
        </div>

        {/* All Calls */}
        {activeTab === 'all' && (
          <div className="p-4 sm:p-5">
            <div className="flex flex-col gap-3 mb-5">
              {/* Search + filters row */}
              <div className="flex flex-wrap gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="text"
                    placeholder={t('ceo_calls_search_ph')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 transition"
                  />
                </div>
                <select
                  value={operatorFilter}
                  onChange={(e) => setOperatorFilter(e.target.value)}
                  className="px-3 py-2.5 text-sm rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 transition"
                >
                  <option value="">{t('ceo_calls_all_operators')}</option>
                  {operators.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.fullName}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2.5 text-sm rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 transition"
                >
                  <option value="">{t('ceo_calls_all_statuses')}</option>
                  <option value="answered">
                    {t('ceo_calls_status_answered')}
                  </option>
                  <option value="no_answer">
                    {t('ceo_calls_status_no_answer')}
                  </option>
                  <option value="busy">{t('ceo_calls_status_busy')}</option>
                  <option value="failed">{t('ceo_calls_status_failed')}</option>
                  <option value="missed">{t('ceo_calls_status_missed')}</option>
                  <option value="cancelled">
                    {t('ceo_calls_status_cancelled')}
                  </option>
                </select>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="px-3 py-2.5 text-sm rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 transition"
                >
                  <option value="">{t('ceo_calls_all_types')}</option>
                  <option value="incoming">
                    {t('ceo_calls_type_incoming')}
                  </option>
                  <option value="outgoing">
                    {t('ceo_calls_type_outgoing')}
                  </option>
                </select>
              </div>
              {/* Date filter pills */}
              <div className="flex items-center gap-1.5">
                {[
                  { key: 'all', label: t('ceo_calls_all_time') },
                  { key: 'today', label: t('ceo_calls_today') },
                  { key: 'week', label: t('ceo_calls_week') },
                  { key: 'month', label: t('ceo_calls_month') },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setDateFilter(opt.key)}
                    className={`px-3.5 py-1.5 text-[11px] font-semibold rounded-lg transition ${dateFilter === opt.key ? 'bg-[var(--accent-muted)] text-white shadow-sm ' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {callsLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <LoadingSpinner />
                <p className="text-sm text-[var(--text-dim)]">
                  {t('ceo_calls_loading')}
                </p>
              </div>
            ) : calls.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <div className="w-16 h-16 rounded-2xl bg-[var(--bg-surface)] flex items-center justify-center">
                  <Phone className="w-7 h-7 text-[var(--text-dim)]" />
                </div>
                <p
                  className="font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {t('ceo_calls_not_found')}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-dim)' }}>
                  {t('ceo_calls_filter_change')}
                </p>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-[var(--border-primary)] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr style={{ background: 'var(--bg-surface)' }}>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Vaqt
                          </th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Tur
                          </th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Holat
                          </th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Operator
                          </th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Abonent
                          </th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Davomiylik
                          </th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Audio yozuv
                          </th>
                          <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-dim)] uppercase tracking-wider">
                            Izoh
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-primary)]">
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
                              className="hover:bg-[var(--bg-hover)] transition-colors"
                            >
                              <td className="px-4 py-3.5">
                                <div className="text-sm font-medium text-[var(--text-primary)]">
                                  {fmtDate(c.createdAt)}
                                </div>
                                <div className="text-xs text-[var(--text-dim)] mt-0.5">
                                  {fmtTime(c.createdAt)}
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                {c.type === 'incoming' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40">
                                    <ArrowDownLeft className="w-3.5 h-3.5" />{' '}
                                    {t('ceo_calls_type_incoming')}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-[var(--success-soft)] text-[var(--econ-positive)] border border-[var(--success)]/40">
                                    <ArrowUpRight className="w-3.5 h-3.5" />{' '}
                                    {t('ceo_calls_type_outgoing')}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border ${sc.cls}`}
                                >
                                  {sc.icon} {t(sc.label)}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                {operName ? (
                                  <div className="flex items-center gap-2.5">
                                    {(() => {
                                      const ini =
                                        operName
                                          .split(' ')
                                          .map((w: string) => w[0])
                                          .join('')
                                          .slice(0, 2)
                                          .toUpperCase() || '?';
                                      return (
                                        <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--accent-muted)] text-[var(--accent-primary)] font-bold text-xs flex-shrink-0 border border-[var(--border-primary)]">
                                          {ini}
                                        </div>
                                      );
                                    })()}
                                    <span className="text-sm text-[var(--text-primary)] font-medium truncate max-w-[120px]">
                                      {operName}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-[var(--text-dim)] italic">
                                    {t('ceo_calls_unassigned')}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <div
                                  className={`text-sm font-semibold ${isUnknownPhone(c.leadPhone) ? 'text-[var(--text-dim)] italic' : 'text-[var(--text-primary)]'}`}
                                >
                                  {fmtPhone(c.leadPhone)}
                                </div>
                                {leadName && (
                                  <div className="text-xs text-[var(--text-secondary)] mt-0.5 truncate max-w-[180px]">
                                    {leadName}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <span
                                  className={`inline-flex items-center gap-1.5 text-sm font-mono ${c.duration > 0 ? 'text-[var(--text-primary)]' : 'text-[var(--text-dim)]'}`}
                                >
                                  <Timer className="w-3.5 h-3.5 text-[var(--text-dim)]" />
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
                                  <span className="text-xs text-[var(--text-dim)]">
                                    {'\u2014'}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3.5">
                                <span className="text-xs text-[var(--text-secondary)] truncate max-w-[120px] block">
                                  {c.comment || '\u2014'}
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
                  <p className="text-sm text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {(callsPage - 1) * limit + 1}
                      {'\u2013'}
                      {Math.min(callsPage * limit, callsTotal)}
                    </span>{' '}
                    / {callsTotal} ta yozuv
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setCallsPage((p) => Math.max(1, p - 1))}
                      disabled={callsPage <= 1}
                      className="p-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] disabled:opacity-30 hover:bg-[var(--bg-hover)] transition shadow-sm disabled:shadow-none"
                    >
                      <ChevronLeft className="w-4 h-4 text-[var(--text-secondary)]" />
                    </button>
                    <span className="px-4 py-2 text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-surface)] rounded-xl border border-[var(--border-primary)] min-w-[70px] text-center">
                      {callsPage} / {tp}
                    </span>
                    <button
                      onClick={() => setCallsPage((p) => Math.min(tp, p + 1))}
                      disabled={callsPage >= tp}
                      className="p-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] disabled:opacity-30 hover:bg-[var(--bg-hover)] transition shadow-sm disabled:shadow-none"
                    >
                      <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Missed Calls */}
        {activeTab === 'missed' && (
          <div className="p-5">
            <div className="flex flex-wrap items-center gap-3 mb-5">
              <button
                onClick={fetchMissed}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition shadow-sm"
              >
                <RefreshCw className="w-4 h-4" /> {t('ceo_calls_refresh')}
              </button>
              <div className="flex items-center gap-1.5">
                {[
                  { key: 'all', label: t('ceo_calls_all_time') },
                  { key: 'today', label: t('ceo_calls_today') },
                  { key: 'week', label: t('ceo_calls_week') },
                  { key: 'month', label: t('ceo_calls_month') },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setDateFilter(opt.key)}
                    className={`px-3.5 py-1.5 text-[11px] font-semibold rounded-lg transition ${dateFilter === opt.key ? 'bg-[var(--accent-muted)] text-white shadow-sm ' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] border border-[var(--border-primary)]'}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {missedLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <LoadingSpinner />
                <p className="text-sm text-[var(--text-dim)]">
                  {t('ceo_calls_loading')}
                </p>
              </div>
            ) : missedCalls.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 gap-3">
                <div className="w-16 h-16 rounded-2xl bg-[var(--success-soft)] flex items-center justify-center">
                  <CheckCircle2 className="w-7 h-7 text-[var(--econ-positive)]" />
                </div>
                <p className="text-[var(--text-secondary)] font-medium">
                  O&#39;tkazib yuborilgan qo&#39;ng&#39;iroqlar yo&#39;q
                </p>
                <p className="text-xs text-[var(--text-dim)]">
                  Barcha qo&#39;ng&#39;iroqlarga javob berilgan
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
                  const cbCfg =
                    c.callbackStatus && c.callbackStatus !== 'none'
                      ? CALLBACK_CONFIG[c.callbackStatus]
                      : null;
                  return (
                    <div
                      key={c.id}
                      className={`group relative rounded-2xl border transition hover:shadow-md ${isPending ? 'border-[var(--warning)]/40 bg-gradient-to-r from-[var(--warning)] to-transparent' : isDone ? 'border-[var(--success)]/40 bg-gradient-to-r from-[var(--success)] to-transparent' : 'border-[var(--border-primary)] bg-[var(--bg-card)]'}`}
                    >
                      <div className="flex items-center gap-4 p-5">
                        <div
                          className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center shadow-sm ${isPending ? 'bg-gradient-to-br from-[var(--error)] to-[var(--error)]' : isDone ? 'bg-gradient-to-br from-[var(--success)] to-[var(--success)]' : 'bg-gradient-to-br from-gray-300 to-gray-500'}`}
                        >
                          <PhoneMissed className="w-5 h-5 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 flex-wrap">
                            <span
                              className={`text-base font-bold ${isUnknownPhone(c.leadPhone) ? 'text-[var(--text-dim)] italic' : 'text-[var(--text-primary)]'}`}
                            >
                              {fmtPhone(c.leadPhone)}
                            </span>
                            {leadName && (
                              <span className="text-sm text-[var(--text-secondary)]">
                                {'\u2014'} {leadName}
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
                                {t(cbCfg.label)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-4 mt-2 text-xs text-[var(--text-secondary)]">
                            <span className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5" />
                              {fmtDate(c.createdAt)} {fmtTime(c.createdAt)}
                            </span>
                            <span className="w-1 h-1 rounded-full bg-[var(--border-secondary)]" />
                            <span className="text-[var(--text-dim)]">
                              {timeAgo(c.createdAt)}
                            </span>
                            {(c.operatorName || c.operator?.fullName) && (
                              <>
                                <span className="w-1 h-1 rounded-full bg-[var(--border-secondary)]" />
                                <span className="flex items-center gap-1.5">
                                  <Headphones className="w-3.5 h-3.5" />
                                  {c.operatorName || c.operator?.fullName}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {missedTotal > limit && (
                  <div className="flex items-center justify-between pt-4">
                    <p className="text-sm text-[var(--text-secondary)]">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {missedTotal}
                      </span>{' '}
                      ta yozuv
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setMissedPage((p) => Math.max(1, p - 1))}
                        disabled={missedPage <= 1}
                        className="p-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] disabled:opacity-30 hover:bg-[var(--bg-hover)] transition shadow-sm"
                      >
                        <ChevronLeft className="w-4 h-4 text-[var(--text-secondary)]" />
                      </button>
                      <span className="px-4 py-2 text-sm font-semibold text-[var(--text-primary)] bg-[var(--bg-surface)] rounded-xl border border-[var(--border-primary)] min-w-[70px] text-center">
                        {missedPage} / {mtp}
                      </span>
                      <button
                        onClick={() =>
                          setMissedPage((p) => Math.min(mtp, p + 1))
                        }
                        disabled={missedPage >= mtp}
                        className="p-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] disabled:opacity-30 hover:bg-[var(--bg-hover)] transition shadow-sm"
                      >
                        <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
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
