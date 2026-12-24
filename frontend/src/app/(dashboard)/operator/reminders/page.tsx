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
      color: 'var(--success)',
      bgClass: 'bg-[var(--success-soft)]',
    };
  const diff = new Date(dateStr).getTime() - Date.now();
  if (diff < 0)
    return {
      labelKey: 'reminder_expired',
      color: 'var(--error)',
      bgClass: 'bg-[var(--error-soft)]',
    };
  if (diff < 3600000)
    return {
      labelKey: 'reminder_less_hour',
      color: 'var(--warning)',
      bgClass: 'bg-[var(--warning-soft)]',
    };
  if (diff < 86400000)
    return {
      labelKey: 'reminder_today_label',
      color: 'var(--accent-primary)',
      bgClass: 'bg-[var(--accent-muted)]',
    };
  return {
    labelKey: 'reminder_scheduled',
    color: 'var(--text-secondary)',
    bgClass: 'bg-[var(--bg-surface)]',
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

  const statTiles = [
    { label: t('reminder_stat_all'), value: stats.total, icon: Bell, tone: 'neutral', filterKey: 'all' as const },
    { label: t('reminder_pending'), value: stats.pending, icon: Timer, tone: 'accent', filterKey: 'pending' as const },
    { label: t('reminder_completed'), value: stats.completed, icon: CheckCircle2, tone: 'positive', filterKey: 'completed' as const },
    { label: t('reminder_overdue'), value: stats.overdue, icon: AlertTriangle, tone: 'negative', filterKey: 'overdue' as const },
    { label: t('reminder_stat_urgent'), value: stats.urgent, icon: Clock, tone: 'negative', filterKey: 'urgent' as const },
  ];

  const toneStyles: Record<string, { fg: string; bg: string }> = {
    accent: { fg: 'text-[var(--accent-primary)]', bg: 'bg-[var(--accent-muted)]' },
    neutral: { fg: 'text-[var(--text-secondary)]', bg: 'bg-[var(--bg-surface)]' },
    positive: { fg: 'text-[var(--success)]', bg: 'bg-[var(--success-soft)]' },
    negative: { fg: 'text-[var(--error)]', bg: 'bg-[var(--error-soft)]' },
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            {t('reminder_title')}
          </h1>
          <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] mt-0.5">
            {t('reminder_subtitle')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => fetchReminders()}
            className="min-h-[40px] px-3"
            aria-label="Yangilash"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button
            onClick={() => {
              resetForm();
              setShowModal(true);
            }}
            className="min-h-[40px]"
          >
            <Plus className="h-4 w-4 mr-1" /> {t('reminder_new_btn')}
          </Button>
        </div>
      </div>

      {/* Stat filter tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
        {statTiles.map((s) => {
          const tone = toneStyles[s.tone];
          const active = filter === s.filterKey;
          return (
            <button
              key={s.filterKey}
              onClick={() => setFilter(s.filterKey)}
              aria-pressed={active}
              className={`rounded-2xl border p-3 text-left transition-colors ${
                active
                  ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-subtle)]'
                  : 'border-[var(--border-card)] bg-[var(--bg-card)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[var(--text-muted)] truncate">{s.label}</p>
                <span className={`flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg ${tone.bg}`}>
                  <s.icon className={`h-3.5 w-3.5 ${tone.fg}`} />
                </span>
              </div>
              <p className="mt-1 text-[20px] font-semibold leading-none tracking-[-0.02em] text-[var(--text-primary)] tabular-nums">
                {s.value}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Calendar */}
        <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 self-start">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => navigateMonth(-1)}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] transition-colors"
              aria-label="Oldingi oy"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {MONTH_NAMES[selectedDate.getMonth()]}{' '}
              {selectedDate.getFullYear()}
            </h3>
            <button
              onClick={() => navigateMonth(1)}
              className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] transition-colors"
              aria-label="Keyingi oy"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-y-1">
            {DAY_NAMES_SHORT.map((d) => (
              <div
                key={d}
                className="text-center text-[10px] font-semibold text-[var(--text-dim)] py-1 uppercase tracking-wide"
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
                  className={`relative mx-auto flex h-8 w-8 items-center justify-center rounded-full text-[12.5px] transition-colors ${
                    !day.isCurrentMonth
                      ? 'text-[var(--text-dim)]/40 cursor-default'
                      : isSelected
                        ? 'bg-[var(--accent-primary)] text-white font-bold'
                        : td
                          ? 'text-[var(--accent-primary)] font-bold ring-1 ring-inset ring-[var(--accent-primary)]'
                          : hasReminders
                            ? 'text-[var(--text-primary)] font-semibold hover:bg-[var(--bg-hover)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  {day.date.getDate()}
                  {hasReminders && day.isCurrentMonth && (
                    <span
                      className={`absolute bottom-[3px] left-1/2 -translate-x-1/2 h-[4px] w-[4px] rounded-full ${
                        hasOverdue || hasUrgent
                          ? 'bg-[var(--error)]'
                          : 'bg-[var(--accent-primary)]'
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
            className="w-full mt-3 px-3 py-1.5 text-[11.5px] font-medium text-[var(--accent-primary)] bg-[var(--accent-muted)] rounded-lg hover:bg-[var(--accent-muted)]/70 transition-colors"
          >
            {t('reminder_today_btn')}
          </button>
        </div>

        {/* List */}
        <div className="lg:col-span-2 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('reminder_search_placeholder')}
              className="input w-full pl-9 pr-4"
            />
          </div>
          {selectedCalendarDate && (
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--accent-muted)] border border-[var(--border-card)]">
              <span className="text-xs font-medium text-[var(--accent-primary)]">
                {selectedCalendarDate.toLocaleDateString('uz-UZ', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <button
                onClick={() => setSelectedCalendarDate(null)}
                className="text-[10.5px] font-medium text-[var(--text-muted)] hover:text-[var(--accent-primary)] transition-colors"
              >
                {t('reminder_show_all')}
              </button>
            </div>
          )}
          {filteredReminders.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] flex flex-col items-center justify-center px-6 py-12 text-center">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-muted)]">
                <Bell className="h-5 w-5" />
              </span>
              <p className="text-[13.5px] font-medium text-[var(--text-secondary)] mb-0.5">
                {selectedCalendarDate
                  ? t('reminder_no_day')
                  : t('reminder_no_data')}
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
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
                    className={`rounded-2xl border bg-[var(--bg-card)] p-3.5 transition-colors ${
                      reminder.isCompleted
                        ? 'opacity-55 border-[var(--border-card)]'
                        : urgent
                          ? 'border-[var(--error)]/40 ring-1 ring-[var(--error)]/20'
                          : isOverdue
                            ? 'border-[var(--error)]/25'
                            : 'border-[var(--border-card)] hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          urgent && !reminder.isCompleted
                            ? 'bg-[var(--error-soft)] animate-pulse'
                            : status.bgClass
                        }`}
                      >
                        {reminder.isCompleted ? (
                          <CheckCircle2 className="w-4 h-4" style={{ color: status.color }} />
                        ) : isOverdue || urgent ? (
                          <AlertTriangle className="w-4 h-4 text-[var(--error)]" />
                        ) : (
                          <Clock className="w-4 h-4" style={{ color: status.color }} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4
                              className={`text-sm font-medium text-[var(--text-primary)] break-words ${reminder.isCompleted ? 'line-through' : ''} ${urgent && !reminder.isCompleted ? 'text-[var(--error)] font-semibold' : ''}`}
                            >
                              {reminder.title}
                            </h4>
                            {reminder.description && (
                              <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                                {reminder.description}
                              </p>
                            )}
                            {reminder.lead && (
                              <p className="text-[10px] text-[var(--accent-primary)] mt-0.5 font-medium truncate">
                                Lead: {reminder.lead.fullName}
                              </p>
                            )}
                            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                              <span className="text-[11px] text-[var(--text-dim)] flex items-center gap-1">
                                <Calendar className="w-3 h-3" />{' '}
                                {formatFullDate(
                                  reminder.reminderDate,
                                  MONTH_NAMES,
                                )}
                              </span>
                              <span className="text-[11px] text-[var(--text-dim)] flex items-center gap-1 tabular-nums">
                                <Clock className="w-3 h-3" />{' '}
                                {formatTime(reminder.reminderDate)}
                              </span>
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${urgent && !reminder.isCompleted ? 'bg-[var(--error-soft)] text-[var(--error)] font-bold animate-pulse' : ''}`}
                                style={
                                  !urgent || reminder.isCompleted
                                    ? {
                                        color: status.color,
                                        backgroundColor: 'var(--bg-surface)',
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
                          <div className="flex items-center gap-0.5 flex-shrink-0">
                            {!reminder.isCompleted && (
                              <button
                                onClick={() => handleComplete(reminder.id)}
                                className="p-1.5 rounded-md hover:bg-[var(--success-soft)] text-[var(--text-dim)] hover:text-[var(--success)] transition-colors"
                                title={t('reminder_done')}
                                aria-label={t('reminder_done')}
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
                              className="p-1.5 rounded-md hover:bg-[var(--error-soft)] text-[var(--text-dim)] hover:text-[var(--error)] transition-colors"
                              title={t('reminder_delete')}
                              aria-label={t('reminder_delete')}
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
              className={`input w-full ${formErrors.title ? 'input-error' : ''}`}
              placeholder={t('reminder_title_placeholder')}
            />
            {formErrors.title && (
              <p className="text-xs text-[var(--error)] mt-1">{formErrors.title}</p>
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
              className="input w-full resize-none"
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
              className={`input w-full ${formErrors.reminderDate ? 'input-error' : ''}`}
            />
            {formErrors.reminderDate && (
              <p className="text-xs text-[var(--error)] mt-1">
                {formErrors.reminderDate}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-card)]">
            <Button
              variant="secondary"
              onClick={() => {
                setShowModal(false);
                setFormErrors({});
              }}
            >
              {t('reminder_cancel')}
            </Button>
            <Button onClick={handleCreate} isLoading={isSubmitting}>
              {!isSubmitting && <Plus className="h-4 w-4 mr-2" />}
              {t('reminder_create_btn')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
