'use client';

import toast from 'react-hot-toast';
import { useEffect, useState, useCallback } from 'react';
import { ceoApi } from '@/lib/api';
import { useT } from '@/contexts/LangContext';
import { formatDate } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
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
  pending: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  in_progress: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  completed: 'bg-[var(--success-soft)] text-[var(--success)]',
  cancelled: 'bg-[var(--error-soft)] text-[var(--error)]',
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
  low: 'bg-[var(--success-soft)] text-[var(--success)]',
  medium: 'bg-[var(--warning-soft)] text-[var(--warning)]',
  high: 'bg-[var(--error-soft)] text-[var(--error)]',
};

const FALLBACK_STATUS_COLOR = 'bg-[var(--bg-surface)] text-[var(--text-secondary)]';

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

  const stats = [
    { label: t('ceo_tasks_total'), value: total, icon: Target, tone: 'neutral' as const },
    { label: t('ceo_tasks_pending'), value: pendingCount, icon: Clock, tone: 'warning' as const },
    { label: t('ceo_tasks_in_progress'), value: inProgressCount, icon: Loader2, tone: 'accent' as const },
    { label: t('ceo_tasks_completed'), value: completedCount, icon: CheckCircle2, tone: 'positive' as const },
  ];

  const toneStyles: Record<string, { fg: string; bg: string }> = {
    accent: { fg: 'text-[var(--accent-primary)]', bg: 'bg-[var(--accent-muted)]' },
    neutral: { fg: 'text-[var(--text-secondary)]', bg: 'bg-[var(--bg-surface)]' },
    warning: { fg: 'text-[var(--warning)]', bg: 'bg-[var(--warning-soft)]' },
    positive: { fg: 'text-[var(--success)]', bg: 'bg-[var(--success-soft)]' },
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            {t('ceo_tasks_title')}
          </h1>
          <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] mt-0.5">
            {t('ceo_tasks_subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={openCreateModal} className="min-h-[40px]">
            <Plus className="w-4 h-4" /> {t('ceo_tasks_create')}
          </Button>
          <Button
            variant="outline"
            onClick={fetchTasks}
            className="min-h-[40px] px-3"
            aria-label="Yangilash"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {stats.map((stat) => {
          const tone = toneStyles[stat.tone];
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3.5 sm:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-muted)] truncate">
                  {stat.label}
                </p>
                <span className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${tone.bg}`}>
                  <stat.icon className={`h-3.5 w-3.5 ${tone.fg}`} />
                </span>
              </div>
              <p className="mt-1.5 text-[24px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)] tabular-nums">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]"
          />
          <input
            type="text"
            placeholder={t('ceo_tasks_search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input w-full pl-10 pr-4"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
          {['', 'pending', 'in_progress', 'completed', 'cancelled'].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`flex-shrink-0 whitespace-nowrap px-3 py-2 rounded-full text-xs font-medium transition-colors ${
                statusFilter === s
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {s === '' ? t('ceo_tasks_all') : STATUS_LABELS[s] || s}
            </button>
          ))}
        </div>
      </div>

      {/* Task List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-[76px] w-full rounded-2xl" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] px-6 py-14 text-center">
          <span className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
            <ClipboardList className="h-5 w-5" />
          </span>
          <p className="text-[13.5px] font-medium text-[var(--text-secondary)]">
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
                className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 transition-colors hover:bg-[var(--bg-card-hover)] cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${STATUS_COLORS[status] || FALLBACK_STATUS_COLOR}`}
                    >
                      {STATUS_ICONS[status] || <ClipboardList className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {task.title}
                      </h3>
                      {task.metadata?.description && (
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                          {task.metadata.description}
                        </p>
                      )}
                      <div className="flex items-center gap-3 mt-2 flex-wrap">
                        {task.user && (
                          <span className="flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
                            <User className="w-3 h-3" /> {task.user.fullName}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
                          <Calendar className="w-3 h-3" /> {formatDate(task.createdAt)}
                        </span>
                        {task.metadata?.dueDate && (
                          <span className="flex items-center gap-1 text-[10.5px] text-[var(--warning)]">
                            <Clock className="w-3 h-3" /> {t('ceo_tasks_deadline')}: {task.metadata.dueDate}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="hidden sm:flex items-center gap-2 flex-shrink-0">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${PRIORITY_COLORS[priority] || FALLBACK_STATUS_COLOR}`}
                    >
                      <Flag className="w-3 h-3 inline mr-0.5" />
                      {PRIORITY_LABELS[priority] || priority}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[status] || FALLBACK_STATUS_COLOR}`}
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
        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            {(page - 1) * limit + 1}-{Math.min(page * limit, total)} / {total}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="w-9 h-9 rounded-lg flex items-center justify-center border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] disabled:opacity-30 transition-colors"
              aria-label="Oldingi sahifa"
            >
              <ChevronLeft className="w-4 h-4 text-[var(--text-secondary)]" />
            </button>
            <span className="text-xs font-medium px-2 text-[var(--text-primary)] tabular-nums">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="w-9 h-9 rounded-lg flex items-center justify-center border border-[var(--border-primary)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)] disabled:opacity-30 transition-colors"
              aria-label="Keyingi sahifa"
            >
              <ChevronRight className="w-4 h-4 text-[var(--text-secondary)]" />
            </button>
          </div>
        </div>
      )}

      {/* Create Task Modal — bottom sheet on mobile, dialog on desktop */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={t('ceo_tasks_create')}
        footer={
          <div className="flex gap-2 w-full">
            <Button variant="secondary" className="flex-1" onClick={() => setShowCreateModal(false)}>
              {t('ceo_tasks_cancel')}
            </Button>
            <Button
              className="flex-1"
              onClick={handleCreate}
              disabled={creating || !taskTitle.trim() || !selectedEmployee}
              isLoading={creating}
            >
              {creating ? t('ceo_tasks_creating') : t('ceo_tasks_create')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]">
              {t('ceo_tasks_employee')} *
            </label>
            <select
              value={selectedEmployee}
              onChange={(e) => setSelectedEmployee(e.target.value)}
              className="input w-full"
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
            <label className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]">
              {t('ceo_tasks_task_title')} *
            </label>
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder={t('ceo_tasks_task_title')}
              className="input w-full"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]">
              {t('ceo_tasks_description')}
            </label>
            <textarea
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              rows={3}
              placeholder={t('ceo_tasks_description_ph')}
              className="input w-full resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]">
                {t('ceo_tasks_priority')}
              </label>
              <select
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value)}
                className="input w-full"
              >
                <option value="low">{PRIORITY_LABELS.low}</option>
                <option value="medium">{PRIORITY_LABELS.medium}</option>
                <option value="high">{PRIORITY_LABELS.high}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5 text-[var(--text-secondary)]">
                {t('ceo_tasks_deadline')}
              </label>
              <input
                type="date"
                value={taskDueDate}
                onChange={(e) => setTaskDueDate(e.target.value)}
                className="input w-full"
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* Detail Modal — bottom sheet on mobile, dialog on desktop */}
      <Modal
        isOpen={showDetailModal && !!selectedTask}
        onClose={() => setShowDetailModal(false)}
        title={t('ceo_tasks_detail')}
      >
        {selectedTask && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                {t('ceo_tasks_title_label')}
              </label>
              <p className="text-sm font-medium text-[var(--text-primary)]">{selectedTask.title}</p>
            </div>
            {selectedTask.metadata?.description && (
              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                  {t('ceo_tasks_desc_label')}
                </label>
                <p className="text-sm text-[var(--text-secondary)]">{selectedTask.metadata.description}</p>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                  {t('ceo_tasks_employee')}
                </label>
                <p className="text-sm text-[var(--text-primary)]">{selectedTask.user?.fullName || '—'}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                  {t('ceo_tasks_created')}
                </label>
                <p className="text-sm text-[var(--text-primary)]">{formatDate(selectedTask.createdAt)}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                  {t('ceo_tasks_priority')}
                </label>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${PRIORITY_COLORS[selectedTask.metadata?.priority || 'medium']}`}
                >
                  {PRIORITY_LABELS[selectedTask.metadata?.priority || 'medium'] || selectedTask.metadata?.priority}
                </span>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                  {t('ceo_tasks_status')}
                </label>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_COLORS[selectedTask.metadata?.taskStatus || 'pending']}`}
                >
                  {STATUS_LABELS[selectedTask.metadata?.taskStatus || 'pending'] || selectedTask.metadata?.taskStatus}
                </span>
              </div>
            </div>
            {selectedTask.metadata?.dueDate && (
              <div>
                <label className="block text-xs font-semibold mb-1 text-[var(--text-muted)]">
                  {t('ceo_tasks_deadline')}
                </label>
                <p className="text-sm text-[var(--text-primary)]">{selectedTask.metadata.dueDate}</p>
              </div>
            )}

            {/* Status Update Buttons */}
            <div>
              <label className="block text-xs font-semibold mb-2 text-[var(--text-muted)]">
                {t('ceo_tasks_update_status')}
              </label>
              <div className="flex gap-2 flex-wrap">
                {['pending', 'in_progress', 'completed', 'cancelled'].map((s) => (
                  <button
                    key={s}
                    onClick={() => handleUpdateStatus(selectedTask.id, s)}
                    disabled={updatingStatus || selectedTask.metadata?.taskStatus === s}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition disabled:opacity-30 ${STATUS_COLORS[s]}`}
                  >
                    {STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            </div>

            <Button
              variant="secondary"
              className="w-full"
              onClick={() => setShowDetailModal(false)}
            >
              {t('ceo_tasks_close')}
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
