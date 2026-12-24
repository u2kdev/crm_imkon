'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Button,
  Badge,
  Modal,
  SearchInput,
  Select,
  Skeleton,
  TableSkeleton,
  EmptyState,
} from '@/components/ui';
import { KpiTile } from '@/components/dashboard/KpiTile';
import { ceoApi, getFileUrl } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import TelegramInviteButton from '@/components/telegram/TelegramInviteButton';
import {
  Users,
  User,
  Plus,
  Edit2,
  Eye,
  Phone,
  Mail,
  DollarSign,
  Shield,
  RefreshCw,
  UserCheck,
  Crown,
  Briefcase,
  TrendingUp,
  BellRing,
  Clock,
  Loader2,
  Headphones,
  AlertTriangle,
} from 'lucide-react';

interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  fullName?: string;
  email: string;
  phone: string;
  role: string;
  salary?: number;
  kpiSettings?: { bonusPerLead?: number; [key: string]: any };
  isActive: boolean;
  telegramLinked?: boolean;
  createdAt: string;
  avatar?: string;
  supervisor?: { id: string; firstName: string; lastName: string };
  isOnline?: boolean;
  lastLoginAt?: string;
  daysInSystem?: number;
  totalLeads?: number;
  successLeads?: number;
  kpi?: number;
}

const roleLabels: Record<string, string> = {
  ceo: 'CEO',
  rop: 'ROP',
  admin: 'Admin',
  operator: 'Operator',
};

const roleBadgeClass =
  'bg-[var(--accent-muted)] text-[var(--accent-primary)]';

const roleIconMap: Record<string, any> = {
  operator: Headphones,
  admin: Shield,
  rop: Crown,
  ceo: Crown,
};

const roleFilters = [
  { value: '', label: 'Barcha rollar' },
  { value: 'rop', label: 'ROP' },
  { value: 'admin', label: 'Admin' },
  { value: 'operator', label: 'Operator' },
];

function UserAvatar({
  src,
  name,
  role,
  size = 40,
  className = '',
}: {
  src?: string | null;
  name: string;
  role?: string;
  size?: number;
  className?: string;
}) {
  const [hasError, setHasError] = useState(false);
  const avatarUrl = src ? getFileUrl(src) : null;

  if (avatarUrl && !hasError) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        width={size}
        height={size}
        className={`rounded-full object-cover flex-shrink-0 border border-[var(--border-card)] ${className}`}
        style={{ width: size, height: size }}
        onError={() => setHasError(true)}
        loading="lazy"
      />
    );
  }

  const RoleIcon = role ? roleIconMap[role] : null;
  if (RoleIcon) {
    return (
      <div
        className={`rounded-full flex-shrink-0 flex items-center justify-center bg-[var(--accent-muted)] text-[var(--accent-primary)] border border-[var(--border-card)] ${className}`}
        style={{ width: size, height: size }}
      >
        <RoleIcon
          strokeWidth={1.8}
          style={{ width: size * 0.44, height: size * 0.44 }}
        />
      </div>
    );
  }

  const initials =
    name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || '?';
  return (
    <div
      className={`rounded-full flex-shrink-0 flex items-center justify-center bg-[var(--bg-surface)] text-[var(--text-secondary)] font-semibold border border-[var(--border-card)] ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.34 }}
    >
      {initials}
    </div>
  );
}

function EmployeesPageSkeleton() {
  return (
    <div className="space-y-4 animate-fade-in">
      <Skeleton className="h-4 w-44" />
      <Skeleton className="h-[92px] w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[104px] rounded-2xl" />
        ))}
      </div>
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-10 w-24 rounded-full" />
        ))}
      </div>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <Skeleton className="h-11 flex-1 rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl sm:w-44" />
      </div>
      <div className="space-y-2.5 md:hidden">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[168px] rounded-2xl" />
        ))}
      </div>
      <div className="hidden md:block">
        <TableSkeleton rows={6} columns={6} />
      </div>
    </div>
  );
}

export default function CeoEmployeesPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    role: 'operator',
    salary: '',
    bonusPerLead: '',
    password: '',
    supervisorId: '',
    isActive: true,
    sipExtension: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rops, setRops] = useState<Employee[]>([]);
  const toast = useToast();

  // Reminder modal state
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderTarget, setReminderTarget] = useState<Employee | null>(null);
  const [reminderForm, setReminderForm] = useState({
    title: '',
    description: '',
    reminderDate: '',
  });
  const [reminderSubmitting, setReminderSubmitting] = useState(false);

  const openReminderModal = (emp: Employee) => {
    setReminderTarget(emp);
    setReminderForm({ title: '', description: '', reminderDate: '' });
    setShowReminderModal(true);
  };

  const handleCreateReminder = async () => {
    if (!reminderForm.title.trim() || !reminderForm.reminderDate) {
      toast.error('Sarlavha va sana kiritish shart');
      return;
    }
    setReminderSubmitting(true);
    try {
      await ceoApi.createReminder({
        title: reminderForm.title,
        description: reminderForm.description,
        reminderDate: new Date(reminderForm.reminderDate).toISOString(),
        employeeId: reminderTarget?.id,
      });
      toast.success('Eslatma yaratildi!');
      setShowReminderModal(false);
    } catch {
      toast.error('Eslatma yaratishda xatolik');
    } finally {
      setReminderSubmitting(false);
    }
  };

  const fetchEmployees = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await ceoApi.getEmployeesEnhanced({
        role: roleFilter || undefined,
      });
      setEmployees(res.data?.data || res.data || []);
    } catch {
      try {
        const res = await ceoApi.getEmployees({
          role: roleFilter || undefined,
        });
        setEmployees(res.data?.data || res.data || []);
      } catch {
        toast.error('Xodimlar yuklanmadi');
      }
    } finally {
      setIsLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    if (showModal && formData.role === 'operator') {
      ceoApi
        .getEmployees({ role: 'rop' })
        .then((res) => {
          setRops(res.data?.data || res.data || []);
        })
        .catch(() => {});
    }
  }, [showModal, formData.role]);

  const getEmployeeName = (e: Employee) =>
    e.fullName || `${e.firstName || ''} ${e.lastName || ''}`.trim() || e.email;

  const handleSubmit = async () => {
    if (
      !formData.firstName ||
      !formData.lastName ||
      !formData.email ||
      (!editingEmployee && !formData.password)
    ) {
      toast.error("Majburiy maydonlarni to'ldiring");
      return;
    }
    setIsSubmitting(true);
    try {
      const payload: any = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone || undefined,
        role: formData.role,
        salary: formData.salary ? parseFloat(formData.salary) : undefined,
        bonusPerLead: formData.bonusPerLead
          ? parseFloat(formData.bonusPerLead)
          : undefined,
        supervisorId: formData.supervisorId || undefined,
        sipExtension: formData.sipExtension || undefined,
      };
      if (editingEmployee) {
        if (formData.password) payload.password = formData.password;
        await ceoApi.updateEmployee(editingEmployee.id, payload);
        toast.success('Xodim yangilandi');
      } else {
        payload.password = formData.password;
        await ceoApi.createEmployee(payload);
        toast.success('Xodim yaratildi');
      }
      setShowModal(false);
      setEditingEmployee(null);
      resetForm();
      fetchEmployees();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      role: 'operator',
      salary: '',
      bonusPerLead: '',
      password: '',
      supervisorId: '',
      isActive: true,
      sipExtension: '',
    });
  };

  const handleEdit = (employee: Employee) => {
    setEditingEmployee(employee);
    const parts = (employee.fullName || '').split(' ');
    setFormData({
      firstName: employee.firstName || parts[0] || '',
      lastName: employee.lastName || parts.slice(1).join(' ') || '',
      email: employee.email,
      phone: employee.phone || '',
      role: employee.role,
      salary: employee.salary?.toString() || '',
      bonusPerLead: employee.kpiSettings?.bonusPerLead?.toString() || '',
      password: '',
      supervisorId: employee.supervisor?.id || '',
      isActive: employee.isActive,
      sipExtension: (employee as any).sipExtension || '',
    });
    setShowModal(true);
  };

  const handleToggleActive = async (employee: Employee) => {
    try {
      await ceoApi.updateEmployee(employee.id, {
        isActive: !employee.isActive,
      });
      toast.success(
        employee.isActive ? "Xodim o'chirildi" : 'Xodim faollashtirildi',
      );
      fetchEmployees();
    } catch {
      toast.error("Status o'zgartirishda xatolik");
    }
  };

  const filteredEmployees = employees.filter((e) => {
    const name = getEmployeeName(e).toLowerCase();
    const q = searchQuery.toLowerCase();
    return name.includes(q) || e.email.toLowerCase().includes(q);
  });

  const formatSalary = (val: number | string | undefined) => {
    if (!val) return '-';
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (!num || isNaN(num)) return '-';
    return `${num.toLocaleString()} so'm`;
  };

  const roleStats = employees.reduce(
    (acc, e) => {
      acc[e.role] = (acc[e.role] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );
  const activeCount = employees.filter((e) => e.isActive).length;
  const inactiveCount = employees.filter((e) => !e.isActive).length;
  const missingPhoneCount = employees.filter(
    (e) => e.isActive && !(e.phone || '').trim(),
  ).length;
  const onlineCount = employees.filter((e) => e.isOnline).length;
  const totalSalary = employees.reduce(
    (sum, e) => sum + (parseFloat(String(e.salary || 0)) || 0),
    0,
  );

  const salaryDisplay =
    totalSalary >= 1_000_000
      ? `${(totalSalary / 1_000_000).toFixed(1)}M`
      : totalSalary >= 1_000
        ? `${(totalSalary / 1_000).toFixed(0)}K`
        : totalSalary.toLocaleString();

  const formatLastSeen = (lastLoginAt?: string) => {
    if (!lastLoginAt) return null;
    const m = Math.floor((Date.now() - new Date(lastLoginAt).getTime()) / 60000);
    return m < 60 ? `${m}m oldin` : m < 1440 ? `${Math.floor(m / 60)}s oldin` : `${Math.floor(m / 1440)}k oldin`;
  };

  if (isLoading) return <EmployeesPageSkeleton />;

  const roleChip = (role: string) => (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${roleBadgeClass}`}
    >
      {role === 'ceo' && <Crown className="h-3 w-3" strokeWidth={1.9} />}
      {roleLabels[role] || role}
    </span>
  );

  return (
    <div className="space-y-3 sm:space-y-4 animate-fade-in">
      <Breadcrumb
        items={[{ label: 'Bosh sahifa', href: '/ceo' }, { label: 'Xodimlar' }]}
      />

      {/* Header */}
      <section className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <Users className="h-[19px] w-[19px]" strokeWidth={1.8} />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-[22px] font-semibold leading-tight tracking-[-0.025em] text-[var(--text-primary)] sm:text-[26px]">
                Xodimlar boshqaruvi
              </h1>
              <p className="mt-1 text-[12px] text-[var(--text-muted)]">
                Jami{' '}
                <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                  {employees.length}
                </span>{' '}
                ta xodim · {activeCount} faol · {onlineCount} onlayn
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={fetchEmployees}
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
              aria-label="Yangilash"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={1.8} />
            </button>
            <Button
              onClick={() => {
                setEditingEmployee(null);
                resetForm();
                setShowModal(true);
              }}
              className="min-h-[44px] flex-1 sm:flex-initial"
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Yangi xodim
            </Button>
          </div>
        </div>
      </section>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
        <KpiTile
          label="Jami xodimlar"
          value={employees.length}
          icon={Users}
          tone="accent"
          hint={`${Object.keys(roleStats).length} xil rol`}
        />
        <KpiTile
          label="Faol xodimlar"
          value={activeCount}
          icon={UserCheck}
          tone="accent"
          hint={`${inactiveCount} ta nofaol`}
        />
        <KpiTile
          label="Umumiy maosh"
          value={salaryDisplay}
          icon={DollarSign}
          tone="neutral"
          hint="so'm / oy"
        />
        <KpiTile
          label="Operatorlar"
          value={roleStats.operator || 0}
          icon={Briefcase}
          tone="neutral"
          hint={`${roleStats.rop || 0} ta ROP · ${roleStats.admin || 0} admin`}
        />
      </div>

      {missingPhoneCount > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[var(--warning)]/25 bg-[var(--warning-soft)] px-3.5 py-3"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--warning)]"
            strokeWidth={1.9}
          />
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              {missingPhoneCount} ta xodimda telefon raqami yo&apos;q.
            </span>{' '}
            Telefon kiritilmagan xodimlar faqat email orqali kira oladi.
            Tahrirlash orqali raqamni kiriting.
          </p>
        </div>
      )}

      {/* Role chips */}
      {Object.keys(roleStats).length > 0 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {Object.entries(roleStats).map(([role, count]) => {
            const active = roleFilter === role;
            return (
              <button
                key={role}
                onClick={() => setRoleFilter(roleFilter === role ? '' : role)}
                className={`inline-flex min-h-[40px] flex-shrink-0 items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--border-active)] bg-[var(--accent-muted)] text-[var(--accent-primary)]'
                    : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                  <Shield className="h-2.5 w-2.5" strokeWidth={1.9} />
                </span>
                {roleLabels[role] || role}
                <span className="rounded-md bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--text-primary)]">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Search & filter */}
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="min-w-0 flex-1">
          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ism yoki email bo'yicha qidirish..."
            aria-label="Xodimlarni qidirish"
          />
        </div>
        <div className="sm:w-44">
          <Select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            options={roleFilters}
            aria-label="Rol bo'yicha filtr"
          />
        </div>
      </div>

      {filteredEmployees.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]">
          <EmptyState
            icon={
              <Users
                className="h-12 w-12 text-[var(--text-dim)]"
                strokeWidth={1.5}
              />
            }
            title="Xodimlar topilmadi"
            message={
              searchQuery || roleFilter
                ? "Qidiruv bo'yicha natija yo'q"
                : "Hozircha xodimlar yo'q"
            }
          />
        </div>
      ) : (
        <>
          {/* Mobile cards */}
          <div className="space-y-2.5 md:hidden">
            {filteredEmployees.map((emp) => {
              const lastSeen = formatLastSeen(emp.lastLoginAt);
              return (
                <div
                  key={emp.id}
                  className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4"
                >
                  <div className="flex items-start gap-3">
                    <UserAvatar
                      src={emp.avatar}
                      name={getEmployeeName(emp)}
                      role={emp.role}
                      size={44}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-[14px] font-semibold text-[var(--text-primary)]">
                          {getEmployeeName(emp)}
                        </p>
                        {emp.role === 'ceo' && (
                          <Crown
                            className="h-3.5 w-3.5 flex-shrink-0 text-[var(--text-muted)]"
                            strokeWidth={1.8}
                          />
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        {roleChip(emp.role)}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            emp.isOnline
                              ? 'bg-[var(--success-soft)] text-[var(--success)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              emp.isOnline
                                ? 'bg-[var(--success)]'
                                : 'bg-[var(--text-muted)]'
                            }`}
                          />
                          {emp.isOnline ? 'Onlayn' : 'Oflayn'}
                          {lastSeen ? ` · ${lastSeen}` : ''}
                        </span>
                        {!emp.isActive && (
                          <Badge variant="default" size="sm">
                            Nofaol
                          </Badge>
                        )}
                        {emp.telegramLinked && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--success)]">
                            Telegram
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 rounded-xl border border-[var(--border-secondary)] bg-[var(--bg-surface)] p-3">
                    <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                      <Mail
                        className="h-3.5 w-3.5 flex-shrink-0 text-[var(--text-dim)]"
                        strokeWidth={1.8}
                      />
                      <span className="min-w-0 truncate">{emp.email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                      <Phone
                        className="h-3.5 w-3.5 flex-shrink-0 text-[var(--text-dim)]"
                        strokeWidth={1.8}
                      />
                      <span className="min-w-0 truncate">
                        {emp.phone || '-'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-[var(--text-muted)]">
                      <span className="tabular-nums">
                        Maosh:{' '}
                        <span className="font-semibold text-[var(--text-primary)]">
                          {formatSalary(emp.salary)}
                        </span>
                      </span>
                      <span className="tabular-nums">
                        Lidlar:{' '}
                        <span className="font-semibold text-[var(--text-primary)]">
                          {emp.totalLeads || 0}
                        </span>
                        {(emp.totalLeads || 0) > 0 && (
                          <span
                            className={`ml-1 font-medium ${
                              (emp.kpi || 0) >= 35
                                ? 'text-[var(--success)]'
                                : (emp.kpi || 0) >= 25
                                  ? 'text-[var(--warning)]'
                                  : 'text-[var(--error)]'
                            }`}
                          >
                            {emp.kpi || 0}%
                          </span>
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" strokeWidth={1.8} />
                        {emp.daysInSystem ||
                          Math.max(
                            0,
                            Math.floor(
                              (Date.now() -
                                new Date(emp.createdAt).getTime()) /
                                (1000 * 60 * 60 * 24),
                            ),
                          )}{' '}
                        kun
                      </span>
                    </div>
                    {emp.supervisor && (
                      <p className="flex items-center gap-1.5 pt-0.5 text-[11px] text-[var(--text-muted)]">
                        <TrendingUp className="h-3 w-3" strokeWidth={1.8} />
                        Rahbar: {emp.supervisor.firstName}{' '}
                        {emp.supervisor.lastName}
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-end gap-0.5">
                    <TelegramInviteButton
                      userId={emp.id}
                      employeeName={getEmployeeName(emp)}
                      telegramLinked={emp.telegramLinked}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-muted)] hover:text-[var(--accent-primary)]"
                    />
                    <button
                      onClick={() => router.push(`/ceo/employees/${emp.id}`)}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      title="Ko'rish"
                      aria-label={`${getEmployeeName(emp)} profilini ko'rish`}
                    >
                      <Eye className="h-[18px] w-[18px]" strokeWidth={1.8} />
                    </button>
                    <button
                      onClick={() => openReminderModal(emp)}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      title="Eslatma qo'shish"
                      aria-label={`${getEmployeeName(emp)} uchun eslatma qo'shish`}
                    >
                      <BellRing
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.8}
                      />
                    </button>
                    <button
                      onClick={() => handleEdit(emp)}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      title="Tahrirlash"
                      aria-label={`${getEmployeeName(emp)} ma'lumotlarini tahrirlash`}
                    >
                      <Edit2
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.8}
                      />
                    </button>
                    <button
                      onClick={() => handleToggleActive(emp)}
                      className={`min-h-[44px] rounded-xl px-3 text-[11px] font-semibold transition-colors ${
                        emp.isActive
                          ? 'text-[var(--error)] hover:bg-[var(--error-soft)]'
                          : 'text-[var(--success)] hover:bg-[var(--success-soft)]'
                      }`}
                    >
                      {emp.isActive ? "O'chirish" : 'Faollashtirish'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px]">
                <thead>
                  <tr className="border-b border-[var(--border-card)]">
                    {[
                      'Xodim',
                      'Kontakt',
                      'Rol',
                      'Maosh',
                      'Holat',
                      'Lidlar',
                      'Tizimda',
                      'Amallar',
                    ].map((h, i) => (
                      <th
                        key={h}
                        className={`px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] ${
                          i >= 2 && i <= 6 ? 'text-center' : i === 7 ? 'text-right' : 'text-left'
                        }`}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-secondary)]">
                  {filteredEmployees.map((emp) => {
                    const lastSeen = formatLastSeen(emp.lastLoginAt);
                    return (
                      <tr
                        key={emp.id}
                        className="group transition-colors hover:bg-[var(--bg-hover)]"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            <UserAvatar
                              src={emp.avatar}
                              name={getEmployeeName(emp)}
                              role={emp.role}
                              size={40}
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                                  {getEmployeeName(emp)}
                                </p>
                                {emp.role === 'ceo' && (
                                  <Crown
                                    className="h-3 w-3 text-[var(--text-muted)]"
                                    strokeWidth={1.8}
                                  />
                                )}
                                {!emp.isActive && (
                                  <Badge variant="default" size="sm">
                                    Nofaol
                                  </Badge>
                                )}
                              </div>
                              {emp.supervisor && (
                                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[var(--text-dim)]">
                                  <TrendingUp
                                    className="h-2.5 w-2.5"
                                    strokeWidth={1.8}
                                  />
                                  {emp.supervisor.firstName}{' '}
                                  {emp.supervisor.lastName}
                                </p>
                              )}
                              {emp.telegramLinked && (
                                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--success)]">
                                  <span className="h-1 w-1 rounded-full bg-current" />
                                  Telegram ulangan
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="space-y-1">
                            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                              <Mail
                                className="h-3 w-3 flex-shrink-0 text-[var(--text-dim)]"
                                strokeWidth={1.8}
                              />
                              <span className="truncate">{emp.email}</span>
                            </p>
                            <p className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                              <Phone
                                className="h-3 w-3 flex-shrink-0 text-[var(--text-dim)]"
                                strokeWidth={1.8}
                              />
                              {emp.phone || '-'}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {roleChip(emp.role)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                            {formatSalary(emp.salary)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <div className="flex flex-col items-center gap-0.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                emp.isOnline
                                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  emp.isOnline
                                    ? 'bg-[var(--success)]'
                                    : 'bg-[var(--text-muted)]'
                                }`}
                              />
                              {emp.isOnline ? 'Onlayn' : 'Oflayn'}
                            </span>
                            {lastSeen && (
                              <span className="text-[10px] text-[var(--text-dim)]">
                                {lastSeen}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <div className="flex flex-col items-center gap-0.5">
                            <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                              {emp.totalLeads || 0}
                            </span>
                            {(emp.totalLeads || 0) > 0 && (
                              <span
                                className={`text-[10px] font-medium tabular-nums ${
                                  (emp.kpi || 0) >= 35
                                    ? 'text-[var(--success)]'
                                    : (emp.kpi || 0) >= 25
                                      ? 'text-[var(--warning)]'
                                      : 'text-[var(--error)]'
                                }`}
                              >
                                {emp.kpi || 0}% KPI
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-center">
                          <div>
                            <span className="text-xs font-medium tabular-nums text-[var(--text-primary)]">
                              {emp.daysInSystem ||
                                Math.max(
                                  0,
                                  Math.floor(
                                    (Date.now() -
                                      new Date(emp.createdAt).getTime()) /
                                      (1000 * 60 * 60 * 24),
                                  ),
                                )}{' '}
                              kun
                            </span>
                            <p className="text-[10px] text-[var(--text-dim)]">
                              {new Date(emp.createdAt).toLocaleDateString(
                                'uz-UZ',
                              )}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-end gap-0.5">
                            <TelegramInviteButton
                              userId={emp.id}
                              employeeName={getEmployeeName(emp)}
                              telegramLinked={emp.telegramLinked}
                              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-muted)] hover:text-[var(--accent-primary)]"
                            />
                            <button
                              onClick={() =>
                                router.push(`/ceo/employees/${emp.id}`)
                              }
                              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                              title="Ko'rish"
                              aria-label={`${getEmployeeName(emp)} profilini ko'rish`}
                            >
                              <Eye className="h-4 w-4" strokeWidth={1.8} />
                            </button>
                            <button
                              onClick={() => openReminderModal(emp)}
                              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                              title="Eslatma qo'shish"
                              aria-label={`${getEmployeeName(emp)} uchun eslatma qo'shish`}
                            >
                              <BellRing
                                className="h-4 w-4"
                                strokeWidth={1.8}
                              />
                            </button>
                            <button
                              onClick={() => handleEdit(emp)}
                              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                              title="Tahrirlash"
                              aria-label={`${getEmployeeName(emp)} ma'lumotlarini tahrirlash`}
                            >
                              <Edit2 className="h-4 w-4" strokeWidth={1.8} />
                            </button>
                            <button
                              onClick={() => handleToggleActive(emp)}
                              className={`min-h-[36px] rounded-xl px-2.5 text-[11px] font-semibold transition-colors ${
                                emp.isActive
                                  ? 'text-[var(--error)] hover:bg-[var(--error-soft)]'
                                  : 'text-[var(--success)] hover:bg-[var(--success-soft)]'
                              }`}
                            >
                              {emp.isActive ? "O'chirish" : 'Faollashtirish'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingEmployee(null);
        }}
        title={editingEmployee ? 'Xodimni tahrirlash' : "Yangi xodim qo'shish"}
        description={
          editingEmployee
            ? "Xodim ma'lumotlarini yangilang"
            : "Yangi xodim hisobini yarating"
        }
        size="lg"
        footer={
          <>
            <Button
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => {
                setShowModal(false);
                setEditingEmployee(null);
              }}
            >
              Bekor qilish
            </Button>
            <Button
              className="w-full sm:w-auto"
              onClick={handleSubmit}
              isLoading={isSubmitting}
              disabled={
                isSubmitting ||
                !formData.firstName ||
                !formData.lastName ||
                !formData.email ||
                (!editingEmployee && !formData.password)
              }
            >
              {editingEmployee ? 'Yangilash' : 'Yaratish'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Personal */}
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                <User className="h-3.5 w-3.5" strokeWidth={1.9} />
              </span>
              <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                Shaxsiy ma&apos;lumotlar
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Ism <span className="text-[var(--error)]">*</span>
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="text"
                    value={formData.firstName}
                    onChange={(e) =>
                      setFormData({ ...formData, firstName: e.target.value })
                    }
                    placeholder="Alisher"
                    className="input pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Familiya <span className="text-[var(--error)]">*</span>
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData({ ...formData, lastName: e.target.value })
                    }
                    placeholder="Karimov"
                    className="input pl-10"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Account */}
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                <Mail className="h-3.5 w-3.5" strokeWidth={1.9} />
              </span>
              <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                Hisob ma&apos;lumotlari
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Elektron pochta{' '}
                  <span className="text-[var(--error)]">*</span>
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    placeholder="email@example.com"
                    className="input pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Parol{' '}
                  {editingEmployee ? (
                    <span className="text-[var(--text-muted)]">
                      (bo&apos;sh = o&apos;zgarmaydi)
                    </span>
                  ) : (
                    <span className="text-[var(--error)]">*</span>
                  )}
                </label>
                <div className="relative">
                  <Shield
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    placeholder="••••••••"
                    className="input pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Telefon
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="+998 90 123 45 67"
                    className="input pl-10"
                  />
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Telefon orqali tizimga kirish uchun ishlatiladi
                </p>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  SIP kengaytmasi
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="text"
                    value={formData.sipExtension}
                    onChange={(e) =>
                      setFormData({ ...formData, sipExtension: e.target.value })
                    }
                    placeholder="masalan: operator1"
                    className="input pl-10"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Role & salary */}
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                <Briefcase className="h-3.5 w-3.5" strokeWidth={1.9} />
              </span>
              <h3 className="text-[13px] font-semibold text-[var(--text-primary)]">
                Rol va maosh
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Rol <span className="text-[var(--error)]">*</span>
                </label>
                <div className="relative">
                  <Crown
                    className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="input appearance-none pl-10 pr-9"
                  >
                    <option value="operator">Operator</option>
                    <option value="admin">Admin</option>
                    <option value="rop">ROP</option>
                  </select>
                </div>
              </div>
              {formData.role === 'operator' && rops.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    Rahbar (ROP)
                  </label>
                  <div className="relative">
                    <Users
                      className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                      strokeWidth={1.8}
                    />
                    <select
                      value={formData.supervisorId}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          supervisorId: e.target.value,
                        })
                      }
                      className="input appearance-none pl-10 pr-9"
                    >
                      <option value="">Tanlanmagan</option>
                      {rops.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.fullName || `${r.firstName} ${r.lastName}`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  Maosh (so&apos;m)
                </label>
                <div className="relative">
                  <DollarSign
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="number"
                    value={formData.salary}
                    onChange={(e) =>
                      setFormData({ ...formData, salary: e.target.value })
                    }
                    placeholder="5 000 000"
                    className="input pl-10"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                  KPI bonus (har bir lid uchun, so&apos;m)
                </label>
                <div className="relative">
                  <TrendingUp
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                    strokeWidth={1.8}
                  />
                  <input
                    type="number"
                    value={formData.bonusPerLead}
                    onChange={(e) =>
                      setFormData({ ...formData, bonusPerLead: e.target.value })
                    }
                    placeholder="50 000"
                    className="input pl-10"
                  />
                </div>
              </div>
            </div>
          </div>

          {editingEmployee && (
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    formData.isActive
                      ? 'bg-[var(--success)]'
                      : 'bg-[var(--text-muted)]'
                  }`}
                />
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  {formData.isActive ? 'Faol' : 'Nofaol'}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={formData.isActive}
                aria-label="Xodim faolligi"
                onClick={() =>
                  setFormData({ ...formData, isActive: !formData.isActive })
                }
                className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${
                  formData.isActive
                    ? 'bg-[var(--success)]'
                    : 'bg-[var(--border-hover)]'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-sm transition-[left] duration-200 ${
                    formData.isActive ? 'left-[22px]' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Reminder Modal */}
      <Modal
        isOpen={showReminderModal}
        onClose={() => setShowReminderModal(false)}
        title="Eslatma qo'shish"
        size="md"
        footer={
          <>
            <Button
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setShowReminderModal(false)}
            >
              Bekor qilish
            </Button>
            <Button
              className="w-full sm:w-auto"
              onClick={handleCreateReminder}
              isLoading={reminderSubmitting}
              disabled={
                reminderSubmitting ||
                !reminderForm.title.trim() ||
                !reminderForm.reminderDate
              }
              leftIcon={<BellRing className="h-4 w-4" />}
            >
              Eslatma yaratish
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {reminderTarget && (
            <div className="flex items-center gap-3 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface)] p-3">
              <UserAvatar
                src={reminderTarget.avatar}
                name={getEmployeeName(reminderTarget)}
                role={reminderTarget.role}
                size={36}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                  {reminderTarget.firstName} {reminderTarget.lastName}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {roleLabels[reminderTarget.role] || reminderTarget.role}
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Sarlavha <span className="text-[var(--error)]">*</span>
            </label>
            <input
              type="text"
              value={reminderForm.title}
              onChange={(e) =>
                setReminderForm({ ...reminderForm, title: e.target.value })
              }
              className="input"
              placeholder="Eslatma sarlavhasi"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Tavsif
            </label>
            <textarea
              value={reminderForm.description}
              onChange={(e) =>
                setReminderForm({
                  ...reminderForm,
                  description: e.target.value,
                })
              }
              className="input min-h-[88px] resize-none py-2.5"
              rows={2}
              placeholder="Qo'shimcha ma'lumot..."
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
              Sana va vaqt <span className="text-[var(--error)]">*</span>
            </label>
            <input
              type="datetime-local"
              value={reminderForm.reminderDate}
              onChange={(e) =>
                setReminderForm({
                  ...reminderForm,
                  reminderDate: e.target.value,
                })
              }
              className="input"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
