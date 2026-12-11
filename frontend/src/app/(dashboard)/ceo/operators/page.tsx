'use client';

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
      alert('Vazifa yuborishda xatolik yuz berdi');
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
      alert('Xabar yuborishda xatolik yuz berdi');
    } finally {
      setIsNotifSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Headphones className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1
              className="text-lg font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              Operatorlar
            </h1>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Barcha operatorlar va ularning ko&apos;rsatkichlari
            </p>
          </div>
        </div>
        <button
          onClick={fetchOperators}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium rounded-xl border border-[var(--border-primary)] transition-all hover:bg-[var(--bg-hover)]"
          style={{
            background: 'var(--bg-surface)',
            color: 'var(--text-secondary)',
          }}
        >
          <RefreshCw className="w-3.5 h-3.5" /> Yangilash
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
        {[
          {
            icon: <Users className="w-4 h-4 text-blue-500" />,
            label: 'Jami',
            value: totalOps,
            bg: 'bg-blue-500/10',
          },
          {
            icon: <Wifi className="w-4 h-4 text-green-500" />,
            label: 'Onlayn',
            value: onlineOps,
            bg: 'bg-green-500/10',
          },
          {
            icon: <TrendingUp className="w-4 h-4 text-amber-500" />,
            label: "O'rtacha KPI",
            value: `${avgKpi}%`,
            bg: 'bg-amber-500/10',
          },
          {
            icon: <Target className="w-4 h-4 text-violet-500" />,
            label: 'Jami lidlar',
            value: totalLeads,
            bg: 'bg-violet-500/10',
          },
          {
            icon: <PhoneCall className="w-4 h-4 text-cyan-500" />,
            label: "Bugungi qo'ng'iroqlar",
            value: todayCallsTotal,
            bg: 'bg-cyan-500/10',
          },
        ].map((s, i) => (
          <div
            key={i}
            className="rounded-xl border border-[var(--border-primary)] p-3.5 transition-all hover:shadow-md"
            style={{ background: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.bg}`}
              >
                {s.icon}
              </div>
              <div>
                <p
                  className="text-lg font-bold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {s.value}
                </p>
                <p
                  className="text-[10px]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {s.label}
                </p>
              </div>
            </div>
          </div>
        ))}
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
              className={`px-3 py-2 text-xs font-medium rounded-lg transition-all ${filterOnline === f ? 'bg-[var(--accent)]/15 text-[var(--accent)]' : 'text-[var(--text-dim)] hover:bg-[var(--bg-surface)]'}`}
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
              className="rounded-xl border border-[var(--border-primary)] p-4 transition-all hover:shadow-lg hover:border-[var(--accent)]/20 cursor-pointer group"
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
                      className={`w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md ${op.avatar ? 'hidden' : ''}`}
                    >
                      <Headphones className="w-5 h-5 text-white" />
                    </div>
                    <div
                      className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[var(--bg-card)] ${op.isOnline ? 'bg-green-500' : 'bg-gray-400'}`}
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
                        className={`text-[10px] font-medium ${op.isOnline ? 'text-green-500' : 'text-gray-400'}`}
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
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-blue-400 transition-colors" />
              </div>

              {/* Today stats */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div
                  className="flex items-center gap-2 p-2 rounded-lg"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <PhoneCall className="w-3.5 h-3.5 text-cyan-500" />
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
                  <Timer className="w-3.5 h-3.5 text-amber-500" />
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
                    className={`text-xs font-bold ${(op.kpi || 0) >= 35 ? 'text-green-500' : (op.kpi || 0) >= 25 ? 'text-amber-500' : 'text-red-500'}`}
                  >
                    {op.kpi || 0}%
                  </span>
                </div>
                <div
                  className="w-full h-1.5 rounded-full overflow-hidden"
                  style={{ background: 'var(--bg-surface)' }}
                >
                  <div
                    className={`h-full rounded-full transition-all ${(op.kpi || 0) >= 35 ? 'bg-green-500' : (op.kpi || 0) >= 25 ? 'bg-amber-500' : 'bg-red-500'}`}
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
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 transition-all"
                >
                  <ClipboardList className="w-3 h-3" /> Task
                </button>
                <button
                  onClick={() => openNotifModal(op)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 transition-all"
                >
                  <Bell className="w-3 h-3" /> Xabar
                </button>
                <button
                  onClick={() => router.push(`/ceo/operators/${op.id}`)}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-medium bg-violet-500/10 text-violet-500 hover:bg-violet-500/20 transition-all"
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
              <ClipboardList className="w-5 h-5 text-blue-500" /> Vazifa berish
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
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-blue-500/30"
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
              <Bell className="w-5 h-5 text-amber-500" /> Bildirishnoma —{' '}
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
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-amber-500/30"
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
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-amber-500/30"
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
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-amber-600 hover:bg-amber-700 text-white disabled:opacity-50"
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
