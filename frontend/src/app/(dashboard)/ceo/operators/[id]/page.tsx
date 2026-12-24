'use client';

import toast from 'react-hot-toast';
import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ceoApi, getFileUrl } from '@/lib/api';
import { VoicePlayer } from '@/components/ui';
import { formatDate } from '@/lib/utils';
import {
  ArrowLeft,
  Headphones,
  Phone,
  Mail,
  TrendingUp,
  Calendar,
  Activity,
  PhoneCall,
  PhoneOff,
  ArrowUpRight,
  ArrowDownLeft,
  Timer,
  ClipboardList,
  Bell,
  User,
  Target,
  RefreshCw,
  Wifi,
  Clock,
  ChevronLeft,
  ChevronRight,
  Filter,
  X,
  Globe,
} from 'lucide-react';

interface FullOperator {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  isActive: boolean;
  avatar?: string;
  sipExtension?: string;
  createdAt: string;
  isOnline?: boolean;
  lastLoginAt?: string;
  assigned: number;
  success: number;
  blocked: number;
  noAnswer: number;
  inProgress: number;
  reprocess: number;
  total: number;
  kpi: number;
  supervisor?: { id: string; fullName: string } | null;
  tasks?: any[];
  callStats?: {
    totalCalls: number;
    answeredCalls: number;
    missedCalls: number;
    totalDuration: number;
  };
  todayStats?: {
    todayCalls: number;
    todayAnswered: number;
    todayCallDuration: number;
    hoursWorked: number;
  };
  leads?: { data: any[]; total: number; page: number; limit: number };
  calls?: { data: any[]; total: number; page: number; limit: number };
}

const statusConfig: Record<string, { label: string; color: string }> = {
  new: { label: 'Yangi', color: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]' },
  assigned_to_operator: {
    label: 'Tayinlangan',
    color: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  },
  in_progress: { label: 'Jarayonda', color: 'bg-[var(--warning-soft)] text-[var(--warning)]' },
  success_by_operator: {
    label: 'Tasdiqlangan',
    color: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
  },
  successfully: {
    label: 'Muvaffaqiyatli',
    color: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
  },
  reject_by_admin: {
    label: 'Rad etilgan',
    color: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
  },
  blocked: { label: 'Bloklangan', color: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]' },
  reprocess: {
    label: 'Qayta ishlash',
    color: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  },
  no_answer: { label: "Javob yo'q", color: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]' },
  waiting_documents: {
    label: 'Hujjat kutilmoqda',
    color: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  },
  assigned_to_admin: {
    label: 'Adminga tayinlangan',
    color: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  },
};

const callStatusConfig: Record<
  string,
  { label: string; color: string; ring: string }
> = {
  ANSWERED: {
    label: 'Javob berdi',
    color: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
    ring: 'ring-[var(--success)]/40',
  },
  answered: {
    label: 'Javob berdi',
    color: 'bg-[var(--success-soft)] text-[var(--econ-positive)]',
    ring: 'ring-[var(--success)]/40',
  },
  'NO ANSWER': {
    label: 'Javobsiz',
    color: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
    ring: 'ring-[var(--error)]/40',
  },
  no_answer: {
    label: 'Javobsiz',
    color: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
    ring: 'ring-[var(--error)]/40',
  },
  BUSY: {
    label: 'Band',
    color: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    ring: 'ring-[var(--warning)]/40',
  },
  busy: {
    label: 'Band',
    color: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    ring: 'ring-[var(--warning)]/40',
  },
  FAILED: {
    label: 'Xatolik',
    color: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
    ring: 'ring-[var(--error)]/40',
  },
  failed: {
    label: 'Xatolik',
    color: 'bg-[var(--error-soft)] text-[var(--econ-negative)]',
    ring: 'ring-[var(--error)]/40',
  },
  CANCEL: {
    label: 'Bekor qilindi',
    color: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
    ring: 'ring-gray-500/20',
  },
  cancel: {
    label: 'Bekor qilindi',
    color: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
    ring: 'ring-gray-500/20',
  },
  cancelled: {
    label: 'Bekor qilindi',
    color: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
    ring: 'ring-gray-500/20',
  },
  CANCELLED: {
    label: 'Bekor qilindi',
    color: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
    ring: 'ring-gray-500/20',
  },
  CONGESTION: {
    label: 'Tiqilinch',
    color: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    ring: 'ring-[var(--warning)]/40',
  },
  congestion: {
    label: 'Tiqilinch',
    color: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    ring: 'ring-[var(--warning)]/40',
  },
};

function getCallStatus(status: string) {
  return (
    callStatusConfig[status] || {
      label: status,
      color: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
      ring: 'ring-gray-500/20',
    }
  );
}

function formatDuration(seconds: number): string {
  if (!seconds) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0)
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getKpiColor(kpi: number) {
  return kpi >= 35
    ? 'text-[var(--econ-positive)]'
    : kpi >= 25
      ? 'text-[var(--warning)]'
      : 'text-[var(--econ-negative)]';
}
function getKpiBg(kpi: number) {
  return kpi >= 35 ? 'bg-[var(--success-soft)]' : kpi >= 25 ? 'bg-[var(--warning-soft)]' : 'bg-[var(--error-soft)]';
}

export default function CeoOperatorDetailPage() {
  const params = useParams();
  const router = useRouter();
  const operatorId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [operator, setOperator] = useState<FullOperator | null>(null);
  const [activeTab, setActiveTab] = useState<'leads' | 'calls' | 'tasks'>(
    'leads',
  );
  const [leadsPage, setLeadsPage] = useState(1);
  const [callsPage, setCallsPage] = useState(1);
  const [leadsStatusFilter, setLeadsStatusFilter] = useState('');
  const [leadsCountryFilter, setLeadsCountryFilter] = useState('');
  const [showLeadsFilters, setShowLeadsFilters] = useState(false);
  const [countries, setCountries] = useState<any[]>([]);

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [callStatusFilter, setCallStatusFilter] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskSubmitting, setTaskSubmitting] = useState(false);

  const [showNotifModal, setShowNotifModal] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifSubmitting, setNotifSubmitting] = useState(false);

  const fetchOperator = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ceoApi.getOperatorDetailFull(operatorId, {
        leadsPage,
        leadsLimit: 20,
        callsPage,
        callsLimit: 20,
        leadsStatus: leadsStatusFilter || undefined,
        leadsCountry: leadsCountryFilter || undefined,
      });
      setOperator(res.data);
    } catch {
      try {
        const res = await ceoApi.getOperatorDetail(operatorId);
        setOperator(res.data);
      } catch {
        setOperator(null);
      }
    } finally {
      setLoading(false);
    }
  }, [operatorId, leadsPage, callsPage, leadsStatusFilter, leadsCountryFilter]);

  useEffect(() => {
    fetchOperator();
  }, [fetchOperator]);

  useEffect(() => {
    ceoApi
      .getCountries()
      .then((r: any) => {
        const d = r.data;
        setCountries(Array.isArray(d) ? d : d?.data || []);
      })
      .catch(() => {});
  }, []);

  const handleSendTask = async () => {
    if (!taskTitle.trim()) return;
    setTaskSubmitting(true);
    try {
      await ceoApi.createTaskForOperator(operatorId, {
        title: taskTitle.trim(),
        description: taskDesc.trim() || undefined,
        priority: taskPriority,
        dueDate: taskDueDate || undefined,
      });
      setShowTaskModal(false);
      setTaskTitle('');
      setTaskDesc('');
      fetchOperator();
    } catch {
      toast.error('Vazifa yuborishda xatolik');
    } finally {
      setTaskSubmitting(false);
    }
  };

  const handleSendNotif = async () => {
    if (!notifTitle.trim()) return;
    setNotifSubmitting(true);
    try {
      await ceoApi.sendNotificationToOperator(operatorId, {
        title: notifTitle.trim(),
        message: notifMsg.trim() || undefined,
      });
      setShowNotifModal(false);
      setNotifTitle('');
      setNotifMsg('');
      fetchOperator();
    } catch {
      toast.error('Xabar yuborishda xatolik');
    } finally {
      setNotifSubmitting(false);
    }
  };

  if (loading)
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-7 h-7 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
      </div>
    );

  if (!operator)
    return (
      <div className="space-y-4">
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-sm py-2 px-4 rounded-xl border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]"
          style={{
            color: 'var(--text-secondary)',
            background: 'var(--bg-surface)',
          }}
        >
          <ArrowLeft className="w-4 h-4" /> Orqaga
        </button>
        <div
          className="rounded-xl border border-[var(--border-primary)] p-12 text-center"
          style={{ background: 'var(--bg-card)' }}
        >
          <Headphones
            className="w-10 h-10 mx-auto mb-2"
            style={{ color: 'var(--text-muted)' }}
          />
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Operator topilmadi
          </p>
        </div>
      </div>
    );

  const ts = operator.todayStats;
  const cs = operator.callStats;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.06] to-[var(--accent-primary)]/[0.03]" />
        <div className="absolute -right-5 top-12 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.04] to-[var(--accent-primary)]/[0.02]" />
        <div className="relative px-6 py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => router.back()}
                className="w-10 h-10 rounded-xl border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]/40 transition"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="relative">
                {operator.avatar ? (
                  <img
                    src={getFileUrl(operator.avatar)}
                    alt={operator.fullName}
                    className="w-14 h-14 rounded-2xl object-cover shadow-xl  ring-2 ring-[var(--accent-primary)]/40"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                      (
                        e.target as HTMLImageElement
                      ).nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                ) : null}
                <div
                  className={`w-14 h-14 rounded-2xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-xl  ring-2 ring-[var(--accent-primary)]/40 ${operator.avatar ? 'hidden' : ''}`}
                >
                  <Headphones className="w-6 h-6 text-white" />
                </div>
                <div
                  className={`absolute -bottom-0.5 -right-0.5 w-[18px] h-[18px] rounded-full border-[2.5px] border-[var(--bg-card)] ${operator.isOnline ? 'bg-[var(--success-soft)] shadow-md ' : 'bg-[var(--bg-elevated)]'}`}
                />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1
                    className="text-xl font-extrabold tracking-tight"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {operator.fullName}
                  </h1>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ring-1 ${operator.isOnline ? 'bg-[var(--success-soft)] text-[var(--econ-positive)] ring-[var(--success)]/40' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] ring-gray-500/20'}`}
                  >
                    {operator.isOnline ? 'Onlayn' : 'Oflayn'}
                  </span>
                </div>
                <div
                  className="flex items-center gap-3 mt-1 text-[11px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3" /> {operator.email}
                  </span>
                  <span className="flex items-center gap-1">
                    <Phone className="w-3 h-3" /> {operator.phone || '—'}
                  </span>
                  {operator.sipExtension && (
                    <span className="px-1.5 py-0.5 bg-[var(--accent-muted)] text-[var(--accent-primary)] rounded text-[10px] font-medium">
                      SIP: {operator.sipExtension}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowTaskModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] hover:from-[var(--accent-primary)] hover:to-[var(--accent-primary)] text-white shadow-lg  transition"
              >
                <ClipboardList className="w-3.5 h-3.5" /> Vazifa berish
              </button>
              <button
                onClick={() => setShowNotifModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-xl bg-gradient-to-r from-[var(--warning)] to-[var(--warning)] hover:from-[var(--warning)] hover:to-[var(--warning)] text-white shadow-lg  transition"
              >
                <Bell className="w-3.5 h-3.5" /> Xabar
              </button>
              <button
                onClick={fetchOperator}
                className="w-9 h-9 rounded-xl border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Today Stats + KPI + Call Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* Today */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-5 hover:shadow-md transition-shadow"
          style={{ background: 'var(--bg-card)' }}
        >
          <h3
            className="text-xs font-bold mb-3.5 flex items-center gap-2"
            style={{ color: 'var(--text-primary)' }}
          >
            <div className="w-7 h-7 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center ring-1 ring-[var(--accent-primary)]/40">
              <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </div>
            Bugungi ko&apos;rsatkichlar
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-[var(--accent-muted)] rounded-xl p-3.5 text-center ring-1 ring-[var(--accent-primary)]/40">
              <div className="text-2xl font-black text-[var(--accent-primary)] tracking-tight">
                {ts?.todayCalls || 0}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Qo&apos;ng&apos;iroqlar
              </div>
            </div>
            <div className="bg-[var(--success-soft)] rounded-xl p-3.5 text-center ring-1 ring-[var(--success)]/40">
              <div className="text-2xl font-black text-[var(--econ-positive)] tracking-tight">
                {ts?.todayAnswered || 0}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Javob berdi
              </div>
            </div>
            <div className="bg-[var(--warning-soft)] rounded-xl p-3.5 text-center ring-1 ring-[var(--warning)]/40">
              <div className="text-lg font-black text-[var(--warning)] tracking-tight">
                {formatDuration(ts?.todayCallDuration || 0)}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Gaplashgan
              </div>
            </div>
            <div className="bg-[var(--accent-muted)] rounded-xl p-3.5 text-center ring-1 ring-[var(--accent-primary)]/40">
              <div className="text-lg font-black text-[var(--accent-primary)] tracking-tight">
                {ts?.todayAnswered
                  ? formatDuration(
                      Math.round(
                        (ts?.todayCallDuration || 0) / ts.todayAnswered,
                      ),
                    )
                  : '0:00'}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                O&apos;rtacha
              </div>
            </div>
          </div>
          {operator.lastLoginAt && (
            <div
              className="mt-3 text-[10px] text-center px-3 py-1.5 rounded-lg bg-[var(--bg-surface)]"
              style={{ color: 'var(--text-muted)' }}
            >
              Oxirgi kirish:{' '}
              {new Date(operator.lastLoginAt).toLocaleString('uz-UZ')}
            </div>
          )}
        </div>

        {/* KPI */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-5 hover:shadow-md transition-shadow"
          style={{ background: 'var(--bg-card)' }}
        >
          <h3
            className="text-xs font-bold mb-3.5 flex items-center gap-2"
            style={{ color: 'var(--text-primary)' }}
          >
            <div className="w-7 h-7 rounded-lg bg-[var(--warning-soft)] flex items-center justify-center ring-1 ring-[var(--warning)]/40">
              <TrendingUp className="w-3.5 h-3.5 text-[var(--warning)]" />
            </div>
            Konversiya
          </h3>
          <div className="text-center mb-3">
            <div
              className={`text-5xl font-black tracking-tight ${getKpiColor(operator.kpi)}`}
            >
              {operator.kpi}%
            </div>
            <div
              className="text-[11px] font-medium mt-1"
              style={{ color: 'var(--text-muted)' }}
            >
              Muvaffaqiyat darajasi
            </div>
          </div>
          <div
            className="w-full h-2.5 rounded-full overflow-hidden"
            style={{ background: 'var(--bg-surface)' }}
          >
            <div
              className={`h-full rounded-full transition-[width] ${getKpiBg(operator.kpi)}`}
              style={{ width: `${Math.min(operator.kpi, 100)}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-1.5 mt-3">
            <div className="text-center p-2 rounded-xl bg-[var(--success-soft)] ring-1 ring-[var(--success)]/40">
              <span className="text-xs font-black text-[var(--econ-positive)]">
                {operator.success}
              </span>
              <p
                className="text-[9px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Tasdiqlangan
              </p>
            </div>
            <div className="text-center p-2 rounded-xl bg-[var(--error-soft)] ring-1 ring-[var(--error)]/40">
              <span className="text-xs font-black text-[var(--econ-negative)]">
                {operator.blocked}
              </span>
              <p
                className="text-[9px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Bloklangan
              </p>
            </div>
            <div className="text-center p-2 rounded-xl bg-[var(--warning-soft)] ring-1 ring-[var(--warning)]/40">
              <span className="text-xs font-black text-[var(--warning)]">
                {operator.noAnswer}
              </span>
              <p
                className="text-[9px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Javobsiz
              </p>
            </div>
          </div>
        </div>

        {/* Overall Call Stats */}
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-5 hover:shadow-md transition-shadow"
          style={{ background: 'var(--bg-card)' }}
        >
          <h3
            className="text-xs font-bold mb-3.5 flex items-center gap-2"
            style={{ color: 'var(--text-primary)' }}
          >
            <div className="w-7 h-7 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center ring-1 ring-[var(--accent-primary)]/40">
              <Activity className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            </div>
            Umumiy statistika
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-[var(--accent-muted)] rounded-xl p-3.5 text-center ring-1 ring-[var(--accent-primary)]/40">
              <div className="text-xl font-black text-[var(--accent-primary)] tracking-tight">
                {operator.total}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Jami lidlar
              </div>
            </div>
            <div className="bg-[var(--accent-muted)] rounded-xl p-3.5 text-center ring-1 ring-[var(--accent-primary)]/40">
              <div className="text-xl font-black text-[var(--accent-primary)] tracking-tight">
                {operator.assigned || 0}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Tayinlangan
              </div>
            </div>
            <div className="bg-[var(--accent-muted)] rounded-xl p-3.5 text-center ring-1 ring-[var(--accent-primary)]/40">
              <div className="text-xl font-black text-[var(--accent-primary)] tracking-tight">
                {cs?.totalCalls || 0}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Jami qo&apos;ng&apos;iroq
              </div>
            </div>
            <div className="bg-[var(--accent-muted)] rounded-xl p-3.5 text-center ring-1 ring-[var(--accent-primary)]/40">
              <div className="text-xl font-black text-[var(--accent-primary)] tracking-tight">
                {formatDuration(cs?.totalDuration || 0)}
              </div>
              <div
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                Jami gaplashgan
              </div>
            </div>
          </div>
          {operator.supervisor && (
            <div
              className="mt-3 flex items-center gap-2 text-[11px] px-3 py-2 rounded-lg bg-[var(--bg-surface)]"
              style={{ color: 'var(--text-muted)' }}
            >
              <User className="w-3 h-3" /> Rahbar:{' '}
              <span
                className="font-medium"
                style={{ color: 'var(--text-secondary)' }}
              >
                {operator.supervisor.fullName}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex gap-1 p-1.5 rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)' }}
      >
        {[
          {
            key: 'leads' as const,
            label: `Barcha lidlar (${operator.leads?.total || operator.total || 0})`,
            icon: Target,
            activeColor:
              'bg-[var(--success-soft)] text-[var(--econ-positive)] ring-1 ring-[var(--success)]/40',
          },
          {
            key: 'calls' as const,
            label: `Qo'ng'iroqlar (${operator.calls?.total || cs?.totalCalls || 0})`,
            icon: PhoneCall,
            activeColor: 'bg-[var(--accent-muted)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40',
          },
          {
            key: 'tasks' as const,
            label: `Vazifalar (${operator.tasks?.length || 0})`,
            icon: ClipboardList,
            activeColor:
              'bg-[var(--accent-muted)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40',
          },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold transition ${activeTab === t.key ? t.activeColor : 'text-[var(--text-dim)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'}`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {/* Leads Tab */}
      {activeTab === 'leads' && (
        <div className="space-y-3">
          {/* Leads Filter Bar */}
          <div
            className="rounded-2xl border border-[var(--border-primary)] p-4"
            style={{ background: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setShowLeadsFilters(!showLeadsFilters)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition border ${showLeadsFilters || leadsStatusFilter || leadsCountryFilter ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-muted)] text-[var(--accent-primary)]' : 'border-[var(--border-primary)] text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]'}`}
              >
                <Filter className="w-3.5 h-3.5" />
                Filterlar
                {(leadsStatusFilter || leadsCountryFilter) && (
                  <span className="w-4 h-4 rounded-full bg-[var(--accent-muted)] text-white text-[9px] font-bold flex items-center justify-center">
                    {(leadsStatusFilter ? 1 : 0) + (leadsCountryFilter ? 1 : 0)}
                  </span>
                )}
              </button>
              {leadsStatusFilter && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)] text-[11px] font-medium ring-1 ring-[var(--accent-primary)]/40">
                  {statusConfig[leadsStatusFilter]?.label || leadsStatusFilter}
                  <button
                    onClick={() => {
                      setLeadsStatusFilter('');
                      setLeadsPage(1);
                    }}
                    className="hover:text-[var(--accent-primary)]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {leadsCountryFilter && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--success-soft)] text-[var(--econ-positive)] text-[11px] font-medium ring-1 ring-[var(--success)]/40">
                  <Globe className="w-3 h-3" /> {leadsCountryFilter}
                  <button
                    onClick={() => {
                      setLeadsCountryFilter('');
                      setLeadsPage(1);
                    }}
                    className="hover:text-[var(--econ-positive)]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
              {(leadsStatusFilter || leadsCountryFilter) && (
                <button
                  onClick={() => {
                    setLeadsStatusFilter('');
                    setLeadsCountryFilter('');
                    setLeadsPage(1);
                  }}
                  className="text-[11px] text-[var(--econ-negative)] hover:text-[var(--econ-negative)] font-medium px-2 py-1"
                >
                  Tozalash
                </button>
              )}
              <span
                className="ml-auto text-[11px] font-medium"
                style={{ color: 'var(--text-dim)' }}
              >
                Jami: {operator.leads?.total || 0} ta lid
              </span>
            </div>
            {showLeadsFilters && (
              <div className="mt-3 pt-3 border-t border-[var(--border-primary)] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Status
                  </label>
                  <select
                    value={leadsStatusFilter}
                    onChange={(e) => {
                      setLeadsStatusFilter(e.target.value);
                      setLeadsPage(1);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
                    style={{
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">Barchasi</option>
                    {Object.entries(statusConfig).map(([key, val]) => (
                      <option key={key} value={key}>
                        {val.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    className="block text-[11px] font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Davlat
                  </label>
                  <select
                    value={leadsCountryFilter}
                    onChange={(e) => {
                      setLeadsCountryFilter(e.target.value);
                      setLeadsPage(1);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
                    style={{
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">Barchasi</option>
                    {countries
                      .filter((c: any) => c.isActive !== false)
                      .map((c: any) => (
                        <option key={c.id} value={c.name}>
                          {c.flagUrl ? '' : ''}
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Leads Table */}
          <div
            className="rounded-2xl border border-[var(--border-primary)] overflow-hidden"
            style={{ background: 'var(--bg-card)' }}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr
                    className="border-b border-[var(--border-primary)]"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    {[
                      'Ism',
                      'Telefon',
                      'Holat',
                      'Davlat',
                      'Ish/Vakansiya',
                      'Yaratilgan',
                    ].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: 'var(--text-dim)' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-primary)]">
                  {(operator.leads?.data || []).length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-12 text-center text-sm"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Target
                          className="w-10 h-10 mx-auto mb-2 opacity-30"
                          style={{ color: 'var(--text-dim)' }}
                        />
                        {leadsStatusFilter || leadsCountryFilter
                          ? 'Filtrlarga mos lidlar topilmadi'
                          : 'Lidlar topilmadi'}
                      </td>
                    </tr>
                  ) : (
                    (operator.leads?.data || []).map((lead: any) => {
                      const sc = statusConfig[lead.status] || {
                        label: lead.status,
                        color: 'bg-[var(--bg-surface)] text-[var(--text-secondary)]',
                      };
                      const leadName =
                        lead.fullName ||
                        `${lead.firstName || ''} ${lead.lastName || ''}`.trim() ||
                        'Nomsiz';
                      const countryName = lead.country || lead.targetCountry;
                      const countryFlag = lead.countryFlagUrl;
                      const countryCode = lead.countryCode;
                      const matchedCountry = countryName
                        ? countries.find(
                            (c: any) =>
                              c.name === countryName || c.code === countryCode,
                          )
                        : null;
                      const flagUrl = countryFlag || matchedCountry?.flagUrl;
                      const jobInfo = lead.jobName || lead.vacancyTitle;
                      return (
                        <tr
                          key={lead.id}
                          className="hover:bg-[var(--bg-surface)] transition cursor-pointer group"
                          onClick={() => router.push(`/ceo/leads/${lead.id}`)}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {(() => {
                                const ini =
                                  leadName
                                    .split(' ')
                                    .map((w: string) => w[0])
                                    .join('')
                                    .slice(0, 2)
                                    .toUpperCase() || '?';
                                return (
                                  <div className="w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center bg-[var(--bg-secondary)] text-[var(--text-muted)] font-bold text-[10px] ring-1 ring-[var(--border-primary)]">
                                    {ini}
                                  </div>
                                );
                              })()}
                              <span
                                className="font-medium group-hover:text-[var(--accent-primary)] transition-colors"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {leadName}
                              </span>
                            </div>
                          </td>
                          <td
                            className="px-4 py-3 font-mono text-xs"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {lead.phone}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${sc.color}`}
                            >
                              {sc.label}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {countryName ? (
                              <div className="flex items-center gap-1.5">
                                {flagUrl ? (
                                  <img
                                    src={flagUrl}
                                    alt=""
                                    className="w-5 h-3.5 rounded-[2px] object-cover ring-1 ring-black/10"
                                  />
                                ) : countryCode ? (
                                  <span className="text-sm">
                                    {String.fromCodePoint(
                                      ...[...countryCode.toUpperCase()].map(
                                        (c) => 0x1f1e6 - 65 + c.charCodeAt(0),
                                      ),
                                    )}
                                  </span>
                                ) : null}
                                <span
                                  className="text-xs"
                                  style={{ color: 'var(--text-primary)' }}
                                >
                                  {countryName}
                                </span>
                              </div>
                            ) : (
                              <span
                                className="text-xs"
                                style={{ color: 'var(--text-dim)' }}
                              >
                                —
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {jobInfo ? (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[var(--accent-muted)] text-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40">
                                {jobInfo}
                              </span>
                            ) : (
                              <span
                                className="text-xs"
                                style={{ color: 'var(--text-dim)' }}
                              >
                                —
                              </span>
                            )}
                          </td>
                          <td
                            className="px-4 py-3 text-xs"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {new Date(lead.createdAt).toLocaleDateString(
                              'uz-UZ',
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {operator.leads && operator.leads.total > 20 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-primary)]">
                <span
                  className="text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {(leadsPage - 1) * 20 + 1}–
                  {Math.min(leadsPage * 20, operator.leads.total)} /{' '}
                  {operator.leads.total}
                </span>
                <div className="flex gap-1">
                  <button
                    disabled={leadsPage <= 1}
                    onClick={() => setLeadsPage((p) => p - 1)}
                    className="w-7 h-7 rounded-lg border border-[var(--border-primary)] flex items-center justify-center disabled:opacity-30 hover:bg-[var(--bg-surface)]"
                  >
                    <ChevronLeft
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--text-muted)' }}
                    />
                  </button>
                  <button
                    disabled={leadsPage * 20 >= operator.leads.total}
                    onClick={() => setLeadsPage((p) => p + 1)}
                    className="w-7 h-7 rounded-lg border border-[var(--border-primary)] flex items-center justify-center disabled:opacity-30 hover:bg-[var(--bg-surface)]"
                  >
                    <ChevronRight
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--text-muted)' }}
                    />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Calls Tab */}
      {activeTab === 'calls' && (
        <div className="space-y-3">
          {/* Calls Filter Bar */}
          <div
            className="rounded-2xl border border-[var(--border-primary)] p-4"
            style={{ background: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={callStatusFilter}
                onChange={(e) => setCallStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
              >
                <option value="">Barcha statuslar</option>
                <option value="ANSWERED">Javob berdi</option>
                <option value="NO ANSWER">Javobsiz</option>
                <option value="BUSY">Band</option>
                <option value="FAILED">Xatolik</option>
                <option value="cancelled">Bekor qilindi</option>
              </select>
              {callStatusFilter && (
                <button
                  onClick={() => setCallStatusFilter('')}
                  className="text-[11px] text-[var(--econ-negative)] hover:text-[var(--econ-negative)] font-medium px-2 py-1"
                >
                  Tozalash
                </button>
              )}
              <span
                className="ml-auto text-[11px] font-medium"
                style={{ color: 'var(--text-dim)' }}
              >
                Jami: {operator.calls?.total || 0} ta qo&apos;ng&apos;iroq
              </span>
            </div>
          </div>

          <div
            className="rounded-2xl border border-[var(--border-primary)] overflow-hidden"
            style={{ background: 'var(--bg-card)' }}
          >
            {(() => {
              const filteredCalls = (operator.calls?.data || []).filter(
                (c: any) =>
                  !callStatusFilter ||
                  c.status?.toUpperCase() === callStatusFilter.toUpperCase(),
              );
              return filteredCalls.length === 0 ? (
                <div className="text-center py-12">
                  <PhoneOff
                    className="w-10 h-10 mx-auto mb-2 opacity-30"
                    style={{ color: 'var(--text-dim)' }}
                  />
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    Qo&apos;ng&apos;iroqlar topilmadi
                  </p>
                </div>
              ) : (
                <>
                  <div className="divide-y divide-[var(--border-primary)]">
                    {filteredCalls.map((c: any) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between px-5 py-3.5 hover:bg-[var(--bg-surface)] transition"
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative flex-shrink-0">
                            {(() => {
                              const cName = c.leadName || c.leadPhone || '?';
                              const ini =
                                cName
                                  .split(' ')
                                  .map((w: string) => w[0])
                                  .join('')
                                  .slice(0, 2)
                                  .toUpperCase() || '?';
                              return (
                                <div className="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--bg-secondary)] text-[var(--text-muted)] font-bold text-[10px] ring-1 ring-[var(--border-primary)]">
                                  {ini}
                                </div>
                              );
                            })()}
                            <div
                              className={`absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-md flex items-center justify-center ${c.type === 'outgoing' ? 'bg-[var(--accent-muted)]' : 'bg-[var(--success-soft)]'} ring-2 ring-[var(--bg-card)]`}
                            >
                              {c.type === 'outgoing' ? (
                                <ArrowUpRight className="w-2.5 h-2.5 text-white" />
                              ) : (
                                <ArrowDownLeft className="w-2.5 h-2.5 text-white" />
                              )}
                            </div>
                          </div>
                          <div>
                            <div
                              className="text-sm font-semibold"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {c.leadName || c.leadPhone || "Noma'lum"}
                            </div>
                            <div
                              className="flex items-center gap-2 text-[11px] mt-0.5"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <span className="font-mono">{c.leadPhone}</span>
                              <span className="w-1 h-1 rounded-full bg-[var(--text-dim)]" />
                              <span>
                                {new Date(c.createdAt).toLocaleString('uz-UZ')}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <div
                              className="flex items-center gap-1 text-xs font-medium"
                              style={{ color: 'var(--text-muted)' }}
                            >
                              <Timer className="w-3 h-3" />{' '}
                              {c.duration > 0
                                ? formatDuration(c.duration)
                                : '—'}
                            </div>
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ring-1 ${getCallStatus(c.status).color} ${getCallStatus(c.status).ring}`}
                            >
                              {getCallStatus(c.status).label}
                            </span>
                          </div>
                          {c.recordingPath && c.duration > 0 && (
                            <div className="max-w-[220px]">
                              <VoicePlayer
                                callId={c.id}
                                recordingPath={c.recordingPath}
                                duration={c.duration}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  {operator.calls && operator.calls.total > 20 && (
                    <div className="flex items-center justify-between px-4 py-3">
                      <span
                        className="text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {(callsPage - 1) * 20 + 1}–
                        {Math.min(callsPage * 20, operator.calls.total)} /{' '}
                        {operator.calls.total}
                      </span>
                      <div className="flex gap-1">
                        <button
                          disabled={callsPage <= 1}
                          onClick={() => setCallsPage((p) => p - 1)}
                          className="w-7 h-7 rounded-lg border border-[var(--border-primary)] flex items-center justify-center disabled:opacity-30 hover:bg-[var(--bg-surface)]"
                        >
                          <ChevronLeft
                            className="w-3.5 h-3.5"
                            style={{ color: 'var(--text-muted)' }}
                          />
                        </button>
                        <button
                          disabled={
                            callsPage * 20 >= (operator.calls?.total || 0)
                          }
                          onClick={() => setCallsPage((p) => p + 1)}
                          className="w-7 h-7 rounded-lg border border-[var(--border-primary)] flex items-center justify-center disabled:opacity-30 hover:bg-[var(--bg-surface)]"
                        >
                          <ChevronRight
                            className="w-3.5 h-3.5"
                            style={{ color: 'var(--text-muted)' }}
                          />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Tasks Tab */}
      {activeTab === 'tasks' && (
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-5"
          style={{ background: 'var(--bg-card)' }}
        >
          {(operator.tasks || []).length === 0 ? (
            <div className="text-center py-12">
              <ClipboardList
                className="w-10 h-10 mx-auto mb-2 opacity-30"
                style={{ color: 'var(--text-dim)' }}
              />
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                Vazifalar topilmadi
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {(operator.tasks || []).map((task: any) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-[var(--border-primary)] hover:border-[var(--accent-primary)]/40 transition group"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center ring-1 ${
                        task.metadata?.taskStatus === 'completed'
                          ? 'bg-[var(--success-soft)] ring-[var(--success)]/40'
                          : task.metadata?.taskStatus === 'in_progress'
                            ? 'bg-[var(--accent-muted)] ring-[var(--accent-primary)]/40'
                            : 'bg-[var(--accent-muted)] ring-[var(--accent-primary)]/40'
                      }`}
                    >
                      <ClipboardList
                        className={`w-3.5 h-3.5 ${
                          task.metadata?.taskStatus === 'completed'
                            ? 'text-[var(--econ-positive)]'
                            : task.metadata?.taskStatus === 'in_progress'
                              ? 'text-[var(--accent-primary)]'
                              : 'text-[var(--accent-primary)]'
                        }`}
                      />
                    </div>
                    <div>
                      <div
                        className="text-sm font-semibold"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {task.title}
                      </div>
                      <div
                        className="text-[11px] mt-0.5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {formatDate(task.createdAt)}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ring-1 ${task.metadata?.taskStatus === 'completed' ? 'bg-[var(--success-soft)] text-[var(--econ-positive)] ring-[var(--success)]/40' : task.metadata?.taskStatus === 'in_progress' ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)] ring-[var(--accent-primary)]/40' : 'bg-[var(--warning-soft)] text-[var(--warning)] ring-[var(--warning)]/40'}`}
                  >
                    {task.metadata?.taskStatus === 'completed'
                      ? 'Bajarildi'
                      : task.metadata?.taskStatus === 'in_progress'
                        ? 'Jarayonda'
                        : 'Kutilmoqda'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Task Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowTaskModal(false)}
          />
          <div
            className="relative w-[480px] max-w-[90vw] rounded-2xl p-6"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              boxShadow: '0 25px 60px -12px rgba(0,0,0,0.35)',
            }}
          >
            <h3
              className="text-base font-bold mb-4 flex items-center gap-2"
              style={{ color: 'var(--text-primary)' }}
            >
              <ClipboardList className="w-5 h-5 text-[var(--accent-primary)]" /> Vazifa berish
              — {operator.fullName}
            </h3>
            <div className="space-y-4">
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Sarlavha *
                </label>
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Vazifa sarlavhasini kiriting"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
                  style={{
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Tavsif
                </label>
                <textarea
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  rows={3}
                  placeholder="Vazifa tavsifi..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
                  style={{
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Muhimlik
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none"
                    style={{
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="low">Past</option>
                    <option value="medium">O&apos;rta</option>
                    <option value="high">Yuqori</option>
                  </select>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    Muddat
                  </label>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none"
                    style={{
                      background: 'var(--bg-surface)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowTaskModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]"
                  style={{
                    color: 'var(--text-secondary)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  Bekor qilish
                </button>
                <button
                  onClick={handleSendTask}
                  disabled={taskSubmitting || !taskTitle.trim()}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] hover:from-[var(--accent-primary)] hover:to-[var(--accent-primary)] text-white shadow-lg  disabled:opacity-50 transition"
                >
                  {taskSubmitting ? 'Yuborilmoqda...' : 'Vazifa yuborish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notif Modal */}
      {showNotifModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowNotifModal(false)}
          />
          <div
            className="relative w-[480px] max-w-[90vw] rounded-2xl p-6"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              boxShadow: '0 25px 60px -12px rgba(0,0,0,0.35)',
            }}
          >
            <h3
              className="text-base font-bold mb-4 flex items-center gap-2"
              style={{ color: 'var(--text-primary)' }}
            >
              <Bell className="w-5 h-5 text-[var(--warning)]" /> Xabar yuborish —{' '}
              {operator.fullName}
            </h3>
            <div className="space-y-4">
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Sarlavha *
                </label>
                <input
                  type="text"
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="Xabar sarlavhasi"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40"
                  style={{
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Xabar matni
                </label>
                <textarea
                  value={notifMsg}
                  onChange={(e) => setNotifMsg(e.target.value)}
                  rows={3}
                  placeholder="Xabar matnini yozing..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--warning)]/40"
                  style={{
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setShowNotifModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]"
                  style={{
                    color: 'var(--text-secondary)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  Bekor qilish
                </button>
                <button
                  onClick={handleSendNotif}
                  disabled={notifSubmitting || !notifTitle.trim()}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-[var(--warning)] to-[var(--warning)] hover:from-[var(--warning)] hover:to-[var(--warning)] text-white shadow-lg  disabled:opacity-50 transition"
                >
                  {notifSubmitting ? 'Yuborilmoqda...' : 'Yuborish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
