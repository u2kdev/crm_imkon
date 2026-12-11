'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Button, Modal, ConfirmModal } from '@/components/ui';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { operatorApi } from '@/lib/api';
import { useT } from '@/contexts/LangContext';
import {
  Bell,
  Plus,
  RefreshCw,
  Calendar,
  Clock,
  Check,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Timer,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface Reminder {
  id: string;
  title: string;
  description: string;
  reminderDate: string;
  isCompleted: boolean;
  completedAt?: string;
  leadId?: string;
  lead?: { fullName: string };
  createdAt: string;
}

interface FormErrors {
  title?: string;
  reminderDate?: string;
}

const MONTH_NAMES_KEYS = [
  'cal_jan',
  'cal_feb',
  'cal_mar',
  'cal_apr',
  'cal_may',
  'cal_jun',
  'cal_jul',
  'cal_aug',
  'cal_sep',
  'cal_oct',
  'cal_nov',
  'cal_dec',
] as const;

const DAY_NAMES_KEYS = [
  'cal_mon',
  'cal_tue',
  'cal_wed',
  'cal_thu',
  'cal_fri',
  'cal_sat',
  'cal_sun',
] as const;

const isToday = (d: Date) => {
  const today = new Date();
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
};

const isSameDay = (d1: Date, d2: Date) =>
  d1.getDate() === d2.getDate() &&
  d1.getMonth() === d2.getMonth() &&
  d1.getFullYear() === d2.getFullYear();

const formatTime = (dateStr: string) => {
  const d = new Date(dateStr);
  return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
};

const formatFullDate = (dateStr: string, monthNames: string[]) => {
  const d = new Date(dateStr);
  return `${d.getDate()} ${monthNames[d.getMonth()]}, ${d.getFullYear()}`;
};

const getTimeStatus = (dateStr: string, isCompleted: boolean) => {
  if (isCompleted)
    return {
      labelKey: 'reminder_done',
      color: '#10b981',
      bgClass: 'bg-emerald-500/10',
    };
  const diff = new Date(dateStr).getTime() - Date.now();
  if (diff < 0)
    return {
      labelKey: 'reminder_expired',
      color: '#ef4444',
      bgClass: 'bg-rose-500/10',
    };
  if (diff < 3600000)
    return {
      labelKey: 'reminder_less_hour',
      color: '#f59e0b',
      bgClass: 'bg-amber-500/10',
    };
  if (diff < 86400000)
    return {
      labelKey: 'reminder_today_label',
      color: '#3b82f6',
      bgClass: 'bg-blue-500/10',
    };
  return {
    labelKey: 'reminder_scheduled',
    color: '#6366f1',
    bgClass: 'bg-indigo-500/10',
  };
};

const isDueWithinOneDay = (dateStr: string, isCompleted: boolean) => {
  if (isCompleted) return false;
  const diff = new Date(dateStr).getTime() - Date.now();
  return diff < 86400000; // less than 1 day (including past/overdue)
};

function validateReminderForm(
  formData: { title: string; reminderDate: string },
  t: (key: string) => string,
): FormErrors {
  const errors: FormErrors = {};
  if (!formData.title.trim()) errors.title = t('reminder_err_title');
  else if (formData.title.trim().length < 3)
    errors.title = t('reminder_err_title_short');
  if (!formData.reminderDate) errors.reminderDate = t('reminder_err_date');
  else if (isNaN(new Date(formData.reminderDate).getTime()))
    errors.reminderDate = t('reminder_err_date_invalid');
  return errors;
}

function ReminderSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-16 rounded-2xl" />
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-20 rounded-xl" />
      ))}
    </div>
  );
}

export default function OperatorRemindersPage() {
  const { success, error: toastError } = useToast();
  const t = useT();
  const MONTH_NAMES = MONTH_NAMES_KEYS.map((k) =>
    t(k as Parameters<typeof t>[0]),
  );
  const DAY_NAMES_SHORT = DAY_NAMES_KEYS.map((k) =>
    t(k as Parameters<typeof t>[0]),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [filter, setFilter] = useState<
    'all' | 'pending' | 'completed' | 'overdue' | 'urgent'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    reminderDate: '',
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<Date | null>(
    null,
  );

  const fetchReminders = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const response = await operatorApi.getReminders();
        const data = response.data?.data || response.data || [];
        const mapped: Reminder[] = (Array.isArray(data) ? data : []).map(
          (r: Record<string, unknown>) => ({
            id: r.id as string,
            title: (r.title as string) || '',
            description: (r.description as string) || '',
            reminderDate: r.reminderDate as string,
            isCompleted: (r.isCompleted as boolean) ?? false,
            completedAt: r.completedAt as string | undefined,
            leadId: r.leadId as string | undefined,
            lead: r.lead as { fullName: string } | undefined,
            createdAt: r.createdAt as string,
          }),
        );
        setReminders(mapped);
      } catch (err) {
        console.error('Error loading reminders:', err);
        if (!silent) toastError(t('reminder_load_err'));
      } finally {
        setIsLoading(false);
      }
    },
    [toastError],
  );

  useEffect(() => {
    fetchReminders();
  }, [fetchReminders]);

  const resetForm = useCallback(() => {
    setFormData({ title: '', description: '', reminderDate: '' });
    setFormErrors({});
  }, []);

  const handleCreate = useCallback(async () => {
    const errors = validateReminderForm(formData, t);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setIsSubmitting(true);
    try {
      await operatorApi.createReminder({
        title: formData.title,
        description: formData.description,
        reminderDate: new Date(formData.reminderDate).toISOString(),
      });
      setShowModal(false);
      resetForm();
      success(t('reminder_created'));
      fetchReminders(true);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toastError(message || t('misc_error_load'));
    } finally {
      setIsSubmitting(false);
    }
  }, [formData, resetForm, fetchReminders, success, toastError, t]);

  const handleComplete = useCallback(
    async (id: string) => {
      try {
        await operatorApi.completeReminder(id);
        success(t('reminder_done_label'));
        fetchReminders(true);
      } catch (err: unknown) {
        const message = (err as { response?: { data?: { message?: string } } })
          ?.response?.data?.message;
        toastError(message || t('misc_error_load'));
      }
    },
    [fetchReminders, success, toastError, t],
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await operatorApi.deleteReminder(deleteTarget.id);
      success(t('reminder_deleted'));
      fetchReminders(true);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      toastError(message || t('misc_error_load'));
    } finally {
      setDeleteTarget(null);
    }
  }, [deleteTarget, fetchReminders, success, toastError, t]);

  const stats = useMemo(
    () => ({
      total: reminders.length,
      pending: reminders.filter((r) => !r.isCompleted).length,
      completed: reminders.filter((r) => r.isCompleted).length,
      overdue: reminders.filter(
        (r) =>
          !r.isCompleted &&
          r.reminderDate &&
          new Date(r.reminderDate).getTime() < Date.now(),
      ).length,
      urgent: reminders.filter((r) =>
        isDueWithinOneDay(r.reminderDate, r.isCompleted),
      ).length,
    }),
    [reminders],
  );

  const filteredReminders = useMemo(() => {
    let result = reminders;
    if (filter === 'pending') result = result.filter((r) => !r.isCompleted);
    else if (filter === 'completed')
      result = result.filter((r) => r.isCompleted);
    else if (filter === 'overdue')
      result = result.filter(
        (r) =>
          !r.isCompleted && new Date(r.reminderDate).getTime() < Date.now(),
      );
    else if (filter === 'urgent')
      result = result.filter((r) =>
        isDueWithinOneDay(r.reminderDate, r.isCompleted),
      );

    // Filter by selected calendar day
    if (selectedCalendarDate) {
      result = result.filter(
        (r) =>
          r.reminderDate &&
          isSameDay(new Date(r.reminderDate), selectedCalendarDate),
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.description?.toLowerCase().includes(q),
      );
    }

    // Sort: urgent (due within 1 day) first with red, then by date
    return result.sort((a, b) => {
      // Completed always at bottom
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
      // Urgent (due within 1 day including overdue) floated to top
      const aUrgent = isDueWithinOneDay(a.reminderDate, a.isCompleted);
      const bUrgent = isDueWithinOneDay(b.reminderDate, b.isCompleted);
      if (aUrgent !== bUrgent) return aUrgent ? -1 : 1;
      // Then by date ascending
      return (
        new Date(a.reminderDate).getTime() - new Date(b.reminderDate).getTime()
      );
    });
  }, [reminders, filter, searchQuery, selectedCalendarDate]);

  const calendarDays = useMemo(() => {
    const year = selectedDate.getFullYear();
    const month = selectedDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startOffset = (firstDay.getDay() + 6) % 7;
    const days = [];
    for (let i = -startOffset; i <= lastDay.getDate() - 1; i++) {
      const d = new Date(year, month, i + 1);
      const dayReminders = reminders.filter(
        (r) => r.reminderDate && isSameDay(new Date(r.reminderDate), d),
      );
      days.push({
        date: d,
        reminders: dayReminders,
        isCurrentMonth: d.getMonth() === month,
      });
    }
    return days;
  }, [selectedDate, reminders]);

  const navigateMonth = (dir: number) => {
    setSelectedDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + dir, 1),
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <ReminderSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
            <Bell className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--text-primary)]">
              {t('reminder_title')}
            </h1>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              {t('reminder_subtitle')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => fetchReminders()}
            className="h-8 text-xs rounded-lg"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          <Button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="bg-gradient-to-r from-amber-500 to-orange-600 text-white hover:from-amber-600 hover:to-orange-700 rounded-lg h-8 text-xs shadow-md shadow-amber-500/20"
          >
            <Plus className="h-3.5 w-3.5 mr-1" /> {t('reminder_new_btn')}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          {
            label: t('reminder_stat_all'),
            value: stats.total,
            color: '#6366f1',
            icon: Bell,
            filterKey: 'all' as const,
          },
          {
            label: t('reminder_pending'),
            value: stats.pending,
            color: '#f59e0b',
            icon: Timer,
            filterKey: 'pending' as const,
          },
          {
            label: t('reminder_completed'),
            value: stats.completed,
            color: '#10b981',
            icon: CheckCircle2,
            filterKey: 'completed' as const,
          },
          {
            label: t('reminder_overdue'),
            value: stats.overdue,
            color: '#ef4444',
            icon: AlertTriangle,
            filterKey: 'overdue' as const,
          },
          {
            label: t('reminder_stat_urgent'),
            value: stats.urgent,
            color: '#dc2626',
            icon: Clock,
            filterKey: 'urgent' as const,
          },
        ].map((s) => (
          <button
            key={s.label}
            onClick={() => setFilter(s.filterKey)}
            className={`crm-card rounded-xl p-3 flex items-center gap-3 text-left transition-all hover:ring-1 ${filter === s.filterKey ? 'ring-1' : ''}`}
            style={{
              borderColor: filter === s.filterKey ? s.color + '60' : undefined,
            }}
          >
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: s.color + '18' }}
            >
              <s.icon className="w-4 h-4" style={{ color: s.color }} />
            </div>
            <div>
              <p className="text-[11px] text-[var(--text-muted)]">{s.label}</p>
              <p className="text-lg font-bold" style={{ color: s.color }}>
                {s.value}
              </p>
            </div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="crm-card rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => navigateMonth(-1)}
              className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {MONTH_NAMES[selectedDate.getMonth()]}{' '}
              {selectedDate.getFullYear()}
            </h3>
            <button
              onClick={() => navigateMonth(1)}
              className="p-1 rounded-md hover:bg-[var(--bg-hover)] text-[var(--text-muted)]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-px">
            {DAY_NAMES_SHORT.map((d) => (
              <div
                key={d}
                className="text-center text-[10px] font-bold text-[var(--text-dim)] py-1"
              >
                {d}
              </div>
            ))}
            {calendarDays.map((day, i) => {
              const td = isToday(day.date);
              const hasReminders = day.reminders.length > 0;
              const hasOverdue = day.reminders.some(
                (r) =>
                  !r.isCompleted &&
                  new Date(r.reminderDate).getTime() < Date.now(),
              );
              const hasUrgent = day.reminders.some((r) =>
                isDueWithinOneDay(r.reminderDate, r.isCompleted),
              );
              const isSelected =
                selectedCalendarDate &&
                isSameDay(day.date, selectedCalendarDate);

              return (
                <button
                  key={i}
                  onClick={() => {
                    if (!day.isCurrentMonth) return;
                    if (isSelected) setSelectedCalendarDate(null);
                    else setSelectedCalendarDate(new Date(day.date));
                  }}
                  className={`text-center py-1.5 text-xs rounded-md relative transition-colors ${
                    !day.isCurrentMonth
                      ? 'text-[var(--text-dim)]/30 cursor-default'
                      : isSelected
                        ? 'bg-amber-500 text-white font-bold ring-2 ring-amber-500/40'
                        : td
                          ? 'bg-amber-500/80 text-white font-bold'
                          : hasReminders
                            ? 'hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] font-medium'
                            : 'hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                  }`}
                >
                  {day.date.getDate()}
                  {hasReminders && day.isCurrentMonth && (
                    <span
                      className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${
                        hasOverdue || hasUrgent ? 'bg-rose-500' : 'bg-amber-500'
                      } ${td || isSelected ? '!bg-white' : ''}`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => {
              setSelectedDate(new Date());
              setSelectedCalendarDate(null);
            }}
            className="w-full mt-3 px-3 py-1.5 text-[11px] font-medium text-amber-600 bg-amber-500/10 rounded-md hover:bg-amber-500/20 transition-colors"
          >
            {t('reminder_today_btn')}
          </button>
        </div>
        <div className="lg:col-span-2 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('reminder_search_placeholder')}
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
          </div>
          {selectedCalendarDate && (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <span className="text-xs font-medium text-amber-600">
                {selectedCalendarDate.toLocaleDateString('uz-UZ', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <button
                onClick={() => setSelectedCalendarDate(null)}
                className="text-[10px] font-medium text-[var(--text-muted)] hover:text-amber-600 transition-colors"
              >
                {t('reminder_show_all')}
              </button>
            </div>
          )}
          {filteredReminders.length === 0 ? (
            <div className="crm-card rounded-xl p-10 text-center">
              <Bell className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-3 opacity-40" />
              <p className="text-sm text-[var(--text-muted)] mb-1">
                {selectedCalendarDate
                  ? t('reminder_no_day')
                  : t('reminder_no_data')}
              </p>
              <p className="text-xs text-[var(--text-dim)]">
                {searchQuery
                  ? t('reminder_no_search')
                  : selectedCalendarDate
                    ? t('reminder_no_day_hint')
                    : t('reminder_no_hint')}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredReminders.map((reminder) => {
                const status = getTimeStatus(
                  reminder.reminderDate,
                  reminder.isCompleted,
                );
                const isOverdue =
                  !reminder.isCompleted &&
                  new Date(reminder.reminderDate).getTime() < Date.now();
                const urgent = isDueWithinOneDay(
                  reminder.reminderDate,
                  reminder.isCompleted,
                );

                return (
                  <div
                    key={reminder.id}
                    className={`crm-card rounded-xl p-3.5 transition-all ${
                      reminder.isCompleted
                        ? 'opacity-50'
                        : urgent
                          ? '!border-red-500/40 bg-red-500/5 ring-1 ring-red-500/20 shadow-sm shadow-red-500/10'
                          : isOverdue
                            ? '!border-rose-500/20'
                            : 'hover:!border-amber-500/20'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          urgent && !reminder.isCompleted
                            ? 'bg-red-500/15 animate-pulse'
                            : status.bgClass
                        }`}
                      >
                        {reminder.isCompleted ? (
                          <CheckCircle2
                            className="w-4 h-4"
                            style={{ color: status.color }}
                          />
                        ) : isOverdue || urgent ? (
                          <AlertTriangle
                            className="w-4 h-4"
                            style={{ color: '#ef4444' }}
                          />
                        ) : (
                          <Clock
                            className="w-4 h-4"
                            style={{ color: status.color }}
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4
                              className={`text-sm font-medium text-[var(--text-primary)] ${reminder.isCompleted ? 'line-through' : ''} ${urgent && !reminder.isCompleted ? 'text-red-500 font-semibold' : ''}`}
                            >
                              {reminder.title}
                            </h4>
                            {reminder.description && (
                              <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                                {reminder.description}
                              </p>
                            )}
                            {reminder.lead && (
                              <p className="text-[10px] text-blue-500 mt-0.5 font-medium">
                                Lead: {reminder.lead.fullName}
                              </p>
                            )}
                            <div className="flex items-center gap-3 mt-1.5">
                              <span className="text-[11px] text-[var(--text-dim)] flex items-center gap-1">
                                <Calendar className="w-3 h-3" />{' '}
                                {formatFullDate(
                                  reminder.reminderDate,
                                  MONTH_NAMES,
                                )}
                              </span>
                              <span className="text-[11px] text-[var(--text-dim)] flex items-center gap-1">
                                <Clock className="w-3 h-3" />{' '}
                                {formatTime(reminder.reminderDate)}
                              </span>
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${urgent && !reminder.isCompleted ? 'bg-red-500/15 text-red-600 font-bold animate-pulse' : ''}`}
                                style={
                                  !urgent || reminder.isCompleted
                                    ? {
                                        color: status.color,
                                        backgroundColor: status.color + '15',
                                      }
                                    : undefined
                                }
                              >
                                {urgent && !reminder.isCompleted
                                  ? isOverdue
                                    ? t('reminder_overdue_badge')
                                    : t('reminder_soon_badge')
                                  : t(
                                      status.labelKey as Parameters<
                                        typeof t
                                      >[0],
                                    )}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {!reminder.isCompleted && (
                              <button
                                onClick={() => handleComplete(reminder.id)}
                                className="p-1.5 rounded-md hover:bg-emerald-500/10 text-[var(--text-dim)] hover:text-emerald-500 transition-colors"
                                title={t('reminder_done')}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() =>
                                setDeleteTarget({
                                  id: reminder.id,
                                  title: reminder.title,
                                })
                              }
                              className="p-1.5 rounded-md hover:bg-rose-500/10 text-[var(--text-dim)] hover:text-rose-500 transition-colors"
                              title={t('reminder_delete')}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title={t('reminder_delete_title')}
        message={`"${deleteTarget?.title || ''}" ${t('reminder_delete_confirm')}`}
        confirmText={t('reminder_delete')}
        variant="danger"
      />
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setFormErrors({});
        }}
        title={t('reminder_new')}
      >
        <div className="space-y-4">
          <div>
            <label
              htmlFor="rem-title"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
            >
              {t('reminder_title_input_label')}
            </label>
            <input
              id="rem-title"
              type="text"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                if (formErrors.title)
                  setFormErrors((prev) => ({ ...prev, title: undefined }));
              }}
              className={`w-full px-3 py-2 rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${formErrors.title ? 'border-rose-500' : 'border-[var(--border-primary)]'}`}
              placeholder={t('reminder_title_placeholder')}
            />
            {formErrors.title && (
              <p className="text-xs text-rose-400 mt-1">{formErrors.title}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="rem-description"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
            >
              {t('reminder_desc_label')}
            </label>
            <textarea
              id="rem-description"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-amber-500/40 resize-none"
              rows={3}
              placeholder={t('reminder_desc_placeholder')}
            />
          </div>

          <div>
            <label
              htmlFor="rem-date"
              className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5"
            >
              {t('reminder_date_input_label')}
            </label>
            <input
              id="rem-date"
              type="datetime-local"
              value={formData.reminderDate}
              onChange={(e) => {
                setFormData({ ...formData, reminderDate: e.target.value });
                if (formErrors.reminderDate)
                  setFormErrors((prev) => ({
                    ...prev,
                    reminderDate: undefined,
                  }));
              }}
              className={`w-full px-3 py-2 rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-amber-500/40 ${formErrors.reminderDate ? 'border-rose-500' : 'border-[var(--border-primary)]'}`}
            />
            {formErrors.reminderDate && (
              <p className="text-xs text-rose-400 mt-1">
                {formErrors.reminderDate}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-primary)]">
            <Button
              variant="outline"
              onClick={() => {
                setShowModal(false);
                setFormErrors({});
              }}
            >
              {t('reminder_cancel')}
            </Button>
            <Button
              onClick={handleCreate}
              disabled={isSubmitting}
              className="bg-gradient-to-r from-amber-500 to-orange-600 text-white hover:from-amber-600 hover:to-orange-700"
            >
              {isSubmitting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              {t('reminder_create_btn')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
