'use client';

import toast from 'react-hot-toast';
import { useEffect, useState, useCallback } from 'react';
import { ceoApi } from '@/lib/api';
import { useT } from '@/contexts/LangContext';
import { formatDate } from '@/lib/utils';
import {
  ClipboardList,
  Plus,
  RefreshCw,
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  ChevronLeft,
  ChevronRight,
  User,
  Calendar,
  Flag,
  Filter,
  Target,
} from 'lucide-react';

interface Task {
  id: string;
  title: string;
  message?: string;
  category?: string;
  isRead: boolean;
  createdAt: string;
  metadata?: {
    taskStatus?: string;
    assignedBy?: string;
    priority?: string;
    dueDate?: string;
    description?: string;
  };
  user?: {
    id: string;
    fullName: string;
    email?: string;
  };
}

interface Employee {
  id: string;
  fullName: string;
  role?: string;
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Kutilmoqda',
  in_progress: 'Jarayonda',
  completed: 'Bajarildi',
  cancelled: 'Bekor qilindi',
};

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-500/15 text-amber-500',
  in_progress: 'bg-blue-500/15 text-blue-500',
  completed: 'bg-green-500/15 text-green-500',
  cancelled: 'bg-red-500/15 text-red-500',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <Clock className="w-3.5 h-3.5" />,
  in_progress: <Loader2 className="w-3.5 h-3.5" />,
  completed: <CheckCircle2 className="w-3.5 h-3.5" />,
  cancelled: <AlertCircle className="w-3.5 h-3.5" />,
};

const PRIORITY_LABELS: Record<string, string> = {
  low: 'Past',
  medium: "O'rta",
  high: 'Yuqori',
};

const PRIORITY_COLORS: Record<string, string> = {
  low: 'bg-green-500/15 text-green-500',
  medium: 'bg-amber-500/15 text-amber-500',
  high: 'bg-red-500/15 text-red-500',
};

export default function CeoTasksPage() {
  const t = useT();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState('medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [creating, setCreating] = useState(false);

  // Detail modal
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit };
      if (statusFilter) params.status = statusFilter;
      if (search.trim()) params.search = search.trim();
      const res = await ceoApi.getTasks(params);
      const d = res.data || {};
      const arr = Array.isArray(d) ? d : d.data || [];
      setTasks(arr);
      setTotal(d.total || arr.length);
    } catch (err) {
      console.error('Tasks error:', err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await ceoApi.getOperators();
      const d = res.data?.data || res.data || [];
      setEmployees(
        Array.isArray(d)
          ? d.map((e: any) => ({
              id: e.id,
              fullName: e.fullName,
              role: e.role,
            }))
          : [],
      );
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const openCreateModal = () => {
    fetchEmployees();
    setSelectedEmployee('');
    setTaskTitle('');
    setTaskDesc('');
    setTaskPriority('medium');
    setTaskDueDate('');
    setShowCreateModal(true);
  };

  const handleCreate = async () => {
    if (!selectedEmployee || !taskTitle.trim()) return;
    setCreating(true);
    try {
      await ceoApi.createTaskForOperator(selectedEmployee, {
        title: taskTitle.trim(),
        description: taskDesc.trim() || undefined,
        priority: taskPriority,
        dueDate: taskDueDate || undefined,
      });
      setShowCreateModal(false);
      toast.success('✅ ' + t('ceo_tasks_created_success'));
      fetchTasks();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xatolik');
    } finally {
      setCreating(false);
    }
  };

  const openDetail = async (task: Task) => {
    setSelectedTask(task);
    setShowDetailModal(true);
    // Optionally fetch more detail
    try {
      const res = await ceoApi.getTaskDetail(task.id);
      setSelectedTask(res.data);
    } catch {
      /* use existing */
    }
  };

  const handleUpdateStatus = async (taskId: string, status: string) => {
    setUpdatingStatus(true);
    try {
      await ceoApi.updateTaskStatus(taskId, status);
      toast.success('✅ ' + t('ceo_tasks_status_updated'));
      setShowDetailModal(false);
      fetchTasks();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Xatolik');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Stats
  const pendingCount = tasks.filter(
    (t) => (t.metadata?.taskStatus || 'pending') === 'pending',
  ).length;
  const inProgressCount = tasks.filter(
    (t) => t.metadata?.taskStatus === 'in_progress',
  ).length;
  const completedCount = tasks.filter(
    (t) => t.metadata?.taskStatus === 'completed',
  ).length;
  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)] p-5"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-violet-500/[0.04] to-purple-500/[0.02]" />
        <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
              <ClipboardList className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1
                className="text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {t('ceo_tasks_title')}
              </h1>
              <p
                className="text-xs mt-0.5"
                style={{ color: 'var(--text-muted)' }}
              >
                {t('ceo_tasks_subtitle')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white shadow-md shadow-violet-500/20 transition"
            >
              <Plus className="w-4 h-4" /> {t('ceo_tasks_create')}
            </button>
            <button
              onClick={fetchTasks}
              className="inline-flex items-center gap-2 p-2.5 rounded-xl border border-[var(--border-primary)] transition hover:bg-[var(--bg-hover)]"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-secondary)',
              }}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 transition hover:shadow-md"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center ring-1 ring-violet-500/20">
              <Target className="w-5 h-5 text-violet-500" />
            </div>
            <div>
              <p
                className="text-xl font-black tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {total}
              </p>
              <p
                className="text-[10px] font-medium"
                style={{ color: 'var(--text-muted)' }}
              >
                {t('ceo_tasks_total')}
              </p>
            </div>
          </div>
        </div>
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4 transition hover:shadow-md"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <p
                className="text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {pendingCount}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('ceo_tasks_pending')}
              </p>
            </div>
          </div>
        </div>
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-blue-500" />
            </div>
            <div>
              <p
                className="text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {inProgressCount}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('ceo_tasks_in_progress')}
              </p>
            </div>
          </div>
        </div>
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5 text-green-500" />
            </div>
            <div>
              <p
                className="text-xl font-bold"
                style={{ color: 'var(--text-primary)' }}
              >
                {completedCount}
              </p>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t('ceo_tasks_completed')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div
        className="rounded-2xl border border-[var(--border-primary)] p-4"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
              style={{ color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              placeholder={t('ceo_tasks_search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-violet-500/30"
              style={{
                background: 'var(--bg-surface)',
                color: 'var(--text-primary)',
              }}
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {['', 'pending', 'in_progress', 'completed', 'cancelled'].map(
              (s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`flex-shrink-0 whitespace-nowrap px-3 py-2 rounded-xl text-xs font-medium transition ${statusFilter === s ? 'bg-violet-600 text-white shadow-md' : 'border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]'}`}
                  style={
                    statusFilter === s
                      ? {}
                      : {
                          color: 'var(--text-secondary)',
                          background: 'var(--bg-surface)',
                        }
                  }
                >
                  {s === '' ? t('ceo_tasks_all') : STATUS_LABELS[s] || s}
                </button>
              ),
            )}
          </div>
        </div>
      </div>

      {/* Task List */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : tasks.length === 0 ? (
        <div
          className="rounded-2xl border border-[var(--border-primary)] p-12 text-center"
          style={{ background: 'var(--bg-card)' }}
        >
          <ClipboardList
            className="w-12 h-12 mx-auto mb-3"
            style={{ color: 'var(--text-muted)' }}
          />
          <p
            className="text-sm font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            {t('ceo_tasks_no_tasks')}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => {
            const status = task.metadata?.taskStatus || 'pending';
            const priority =
              task.metadata?.priority ||
              task.category?.replace('task_priority_', '') ||
              'medium';
            return (
              <div
                key={task.id}
                onClick={() => openDetail(task)}
                className="rounded-2xl border border-[var(--border-primary)] p-4 transition hover:shadow-md cursor-pointer"
                style={{ background: 'var(--bg-card)' }}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${STATUS_COLORS[status] || 'bg-gray-500/10 text-gray-500'}`}
                    >
                      {STATUS_ICONS[status] || (
                        <ClipboardList className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3
                        className="text-sm font-semibold truncate"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {task.title}
                      </h3>
                      {task.metadata?.description && (
                        <p
                          className="text-xs mt-0.5 truncate"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {task.metadata.description}
                        </p>
                      )}
                      <div className="flex items-center gap-3 mt-2 flex-wrap">
                        {task.user && (
                          <span
                            className="flex items-center gap-1 text-[10px]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <User className="w-3 h-3" /> {task.user.fullName}
                          </span>
                        )}
                        <span
                          className="flex items-center gap-1 text-[10px]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Calendar className="w-3 h-3" />{' '}
                          {formatDate(task.createdAt)}
                        </span>
                        {task.metadata?.dueDate && (
                          <span
                            className="flex items-center gap-1 text-[10px]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Clock className="w-3 h-3" />{' '}
                            {t('ceo_tasks_deadline')}: {task.metadata.dueDate}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${PRIORITY_COLORS[priority] || 'bg-gray-500/15 text-gray-500'}`}
                    >
                      <Flag className="w-3 h-3 inline mr-0.5" />
                      {PRIORITY_LABELS[priority] || priority}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[status] || 'bg-gray-500/15 text-gray-500'}`}
                    >
                      {STATUS_LABELS[status] || status}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {total > limit && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {(page - 1) * limit + 1}-{Math.min(page * limit, total)} / {total}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="w-8 h-8 rounded-lg flex items-center justify-center border border-[var(--border-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30"
              style={{ background: 'var(--bg-surface)' }}
            >
              <ChevronLeft
                className="w-4 h-4"
                style={{ color: 'var(--text-secondary)' }}
              />
            </button>
            <span
              className="text-xs font-medium px-3"
              style={{ color: 'var(--text-primary)' }}
            >
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="w-8 h-8 rounded-lg flex items-center justify-center border border-[var(--border-primary)] hover:bg-[var(--bg-hover)] disabled:opacity-30"
              style={{ background: 'var(--bg-surface)' }}
            >
              <ChevronRight
                className="w-4 h-4"
                style={{ color: 'var(--text-secondary)' }}
              />
            </button>
          </div>
        </div>
      )}

      {/* Create Task Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowCreateModal(false)}
          />
          <div
            className="relative w-[520px] max-w-[90vw] rounded-2xl p-6"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              boxShadow: '0 25px 60px -12px rgba(0,0,0,0.35)',
            }}
          >
            <h3
              className="text-base font-bold mb-5 flex items-center gap-2"
              style={{ color: 'var(--text-primary)' }}
            >
              <ClipboardList className="w-5 h-5 text-violet-500" />
              {t('ceo_tasks_create')}
            </h3>
            <div className="space-y-4">
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t('ceo_tasks_employee')} *
                </label>
                <select
                  value={selectedEmployee}
                  onChange={(e) => setSelectedEmployee(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-violet-500/30"
                  style={{
                    background: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="">{t('ceo_tasks_select_employee')}...</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {t('ceo_tasks_task_title')} *
                </label>
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder={t('ceo_tasks_task_title')}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] focus:outline-none focus:ring-2 focus:ring-violet-500/30"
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
                  {t('ceo_tasks_description')}
                </label>
                <textarea
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  rows={3}
                  placeholder={t('ceo_tasks_description_ph')}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-[var(--border-primary)] resize-none focus:outline-none focus:ring-2 focus:ring-violet-500/30"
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
                    {t('ceo_tasks_priority')}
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
                    <option value="low">🟢 Past</option>
                    <option value="medium">🟡 O&apos;rta</option>
                    <option value="high">🔴 Yuqori</option>
                  </select>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t('ceo_tasks_deadline')}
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
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]"
                  style={{
                    color: 'var(--text-secondary)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  {t('ceo_tasks_cancel')}
                </button>
                <button
                  onClick={handleCreate}
                  disabled={creating || !taskTitle.trim() || !selectedEmployee}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-50"
                >
                  {creating ? t('ceo_tasks_creating') : t('ceo_tasks_create')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedTask && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setShowDetailModal(false)}
          />
          <div
            className="relative w-[520px] max-w-[90vw] rounded-2xl p-6"
            style={{
              background: 'var(--bg-card)',
              border: '1px solid var(--border-primary)',
              boxShadow: '0 25px 60px -12px rgba(0,0,0,0.35)',
            }}
          >
            <h3
              className="text-base font-bold mb-5 flex items-center gap-2"
              style={{ color: 'var(--text-primary)' }}
            >
              <Eye className="w-5 h-5 text-violet-500" />
              {t('ceo_tasks_detail')}
            </h3>
            <div className="space-y-4">
              <div>
                <label
                  className="block text-xs font-semibold mb-1"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {t('ceo_tasks_title_label')}
                </label>
                <p
                  className="text-sm font-medium"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {selectedTask.title}
                </p>
              </div>
              {selectedTask.metadata?.description && (
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t('ceo_tasks_desc_label')}
                  </label>
                  <p
                    className="text-sm"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {selectedTask.metadata.description}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t('ceo_tasks_employee')}
                  </label>
                  <p
                    className="text-sm"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {selectedTask.user?.fullName || '—'}
                  </p>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t('ceo_tasks_created')}
                  </label>
                  <p
                    className="text-sm"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {formatDate(selectedTask.createdAt)}
                  </p>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t('ceo_tasks_priority')}
                  </label>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${PRIORITY_COLORS[selectedTask.metadata?.priority || 'medium']}`}
                  >
                    {PRIORITY_LABELS[
                      selectedTask.metadata?.priority || 'medium'
                    ] || selectedTask.metadata?.priority}
                  </span>
                </div>
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t('ceo_tasks_status')}
                  </label>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[selectedTask.metadata?.taskStatus || 'pending']}`}
                  >
                    {STATUS_LABELS[
                      selectedTask.metadata?.taskStatus || 'pending'
                    ] || selectedTask.metadata?.taskStatus}
                  </span>
                </div>
              </div>
              {selectedTask.metadata?.dueDate && (
                <div>
                  <label
                    className="block text-xs font-semibold mb-1"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t('ceo_tasks_deadline')}
                  </label>
                  <p
                    className="text-sm"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {selectedTask.metadata.dueDate}
                  </p>
                </div>
              )}

              {/* Status Update Buttons */}
              <div>
                <label
                  className="block text-xs font-semibold mb-2"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {t('ceo_tasks_update_status')}
                </label>
                <div className="flex gap-2 flex-wrap">
                  {['pending', 'in_progress', 'completed', 'cancelled'].map(
                    (s) => (
                      <button
                        key={s}
                        onClick={() => handleUpdateStatus(selectedTask.id, s)}
                        disabled={
                          updatingStatus ||
                          selectedTask.metadata?.taskStatus === s
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-30 ${STATUS_COLORS[s]}`}
                      >
                        {STATUS_LABELS[s]}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="w-full py-2.5 rounded-xl text-sm font-medium border border-[var(--border-primary)] hover:bg-[var(--bg-hover)]"
                  style={{
                    color: 'var(--text-secondary)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  {t('ceo_tasks_close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
