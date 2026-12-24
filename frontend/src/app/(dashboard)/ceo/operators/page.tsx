'use client';
import toast from 'react-hot-toast';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ceoApi, getFileUrl } from '@/lib/api';
import {
  Search,
  RefreshCw,
  Headphones,
  Phone,
  TrendingUp,
  ClipboardList,
  Bell,
  Eye,
  ChevronRight,
  Users,
  Target,
  Wifi,
  Clock,
  PhoneCall,
  Timer,
} from 'lucide-react';
import { CHART_RAMP, ACCENT, ECON_POSITIVE, ECON_NEGATIVE } from '@/components/dashboard/palette';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { KpiTile } from '@/components/dashboard/KpiTile';

interface Operator {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone: string;
  isActive: boolean;
  sipExtension?: string;
  supervisor?: { id: string; fullName: string } | null;
  total: number;
  success: number;
  kpi: number;
  createdAt: string;
  isOnline?: boolean;
  lastLoginAt?: string;
  todayCalls?: number;
  todayCallDuration?: number;
  avatar?: string;
}

interface TaskForm {
  title: string;
  description: string;
  priority: string;
  dueDate: string;
}
interface NotifForm {
  title: string;
  message: string;
  type: string;
}

function formatDurationShort(seconds: number): string {
  if (!seconds) return '0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}s ${m}m` : `${m}m`;
}

function timeAgo(dateStr?: string): string {
  if (!dateStr) return 'Hech qachon';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Hozir';
  if (mins < 60) return `${mins} daqiqa oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  return `${days} kun oldin`;
}

export default function CeoOperatorsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [search, setSearch] = useState('');
  const [filterOnline, setFilterOnline] = useState<
    'all' | 'online' | 'offline'
  >('all');

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskOperator, setTaskOperator] = useState<Operator | null>(null);
  const [taskForm, setTaskForm] = useState<TaskForm>({
    title: '',
    description: '',
    priority: 'medium',
    dueDate: '',
  });
  const [isTaskSubmitting, setIsTaskSubmitting] = useState(false);

  const [showNotifModal, setShowNotifModal] = useState(false);
  const [notifOperator, setNotifOperator] = useState<Operator | null>(null);
  const [notifForm, setNotifForm] = useState<NotifForm>({
    title: '',
    message: '',
    type: 'notification',
  });
  const [isNotifSubmitting, setIsNotifSubmitting] = useState(false);

  const fetchOperators = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ceoApi.getOperatorsEnhanced();
      const data = res.data?.data || res.data || [];
      setOperators(Array.isArray(data) ? data : []);
    } catch {
      try {
        const res = await ceoApi.getOperators();
        const data = res.data?.data || res.data || [];
        setOperators(Array.isArray(data) ? data : []);
      } catch {
        setOperators([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOperators();
  }, [fetchOperators]);

  const filteredOperators = useMemo(() => operators.filter((op) => {
    const matchSearch =
      op.fullName.toLowerCase().includes(search.toLowerCase()) ||
      (op.email || '').toLowerCase().includes(search.toLowerCase()) ||
      (op.phone || '').includes(search);
    if (filterOnline === 'online') return matchSearch && op.isOnline;
    if (filterOnline === 'offline') return matchSearch && !op.isOnline;
    return matchSearch;
  }), [operators, search, filterOnline]);

  const { totalOps, onlineOps, avgKpi, totalLeads, todayCallsTotal } = useMemo(() => {
    const totalOps = operators.length;
    const onlineOps = operators.filter((o) => o.isOnline).length;
    const avgKpi =
      totalOps > 0
        ? Math.round(operators.reduce((s, o) => s + (o.kpi || 0), 0) / totalOps)
        : 0;
    const totalLeads = operators.reduce((s, o) => s + (o.total || 0), 0);
    const todayCallsTotal = operators.reduce(
      (s, o) => s + (o.todayCalls || 0),
      0,
    );
    return { totalOps, onlineOps, avgKpi, totalLeads, todayCallsTotal };
  }, [operators]);

  const openTaskModal = (op: Operator) => {
    setTaskOperator(op);
    setTaskForm({
      title: '',
      description: '',
      priority: 'medium',
      dueDate: '',
    });
    setShowTaskModal(true);
  };
  const openNotifModal = (op: Operator) => {
    setNotifOperator(op);
    setNotifForm({ title: '', message: '', type: 'notification' });
    setShowNotifModal(true);
  };

  const handleSendTask = async () => {
    if (!taskOperator || !taskForm.title.trim()) return;
    setIsTaskSubmitting(true);
    try {
      await ceoApi.createTaskForOperator(taskOperator.id, {
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || undefined,
        priority: taskForm.priority,
        dueDate: taskForm.dueDate || undefined,
      });
      setShowTaskModal(false);
      fetchOperators();
    } catch {
      toast.error('Vazifa yuborishda xatolik yuz berdi');
    } finally {
      setIsTaskSubmitting(false);
    }
  };

  const handleSendNotification = async () => {
    if (!notifOperator || !notifForm.title.trim()) return;
    setIsNotifSubmitting(true);
    try {
      await ceoApi.sendNotificationToOperator(notifOperator.id, {
        title: notifForm.title.trim(),
        message: notifForm.message.trim() || undefined,
        type: notifForm.type,
      });
      setShowNotifModal(false);
      fetchOperators();
    } catch {
      toast.error('Xabar yuborishda xatolik yuz berdi');
    } finally {
      setIsNotifSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <PageHeader
        title="Operatorlar"
        subtitle="Barcha operatorlar va ularning ko'rsatkichlari"
        icon={Headphones}
        actions={
          <button
            onClick={fetchOperators}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3.5 text-[13px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Yangilash
          </button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiTile label="Jami operatorlar" value={totalOps} icon={Users} tone="accent" hint="Ro'yxatdagi barcha operatorlar" />
        <KpiTile label="Onlayn" value={onlineOps} icon={Wifi} tone="positive" hint={`${Math.max(totalOps - onlineOps, 0)} oflayn`} />
        <KpiTile label="O'rtacha KPI" value={`${avgKpi}%`} icon={TrendingUp} tone="accent" hint="Umumiy samaradorlik" />
        <KpiTile label="Jami lidlar" value={totalLeads} icon={Target} tone="neutral" hint="Biriktirilgan lidlar" />
        <KpiTile label="Bugungi qo'ng'iroqlar" value={todayCallsTotal} icon={PhoneCall} tone="neutral" hint="Bugun amalga oshirilgan" />
      </div>

      {/* Search & Filter */}
      <div
        className="rounded-xl border border-[var(--border-primary)] p-3.5 flex items-center gap-3 flex-wrap"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            placeholder="Operator qidirish..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            style={{
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          />
        </div>
        <div className="flex gap-1">
          {(['all', 'online', 'offline'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilterOnline(f)}
              className={`px-3 py-2 text-xs font-medium rounded-lg transition ${filterOnline === f ? 'bg-[var(--accent)]/15 text-[var(--accent)]' : 'text-[var(--text-dim)] hover:bg-[var(--bg-surface)]'}`}
            >
              {f === 'all' ? 'Barchasi' : f === 'online' ? 'Onlayn' : 'Oflayn'}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-7 h-7 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredOperators.length === 0 ? (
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
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredOperators.map((op) => (
            <div
              key={op.id}
              className="rounded-xl border border-[var(--border-primary)] p-4 transition hover:shadow-lg hover:border-[var(--accent)]/20 cursor-pointer group"
              style={{ background: 'var(--bg-card)' }}
              onClick={() => router.push(`/ceo/operators/${op.id}`)}
            >
              {/* Top */}
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    {op.avatar ? (
                      <img
                        src={getFileUrl(op.avatar)}
                        alt={op.fullName}
                        className="w-10 h-10 rounded-xl object-cover shadow-md border-2 border-[var(--border-primary)]"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none';
                          (
                            e.target as HTMLImageElement
                          ).nextElementSibling?.classList.remove('hidden');
                        }}
                      />
                    ) : null}
                    <div
                      className={`w-10 h-10 rounded-xl bg-[var(--accent-primary)] flex items-center justify-center shadow-md ${op.avatar ? 'hidden' : ''}`}
                    >
                      <Headphones className="w-5 h-5 text-white" />
                    </div>
                    <div
                      className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[var(--bg-card)] ${op.isOnline ? 'bg-[var(--econ-positive)]' : 'bg-[var(--text-muted)]'}`}
                    />
                  </div>
                  <div>
                    <h3
                      className="text-sm font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {op.fullName}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={`text-[10px] font-medium ${op.isOnline ? 'text-[var(--econ-positive)]' : 'text-[var(--text-muted)]'}`}
                      >
                        {op.isOnline ? 'Onlayn' : 'Oflayn'}
                      </span>
                      {op.sipExtension && (
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded"
                          style={{
                            background: 'var(--bg-surface)',
                            color: 'var(--text-muted)',
                          }}
                        >
                          SIP: {op.sipExtension}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] transition-colors" />
              </div>

              {/* Today stats */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div
                  className="flex items-center gap-2 p-2 rounded-lg"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <PhoneCall className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <div>
                    <p
                      className="text-xs font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {op.todayCalls || 0}
                    </p>
                    <p
                      className="text-[9px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Bugun qo&apos;ng&apos;iroq
                    </p>
                  </div>
                </div>
                <div
                  className="flex items-center gap-2 p-2 rounded-lg"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <Timer className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                  <div>
                    <p
                      className="text-xs font-bold"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {formatDurationShort(op.todayCallDuration || 0)}
                    </p>
                    <p
                      className="text-[9px]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Gaplashgan
                    </p>
                  </div>
                </div>
              </div>

              {/* KPI Bar */}
              <div className="mb-3">
                <div className="flex items-center justify-between mb-1">
                  <span
                    className="text-[10px] font-medium"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Konversiya
                  </span>
                  <span
                    className={`text-xs font-bold ${(op.kpi || 0) >= 35 ? 'text-[var(--econ-positive)]' : (op.kpi || 0) >= 25 ? 'text-[var(--text-muted)]' : 'text-[var(--econ-negative)]'}`}
                  >
                    {op.kpi || 0}%
                  </span>
                </div>
                <div
                  className="w-full h-1.5 rounded-full overflow-hidden"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <div
                    className={`h-full rounded-full transition-[width] ${(op.kpi || 0) >= 35 ? 'bg-[var(--econ-positive)]' : (op.kpi || 0) >= 25 ? 'bg-[var(--text-muted)]' : 'bg-[var(--econ-negative)]'}`}
                    style={{ width: `${Math.min(op.kpi || 0, 100)}%` }}
                  />
                </div>
                <div
                  className="flex justify-between text-[9px] mt-0.5"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <span>Muvaffaqiyatli: {op.success || 0}</span>
                  <span>Jami: {op.total || 0}</span>
                </div>
              </div>

              {/* Contact & Last login */}
              <div
                className="flex items-center justify-between text-[10px] mb-3"
                style={{ color: 'var(--text-muted)' }}
              >
                <div className="flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {op.phone || '—'}
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3" /> {timeAgo(op.lastLoginAt)}
                </div>
              </div>

              {/* Actions */}
              <div
                className="flex gap-1.5 pt-2.5"
                style={{ borderTop: '1px solid var(--border-primary)' }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => openTaskModal(op)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-[var(--accent-muted)] text-[var(--accent-primary)] hover:brightness-125 transition"
                >
                  <ClipboardList className="w-3 h-3" /> Task
                </button>
                <button
                  onClick={() => openNotifModal(op)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] transition"
                >
                  <Bell className="w-3 h-3" /> Xabar
                </button>
                <button
                  onClick={() => router.push(`/ceo/operators/${op.id}`)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-[var(--accent-muted)] text-[var(--accent-primary)] hover:brightness-125 transition"
                >
                  <Eye className="w-3 h-3" /> Batafsil
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Task Modal */}
      {showTaskModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          style={{ pointerEvents: 'auto' }}
        >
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
              — {taskOperator?.fullName}
            </h3>
            <div className="space-y-4">
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Vazifa sarlavhasi *
                </label>
                <input
                  type="text"
                  value={taskForm.title}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, title: e.target.value })
                  }
                  placeholder="Masalan: 50 ta qo'ng'iroq qiling"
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
                  value={taskForm.description}
                  onChange={(e) =>
                    setTaskForm({ ...taskForm, description: e.target.value })
                  }
                  rows={3}
                  placeholder="Vazifa haqida batafsil..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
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
                    value={taskForm.priority}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, priority: e.target.value })
                    }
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
                    value={taskForm.dueDate}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, dueDate: e.target.value })
                    }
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
                  disabled={isTaskSubmitting || !taskForm.title.trim()}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white disabled:opacity-50"
                >
                  {isTaskSubmitting ? 'Yuborilmoqda...' : 'Vazifa yuborish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notification Modal */}
      {showNotifModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center"
          style={{ pointerEvents: 'auto' }}
        >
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
              <Bell className="w-5 h-5 text-[var(--text-secondary)]" /> Bildirishnoma —{' '}
              {notifOperator?.fullName}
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
                  value={notifForm.title}
                  onChange={(e) =>
                    setNotifForm({ ...notifForm, title: e.target.value })
                  }
                  placeholder="Masalan: Muhim xabar"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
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
                  value={notifForm.message}
                  onChange={(e) =>
                    setNotifForm({ ...notifForm, message: e.target.value })
                  }
                  rows={3}
                  placeholder="Xabar matnini yozing..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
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
                  Tur
                </label>
                <select
                  value={notifForm.type}
                  onChange={(e) =>
                    setNotifForm({ ...notifForm, type: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none"
                  style={{
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="notification">Oddiy xabar</option>
                  <option value="info">Ma&apos;lumot</option>
                  <option value="success">Muvaffaqiyat</option>
                  <option value="warning">Ogohlantirish</option>
                  <option value="error">Xatolik</option>
                </select>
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
                  onClick={handleSendNotification}
                  disabled={isNotifSubmitting || !notifForm.title.trim()}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-[var(--accent-solid)] hover:brightness-110 text-white disabled:opacity-50"
                >
                  {isNotifSubmitting ? 'Yuborilmoqda...' : 'Yuborish'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
