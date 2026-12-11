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
  User,
  Users,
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
      color: '#10b981',
      bgClass: 'bg-emerald-500/10',
    };
  const diff = new Date(dateStr).getTime() - Date.now();
  if (diff < 0)
    return {
      label: "Muddati o'tdi",
      color: '#ef4444',
      bgClass: 'bg-rose-500/10',
    };
  if (diff < 3600000)
    return {
      label: '1 soatdan kam',
      color: '#ef4444',
      bgClass: 'bg-rose-500/10',
    };
  if (diff < 86400000)
    return { label: 'Bugun', color: '#3b82f6', bgClass: 'bg-blue-500/10' };
  return {
    label: 'Rejalashtirilgan',
    color: '#6366f1',
    bgClass: 'bg-indigo-500/10',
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

  return (
    <div className="space-y-4">
      <Breadcrumb items={breadcrumbItems} />
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            Eslatmalar
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Xodimlar bo&apos;yicha eslatmalarni boshqaring
          </p>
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
              setPreselectedEmployeeId('');
              resetForm();
              setShowModal(true);
            }}
            className="bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] rounded-lg h-8 text-xs"
          >
            <Plus className="h-3.5 w-3.5 mr-1" /> Yangi eslatma
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          {
            label: 'Jami',
            value: stats.total,
            color: '#6366f1',
            icon: Bell,
            key: 'all' as const,
          },
          {
            label: 'Kutilmoqda',
            value: stats.pending,
            color: '#f59e0b',
            icon: Timer,
            key: 'pending' as const,
          },
          {
            label: 'Bajarilgan',
            value: stats.completed,
            color: '#10b981',
            icon: CheckCircle2,
            key: 'completed' as const,
          },
          {
            label: "Muddati o'tgan",
            value: stats.overdue,
            color: '#ef4444',
            icon: AlertTriangle,
            key: 'overdue' as const,
          },
          {
            label: 'Shoshilinch',
            value: stats.urgent,
            color: '#ef4444',
            icon: Clock,
            key: 'urgent' as const,
          },
        ].map((s) => (
          <button
            key={s.label}
            onClick={() => setFilter(s.key)}
            className={`crm-card rounded-xl p-3 flex items-center gap-3 text-left transition-all hover:ring-1 ${filter === s.key ? 'ring-1' : ''}`}
            style={{
              borderColor: filter === s.key ? s.color + '60' : undefined,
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
                    isSelected
                      ? setSelectedCalendarDate(null)
                      : setSelectedCalendarDate(new Date(day.date));
                  }}
                  className={`text-center py-1.5 text-xs rounded-md relative transition-colors ${
                    !day.isCurrentMonth
                      ? 'text-[var(--text-dim)]/30 cursor-default'
                      : isSelected
                        ? 'bg-[var(--accent)] text-white font-bold ring-2 ring-[var(--accent)]/40'
                        : td
                          ? 'bg-[var(--accent)]/80 text-white font-bold'
                          : hasReminders
                            ? 'hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] font-medium'
                            : 'hover:bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                  }`}
                >
                  {day.date.getDate()}
                  {hasReminders && day.isCurrentMonth && (
                    <span
                      className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${
                        hasOverdue || hasUrgent
                          ? 'bg-rose-500'
                          : 'bg-[var(--accent)]'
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
            className="w-full mt-3 px-3 py-1.5 text-[11px] font-medium text-[var(--accent)] bg-[var(--accent-muted)] rounded-md hover:bg-[var(--accent)]/20 transition-colors"
          >
            Bugun
          </button>
        </div>
        <div className="lg:col-span-2 space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Eslatma yoki xodim qidirish..."
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
          </div>
          {selectedCalendarDate && (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--accent-muted)] border border-[var(--accent)]/20">
              <span className="text-xs font-medium text-[var(--accent)]">
                {selectedCalendarDate.toLocaleDateString('uz-UZ', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
              <button
                onClick={() => setSelectedCalendarDate(null)}
                className="text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
              >
                Barchasini ko&apos;rsatish
              </button>
            </div>
          )}
          {filteredReminders.length === 0 ? (
            <div className="crm-card rounded-xl p-10 text-center">
              <Bell className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-3 opacity-40" />
              <p className="text-sm text-[var(--text-muted)] mb-1">
                {selectedCalendarDate
                  ? "Ushbu kun uchun eslatmalar yo'q"
                  : 'Eslatmalar topilmadi'}
              </p>
              <p className="text-xs text-[var(--text-dim)]">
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
                    className={`crm-card rounded-xl p-3.5 transition-all ${
                      reminder.isCompleted
                        ? 'opacity-50'
                        : urgent
                          ? '!border-rose-500/40 animate-pulse-subtle ring-1 ring-rose-500/20'
                          : overdue
                            ? '!border-rose-500/20'
                            : 'hover:!border-[var(--accent)]/20'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 ${status.bgClass}`}
                      >
                        {reminder.isCompleted ? (
                          <CheckCircle2
                            className="w-4 h-4"
                            style={{ color: status.color }}
                          />
                        ) : overdue || urgent ? (
                          <AlertTriangle
                            className="w-4 h-4"
                            style={{ color: status.color }}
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
                              className={`text-sm font-medium text-[var(--text-primary)] ${reminder.isCompleted ? 'line-through' : ''}`}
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
                                <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                                  {reminder.employee.firstName}{' '}
                                  {reminder.employee.lastName}
                                </span>
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--bg-hover)] text-[var(--text-dim)]">
                                  {roleLabels[reminder.employee.role] ||
                                    reminder.employee.role}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center gap-3 mt-1.5">
                              <span className="text-[11px] text-[var(--text-dim)] flex items-center gap-1">
                                <Calendar className="w-3 h-3" />{' '}
                                {formatFullDate(reminder.reminderDate)}
                              </span>
                              <span className="text-[11px] text-[var(--text-dim)] flex items-center gap-1">
                                <Clock className="w-3 h-3" />{' '}
                                {formatTime(reminder.reminderDate)}
                              </span>
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${urgent ? 'animate-pulse' : ''}`}
                                style={{
                                  color: status.color,
                                  backgroundColor: status.color + '15',
                                }}
                              >
                                {status.label}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {!reminder.isCompleted && (
                              <button
                                onClick={() => handleComplete(reminder.id)}
                                className="p-1.5 rounded-md hover:bg-emerald-500/10 text-[var(--text-dim)] hover:text-emerald-500 transition-colors"
                                title="Bajarildi"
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
                              title="O'chirish"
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
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 text-sm"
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
              className={`w-full px-3 py-2 rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 text-sm ${formErrors.title ? 'border-rose-500' : 'border-[var(--border-primary)]'}`}
              placeholder="Eslatma sarlavhasi"
            />
            {formErrors.title && (
              <p className="text-xs text-rose-400 mt-1">{formErrors.title}</p>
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
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 resize-none text-sm"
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
              className={`w-full px-3 py-2 rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 text-sm ${formErrors.reminderDate ? 'border-rose-500' : 'border-[var(--border-primary)]'}`}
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
              Bekor qilish
            </Button>
            <Button
              onClick={handleCreate}
              disabled={isSubmitting}
              className="bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]"
            >
              {isSubmitting ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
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
