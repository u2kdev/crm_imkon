'use client';
import { formatLocalDateTimeInput } from '@/lib/date';
import toast from 'react-hot-toast';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { operatorApi, asteriskApi } from '@/lib/api';
import { useUrlFilters, readUrlFilters, parseUrlPage } from '@/lib/use-url-filters';
import { VoicePlayer } from '@/components/ui';
import { PostCallLeadModal } from '@/components/ui/PostCallLeadModal';
import { usePhoneOptional } from '@/contexts/PhoneContext';
import type { QueuedLead } from '@/contexts/PhoneContext';
import {
  Phone,
  PhoneCall,
  PhoneOff,
  PhoneMissed,
  PhoneOutgoing,
  Search,
  Clock,
  User,
  X,
  Loader2,
  CheckCircle,
  AlertCircle,
  BarChart3,
  RefreshCw,
  Users,
  PhoneForwarded,
  Wifi,
  WifiOff,
  Signal,
  ArrowUpRight,
  ArrowDownLeft,
  Timer,
  Volume2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  Send,
  XCircle,
  Play,
  Pause,
  ListMusic,
  Zap,
  Briefcase,
  Upload,
  Copy,
  ClipboardCheck,
} from 'lucide-react';
import { FlagIcon } from '@/components/ui/FlagIcon';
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
  callbackStatus: string | null;
  callbackOperatorId: string | null;
  callbackAt: string | null;
  lead?: { firstName?: string; lastName?: string; phone?: string; operator?: { firstName?: string; lastName?: string } } | null;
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

interface Lead {
  id: string;
  fullName: string;
  firstName: string;
  lastName: string;
  phone: string;
  age?: number;
  birthDate?: string;
  status?: string;
  createdAt?: string;
  targetCountry?: string;
  targetJob?: string;
  country?: { name: string; code?: string; flagUrl?: string };
  job?: { title: string };
  vacancy?: { title: string };
}

interface SipStatus {
  connected: boolean;
  registered: boolean;
  status: 'online' | 'offline' | 'error' | 'warning';
  endpoint: string;
  deviceState: string;
  registrationStatus: string;
  contact: string;
  channels: number;
  message: string;
}

type TabType = 'leads' | 'history' | 'missed';
function formatDuration(seconds: number): string {
  if (!seconds) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatTime(d: string): string {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(d: string): string {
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
  if (!phone || !phone.trim()) return true;
  const p = phone.trim().toLowerCase();
  if (
    p === '<unknown>' ||
    p === 'unknown' ||
    p === 'anonymous' ||
    p === 'unavailable' ||
    p === "noma'lum" ||
    p === 's'
  )
    return true;
  // Internal SIP extensions like "operator1", "operator12"
  if (/^operator\d+$/i.test(p)) return true;
  // Very short numeric strings are likely internal extensions, not real phones
  if (/^\d+$/.test(p) && p.length < 7) return true;
  return false;
}

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  ringing: {
    label: 'Jiringlayapti',
    cls: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  },
  answered: {
    label: 'Javob berildi',
    cls: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
  },
  missed: {
    label: 'Javob bermadi',
    cls: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
  },
  busy: {
    label: 'Band',
    cls: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  },
  no_answer: {
    label: 'Javob bermadi',
    cls: 'bg-[var(--bg-surface)] text-[var(--text-muted)]',
  },
  failed: {
    label: 'Xatolik',
    cls: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
  },
  cancelled: {
    label: 'Bekor qilindi',
    cls: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
  },
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  ringing: <Phone className="w-3 h-3" />,
  answered: <PhoneCall className="w-3 h-3" />,
  missed: <PhoneMissed className="w-3 h-3" />,
  busy: <PhoneOff className="w-3 h-3" />,
  no_answer: <PhoneOff className="w-3 h-3" />,
  failed: <AlertCircle className="w-3 h-3" />,
  cancelled: <XCircle className="w-3 h-3" />,
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.failed;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${cfg.cls}`}
    >
      {STATUS_ICONS[status] || STATUS_ICONS.failed} {cfg.label}
    </span>
  );
}

function TypeBadge({ type }: { type: string }) {
  if (type === 'incoming')
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] bg-[var(--accent-muted)] px-2 py-0.5 rounded-full">
        <ArrowDownLeft className="w-3 h-3" /> Kiruvchi
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--econ-positive)] bg-[var(--success-soft)] px-2 py-0.5 rounded-full">
      <ArrowUpRight className="w-3 h-3" /> Chiquvchi
    </span>
  );
}

/* RecordingPlayer replaced by VoicePlayer component */
export default function OperatorCallsPage() {
  const phone = usePhoneOptional();
  const [activeTab, setActiveTab] = useState<TabType>('history');
  const [sipStatus, setSipStatus] = useState<SipStatus | null>(null);
  const [sipLoading, setSipLoading] = useState(true);
  const [showSipDetails, setShowSipDetails] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadSearch, setLeadSearch] = useState('');
  const [leadsPage, setLeadsPage] = useState(1);
  const [leadsTotal, setLeadsTotal] = useState(0);
  const [calls, setCalls] = useState<CallRecord[]>([]);
  const [stats, setStats] = useState<CallStats | null>(null);
  const [callsTotal, setCallsTotal] = useState(0);
  const [callsPage, setCallsPage] = useState(1);
  const callsLimit = 20;
  const [callsLoading, setCallsLoading] = useState(true);
  const [historySearch, setHistorySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('all');

  // Missed calls
  const [missedCalls, setMissedCalls] = useState<CallRecord[]>([]);
  const [missedTotal, setMissedTotal] = useState(0);
  const [missedPage, setMissedPage] = useState(1);
  const [missedLoading, setMissedLoading] = useState(true);
  const [callbackFilter, setCallbackFilter] = useState('pending');
  const [cbLoadingId, setCbLoadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [calledBackCount, setCalledBackCount] = useState(0);
  const [removingIds, setRemovingIds] = useState<Set<string>>(new Set());

  // Selection for bulk queue
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = useState(false);

  // Modal state
  const [showDialModal, setShowDialModal] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [dialStatus, setDialStatus] = useState<
    'idle' | 'calling' | 'ringing' | 'answered' | 'ended' | 'error'
  >('idle');
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);
  const [callDuration, setCallDuration] = useState(0);
  const [callFinalStatus, setCallFinalStatus] = useState('');
  const [callComment, setCallComment] = useState('');
  const [leadStatusToUpdate, setLeadStatusToUpdate] = useState('');
  const [reprocessDate, setReprocessDate] = useState('');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [checkImageFile, setCheckImageFile] = useState<File | null>(null);
  const [checkImagePreview, setCheckImagePreview] = useState<string | null>(
    null,
  );
  const checkFileRef = useRef<HTMLInputElement | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Post-call lead creation modal (for dialer calls without a lead)
  const [showPostCallLeadModal, setShowPostCallLeadModal] = useState(false);
  const [postCallPhone, setPostCallPhone] = useState('');
  const [postCallDuration, setPostCallDuration] = useState(0);
  const router = useRouter();

  // Stage 6.5: hydrate calls filters from the URL and mirror changes back.
  useEffect(() => {
    const u = readUrlFilters([
      'tab',
      'q',
      'status',
      'type',
      'date',
      'page',
      'cb',
      'mpage',
      'lq',
      'lpage',
    ] as const);
    if (u.tab === 'leads' || u.tab === 'history' || u.tab === 'missed') {
      setActiveTab(u.tab);
    }
    if (u.q) setHistorySearch(u.q);
    if (u.status) setStatusFilter(u.status);
    if (u.type) setTypeFilter(u.type);
    if (u.date) setDateFilter(u.date);
    if (u.page) setCallsPage(parseUrlPage(u.page));
    if (u.cb) setCallbackFilter(u.cb);
    if (u.mpage) setMissedPage(parseUrlPage(u.mpage));
    if (u.lq) setLeadSearch(u.lq);
    if (u.lpage) setLeadsPage(parseUrlPage(u.lpage));
  }, []);
  useUrlFilters({
    tab: activeTab === 'history' ? '' : activeTab,
    q: historySearch,
    status: statusFilter,
    type: typeFilter,
    date: dateFilter !== 'all' ? dateFilter : '',
    page: callsPage > 1 ? callsPage : '',
    cb: callbackFilter === 'pending' ? '' : callbackFilter,
    mpage: missedPage > 1 ? missedPage : '',
    lq: leadSearch,
    lpage: leadsPage > 1 ? leadsPage : '',
  });

  const operatorStatusOptions = [
    {
      value: 'no_answer',
      label: "Javob yo'q",
      icon: PhoneOff,
      color: 'text-[var(--warning)]',
      bg: 'bg-[var(--warning-soft)] border-[var(--warning)]/40',
    },
    {
      value: 'blocked',
      label: 'Bloklash',
      icon: XCircle,
      color: 'text-[var(--econ-negative)]',
      bg: 'bg-[var(--error-soft)] border-[var(--error)]/40',
    },
    {
      value: 'cancelled',
      label: 'Bekor qilindi',
      icon: XCircle,
      color: 'text-[var(--warning)]',
      bg: 'bg-[var(--warning-soft)] border-[var(--warning)]/40',
    },
    {
      value: 'reprocess',
      label: 'Qayta ishlash',
      icon: RefreshCw,
      color: 'text-[var(--warning)]',
      bg: 'bg-[var(--warning-soft)] border-[var(--warning)]/40',
    },
    {
      value: 'success_by_operator',
      label: 'Muvaffaqiyatli',
      icon: Send,
      color: 'text-[var(--econ-positive)]',
      bg: 'bg-[var(--success-soft)] border-[var(--success)]/40',
    },
  ];

  const fetchSipStatus = useCallback(async () => {
    try {
      setSipLoading(true);
      const res = await operatorApi.getSipTrunkStatus();
      setSipStatus(res.data || null);
    } catch {
      setSipStatus({
        connected: false,
        registered: false,
        status: 'offline',
        endpoint: 'uztelecom',
        deviceState: 'Unknown',
        registrationStatus: 'Unknown',
        contact: '',
        channels: 0,
        message: "SIP holatini tekshirib bo'lmadi",
      });
    } finally {
      setSipLoading(false);
    }
  }, []);

  const fetchLeads = useCallback(async () => {
    try {
      setLeadsLoading(true);
      const params: Record<string, string | number> = {
        limit: 100,
        page: leadsPage,
      };
      if (leadSearch) params.search = leadSearch;
      const res = await operatorApi.getLeads(params);
      const raw = res.data?.data || res.data || [];
      const arr = Array.isArray(raw) ? raw : raw.leads || [];
      setLeads(
        arr.map((l: any) => ({
          id: l.id,
          fullName:
            l.fullName ||
            `${l.firstName || ''} ${l.lastName || ''}`.trim() ||
            '',
          firstName: l.firstName || '',
          lastName: l.lastName || '',
          phone: l.phone || '',
          age: l.age ?? null,
          birthDate: l.birthDate || null,
          status: l.status || '',
          createdAt: l.createdAt || '',
          targetCountry: l.targetCountry || '',
          targetJob: l.targetJob || '',
          country: l.country || null,
          job: l.job || null,
          vacancy: l.vacancy || null,
        })),
      );
      setLeadsTotal(raw.total || arr.length);
    } catch (err) {
      console.error('Failed to fetch leads:', err);
    } finally {
      setLeadsLoading(false);
    }
  }, [leadsPage, leadSearch]);

  const fetchCalls = useCallback(async () => {
    try {
      setCallsLoading(true);
      const params: Record<string, string | number> = {
        page: callsPage,
        limit: callsLimit,
      };
      if (historySearch) params.search = historySearch;
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.type = typeFilter;
      if (dateFilter !== 'all') params.dateFilter = dateFilter;
      const res = await asteriskApi.getRecentCalls(params as any);
      const data = res.data || {};
      const arr = Array.isArray(data) ? data : data.calls || data.data || [];
      setCalls(arr);
      setCallsTotal(data.total || arr.length);
    } catch (err) {
      console.error('Failed to fetch calls:', err);
    } finally {
      setCallsLoading(false);
    }
  }, [
    callsPage,
    callsLimit,
    historySearch,
    statusFilter,
    typeFilter,
    dateFilter,
  ]);

  const fetchStats = useCallback(async () => {
    try {
      const res = await asteriskApi.getCallStats();
      setStats(res.data || null);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, []);

  useEffect(() => {
    fetchSipStatus();
    const iv = setInterval(fetchSipStatus, 120000);
    return () => clearInterval(iv);
  }, [fetchSipStatus]);
  const fetchMissed = useCallback(async () => {
    try {
      setMissedLoading(true);
      const p: any = { page: missedPage, limit: 20 };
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

  // Always fetch pending + calledBack counts for tab badges
  const fetchPendingCount = useCallback(async () => {
    try {
      const [pendingRes, calledBackRes] = await Promise.all([
        asteriskApi.getMissedCalls({
          page: 1,
          limit: 1,
          callbackStatus: 'pending',
        }),
        asteriskApi.getMissedCalls({
          page: 1,
          limit: 1,
          callbackStatus: 'called_back',
        }),
      ]);
      setPendingCount(pendingRes.data?.total || 0);
      setCalledBackCount(calledBackRes.data?.total || 0);
    } catch {
      // ignore
    }
  }, []);

  const markCallbackDone = async (id: string) => {
    setCbLoadingId(id);
    // Optimistic UI: instantly animate out from pending list
    setRemovingIds((prev) => new Set(prev).add(id));
    try {
      await asteriskApi.markCallbackDone(id);
      // After API success, remove from local list and update counts
      setTimeout(() => {
        setMissedCalls((prev) => prev.filter((c) => c.id !== id));
        setMissedTotal((prev) => Math.max(0, prev - 1));
        setPendingCount((prev) => Math.max(0, prev - 1));
        setCalledBackCount((prev) => prev + 1);
        setRemovingIds((prev) => {
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
      }, 300);
    } catch (err) {
      console.error('Callback belgilashda xatolik:', err);
      // Revert optimistic update on error
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      fetchMissed();
      fetchPendingCount();
    } finally {
      setCbLoadingId(null);
    }
  };

  const callBackMissed = (c: any) => {
    if (!phone?.isRegistered || phone.callState !== 'idle') return;
    if (isUnknownPhone(c.leadPhone)) return;
    const n =
      c.leadName ||
      (c.lead
        ? `${c.lead.firstName || ''} ${c.lead.lastName || ''}`.trim()
        : '');
    phone.call(c.leadPhone, c.leadId || undefined, n);
    markCallbackDone(c.id);
  };

  useEffect(() => {
    if (activeTab === 'leads') fetchLeads();
  }, [fetchLeads, activeTab]);
  useEffect(() => {
    if (activeTab === 'history') {
      fetchCalls();
      fetchStats();
    }
  }, [fetchCalls, fetchStats, activeTab]);
  useEffect(() => {
    if (activeTab === 'missed') fetchMissed();
  }, [fetchMissed, activeTab]);
  useEffect(() => {
    // Fetch pending count on mount and periodically for tab badge
    fetchPendingCount();
    const iv = setInterval(fetchPendingCount, 60000);
    return () => clearInterval(iv);
  }, [fetchPendingCount]);
  useEffect(() => {
    setMissedPage(1);
  }, [callbackFilter]);
  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  // ── Post-call modal via lastEndedCall ──
  useEffect(() => {
    if (!phone?.lastEndedCall) return;
    const ended = phone.lastEndedCall;

    if (ended.leadId) {
      // Mavjud lead uchun — odatiy post-call modal
      const found = leads.find((l) => l.id === ended.leadId);
      if (found) {
        // Preserve phone from ended info if lead.phone is empty
        setSelectedLead(
          found.phone
            ? found
            : { ...found, phone: ended.number || found.phone },
        );
      } else {
        // Lead not in current page — use phone from callNumberRef (normalized)
        // Also try to use the number stored during the active call if selectedLead already has it
        const bestPhone = ended.number || selectedLead?.phone || '';
        setSelectedLead({
          id: ended.leadId || '',
          fullName: ended.leadName || '',
          firstName: ended.leadName?.split(' ')[0] || '',
          lastName: ended.leadName?.split(' ').slice(1).join(' ') || '',
          phone: bestPhone,
        });
      }
      setShowDialModal(true);
      setDialStatus('ended');
      setCallDuration(ended.duration);
      const finalStatus =
        ended.failReason || (ended.duration > 0 ? 'answered' : 'no_answer');
      setCallFinalStatus(finalStatus);
      setCurrentCallId(ended.recordId);
    } else if (ended.number) {
      // Lead yo'q — dialerdan qo'ng'iroq.
      // Texnik xato bo'lsa (failed, cancelled, busy) va qo'ng'iroq umuman ulanmagan bo'lsa
      // "Lead qo'shasizmi?" modalini ko'rsatmaslik — faqat haqiqiy qo'ng'iroqdan keyin ko'rsatish
      const technicalFailure =
        ended.failReason &&
        ['no_answer', 'cancelled'].includes(ended.failReason) &&
        ended.duration === 0;
      if (!technicalFailure) {
        setPostCallPhone(ended.number);
        setPostCallDuration(ended.duration);
        setShowPostCallLeadModal(true);
      }
      phone.clearLastEndedCall?.();
    }
  }, [phone?.lastEndedCall]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── WebRTC direct call ──
  const handleWebRTCCall = (lead: Lead) => {
    if (!phone?.isRegistered) {
      // Telefon ulanmagan — foydalanuvchiga xabar ko'rsatish
      setSelectedLead(lead);
      setShowDialModal(true);
      setDialStatus('ended');
      setCallFinalStatus('failed');
      setCallDuration(0);
      setCallComment('');
      setCurrentCallId(null);
      return;
    }
    if (phone.callState !== 'idle' && phone.callState !== 'ended') {
      return; // Already in a call
    }
    setSelectedLead(lead);
    setShowDialModal(true);
    setDialStatus('calling');
    setCurrentCallId(null);
    setCallDuration(0);
    setCallFinalStatus('');
    setCallComment('');
    setLeadStatusToUpdate('');
    setReprocessDate('');
    const name = lead.fullName || `${lead.firstName} ${lead.lastName}`.trim();
    const countryName = lead.country?.name || lead.targetCountry || '';
    const countryCode = lead.country?.code?.toLowerCase() || '';
    const jobTitle =
      lead.job?.title || lead.targetJob || lead.vacancy?.title || '';
    const leadAge =
      lead.age != null
        ? lead.age
        : lead.birthDate
          ? Math.floor(
              (Date.now() - new Date(lead.birthDate).getTime()) /
                (365.25 * 24 * 60 * 60 * 1000),
            )
          : undefined;
    phone.call(lead.phone, lead.id, name, {
      firstName: lead.firstName,
      lastName: lead.lastName,
      country: countryName,
      countryCode: countryCode,
      job: jobTitle,
      age: leadAge,
    });
  };

  // ── Sync phone.callState → dialStatus for WebRTC calls ──
  useEffect(() => {
    if (!phone) return;
    const cs = phone.callState;
    if (!showDialModal) return;
    if (cs === 'ringing') setDialStatus('ringing');
    else if (cs === 'active') setDialStatus('answered');
    else if (cs === 'ended') {
      // 'ended' event fires lastEndedCall which handles post-call modal
      // But if lastEndedCall doesn't fire within 2s, force to ended state
      const t = setTimeout(() => {
        setDialStatus('ended');
        setCallFinalStatus('no_answer');
      }, 2000);
      return () => clearTimeout(t);
    } else if (cs === 'error' || cs === 'idle') {
      // 'failed' event — call was rejected/cancelled/failed — no lastEndedCall fires
      if (dialStatus !== 'idle' && dialStatus !== 'ended') {
        setDialStatus('ended');
        if (!callFinalStatus) setCallFinalStatus('no_answer');
      }
    }
  }, [phone?.callState, showDialModal]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Add selected leads to call queue ──
  const handleAddToQueue = () => {
    if (!phone || selectedLeads.size === 0) return;
    const queueLeads: QueuedLead[] = leads
      .filter((l) => selectedLeads.has(l.id))
      .map((l) => ({
        id: l.id,
        name: l.fullName || `${l.firstName} ${l.lastName}`.trim(),
        phone: l.phone,
      }));
    phone.addToQueue(queueLeads);
    setSelectedLeads(new Set());
    setSelectMode(false);
  };

  // ── Select all visible leads ──
  const handleSelectAll = () => {
    if (selectedLeads.size === leads.length) {
      setSelectedLeads(new Set());
    } else {
      setSelectedLeads(new Set(leads.map((l) => l.id)));
    }
  };

  // ── Toggle single lead selection ──
  const toggleLeadSelection = (leadId: string) => {
    setSelectedLeads((prev) => {
      const next = new Set(prev);
      if (next.has(leadId)) next.delete(leadId);
      else next.add(leadId);
      return next;
    });
  };

  const handleDial = async (lead: Lead) => {
    setSelectedLead(lead);
    setShowDialModal(true);
    setDialStatus('calling');
    setCurrentCallId(null);
    setCallDuration(0);
    setCallFinalStatus('');
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    try {
      const name = lead.fullName || `${lead.firstName} ${lead.lastName}`.trim();
      const res = await asteriskApi.originateCall(
        'webrtc_operator',
        lead.phone,
        undefined,
        lead.id,
        name,
      );
      const callId = res.data?.callId || res.data?.id;
      if (!callId) {
        setDialStatus('ended');
        setCallFinalStatus('no_answer');
        return;
      }
      setCurrentCallId(callId);
      setDialStatus('ringing');
      let pollCount = 0;
      pollRef.current = setInterval(async () => {
        pollCount++;
        try {
          const sr = await asteriskApi.getCallDetail(callId);
          const call = sr.data;
          if (!call) return;
          const stopPoll = () => {
            if (pollRef.current) clearInterval(pollRef.current);
            pollRef.current = null;
          };
          if (call.status === 'answered') {
            stopPoll();
            setDialStatus('answered');
            setCallFinalStatus('answered');
            if (call.answeredAt) {
              const dur = Math.round(
                (Date.now() - new Date(call.answeredAt).getTime()) / 1000,
              );
              setCallDuration(dur > 0 ? dur : 0);
            }
          } else if (
            ['no_answer', 'busy', 'missed', 'failed', 'cancelled'].includes(
              call.status,
            )
          ) {
            stopPoll();
            setDialStatus('ended');
            setCallFinalStatus(call.status);
          }
        } catch {
          /* poll err */
        }
        if (pollCount >= 35) {
          if (pollRef.current) clearInterval(pollRef.current);
          pollRef.current = null;
          setDialStatus('ended');
          setCallFinalStatus('no_answer');
        }
      }, 2000);
    } catch {
      setDialStatus('ended');
      setCallFinalStatus('no_answer');
    }
  };

  const closeDialModal = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    // Clear lastEndedCall so the useEffect doesn't re-trigger
    phone?.clearLastEndedCall?.();
    setShowDialModal(false);
    setDialStatus('idle');
    setSelectedLead(null);
    setCurrentCallId(null);
    setCallComment('');
    setLeadStatusToUpdate('');
    setReprocessDate('');
    setCheckImageFile(null);
    setCheckImagePreview(null);
    fetchCalls();
    fetchStats();
    fetchLeads();
  };

  const handleLeadStatusUpdate = async () => {
    if (!selectedLead || !leadStatusToUpdate) return;

    // Muvaffaqiyatli uchun chek rasmi majburiy
    if (leadStatusToUpdate === 'success_by_operator' && !checkImageFile) {
      toast.error(
        "Muvaffaqiyatli statusga o'tkazish uchun chek rasmi yuklash shart!",
      );
      return;
    }

    // Qayta ishlash uchun sana majburiy
    if (leadStatusToUpdate === 'reprocess' && !reprocessDate) {
      toast.error('Qayta ishlash uchun sana belgilang!');
      return;
    }

    setIsUpdatingStatus(true);
    try {
      // Muvaffaqiyatli bo'lsa avval chek rasmini yuklash
      if (leadStatusToUpdate === 'success_by_operator' && checkImageFile) {
        const formData = new FormData();
        formData.append('file', checkImageFile);
        formData.append('note', callComment || 'Chek rasmi');
        await operatorApi.uploadCheckImage(selectedLead.id, formData);
      }

      await operatorApi.updateLeadStatus(selectedLead.id, {
        status: leadStatusToUpdate,
        description: callComment || undefined,
        ...(leadStatusToUpdate === 'reprocess' && reprocessDate
          ? { nextContactDate: new Date(reprocessDate).toISOString() }
          : {}),
      });
      // Save comment to call record too
      if (callComment && currentCallId) {
        await asteriskApi
          .addCallComment(currentCallId, callComment)
          .catch(() => {});
      }
      closeDialModal();
    } catch (err: any) {
      console.error('Status yangilashda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const sipColor = (() => {
    if (!sipStatus)
      return {
        bg: 'bg-[var(--bg-secondary)]',
        dot: 'bg-[var(--bg-elevated)]',
        text: 'text-[var(--text-secondary)]',
      };
    switch (sipStatus.status) {
      case 'online':
        return {
          bg: 'bg-[var(--success-soft)]',
          dot: 'bg-[var(--success-soft)]',
          text: 'text-[var(--econ-positive)]',
        };
      case 'warning':
        return {
          bg: 'bg-[var(--warning-soft)]',
          dot: 'bg-[var(--warning-soft)]',
          text: 'text-[var(--warning)]',
        };
      case 'error':
        return {
          bg: 'bg-[var(--error-soft)]',
          dot: 'bg-[var(--error-soft)]',
          text: 'text-[var(--econ-negative)]',
        };
      default:
        return {
          bg: 'bg-[var(--bg-surface)]',
          dot: 'bg-[var(--bg-elevated)]',
          text: 'text-[var(--text-muted)]',
        };
    }
  })();

  const sipBorder =
    sipStatus?.status === 'online'
      ? 'border-[var(--success)]/40'
      : sipStatus?.status === 'warning'
        ? 'border-[var(--warning)]/40'
        : sipStatus?.status === 'error'
          ? 'border-[var(--error)]/40'
          : 'border-[var(--border-primary)]';
  const sipLabel = sipLoading
    ? 'Tekshirilmoqda...'
    : sipStatus?.status === 'online'
      ? 'SIP Ulangan'
      : sipStatus?.status === 'warning'
        ? 'SIP Ogohlantirish'
        : sipStatus?.status === 'error'
          ? 'SIP Xatolik'
          : 'SIP Uzilgan';
  const totalCallPages = Math.ceil(callsTotal / callsLimit) || 1;
  const totalLeadPages = Math.ceil(leadsTotal / 100) || 1;

  return (
    <div className="p-3 sm:p-4 lg:p-6 space-y-3 sm:space-y-4 lg:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-[var(--success)] to-[var(--success)] rounded-xl text-white shadow-lg ">
            <Phone className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-[var(--text-primary)]">
              {"Qo'ng'iroqlar"}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] hidden sm:block">
              {"Leadlarga qo'ng'iroq qilish va tarixni ko'rish"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto">
          {phone && (
            <div
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium ${
                phone.isRegistered
                  ? 'bg-[var(--success-soft)] text-[var(--econ-positive)] border border-[var(--success)]/40'
                  : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border-primary)]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${phone.isRegistered ? 'bg-[var(--success-soft)] animate-pulse' : 'bg-[var(--bg-elevated)]'}`}
              />
              {phone.isRegistered ? 'WebRTC Tayyor' : 'WebRTC Uzilgan'}
            </div>
          )}
          <div className="relative">
            <button
              onClick={() => setShowSipDetails(!showSipDetails)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition hover:shadow-sm ${sipColor.bg} ${sipBorder}`}
            >
              {sipLoading ? (
                <Loader2 className="w-4 h-4 text-[var(--text-secondary)] animate-spin" />
              ) : (
                <>
                  <span className="relative flex h-2.5 w-2.5">
                    <span
                      className={`absolute inline-flex h-full w-full rounded-full ${sipColor.dot} ${sipStatus?.status === 'online' ? 'animate-ping opacity-75' : ''}`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-2.5 w-2.5 ${sipColor.dot}`}
                    />
                  </span>
                  {sipStatus?.status === 'online' ? (
                    <Wifi className={`w-4 h-4 ${sipColor.text}`} />
                  ) : sipStatus?.status === 'warning' ? (
                    <Signal className={`w-4 h-4 ${sipColor.text}`} />
                  ) : (
                    <WifiOff className={`w-4 h-4 ${sipColor.text}`} />
                  )}
                </>
              )}
              <span
                className={`text-xs font-medium ${sipColor.text} hidden sm:inline`}
              >
                {sipLabel}
              </span>
            </button>
            {showSipDetails && sipStatus && (
              <div
                className="absolute top-full right-0 mt-2 w-80 bg-[var(--bg-card)] border border-[var(--border-primary)] rounded-xl shadow-xl z-50 p-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[var(--border-secondary)]">
                    <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                      SIP Trunk Holati
                    </h4>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        fetchSipStatus();
                      }}
                      className="p-1 rounded-lg hover:bg-[var(--bg-hover)]"
                      title="Yangilash"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-[var(--text-secondary)] ${sipLoading ? 'animate-spin' : ''}`}
                      />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-[var(--bg-surface)] rounded-lg p-2">
                      <p className="text-[var(--text-muted)]">AMI Server</p>
                      <p
                        className={`font-medium ${sipStatus.connected ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'}`}
                      >
                        {sipStatus.connected
                          ? '\u2713 Ulangan'
                          : '\u2717 Uzilgan'}
                      </p>
                    </div>
                    <div className="bg-[var(--bg-surface)] rounded-lg p-2">
                      <p className="text-[var(--text-muted)]">Registratsiya</p>
                      <p
                        className={`font-medium ${sipStatus.registered ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'}`}
                      >
                        {sipStatus.registered
                          ? "\u2713 Ro'yxatdan o'tgan"
                          : "\u2717 O'tmagan"}
                      </p>
                    </div>
                    <div className="bg-[var(--bg-surface)] rounded-lg p-2">
                      <p className="text-[var(--text-muted)]">Endpoint</p>
                      <p className="font-medium text-[var(--text-primary)]">
                        {sipStatus.endpoint}
                      </p>
                    </div>
                    <div className="bg-[var(--bg-surface)] rounded-lg p-2">
                      <p className="text-[var(--text-muted)]">Kanallar</p>
                      <p className="font-medium text-[var(--text-primary)]">
                        {sipStatus.channels}
                      </p>
                    </div>
                  </div>
                  <div className={`rounded-lg p-2.5 text-xs ${sipColor.bg}`}>
                    <p className={`${sipColor.text} font-medium`}>
                      {sipStatus.message}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => {
              if (activeTab === 'leads') fetchLeads();
              else {
                fetchCalls();
                fetchStats();
              }
            }}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 text-xs sm:text-sm border border-[var(--border-primary)] rounded-xl hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] transition-colors flex-shrink-0"
          >
            <RefreshCw className="w-4 h-4" />{' '}
            <span className="hidden sm:inline">Yangilash</span>
          </button>
        </div>
      </div>
      <div className="flex gap-1 bg-[var(--bg-secondary)] rounded-xl p-1">
        <button
          onClick={() => setActiveTab('leads')}
          className={`flex-1 flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium transition ${activeTab === 'leads' ? 'bg-[var(--bg-card)] text-[var(--econ-positive)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}
        >
          <Users className="w-4 h-4 flex-shrink-0" />{' '}
          <span className="hidden sm:inline">Mening</span> Lidlar
          {leadsTotal > 0 && (
            <span
              className={`text-[10px] sm:text-xs px-1 sm:px-1.5 py-0.5 rounded-full ${activeTab === 'leads' ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'}`}
            >
              {leadsTotal}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium transition ${activeTab === 'history' ? 'bg-[var(--bg-card)] text-[var(--accent-primary)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}
        >
          <PhoneForwarded className="w-4 h-4 flex-shrink-0" />{' '}
          <span className="hidden sm:inline">{"Qo'ng'iroqlar"}</span>
          <span className="sm:hidden">Tarix</span>
        </button>
        <button
          onClick={() => setActiveTab('missed')}
          className={`flex-1 flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm font-medium transition ${activeTab === 'missed' ? 'bg-[var(--bg-card)] text-[var(--econ-negative)] shadow-sm' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}
        >
          <PhoneMissed className="w-4 h-4 flex-shrink-0" />{' '}
          <span className="hidden sm:inline">Qabul qilinmagan</span>
          <span className="sm:hidden">Javobsiz</span>
          {pendingCount > 0 && (
            <span
              className={`text-[10px] sm:text-xs px-1 sm:px-1.5 py-0.5 rounded-full ${activeTab === 'missed' ? 'bg-[var(--error-soft)] text-[var(--econ-negative)]' : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'}`}
            >
              {pendingCount}
            </span>
          )}
        </button>
      </div>
      {activeTab === 'leads' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]" />
              <input
                type="text"
                placeholder="Ism, telefon bo'yicha qidirish..."
                value={leadSearch}
                onChange={(e) => {
                  setLeadSearch(e.target.value);
                  setLeadsPage(1);
                }}
                className="w-full pl-10 pr-4 py-2.5 border border-[var(--border-primary)] rounded-xl bg-[var(--bg-card)] text-[var(--text-primary)] placeholder-gray-400 focus:ring-2 focus:ring-[var(--success)]/40 focus:border-[var(--success)]/40 outline-none text-sm"
              />
            </div>
            {phone?.isRegistered && (
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => {
                    setSelectMode(!selectMode);
                    setSelectedLeads(new Set());
                  }}
                  className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2.5 text-xs sm:text-sm rounded-xl border transition ${
                    selectMode
                      ? 'bg-[var(--accent-muted)] border-[var(--accent-primary)]/40 text-[var(--accent-primary)]'
                      : 'border-[var(--border-primary)] text-[var(--text-muted)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <ListMusic className="w-4 h-4" />
                  {selectMode ? 'Bekor' : 'Navbat'}
                </button>
                {selectMode && selectedLeads.size > 0 && (
                  <button
                    onClick={handleAddToQueue}
                    className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2.5 text-xs sm:text-sm rounded-xl bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] text-white font-medium shadow-lg  hover: transition"
                  >
                    <Zap className="w-4 h-4" />
                    Navbatga ({selectedLeads.size})
                  </button>
                )}
              </div>
            )}
          </div>
          {phone?.isAutoDialing && (
            <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[var(--success)] to-[var(--success)] border border-[var(--success)]/40 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Phone className="w-5 h-5 text-[var(--econ-positive)]" />
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[var(--success-soft)] animate-ping" />
                </div>
                <div>
                  <p className="text-sm font-medium text-[var(--econ-positive)]">
                    Avto-dialer ishlayapti
                  </p>
                  <p className="text-xs text-[var(--econ-positive)]">
                    Navbatda {phone.callQueue.length} lead ·{' '}
                    {phone.callState !== 'idle'
                      ? `${phone.callLeadName || phone.callNumber}`
                      : 'Keyingi...'}
                  </p>
                </div>
              </div>
              <button
                onClick={phone.stopAutoDialer}
                className="px-3 py-1.5 text-xs font-medium bg-[var(--warning-soft)] text-[var(--warning)] rounded-lg hover:bg-[var(--warning-soft)] transition-colors"
              >
                <Pause className="w-3 h-3 inline mr-1" /> {"To'xtatish"}
              </button>
            </div>
          )}

          <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
            {leadsLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-[var(--econ-positive)] animate-spin" />
              </div>
            ) : leads.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-[var(--text-secondary)]">
                <Users className="w-12 h-12 mb-3 opacity-40" />
                <p className="font-medium">Lidlar topilmadi</p>
              </div>
            ) : (
              <>
                {/* Mobile: Card Layout */}
                <div className="sm:hidden divide-y divide-[var(--border-secondary)]">
                  {selectMode && (
                    <div className="px-3 py-2 bg-[var(--bg-surface)] flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={
                          selectedLeads.size === leads.length &&
                          leads.length > 0
                        }
                        onChange={handleSelectAll}
                        className="w-4 h-4 rounded border-[var(--border-primary)] text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/40"
                      />
                      <span className="text-xs text-[var(--text-secondary)]">
                        Hammasini tanlash
                      </span>
                    </div>
                  )}
                  {leads.map((lead, idx) => (
                    <div
                      key={lead.id}
                      className={`p-3 transition-colors ${selectedLeads.has(lead.id) ? 'bg-[var(--accent-muted)]' : ''}`}
                      onClick={() =>
                        selectMode
                          ? toggleLeadSelection(lead.id)
                          : router.push(`/operator/leads/${lead.id}`)
                      }
                    >
                      <div className="flex items-start gap-3">
                        {selectMode && (
                          <input
                            type="checkbox"
                            checked={selectedLeads.has(lead.id)}
                            onChange={() => toggleLeadSelection(lead.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="w-4 h-4 rounded border-[var(--border-primary)] text-[var(--accent-primary)] mt-1 flex-shrink-0"
                          />
                        )}
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center flex-shrink-0">
                          <User className="w-4 h-4 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {lead.fullName ||
                                `${lead.firstName} ${lead.lastName}`.trim() ||
                                '\u2014'}
                            </p>
                            {lead.status && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent-muted)] text-[var(--accent-primary)] flex-shrink-0">
                                {lead.status}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] font-mono mt-0.5">
                            {lead.phone}
                          </p>
                          <div className="flex items-center gap-3 mt-1 text-[11px] text-[var(--text-secondary)]">
                            {(lead.country?.name || lead.targetCountry) && (
                              <span className="flex items-center gap-1">
                                <FlagIcon code={lead.country?.code} size={12} />
                                {lead.country?.name || lead.targetCountry}
                              </span>
                            )}
                            {(lead.job?.title || lead.targetJob) && (
                              <span className="truncate">
                                {lead.job?.title || lead.targetJob}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-2 pl-12">
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {lead.createdAt ? formatDate(lead.createdAt) : ''}
                        </span>
                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() =>
                              router.push(`/operator/leads/${lead.id}`)
                            }
                            className="p-1.5 text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] rounded-lg"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleWebRTCCall(lead)}
                            disabled={
                              !phone?.isRegistered ||
                              (phone?.callState !== 'idle' &&
                                phone?.callState !== 'ended')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-gradient-to-r from-[var(--success)] to-[var(--success)] disabled:opacity-40 text-white text-xs font-medium rounded-lg shadow-sm"
                          >
                            <Phone className="w-3 h-3" /> {"Qo'ng'iroq"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {/* Desktop: Table Layout */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-sm min-w-[800px]">
                    <thead className="bg-[var(--bg-surface)] text-[var(--text-muted)] text-xs uppercase tracking-wider">
                      <tr>
                        {selectMode && (
                          <th className="px-3 py-3 text-center w-10">
                            <input
                              type="checkbox"
                              checked={
                                selectedLeads.size === leads.length &&
                                leads.length > 0
                              }
                              onChange={handleSelectAll}
                              className="w-4 h-4 rounded border-[var(--border-primary)] text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/40"
                              title="Hammasini tanlash"
                            />
                          </th>
                        )}
                        <th className="px-4 py-3 text-left">#</th>
                        <th className="px-4 py-3 text-left">Ism</th>
                        <th className="px-4 py-3 text-left">Telefon</th>
                        <th className="px-4 py-3 text-left">Davlat</th>
                        <th className="px-4 py-3 text-left">Kasb</th>
                        <th className="px-4 py-3 text-left">Holat</th>
                        <th className="px-4 py-3 text-left">Sana</th>
                        <th className="px-4 py-3 text-center">Amal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-secondary)]">
                      {leads.map((lead, idx) => (
                        <tr
                          key={lead.id}
                          className={`hover:bg-[var(--bg-hover)]/50 transition-colors cursor-pointer ${selectedLeads.has(lead.id) ? 'bg-[var(--accent-muted)]' : ''}`}
                          onClick={() =>
                            selectMode
                              ? toggleLeadSelection(lead.id)
                              : router.push(`/operator/leads/${lead.id}`)
                          }
                        >
                          {selectMode && (
                            <td
                              className="px-3 py-3 text-center"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="checkbox"
                                checked={selectedLeads.has(lead.id)}
                                onChange={() => toggleLeadSelection(lead.id)}
                                className="w-4 h-4 rounded border-[var(--border-primary)] text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/40"
                              />
                            </td>
                          )}
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            {(leadsPage - 1) * 100 + idx + 1}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center flex-shrink-0">
                                <User className="w-4 h-4 text-white" />
                              </div>
                              <span className="font-medium text-[var(--text-primary)] hover:text-[var(--accent-primary)] transition-colors">
                                {lead.fullName ||
                                  `${lead.firstName} ${lead.lastName}`.trim() ||
                                  '\u2014'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)] font-mono text-xs">
                            {lead.phone}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)] text-xs">
                            {lead.country?.name || lead.targetCountry ? (
                              <span className="inline-flex items-center gap-1.5">
                                <FlagIcon code={lead.country?.code} size={16} />
                                <span>
                                  {lead.country?.name || lead.targetCountry}
                                </span>
                              </span>
                            ) : (
                              '\u2014'
                            )}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)] text-xs">
                            {lead.job?.title || lead.targetJob || '\u2014'}
                          </td>
                          <td className="px-4 py-3">
                            {lead.status && (
                              <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                                {lead.status}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-muted)] text-xs">
                            {lead.createdAt ? formatDate(lead.createdAt) : ''}
                          </td>
                          <td
                            className="px-4 py-3 text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() =>
                                  router.push(`/operator/leads/${lead.id}`)
                                }
                                className="inline-flex items-center gap-1 px-2 py-1.5 text-[var(--accent-primary)] hover:bg-[var(--accent-muted)] text-xs font-medium rounded-lg transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleWebRTCCall(lead)}
                                disabled={
                                  !phone?.isRegistered ||
                                  (phone?.callState !== 'idle' &&
                                    phone?.callState !== 'ended')
                                }
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[var(--success)] to-[var(--success)] hover:from-[var(--success)] hover:to-[var(--success)] disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium rounded-lg transition shadow-sm "
                              >
                                <Phone className="w-3.5 h-3.5" /> {"Qo'ng'iroq"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {totalLeadPages > 1 && (
              <div className="flex items-center justify-between px-3 sm:px-4 py-3 border-t border-[var(--border-secondary)]">
                <p className="text-xs text-[var(--text-secondary)]">
                  {leadsTotal} tadan {(leadsPage - 1) * 100 + 1}-
                  {Math.min(leadsPage * 100, leadsTotal)}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setLeadsPage((p) => Math.max(1, p - 1))}
                    disabled={leadsPage === 1}
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4 text-[var(--text-secondary)]" />
                  </button>
                  <span className="text-xs text-[var(--text-secondary)] px-2">
                    {leadsPage} / {totalLeadPages}
                  </span>
                  <button
                    onClick={() =>
                      setLeadsPage((p) => Math.min(totalLeadPages, p + 1))
                    }
                    disabled={leadsPage === totalLeadPages}
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {stats && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[var(--accent-muted)] rounded-lg">
                    <BarChart3 className="w-5 h-5 text-[var(--accent-primary)]" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-[var(--text-primary)]">
                      {stats.total}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">Jami</p>
                  </div>
                </div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[var(--success-soft)] rounded-lg">
                    <CheckCircle className="w-5 h-5 text-[var(--econ-positive)]" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-[var(--text-primary)]">
                      {stats.answered}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">Javob berilgan</p>
                  </div>
                </div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[var(--error-soft)] rounded-lg">
                    <PhoneMissed className="w-5 h-5 text-[var(--econ-negative)]" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-[var(--text-primary)]">
                      {stats.missed}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">Javob berilmagan</p>
                  </div>
                </div>
              </div>
              <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-[var(--accent-muted)] rounded-lg">
                    <Timer className="w-5 h-5 text-[var(--accent-primary)]" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-[var(--text-primary)]">
                      {formatDuration(stats.avgDuration)}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {"O'rtacha davomiylik"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row flex-wrap gap-2 sm:gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]" />
              <input
                type="text"
                placeholder="Qidirish..."
                value={historySearch}
                onChange={(e) => {
                  setHistorySearch(e.target.value);
                  setCallsPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 border border-[var(--border-primary)] rounded-xl bg-[var(--bg-card)] text-sm text-[var(--text-primary)] placeholder-gray-400 outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto">
              <select
                title="Holat"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCallsPage(1);
                }}
                className="px-2.5 sm:px-3 py-2 border border-[var(--border-primary)] rounded-xl bg-[var(--bg-card)] text-xs sm:text-sm text-[var(--text-secondary)] outline-none flex-shrink-0"
              >
                <option value="">Barcha holatlar</option>
                <option value="answered">Javob berildi</option>
                <option value="missed">Javob bermadi</option>
                <option value="busy">Band</option>
                <option value="no_answer">Javob bermadi</option>
                <option value="failed">Xatolik</option>
              </select>
              <select
                title="Tur"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setCallsPage(1);
                }}
                className="px-2.5 sm:px-3 py-2 border border-[var(--border-primary)] rounded-xl bg-[var(--bg-card)] text-xs sm:text-sm text-[var(--text-secondary)] outline-none flex-shrink-0"
              >
                <option value="">Barcha turlar</option>
                <option value="outgoing">Chiquvchi</option>
                <option value="incoming">Kiruvchi</option>
              </select>
              <select
                title="Sana"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setCallsPage(1);
                }}
                className="px-2.5 sm:px-3 py-2 border border-[var(--border-primary)] rounded-xl bg-[var(--bg-card)] text-xs sm:text-sm text-[var(--text-secondary)] outline-none flex-shrink-0"
              >
                <option value="all">Barcha vaqt</option>
                <option value="today">Bugun</option>
                <option value="week">Bu hafta</option>
                <option value="month">Bu oy</option>
              </select>
            </div>
          </div>

          <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] overflow-hidden">
            {callsLoading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 text-[var(--accent-primary)] animate-spin" />
              </div>
            ) : calls.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-[var(--text-secondary)]">
                <PhoneForwarded className="w-12 h-12 mb-3 opacity-40" />
                <p className="font-medium">{"Qo'ng'iroqlar topilmadi"}</p>
              </div>
            ) : (
              <>
                {/* Mobile: Card Layout */}
                <div className="sm:hidden divide-y divide-[var(--border-secondary)]">
                  {calls.map((c) => (
                    <div key={c.id} className="p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <TypeBadge type={c.type} />
                          <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                            {c.leadName || '\u2014'}
                          </span>
                        </div>
                        <StatusBadge status={c.status} />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-mono inline-flex items-center gap-1 ${isUnknownPhone(c.leadPhone) ? 'text-[var(--text-secondary)] italic' : 'text-[var(--text-secondary)]'}`}
                        >
                          {fmtPhone(c.leadPhone)}
                          {!isUnknownPhone(c.leadPhone) && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigator.clipboard.writeText(c.leadPhone);
                                setCopiedId(c.id);
                                setTimeout(
                                  () =>
                                    setCopiedId((prev) =>
                                      prev === c.id ? null : prev,
                                    ),
                                  1500,
                                );
                              }}
                              className="p-0.5 rounded hover:bg-[var(--bg-hover)] transition-colors text-[var(--text-secondary)] hover:text-[var(--text-secondary)]"
                              title="Nusxa olish"
                            >
                              {copiedId === c.id ? (
                                <ClipboardCheck className="w-3 h-3 text-[var(--econ-positive)]" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          )}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                          <Clock className="w-3 h-3" />
                          {formatDuration(c.duration)}
                        </span>
                      </div>
                      {c.comment && (
                        <div className="bg-[var(--bg-surface)] rounded px-2 py-1">
                          <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                            <span className="text-[var(--text-secondary)] mr-1">Izoh:</span>
                            {c.comment}
                          </p>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          {formatDate(c.createdAt)} {formatTime(c.createdAt)}
                        </span>
                        {c.duration > 0 &&
                          (c.recordingPath || c.status === 'answered') && (
                            <VoicePlayer
                              callId={c.id}
                              recordingPath={c.recordingPath}
                              duration={c.duration}
                              createdAt={c.createdAt}
                            />
                          )}
                      </div>
                    </div>
                  ))}
                </div>
                {/* Desktop: Table Layout */}
                <div className="hidden sm:block">
                  <table className="w-full text-sm">
                    <thead className="bg-[var(--bg-surface)] text-[var(--text-muted)] text-xs uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-3 text-left">Turi</th>
                        <th className="px-4 py-3 text-left">Lid</th>
                        <th className="px-4 py-3 text-left">Telefon</th>
                        <th className="px-4 py-3 text-left">Holat</th>
                        <th className="px-4 py-3 text-left">Davomiyligi</th>
                        <th className="px-4 py-3 text-center">Yozuv</th>
                        <th className="px-4 py-3 text-left">Izoh</th>
                        <th className="px-4 py-3 text-left">Sana</th>
                        <th className="px-4 py-3 text-left">Vaqt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-secondary)]">
                      {calls.map((c) => (
                        <tr
                          key={c.id}
                          className="hover:bg-[var(--bg-hover)]/50 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <TypeBadge type={c.type} />
                          </td>
                          <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                            {c.leadName || '\u2014'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">
                            <span
                              className={`inline-flex items-center gap-1.5 ${isUnknownPhone(c.leadPhone) ? 'text-[var(--text-secondary)] italic' : 'text-[var(--text-secondary)]'}`}
                            >
                              {fmtPhone(c.leadPhone)}
                              {!isUnknownPhone(c.leadPhone) && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard.writeText(c.leadPhone);
                                    setCopiedId(c.id);
                                    setTimeout(
                                      () =>
                                        setCopiedId((prev) =>
                                          prev === c.id ? null : prev,
                                        ),
                                      1500,
                                    );
                                  }}
                                  className="p-0.5 rounded hover:bg-[var(--bg-hover)] transition-colors text-[var(--text-secondary)] hover:text-[var(--text-secondary)]"
                                  title="Nusxa olish"
                                >
                                  {copiedId === c.id ? (
                                    <ClipboardCheck className="w-3.5 h-3.5 text-[var(--econ-positive)]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)]">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 text-[var(--text-secondary)]" />
                              {formatDuration(c.duration)}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {c.duration > 0 &&
                            (c.recordingPath || c.status === 'answered') ? (
                              <VoicePlayer
                                callId={c.id}
                                recordingPath={c.recordingPath}
                                duration={c.duration}
                                createdAt={c.createdAt}
                              />
                            ) : (
                              <span className="text-[var(--text-dim)]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)] text-xs max-w-[200px]">
                            {c.comment ? (
                              <span
                                className="line-clamp-2 text-[var(--text-secondary)]"
                                title={c.comment}
                              >
                                {c.comment}
                              </span>
                            ) : (
                              <span className="text-[var(--text-dim)]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)] text-xs">
                            {formatDate(c.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-[var(--text-secondary)] text-xs">
                            {formatTime(c.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {totalCallPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-secondary)]">
                <p className="text-xs text-[var(--text-secondary)]">
                  {callsTotal} tadan {(callsPage - 1) * callsLimit + 1}-
                  {Math.min(callsPage * callsLimit, callsTotal)}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCallsPage((p) => Math.max(1, p - 1))}
                    disabled={callsPage === 1}
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] disabled:opacity-40"
                    title="Oldingi sahifa"
                  >
                    <ChevronLeft className="w-4 h-4 text-[var(--text-secondary)]" />
                  </button>
                  <span className="text-xs text-[var(--text-secondary)] px-2">
                    {callsPage} / {totalCallPages}
                  </span>
                  <button
                    onClick={() =>
                      setCallsPage((p) => Math.min(totalCallPages, p + 1))
                    }
                    disabled={callsPage === totalCallPages}
                    className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] disabled:opacity-40"
                    title="Keyingi sahifa"
                  >
                    <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {activeTab === 'missed' && (
        <div className="space-y-4">
          {/* Professional segmented filter tabs */}
          <div className="flex items-center gap-3">
            <div className="flex bg-[var(--bg-secondary)] rounded-xl p-1 gap-1 flex-1 sm:flex-initial">
              <button
                onClick={() => setCallbackFilter('pending')}
                className={`relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 text-sm font-semibold rounded-lg transition duration-200 ${
                  callbackFilter === 'pending'
                    ? 'bg-[var(--bg-card)] text-[var(--econ-negative)] shadow-sm ring-1 ring-[var(--border-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <PhoneMissed className="w-4 h-4" />
                <span className="hidden sm:inline">Qabul qilinmagan</span>
                <span className="sm:hidden">Javobsiz</span>
                {pendingCount > 0 && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center ${
                      callbackFilter === 'pending'
                        ? 'bg-[var(--error-soft)] text-white'
                        : 'bg-[var(--error-soft)] text-[var(--econ-negative)]'
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setCallbackFilter('called_back')}
                className={`relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 text-sm font-semibold rounded-lg transition duration-200 ${
                  callbackFilter === 'called_back'
                    ? 'bg-[var(--bg-card)] text-[var(--econ-positive)] shadow-sm ring-1 ring-[var(--border-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <CheckCircle className="w-4 h-4" />
                <span className="hidden sm:inline">{"Bog'lanilganlar"}</span>
                <span className="sm:hidden">{"Bog'lanildi"}</span>
                {calledBackCount > 0 && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center ${
                      callbackFilter === 'called_back'
                        ? 'bg-[var(--success-soft)] text-white'
                        : 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                    }`}
                  >
                    {calledBackCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setCallbackFilter('')}
                className={`relative flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 text-sm font-semibold rounded-lg transition duration-200 ${
                  callbackFilter === ''
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--border-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                }`}
              >
                <BarChart3 className="w-4 h-4" />
                <span className="hidden sm:inline">Barchasi</span>
                <span className="sm:hidden">Hammasi</span>
              </button>
            </div>
            <button
              onClick={() => {
                fetchMissed();
                fetchPendingCount();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl bg-[var(--bg-card)] border border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition shadow-sm"
            >
              <RefreshCw
                className={`w-4 h-4 ${missedLoading ? 'animate-spin' : ''}`}
              />{' '}
              <span className="hidden sm:inline">Yangilash</span>
            </button>
          </div>

          {missedLoading ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[var(--text-secondary)]" />
              <p className="text-sm text-[var(--text-secondary)]">Yuklanmoqda...</p>
            </div>
          ) : missedCalls.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                  callbackFilter === 'pending'
                    ? 'bg-[var(--success-soft)]'
                    : callbackFilter === 'called_back'
                      ? 'bg-[var(--accent-muted)]'
                      : 'bg-[var(--bg-surface)]'
                }`}
              >
                {callbackFilter === 'pending' ? (
                  <CheckCircle className="w-7 h-7 text-[var(--econ-positive)]" />
                ) : callbackFilter === 'called_back' ? (
                  <PhoneForwarded className="w-7 h-7 text-[var(--accent-primary)]" />
                ) : (
                  <Phone className="w-7 h-7 text-[var(--text-secondary)]" />
                )}
              </div>
              <p className="text-[var(--text-muted)] font-medium">
                {callbackFilter === 'pending'
                  ? "Qabul qilinmagan qo'ng'iroqlar yo'q"
                  : callbackFilter === 'called_back'
                    ? "Bog'lanilgan qo'ng'iroqlar yo'q"
                    : "Qo'ng'iroqlar yo'q"}
              </p>
              <p className="text-xs text-[var(--text-dim)]">
                {callbackFilter === 'pending'
                  ? "Barcha qo'ng'iroqlarga javob berilgan 🎉"
                  : callbackFilter === 'called_back'
                    ? "Hali hech kimga qayta bog'lanilmagan"
                    : "Bu yerda hali hech narsa yo'q"}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {missedCalls.map((c) => {
                const isPending = c.callbackStatus === 'pending';
                const isDone = c.callbackStatus === 'called_back';
                const isRemoving = removingIds.has(c.id);
                const displayName =
                  c.leadName ||
                  (c.lead
                    ? `${(c as any).lead?.firstName || ''} ${(c as any).lead?.lastName || ''}`.trim()
                    : '');
                const assignedOperator = c.lead?.operator
                  ? `${c.lead.operator.firstName || ''} ${c.lead.operator.lastName || ''}`.trim()
                  : '';
                const fmtP = fmtPhone(c.leadPhone);
                return (
                  <div
                    key={c.id}
                    className={`group relative rounded-2xl border hover:shadow-md ${
                      isRemoving
                        ? 'opacity-0 scale-95 -translate-x-4 transition duration-300 ease-in-out'
                        : 'opacity-100 scale-100 translate-x-0 transition duration-200'
                    } ${
                      isPending
                        ? 'border-[var(--warning)]/40 bg-[var(--bg-card)]'
                        : isDone
                          ? 'border-[var(--success)]/40 bg-[var(--bg-card)]'
                          : 'border-[var(--border-primary)] bg-[var(--bg-card)]'
                    }`}
                  >
                    <div className="flex items-center gap-4 p-5">
                      <div
                        className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center shadow-sm ${
                          isPending
                            ? 'bg-gradient-to-br from-[var(--error)] to-[var(--error)]'
                            : isDone
                              ? 'bg-gradient-to-br from-[var(--success)] to-[var(--success)]'
                              : 'bg-gradient-to-br from-gray-300 to-gray-500'
                        }`}
                      >
                        <PhoneMissed className="w-5 h-5 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 flex-wrap">
                          <span
                            className={`text-base font-bold inline-flex items-center gap-1.5 ${isUnknownPhone(c.leadPhone) ? 'text-[var(--text-secondary)] italic' : 'text-[var(--text-primary)]'}`}
                          >
                            {fmtP}
                            {!isUnknownPhone(c.leadPhone) && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigator.clipboard.writeText(c.leadPhone);
                                  setCopiedId(c.id);
                                  setTimeout(
                                    () =>
                                      setCopiedId((prev) =>
                                        prev === c.id ? null : prev,
                                      ),
                                    1500,
                                  );
                                }}
                                className="p-1 rounded-lg hover:bg-[var(--bg-hover)] transition-colors text-[var(--text-secondary)] hover:text-[var(--text-secondary)]"
                                title="Nusxa olish"
                              >
                                {copiedId === c.id ? (
                                  <ClipboardCheck className="w-4 h-4 text-[var(--econ-positive)]" />
                                ) : (
                                  <Copy className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </span>
                          {displayName && (
                            <span className="text-sm text-[var(--text-muted)]">
                              — {displayName}
                            </span>
                          )}
                          {assignedOperator && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--accent-muted)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40">
                              <User className="w-3 h-3" />
                              {assignedOperator}
                            </span>
                          )}
                          {isPending && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/40">
                              <Clock className="w-3 h-3" /> Kutilmoqda
                            </span>
                          )}
                          {isDone && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-[var(--success-soft)] text-[var(--econ-positive)] border-[var(--success)]/40">
                              <CheckCircle className="w-3 h-3" />{' '}
                              {"Bog'lanildi"}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-xs text-[var(--text-muted)]">
                          <span className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />{' '}
                            {formatDate(c.createdAt)} {formatTime(c.createdAt)}
                          </span>
                          {c.callbackAt && isDone && (
                            <>
                              <span className="w-1 h-1 rounded-full bg-[var(--bg-elevated)]" />
                              <span className="text-[var(--econ-positive)] flex items-center gap-1.5 font-medium">
                                <CheckCircle className="w-3.5 h-3.5" />{' '}
                                {"Bog'lanildi"}: {formatDate(c.callbackAt)}{' '}
                                {formatTime(c.callbackAt)}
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
                              onClick={() => callBackMissed(c)}
                              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-gradient-to-r from-[var(--success)] to-[var(--success)] hover:from-[var(--success)] hover:to-[var(--success)] text-white transition shadow-md  hover:shadow-lg hover: active:scale-95"
                            >
                              <PhoneForwarded className="w-4 h-4" />{' '}
                              {"Bog'lanish"}
                            </button>
                          )}
                        {isPending && (
                          <button
                            onClick={() => markCallbackDone(c.id)}
                            disabled={cbLoadingId === c.id}
                            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] disabled:opacity-40 transition shadow-sm"
                          >
                            {cbLoadingId === c.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <CheckCircle className="w-4 h-4 text-[var(--econ-positive)]" />
                            )}{' '}
                            {"Bog'lanildi"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {missedTotal > 20 && (
                <div className="flex items-center justify-between pt-4">
                  <p className="text-sm text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {missedTotal}
                    </span>{' '}
                    ta {"qo'ng'iroq"}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setMissedPage((p) => Math.max(1, p - 1))}
                      disabled={missedPage <= 1}
                      className="p-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] disabled:opacity-30 hover:bg-[var(--bg-hover)] transition shadow-sm"
                    >
                      <ChevronLeft className="w-4 h-4 text-[var(--text-muted)]" />
                    </button>
                    <span className="px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] bg-[var(--bg-surface)] rounded-xl border border-[var(--border-primary)] min-w-[70px] text-center">
                      {missedPage}/{Math.ceil(missedTotal / 20)}
                    </span>
                    <button
                      onClick={() =>
                        setMissedPage((p) =>
                          Math.min(Math.ceil(missedTotal / 20), p + 1),
                        )
                      }
                      disabled={missedPage >= Math.ceil(missedTotal / 20)}
                      className="p-2.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] disabled:opacity-30 hover:bg-[var(--bg-hover)] transition shadow-sm"
                    >
                      <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {showDialModal &&
        selectedLead &&
        (() => {
          const firstName =
            selectedLead.firstName ||
            selectedLead.fullName?.split(' ')[0] ||
            "Noma'lum";
          const lastName =
            selectedLead.lastName ||
            selectedLead.fullName?.split(' ').slice(1).join(' ') ||
            '';
          const countryName =
            selectedLead.country?.name || selectedLead.targetCountry || '';
          const countryCode = selectedLead.country?.code?.toLowerCase() || '';
          const jobTitle =
            selectedLead.job?.title ||
            selectedLead.targetJob ||
            selectedLead.vacancy?.title ||
            '';
          const leadAge =
            selectedLead.age != null
              ? selectedLead.age
              : selectedLead.birthDate
                ? Math.floor(
                    (Date.now() - new Date(selectedLead.birthDate).getTime()) /
                      (365.25 * 24 * 60 * 60 * 1000),
                  )
                : null;
          const initials =
            `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase() || '?';

          const isActive =
            dialStatus === 'calling' ||
            dialStatus === 'ringing' ||
            dialStatus === 'answered';
          const isPostCall = dialStatus === 'ended' || dialStatus === 'error';

          return (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end p-4 sm:p-6">
              <div
                className="fixed inset-0 bg-black/40 backdrop-blur-sm"
                onClick={isPostCall ? closeDialModal : undefined}
              />

              <div className="relative w-full sm:w-[360px] animate-in slide-in-from-bottom-4 duration-300">
                {isActive && (
                  <div className="bg-[var(--bg-surface)] rounded-2xl overflow-hidden shadow-2xl border border-[var(--border-primary)]">
                    <button
                      onClick={closeDialModal}
                      className="absolute top-3 right-3 p-1 rounded-lg bg-white/10 hover:bg-white/20 transition-colors z-10"
                      title="Kichraytirish"
                    >
                      <ChevronDown className="w-4 h-4 text-white/60" />
                    </button>
                    <div className="px-5 pt-4 pb-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide ${
                          dialStatus === 'answered'
                            ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                            : dialStatus === 'ringing'
                              ? 'bg-[var(--warning-soft)] text-[var(--warning)]'
                              : 'bg-[var(--accent-muted)] text-[var(--accent-primary)]'
                        }`}
                      >
                        {dialStatus === 'calling' && (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />{' '}
                            Ulanilmoqda...
                          </>
                        )}
                        {dialStatus === 'ringing' && (
                          <>
                            <Phone className="w-3 h-3 animate-pulse" />{' '}
                            Jiringlamoqda...
                          </>
                        )}
                        {dialStatus === 'answered' && (
                          <>
                            <PhoneCall className="w-3 h-3" /> Suhbat ·{' '}
                            {formatDuration(callDuration)}
                          </>
                        )}
                      </span>
                    </div>
                    <div className="px-5 pb-4 flex items-start gap-4">
                      <div className="w-14 h-14 rounded-full bg-[var(--bg-surface)] flex items-center justify-center text-lg font-bold text-[var(--text-primary)] border-2 border-[var(--border-primary)] flex-shrink-0">
                        {initials}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <h3 className="text-lg font-bold text-white leading-tight truncate">
                            {firstName}
                          </h3>
                          {leadAge != null && leadAge > 0 && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--warning-soft)] text-[var(--warning)] text-xs font-bold flex-shrink-0">
                              {leadAge} yosh
                            </span>
                          )}
                        </div>
                        {lastName && (
                          <p className="text-sm text-[var(--text-secondary)] font-medium leading-tight truncate">
                            {lastName}
                          </p>
                        )}
                        <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                          <Phone className="w-3.5 h-3.5 text-[var(--econ-positive)] flex-shrink-0" />
                          <span className="font-mono">
                            {selectedLead.phone}
                          </span>
                        </div>
                        {countryName && (
                          <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                            {countryCode ? (
                              <FlagIcon code={countryCode} size={18} />
                            ) : (
                              <span className="text-base flex-shrink-0">
                                🌍
                              </span>
                            )}
                            <span>{countryName}</span>
                          </div>
                        )}
                        {jobTitle && (
                          <div className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                            <Briefcase className="w-3.5 h-3.5 text-[var(--warning)] flex-shrink-0" />
                            <span className="truncate">({jobTitle})</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="px-5 pb-5 flex items-center justify-center gap-4">
                      <button
                        onClick={() => phone?.toggleMute()}
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition ${
                          phone?.isMuted
                            ? 'bg-[var(--error-soft)] text-[var(--econ-negative)] ring-1 ring-[var(--error)]/40'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-white'
                        }`}
                        title={
                          phone?.isMuted ? 'Ovozni yoqish' : "Ovozni o'chirish"
                        }
                      >
                        <Volume2 className="w-[18px] h-[18px]" />
                      </button>
                      <button
                        onClick={() => {
                          phone?.hangup();
                        }}
                        className="w-14 h-14 rounded-full bg-[var(--error-soft)] hover:bg-[var(--error-soft)] flex items-center justify-center shadow-lg  transition hover:scale-105 active:scale-95"
                        title="Tugatish"
                      >
                        <PhoneOff className="w-6 h-6 text-white" />
                      </button>
                      <button
                        onClick={() =>
                          phone?.isHeld ? phone.unholdCall() : phone?.holdCall()
                        }
                        className={`w-11 h-11 rounded-full flex items-center justify-center transition ${
                          phone?.isHeld
                            ? 'bg-[var(--warning-soft)] text-[var(--warning)] ring-1 ring-[var(--warning)]/40'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-white'
                        }`}
                        title={
                          phone?.isHeld ? 'Davom ettirish' : "Kutishga qo'yish"
                        }
                      >
                        {phone?.isHeld ? (
                          <Play className="w-[18px] h-[18px]" />
                        ) : (
                          <Pause className="w-[18px] h-[18px]" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
                {isPostCall && (
                  <div className="bg-[var(--bg-surface)] rounded-2xl shadow-2xl overflow-hidden border border-[var(--border-primary)]">
                    <div className="px-5 pt-5 pb-4 border-b border-[var(--border-primary)]">
                      <button
                        onClick={closeDialModal}
                        className="absolute top-3 right-3 p-1 rounded-lg bg-white/10 hover:bg-white/20 transition-colors z-10"
                        title="Yopish"
                      >
                        <X className="w-4 h-4 text-[var(--text-secondary)]" />
                      </button>

                      <div className="flex items-start gap-4">
                        <div
                          className={`w-12 h-12 rounded-full flex items-center justify-center text-base font-bold text-white flex-shrink-0 ${
                            callFinalStatus === 'answered'
                              ? 'bg-[var(--success-soft)]'
                              : callFinalStatus === 'failed'
                                ? 'bg-[var(--error-soft)]'
                                : 'bg-[var(--warning-soft)]'
                          }`}
                        >
                          {initials}
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-white truncate">
                              {firstName}
                            </h3>
                            {leadAge != null && leadAge > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--warning-soft)] text-[var(--warning)] text-[11px] font-bold flex-shrink-0">
                                {leadAge} yosh
                              </span>
                            )}
                          </div>
                          {lastName && (
                            <p className="text-sm text-[var(--text-secondary)] truncate">
                              {lastName}
                            </p>
                          )}
                          <p className="text-xs text-[var(--text-secondary)] font-mono">
                            {selectedLead.phone}
                          </p>
                          <div className="flex items-center gap-2 flex-wrap mt-0.5">
                            {countryName && (
                              <span className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                                {countryCode && (
                                  <FlagIcon code={countryCode} size={14} />
                                )}
                                {countryName}
                              </span>
                            )}
                            {jobTitle && (
                              <span className="text-xs text-[var(--text-secondary)]">
                                · ({jobTitle})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`mt-3 flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium ${
                          callFinalStatus === 'answered'
                            ? 'bg-[var(--success-soft)] text-[var(--econ-positive)] ring-1 ring-[var(--success)]/40'
                            : callFinalStatus === 'failed'
                              ? 'bg-[var(--error-soft)] text-[var(--econ-negative)] ring-1 ring-[var(--error)]/40'
                              : callFinalStatus === 'cancelled'
                                ? 'bg-[var(--bg-surface)] text-[var(--text-secondary)] ring-1 ring-slate-500/20'
                                : 'bg-[var(--warning-soft)] text-[var(--warning)] ring-1 ring-[var(--warning)]/40'
                        }`}
                      >
                        {callFinalStatus === 'answered' && (
                          <>
                            <CheckCircle className="w-4 h-4" /> Javob berildi ·{' '}
                            {formatDuration(callDuration)}
                          </>
                        )}
                        {callFinalStatus === 'failed' && (
                          <>
                            <AlertCircle className="w-4 h-4" />{' '}
                            {"Provayderga ulanib bo'lmadi"}
                          </>
                        )}
                        {callFinalStatus === 'cancelled' && (
                          <>
                            <XCircle className="w-4 h-4" /> Bekor qilindi
                          </>
                        )}
                        {callFinalStatus === 'no_answer' && (
                          <>
                            <PhoneMissed className="w-4 h-4" /> Javob bermadi
                          </>
                        )}
                        {callFinalStatus === 'busy' && (
                          <>
                            <PhoneOff className="w-4 h-4" /> Abonent band
                          </>
                        )}
                        {callFinalStatus === 'missed' && (
                          <>
                            <PhoneMissed className="w-4 h-4" /> Javob bermadi
                          </>
                        )}
                        {![
                          'answered',
                          'failed',
                          'cancelled',
                          'no_answer',
                          'busy',
                          'missed',
                        ].includes(callFinalStatus) && (
                          <>
                            <PhoneOff className="w-4 h-4" />{' '}
                            {"Qo'ng'iroq tugadi"}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="px-5 py-4 space-y-4 max-h-[50vh] overflow-y-auto">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2 uppercase tracking-wider">
                          Statusni o&apos;zgartirish
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {operatorStatusOptions.map((opt) => {
                            const Icon = opt.icon;
                            const active = leadStatusToUpdate === opt.value;
                            return (
                              <button
                                key={opt.value}
                                onClick={() =>
                                  setLeadStatusToUpdate(active ? '' : opt.value)
                                }
                                className={`px-3 py-2 rounded-lg border transition text-left flex items-center gap-2 ${
                                  active
                                    ? `border-current ${opt.color} bg-[var(--bg-surface)]`
                                    : 'border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--border-primary)] hover:bg-[var(--bg-surface)]'
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                                <span className="text-xs font-medium truncate">
                                  {opt.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      {leadStatusToUpdate === 'reprocess' && (
                        <div>
                          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2 uppercase tracking-wider">
                            Qayta ishlash sanasi{' '}
                            <span className="text-[var(--econ-negative)]">*</span>
                          </label>
                          <input
                            type="datetime-local"
                            value={reprocessDate}
                            onChange={(e) => setReprocessDate(e.target.value)}
                            min={formatLocalDateTimeInput(new Date())}
                            className="w-full px-3 py-2.5 border border-[var(--border-primary)] rounded-lg bg-[var(--bg-surface)] text-sm text-white outline-none focus:ring-1 focus:ring-[var(--warning)]/40 focus:border-[var(--warning)]/40 transition [color-scheme:dark]"
                          />
                        </div>
                      )}
                      {leadStatusToUpdate === 'success_by_operator' && (
                        <div>
                          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2 uppercase tracking-wider">
                            Chek rasmi <span className="text-[var(--econ-negative)]">*</span>
                          </label>
                          {checkImagePreview ? (
                            <div className="relative">
                              <img
                                src={checkImagePreview}
                                alt="Chek rasmi"
                                className="w-full max-h-32 object-contain rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)]"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setCheckImageFile(null);
                                  setCheckImagePreview(null);
                                  if (checkFileRef.current)
                                    checkFileRef.current.value = '';
                                }}
                                className="absolute top-1.5 right-1.5 p-1 rounded-md bg-[var(--error-soft)] text-white hover:bg-[var(--error-soft)] transition-colors"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => checkFileRef.current?.click()}
                              className="w-full flex flex-col items-center gap-1.5 px-3 py-4 border border-dashed border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40 rounded-lg transition-colors bg-[var(--bg-surface)]"
                            >
                              <Upload className="w-6 h-6 text-[var(--text-secondary)]" />
                              <span className="text-xs text-[var(--text-secondary)]">
                                Chek rasmini yuklang
                              </span>
                            </button>
                          )}
                          <input
                            ref={checkFileRef}
                            type="file"
                            accept="image/*,.pdf"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) {
                                setCheckImageFile(f);
                                const reader = new FileReader();
                                reader.onloadend = () =>
                                  setCheckImagePreview(reader.result as string);
                                reader.readAsDataURL(f);
                              }
                            }}
                            className="hidden"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-2 uppercase tracking-wider">
                          Izoh
                        </label>
                        <textarea
                          value={callComment}
                          onChange={(e) => setCallComment(e.target.value)}
                          placeholder="Qo'ng'iroq natijasi haqida..."
                          className="w-full px-3 py-2.5 border border-[var(--border-primary)] rounded-lg bg-[var(--bg-surface)] text-sm text-white placeholder-gray-600 outline-none focus:ring-1 focus:ring-[var(--accent-primary)]/40 focus:border-[var(--accent-primary)]/40 resize-none transition"
                          rows={2}
                        />
                      </div>
                    </div>
                    <div className="px-5 pb-5 flex flex-wrap gap-2">
                      {leadStatusToUpdate && (
                        <button
                          onClick={handleLeadStatusUpdate}
                          disabled={
                            isUpdatingStatus ||
                            (leadStatusToUpdate === 'success_by_operator' &&
                              !checkImageFile) ||
                            (leadStatusToUpdate === 'reprocess' &&
                              !reprocessDate)
                          }
                          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[var(--accent-muted)] hover:bg-[var(--accent-muted)] disabled:bg-[var(--accent-muted)] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition"
                        >
                          {isUpdatingStatus ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CheckCircle className="w-4 h-4" />
                          )}
                          {isUpdatingStatus ? 'Saqlanmoqda...' : 'Saqlash'}
                        </button>
                      )}
                      <button
                        onClick={() => handleWebRTCCall(selectedLead)}
                        className="flex items-center gap-1.5 px-3 py-2 bg-[var(--success-soft)] hover:bg-[var(--success-soft)] text-white text-sm font-semibold rounded-lg transition"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Qayta
                      </button>
                      <button
                        onClick={() =>
                          router.push(`/operator/leads/${selectedLead.id}`)
                        }
                        className="flex items-center gap-1.5 px-3 py-2 bg-[var(--bg-surface)] hover:bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm font-medium rounded-lg transition border border-[var(--border-primary)]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Lead
                      </button>
                      <button
                        onClick={closeDialModal}
                        className="flex items-center gap-1.5 px-3 py-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-sm font-medium rounded-lg hover:bg-[var(--bg-surface)] transition"
                      >
                        Yopish
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

      {showSipDetails && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowSipDetails(false)}
        />
      )}
      <PostCallLeadModal
        isOpen={showPostCallLeadModal}
        onClose={() => setShowPostCallLeadModal(false)}
        onCreated={() => {
          setShowPostCallLeadModal(false);
          fetchLeads();
          fetchCalls();
        }}
        phoneNumber={postCallPhone}
        callDuration={postCallDuration}
      />
    </div>
  );
}
