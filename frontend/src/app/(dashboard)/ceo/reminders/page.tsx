'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Button, Modal, ConfirmModal } from '@/components/ui';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { ceoApi, getFileUrl } from '@/lib/api';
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
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';


interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  avatar?: string;
}

interface Reminder {
  id: string;
  title: string;
  description: string;
  reminderDate: string;
  isCompleted: boolean;
  completedAt?: string;
  employeeId?: string;
  employee?: Employee;
  createdAt: string;
}

interface FormErrors {
  title?: string;
  reminderDate?: string;
}


const DEFAULT_AVATAR = '/default-avatar.svg';

const MONTH_NAMES = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

const DAY_NAMES_SHORT = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

const roleLabels: Record<string, string> = {
  ceo: 'CEO',
  rop: 'ROP',
  admin: 'Admin',
  operator: 'Operator',
};

const breadcrumbItems = [
  { label: 'CEO', href: '/ceo' },
  { label: 'Eslatmalar' },
];


const isToday = (d: Date) => {
  const t = new Date();
  return (
    d.getDate() === t.getDate() &&
    d.getMonth() === t.getMonth() &&
    d.getFullYear() === t.getFullYear()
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

const formatFullDate = (dateStr: string) => {
  const d = new Date(dateStr);
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]}, ${d.getFullYear()}`;
};

const getTimeStatus = (dateStr: string, isCompleted: boolean) => {
  if (isCompleted)
    return {
      label: 'Bajarildi',
      color: 'var(--success)',
      bgClass: 'bg-[var(--success-soft)]',
    };
  const diff = new Date(dateStr).getTime() - Date.now();
  if (diff < 0)
    return {
      label: "Muddati o'tdi",
      color: 'var(--error)',
      bgClass: 'bg-[var(--error-soft)]',
    };
  if (diff < 3600000)
    return {
      label: '1 soatdan kam',
      color: 'var(--error)',
      bgClass: 'bg-[var(--error-soft)]',
    };
  if (diff < 86400000)
    return {
      label: 'Bugun',
      color: 'var(--accent-primary)',
      bgClass: 'bg-[var(--accent-muted)]',
    };
  return {
    label: 'Rejalashtirilgan',
    color: 'var(--text-secondary)',
    bgClass: 'bg-[var(--bg-surface)]',
  };
};

const isUrgent = (dateStr: string, isCompleted: boolean) => {
  if (isCompleted) return false;
  const diff = new Date(dateStr).getTime() - Date.now();
  return diff > 0 && diff < 3600000;
};

const isOverdue = (dateStr: string, isCompleted: boolean) => {
  if (isCompleted) return false;
  return new Date(dateStr).getTime() < Date.now();
};


function validateForm(formData: {
  title: string;
  reminderDate: string;
}): FormErrors {
  const errors: FormErrors = {};
  if (!formData.title.trim()) errors.title = 'Sarlavhani kiriting';
  else if (formData.title.trim().length < 3) errors.title = 'Kamida 3 ta belgi';
  if (!formData.reminderDate) errors.reminderDate = 'Sana va vaqtni tanlang';
  else if (isNaN(new Date(formData.reminderDate).getTime()))
    errors.reminderDate = "Noto'g'ri sana";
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


function EmployeeAvatar({
  src,
  name,
  size = 28,
}: {
  src?: string | null;
  name: string;
  size?: number;
}) {
  const [err, setErr] = useState(false);
  const url = src ? getFileUrl(src) : null;
  if (url && !err) {
    return (
      <img
        src={url}
        alt={name}
        width={size}
        height={size}
        className="rounded-full object-cover flex-shrink-0 border border-[var(--border-primary)]"
        style={{ width: size, height: size }}
        onError={() => setErr(true)}
        loading="lazy"
      />
    );
  }
  return (
    <img
      src={DEFAULT_AVATAR}
      alt={name}
      width={size}
      height={size}
      className="rounded-full object-cover flex-shrink-0 border border-[var(--border-primary)]"
      style={{ width: size, height: size }}
    />
  );
}


export default function CeoRemindersPage() {
  const { success, error: toastError } = useToast();
  const [isLoading, setIsLoading] = useState(true);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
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
    employeeId: '',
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
  const [preselectedEmployeeId, setPreselectedEmployeeId] =
    useState<string>('');

  // ── Data fetching ──

  const fetchReminders = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const response = await ceoApi.getReminders();
        const data = response.data?.data || response.data || [];
        setReminders(data);
      } catch {
        if (!silent) toastError('Eslatmalarni yuklashda xatolik');
      } finally {
        setIsLoading(false);
      }
    },
    [toastError],
  );

  const fetchEmployees = useCallback(async () => {
    try {
      const response = await ceoApi.getEmployees();
      const data = response.data?.data || response.data || [];
      setEmployees(data);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    fetchReminders();
    fetchEmployees();
  }, [fetchReminders, fetchEmployees]);

  // Real-time urgency update every minute
  useEffect(() => {
    const interval = setInterval(() => {
      setReminders((prev) => [...prev]); // trigger re-render for time-based status
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  // ── Handlers ──

  const resetForm = useCallback(() => {
    setFormData({
      title: '',
      description: '',
      reminderDate: '',
      employeeId: preselectedEmployeeId || '',
    });
    setFormErrors({});
  }, [preselectedEmployeeId]);

  const handleCreate = useCallback(async () => {
    const errors = validateForm(formData);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setIsSubmitting(true);
    try {
      await ceoApi.createReminder({
        title: formData.title,
        description: formData.description,
        reminderDate: new Date(formData.reminderDate).toISOString(),
        employeeId: formData.employeeId || undefined,
      });
      setShowModal(false);
      resetForm();
      setPreselectedEmployeeId('');
      success('Eslatma yaratildi');
      fetchReminders(true);
    } catch (err: any) {
      toastError(err?.response?.data?.message || 'Yaratishda xatolik');
    } finally {
      setIsSubmitting(false);
    }
  }, [formData, resetForm, fetchReminders, success, toastError]);

  const handleComplete = useCallback(
    async (id: string) => {
      try {
        await ceoApi.completeReminder(id);
        success('Bajarildi deb belgilandi');
        fetchReminders(true);
      } catch (err: any) {
        toastError(err?.response?.data?.message || 'Xatolik yuz berdi');
      }
    },
    [fetchReminders, success, toastError],
  );

  const handleDeleteConfirm = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await ceoApi.deleteReminder(deleteTarget.id);
      success("Eslatma o'chirildi");
      fetchReminders(true);
    } catch (err: any) {
      toastError(err?.response?.data?.message || "O'chirishda xatolik");
    } finally {
      setDeleteTarget(null);
    }
  }, [deleteTarget, fetchReminders, success, toastError]);

  const openCreateForEmployee = useCallback((empId: string) => {
    setPreselectedEmployeeId(empId);
    setFormData({
      title: '',
      description: '',
      reminderDate: '',
      employeeId: empId,
    });
    setFormErrors({});
    setShowModal(true);
  }, []);

  // ── Memoized values ──

  const stats = useMemo(
    () => ({
      total: reminders.length,
      pending: reminders.filter((r) => !r.isCompleted).length,
      completed: reminders.filter((r) => r.isCompleted).length,
      overdue: reminders.filter((r) => isOverdue(r.reminderDate, r.isCompleted))
        .length,
      urgent: reminders.filter((r) => isUrgent(r.reminderDate, r.isCompleted))
        .length,
    }),
    [reminders],
  );

  const filteredReminders = useMemo(() => {
    let result = reminders;
    if (filter === 'pending') result = result.filter((r) => !r.isCompleted);
    else if (filter === 'completed')
      result = result.filter((r) => r.isCompleted);
    else if (filter === 'overdue')
      result = result.filter((r) => isOverdue(r.reminderDate, r.isCompleted));
    else if (filter === 'urgent')
      result = result.filter((r) => isUrgent(r.reminderDate, r.isCompleted));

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
          r.description?.toLowerCase().includes(q) ||
          r.employee?.firstName?.toLowerCase().includes(q) ||
          r.employee?.lastName?.toLowerCase().includes(q),
      );
    }

    return result.sort((a, b) => {
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
      return (
        new Date(a.reminderDate).getTime() - new Date(b.reminderDate).getTime()
      );
    });
  }, [reminders, filter, searchQuery, selectedCalendarDate]);

  // ── Calendar ──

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

  // ── Loading ──

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Breadcrumb items={breadcrumbItems} />
        <ReminderSkeleton />
      </div>
    );
  }

  // ── Render ──

  const statTiles = [
    { label: 'Jami', value: stats.total, icon: Bell, tone: 'neutral', key: 'all' as const },
    { label: 'Kutilmoqda', value: stats.pending, icon: Timer, tone: 'accent', key: 'pending' as const },
    { label: 'Bajarilgan', value: stats.completed, icon: CheckCircle2, tone: 'positive', key: 'completed' as const },
    { label: "Muddati o'tgan", value: stats.overdue, icon: AlertTriangle, tone: 'negative', key: 'overdue' as const },
    { label: 'Shoshilinch', value: stats.urgent, icon: Clock, tone: 'negative', key: 'urgent' as const },
  ];

  const toneStyles: Record<string, { fg: string; bg: string }> = {
    accent: { fg: 'text-[var(--accent-primary)]', bg: 'bg-[var(--accent-muted)]' },
    neutral: { fg: 'text-[var(--text-secondary)]', bg: 'bg-[var(--bg-surface)]' },
    warning: { fg: 'text-[var(--warning)]', bg: 'bg-[var(--warning-soft)]' },
    positive: { fg: 'text-[var(--success)]', bg: 'bg-[var(--success-soft)]' },
    negative: { fg: 'text-[var(--error)]', bg: 'bg-[var(--error-soft)]' },
  };

  return (
    <div className="space-y-4">
      <Breadcrumb items={breadcrumbItems} />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.025em] text-[var(--text-primary)]">
            Eslatmalar
          </h1>
          <p className="text-[12px] sm:text-[13px] text-[var(--text-muted)] mt-0.5">
            Xodimlar bo&apos;yicha eslatmalarni boshqaring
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
              setPreselectedEmployeeId('');
              resetForm();
              setShowModal(true);
            }}
            className="min-h-[40px]"
          >
            <Plus className="h-4 w-4 mr-1" /> Yangi eslatma
          </Button>
        </div>
      </div>

      {/* Stat filter tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
        {statTiles.map((s) => {
          const tone = toneStyles[s.tone];
          const active = filter === s.key;
          return (
            <button
              key={s.key}
              onClick={() => setFilter(s.key)}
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
              const hasOverdue = day.reminders.some((r) =>
                isOverdue(r.reminderDate, r.isCompleted),
              );
              const hasUrgent = day.reminders.some((r) =>
                isUrgent(r.reminderDate, r.isCompleted),
              );
              const isSelected =
                selectedCalendarDate &&
                isSameDay(day.date, selectedCalendarDate);

              return (
                <button
                  key={i}
                  onClick={() => {
                    if (!day.isCurrentMonth) return;
                    if (isSelected) {
                      setSelectedCalendarDate(null);
                    } else {
                      setSelectedCalendarDate(new Date(day.date));
                    }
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
            Bugun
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
              placeholder="Eslatma yoki xodim qidirish..."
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
                Barchasini ko&apos;rsatish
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
                  ? "Ushbu kun uchun eslatmalar yo'q"
                  : 'Eslatmalar topilmadi'}
              </p>
              <p className="text-[12px] text-[var(--text-muted)]">
                {searchQuery
                  ? "Qidiruv natijasi yo'q"
                  : 'Yangi eslatma yarating'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredReminders.map((reminder) => {
                const status = getTimeStatus(
                  reminder.reminderDate,
                  reminder.isCompleted,
                );
                const urgent = isUrgent(
                  reminder.reminderDate,
                  reminder.isCompleted,
                );
                const overdue = isOverdue(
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
                          : overdue
                            ? 'border-[var(--error)]/25'
                            : 'border-[var(--border-card)] hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${status.bgClass}`}
                      >
                        {reminder.isCompleted ? (
                          <CheckCircle2 className="w-4 h-4" style={{ color: status.color }} />
                        ) : overdue || urgent ? (
                          <AlertTriangle className="w-4 h-4" style={{ color: status.color }} />
                        ) : (
                          <Clock className="w-4 h-4" style={{ color: status.color }} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4
                              className={`text-sm font-medium text-[var(--text-primary)] break-words ${reminder.isCompleted ? 'line-through' : ''}`}
                            >
                              {reminder.title}
                            </h4>
                            {reminder.description && (
                              <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                                {reminder.description}
                              </p>
                            )}
                            {reminder.employee && (
                              <div className="flex items-center gap-1.5 mt-1.5">
                                <EmployeeAvatar
                                  src={reminder.employee.avatar}
                                  name={`${reminder.employee.firstName} ${reminder.employee.lastName}`}
                                  size={20}
                                />
                                <span className="text-[11px] font-medium text-[var(--text-secondary)] truncate">
                                  {reminder.employee.firstName}{' '}
                                  {reminder.employee.lastName}
                                </span>
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-dim)] flex-shrink-0">
                                  {roleLabels[reminder.employee.role] ||
                                    reminder.employee.role}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                              <span className="text-[11px] text-[var(--text-dim)] flex items-center gap-1">
                                <Calendar className="w-3 h-3" />{' '}
                                {formatFullDate(reminder.reminderDate)}
                              </span>
                              <span className="text-[11px] text-[var(--text-dim)] flex items-center gap-1 tabular-nums">
                                <Clock className="w-3 h-3" />{' '}
                                {formatTime(reminder.reminderDate)}
                              </span>
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${urgent ? 'animate-pulse' : ''}`}
                                style={{
                                  color: status.color,
                                  backgroundColor: 'var(--bg-surface)',
                                }}
                              >
                                {status.label}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 flex-shrink-0">
                            {!reminder.isCompleted && (
                              <button
                                onClick={() => handleComplete(reminder.id)}
                                className="p-1.5 rounded-md hover:bg-[var(--success-soft)] text-[var(--text-dim)] hover:text-[var(--success)] transition-colors"
                                title="Bajarildi"
                                aria-label="Bajarildi"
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
                              title="O'chirish"
                              aria-label="O'chirish"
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
        title="Eslatmani o'chirish"
        message={`"${deleteTarget?.title || ''}" eslatmasini o'chirishni tasdiqlaysizmi?`}
        confirmText="O'chirish"
        variant="danger"
      />

      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setFormErrors({});
        }}
        title="Yangi eslatma"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Xodim{' '}
              <span className="text-[var(--text-dim)] text-xs">
                (ixtiyoriy)
              </span>
            </label>
            <select
              value={formData.employeeId}
              onChange={(e) =>
                setFormData({ ...formData, employeeId: e.target.value })
              }
              className="input w-full"
            >
              <option value="">Umumiy eslatma</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.firstName} {emp.lastName} —{' '}
                  {roleLabels[emp.role] || emp.role}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Sarlavha *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => {
                setFormData({ ...formData, title: e.target.value });
                if (formErrors.title)
                  setFormErrors((p) => ({ ...p, title: undefined }));
              }}
              className={`input w-full ${formErrors.title ? 'input-error' : ''}`}
              placeholder="Eslatma sarlavhasi"
            />
            {formErrors.title && (
              <p className="text-xs text-[var(--error)] mt-1">{formErrors.title}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Tavsif
            </label>
            <textarea
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              className="input w-full resize-none"
              rows={3}
              placeholder="Qo'shimcha ma'lumot..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Sana va vaqt *
            </label>
            <input
              type="datetime-local"
              value={formData.reminderDate}
              onChange={(e) => {
                setFormData({ ...formData, reminderDate: e.target.value });
                if (formErrors.reminderDate)
                  setFormErrors((p) => ({ ...p, reminderDate: undefined }));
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
              Bekor qilish
            </Button>
            <Button onClick={handleCreate} isLoading={isSubmitting}>
              {!isSubmitting && <Plus className="h-4 w-4 mr-2" />}
              Yaratish
            </Button>
          </div>
        </div>
      </Modal>
      <style jsx global>{`
        @keyframes pulse-subtle {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.85;
          }
        }
        .animate-pulse-subtle {
          animation: pulse-subtle 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
