'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Card, Button, Badge, Modal } from '@/components/ui';
import { ceoApi, getFileUrl } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';
import TelegramInviteButton from '@/components/telegram/TelegramInviteButton';
import {
  Users,
  User,
  Plus,
  Edit2,
  Eye,
  Search,
  Phone,
  Mail,
  DollarSign,
  Shield,
  RefreshCw,
  UserCheck,
  UserX,
  Crown,
  MoreVertical,
  Briefcase,
  Calendar,
  TrendingUp,
  Award,
  BellRing,
  Clock,
  Loader2,
  Headphones,
} from 'lucide-react';
import { CHART_RAMP, ACCENT, ECON_POSITIVE, ECON_NEGATIVE } from '@/components/dashboard/palette';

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

const DEFAULT_AVATAR = '/default-avatar.svg';

const roleLabels: Record<string, string> = {
  ceo: 'CEO',
  rop: 'ROP',
  admin: 'Admin',
  operator: 'Operator',
};

const roleColors: Record<string, string> = {
  ceo: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  rop: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  admin: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
  operator: 'bg-[var(--accent-muted)] text-[var(--accent-primary)]',
};

const roleIconColors: Record<string, string> = {
  ceo: 'text-[var(--accent-primary)]',
  rop: 'text-[var(--accent-primary)]',
  admin: 'text-[var(--accent-primary)]',
  operator: 'text-[var(--accent-primary)]',
};

const roleBgColors: Record<string, string> = {
  ceo: 'bg-[var(--accent-muted)]',
  rop: 'bg-[var(--accent-muted)]',
  admin: 'bg-[var(--accent-muted)]',
  operator: 'bg-[var(--accent-muted)]',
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
        className={`rounded-full object-cover flex-shrink-0 border-2 border-[var(--border-primary)] shadow-sm ${className}`}
        style={{ width: size, height: size }}
        onError={() => setHasError(true)}
        loading="lazy"
      />
    );
  }

  const roleIconMap: Record<string, { icon: any; className: string }> = {
    operator: { icon: Headphones, className: 'bg-[var(--accent-primary)]' },
    admin: { icon: Shield, className: 'bg-[var(--accent-primary)]' },
    rop: { icon: Crown, className: 'bg-[var(--accent-primary)]' },
    ceo: { icon: Crown, className: 'bg-[var(--accent-primary)]' },
  };
  const ri = role ? roleIconMap[role] : null;

  if (ri) {
    const RoleIcon = ri.icon;
    return (
      <div
        className={`rounded-full flex-shrink-0 flex items-center justify-center ${ri.className} text-white shadow-sm ${className}`}
        style={{ width: size, height: size }}
      >
        <RoleIcon style={{ width: size * 0.45, height: size * 0.45 }} />
      </div>
    );
  }

  const initials = name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
  return (
    <div
      className={`rounded-full flex-shrink-0 flex items-center justify-center bg-[var(--bg-tertiary)] text-[var(--text-muted)] font-bold border-2 border-[var(--border-primary)] shadow-sm ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.35 }}
    >
      {initials}
    </div>
  );
}

function EmployeesPageSkeleton() {
  return (
    <div className="space-y-3 animate-fade-in">
      <Skeleton className="h-4 w-48" />
      <div
        className="rounded-2xl border border-[var(--border-primary)] p-5"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <Skeleton className="w-11 h-11 rounded-xl" />
            <div>
              <Skeleton className="h-5 w-32 mb-2" />
              <Skeleton className="h-3 w-48" />
            </div>
          </div>
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-20 rounded-xl" />
        ))}
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-10 flex-1 rounded-xl" />
        <Skeleton className="h-10 w-40 rounded-xl" />
      </div>
      <TableSkeleton rows={6} columns={6} />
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
  const getInitials = (e: Employee) => {
    const name = getEmployeeName(e);
    const parts = name.split(' ');
    return parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : name.substring(0, 2).toUpperCase();
  };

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

  if (isLoading) return <EmployeesPageSkeleton />;

  return (
    <div className="space-y-3 animate-fade-in">
      <Breadcrumb
        items={[{ label: 'Bosh sahifa', href: '/ceo' }, { label: 'Xodimlar' }]}
      />
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-[var(--accent-muted)] opacity-40" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-[var(--accent-muted)] opacity-30" />
        <div className="relative px-5 py-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[var(--accent-primary)] flex items-center justify-center shadow-lg">
                <Users className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Xodimlar boshqaruvi
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Jami:{' '}
                  <span className="text-[var(--accent)] font-semibold">
                    {employees.length}
                  </span>{' '}
                  ta xodim &middot; {activeCount} faol
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={fetchEmployees}
                className="w-8 h-8 rounded-lg border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition"
                aria-label="Yangilash"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
              <Button
                onClick={() => {
                  setEditingEmployee(null);
                  resetForm();
                  setShowModal(true);
                }}
                className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white h-8 text-xs"
              >
                <Plus className="h-3.5 w-3.5 mr-1.5" />
                Yangi xodim
              </Button>
            </div>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <div
          className="relative overflow-hidden rounded-xl border border-[var(--border-primary)] p-4"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="absolute -right-2 -top-2 w-12 h-12 rounded-full bg-[var(--accent-muted)] opacity-[0.06]" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Jami xodimlar
            </span>
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] flex items-center justify-center shadow-sm">
              <Users className="h-3.5 w-3.5 text-white" />
            </div>
          </div>
          <p className="text-2xl font-black text-[var(--text-primary)] leading-none">
            {employees.length}
          </p>
          <p className="text-[10px] text-[var(--text-dim)] mt-1">
            {Object.keys(roleStats).length} xil rol
          </p>
        </div>
        <div
          className="relative overflow-hidden rounded-xl border border-[var(--border-primary)] p-4"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="absolute -right-2 -top-2 w-12 h-12 rounded-full bg-[var(--econ-positive-soft)] opacity-[0.06]" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Faol
            </span>
            <div className="w-8 h-8 rounded-lg bg-[var(--econ-positive)] flex items-center justify-center shadow-sm">
              <UserCheck className="h-3.5 w-3.5 text-white" />
            </div>
          </div>
          <p className="text-2xl font-black text-[var(--econ-positive)] leading-none">
            {activeCount}
          </p>
          <p className="text-[10px] text-[var(--text-dim)] mt-1">
            {inactiveCount} ta nofaol
          </p>
        </div>
        <div
          className="relative overflow-hidden rounded-xl border border-[var(--border-primary)] p-4"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="absolute -right-2 -top-2 w-12 h-12 rounded-full bg-[var(--accent-muted)] opacity-[0.06]" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Umumiy maosh
            </span>
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] flex items-center justify-center shadow-sm">
              <DollarSign className="h-3.5 w-3.5 text-white" />
            </div>
          </div>
          <p className="text-2xl font-black text-[var(--text-primary)] leading-none">
            {totalSalary >= 1_000_000
              ? `${(totalSalary / 1_000_000).toFixed(1)}M`
              : totalSalary >= 1_000
                ? `${(totalSalary / 1_000).toFixed(0)}K`
                : totalSalary.toLocaleString()}
          </p>
          <p className="text-[10px] text-[var(--text-dim)] mt-1">
            so&apos;m/oy
          </p>
        </div>
        <div
          className="relative overflow-hidden rounded-xl border border-[var(--border-primary)] p-4"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="absolute -right-2 -top-2 w-12 h-12 rounded-full bg-[var(--accent-muted)] opacity-[0.06]" />
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Operatorlar
            </span>
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-primary)] flex items-center justify-center shadow-sm">
              <Briefcase className="h-3.5 w-3.5 text-white" />
            </div>
          </div>
          <p className="text-2xl font-black text-[var(--text-primary)] leading-none">
            {roleStats.operator || 0}
          </p>
          <p className="text-[10px] text-[var(--text-dim)] mt-1">
            {roleStats.rop || 0} ta ROP
          </p>
        </div>
      </div>
      {missingPhoneCount > 0 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5"
        >
          <Phone className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-500" />
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              {missingPhoneCount} ta xodimda telefon raqami yo&apos;q.
            </span>{' '}
            Telefon kiritilmagan xodimlar faqat email orqali kira oladi. Tahrirlash
            orqali raqamni kiriting.
          </p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {Object.entries(roleStats).map(([role, count]) => (
          <button
            key={role}
            onClick={() => setRoleFilter(roleFilter === role ? '' : role)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border transition text-xs font-medium ${
              roleFilter === role
                ? 'border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]'
                : 'border-[var(--border-primary)] hover:bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
            style={
              roleFilter !== role ? { background: 'var(--bg-card)' } : undefined
            }
          >
            <div
              className={`w-5 h-5 rounded-md ${roleBgColors[role] || 'bg-gray-500/10'} flex items-center justify-center`}
            >
              <Shield
                className={`h-2.5 w-2.5 ${roleIconColors[role] || 'text-gray-400'}`}
              />
            </div>
            {roleLabels[role] || role}
            <span className="font-bold text-[var(--text-primary)] bg-[var(--bg-surface)] px-1.5 py-0.5 rounded-md text-[10px]">
              {count}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-dim)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Ism yoki email bo'yicha qidirish..."
            className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-sm outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] transition"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl text-sm outline-none focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] transition"
        >
          {roleFilters.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>
      {filteredEmployees.length === 0 ? (
        <div
          className="rounded-xl border border-[var(--border-primary)] p-12 text-center"
          style={{ background: 'var(--bg-card)' }}
        >
          <Users className="h-12 w-12 text-[var(--text-dim)] mx-auto mb-4 opacity-40" />
          <h3 className="text-base font-medium text-[var(--text-primary)] mb-1">
            Xodimlar topilmadi
          </h3>
          <p className="text-sm text-[var(--text-dim)]">
            {searchQuery || roleFilter
              ? "Qidiruv bo'yicha natija yo'q"
              : "Hozircha xodimlar yo'q"}
          </p>
        </div>
      ) : (
        <div
          className="rounded-xl border border-[var(--border-primary)] overflow-hidden"
          style={{
            background: 'var(--bg-card)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px]">
              <thead>
                <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-surface)]">
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Xodim
                  </th>
                  <th className="px-4 py-3 text-left text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Kontakt
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Rol
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Maosh
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Online
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Lidlar
                  </th>
                  <th className="px-4 py-3 text-center text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Tizimda
                  </th>
                  <th className="px-4 py-3 text-right text-[11px] font-semibold text-[var(--text-muted)] uppercase tracking-wider">
                    Amallar
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-primary)]">
                {filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    className="hover:bg-[var(--bg-surface)]/50 transition-colors group"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <UserAvatar
                          src={emp.avatar}
                          name={getEmployeeName(emp)}
                          role={emp.role}
                          size={40}
                        />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-[var(--text-primary)] leading-tight">
                              {getEmployeeName(emp)}
                            </p>
                            {emp.role === 'ceo' && (
                              <Crown className="h-3 w-3 text-[var(--text-secondary)]" />
                            )}
                          </div>
                          {emp.supervisor && (
                            <p className="text-[10px] text-[var(--text-dim)] mt-0.5 flex items-center gap-1">
                              <TrendingUp className="h-2.5 w-2.5" />
                              {emp.supervisor.firstName}{' '}
                              {emp.supervisor.lastName}
                            </p>
                          )}
                          {emp.telegramLinked && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-medium bg-[var(--econ-positive-soft)] text-[var(--econ-positive)]">
                              <span className="h-1 w-1 rounded-full bg-current" />
                              Telegram ulangan
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">
                        <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                          <Mail className="h-3 w-3 text-[var(--text-dim)]" />
                          {emp.email}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-[var(--text-dim)]" />
                          {emp.phone || '-'}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${roleColors[emp.role] || 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'}`}
                      >
                        {emp.role === 'ceo' && <Crown className="h-3 w-3" />}
                        {roleLabels[emp.role] || emp.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {formatSalary(emp.salary)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium ${emp.isOnline ? 'bg-[var(--econ-positive-soft)] text-[var(--econ-positive)]' : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${emp.isOnline ? 'bg-[var(--econ-positive)] animate-pulse' : 'bg-[var(--text-muted)]'}`}
                          />
                          {emp.isOnline ? 'Onlayn' : 'Oflayn'}
                        </span>
                        {emp.lastLoginAt && (
                          <span className="text-[9px] text-[var(--text-dim)]">
                            {(() => {
                              const m = Math.floor(
                                (Date.now() -
                                  new Date(emp.lastLoginAt).getTime()) /
                                  60000,
                              );
                              return m < 60
                                ? `${m}m oldin`
                                : m < 1440
                                  ? `${Math.floor(m / 60)}s oldin`
                                  : `${Math.floor(m / 1440)}k oldin`;
                            })()}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="flex flex-col items-center gap-0.5">
                        <span className="text-sm font-bold text-[var(--text-primary)]">
                          {emp.totalLeads || 0}
                        </span>
                        {(emp.totalLeads || 0) > 0 && (
                          <span
                            className={`text-[10px] font-medium ${(emp.kpi || 0) >= 35 ? 'text-[var(--econ-positive)]' : (emp.kpi || 0) >= 25 ? 'text-[var(--text-muted)]' : 'text-[var(--econ-negative)]'}`}
                          >
                            {emp.kpi || 0}% KPI
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center whitespace-nowrap">
                      <div>
                        <span className="text-xs font-medium text-[var(--text-primary)]">
                          {emp.daysInSystem ||
                            Math.floor(
                              (Date.now() - new Date(emp.createdAt).getTime()) /
                                (1000 * 60 * 60 * 24),
                            )}{' '}
                          kun
                        </span>
                        <p className="text-[10px] text-[var(--text-dim)]">
                          {new Date(emp.createdAt).toLocaleDateString('uz-UZ')}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-end gap-0.5">
                        <TelegramInviteButton
                          userId={emp.id}
                          employeeName={getEmployeeName(emp)}
                          telegramLinked={emp.telegramLinked}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-muted)] hover:text-[var(--accent-primary)]"
                        />
                        <button
                          onClick={() =>
                            router.push(`/ceo/employees/${emp.id}`)
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--accent-muted)] hover:text-[var(--accent-primary)]"
                          title="Ko'rish"
                          aria-label={`${getEmployeeName(emp)} profilini ko'rish`}
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => openReminderModal(emp)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                          title="Eslatma qo'shish"
                          aria-label={`${getEmployeeName(emp)} uchun eslatma qo'shish`}
                        >
                          <BellRing className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleEdit(emp)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                          title="Tahrirlash"
                          aria-label={`${getEmployeeName(emp)} ma'lumotlarini tahrirlash`}
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleToggleActive(emp)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${emp.isActive ? 'text-[var(--econ-negative)] hover:bg-[var(--econ-negative-soft)]' : 'text-[var(--econ-positive)] hover:bg-[var(--econ-positive-soft)]'}`}
                        >
                          {emp.isActive ? "O'chirish" : 'Faollashtirish'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setEditingEmployee(null);
        }}
        title={editingEmployee ? 'Xodimni tahrirlash' : "Yangi xodim qo'shish"}
        size="lg"
      >
        <div className="space-y-5">
          {/* Personal Info Section */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center">
                <User className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              </div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Shaxsiy ma&apos;lumotlar
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Ism <span className="text-[var(--econ-negative)]">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="text"
                    value={formData.firstName}
                    onChange={(e) =>
                      setFormData({ ...formData, firstName: e.target.value })
                    }
                    placeholder="Alisher"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition placeholder:text-[var(--text-dim)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Familiya <span className="text-[var(--econ-negative)]">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData({ ...formData, lastName: e.target.value })
                    }
                    placeholder="Karimov"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition placeholder:text-[var(--text-dim)]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Account Section */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500/20 to-cyan-500/20 flex items-center justify-center">
                <Mail className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Hisob ma&apos;lumotlari
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Elektron pochta <span className="text-[var(--econ-negative)]">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    placeholder="email@example.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition placeholder:text-[var(--text-dim)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Parol{' '}
                  {editingEmployee ? (
                    <span className="text-[var(--text-dim)]">
                      (bo&apos;sh = o&apos;zgarmaydi)
                    </span>
                  ) : (
                    <span className="text-[var(--econ-negative)]">*</span>
                  )}
                </label>
                <div className="relative">
                  <Shield className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition placeholder:text-[var(--text-dim)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Telefon
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: e.target.value })
                    }
                    placeholder="+998 90 123 45 67"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition placeholder:text-[var(--text-dim)]"
                  />
                </div>
                <p className="mt-1 text-[10px] text-[var(--text-dim)]">
                  Telefon orqali tizimga kirish uchun ishlatiladi
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  SIP kengaytmasi
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="text"
                    value={formData.sipExtension}
                    onChange={(e) =>
                      setFormData({ ...formData, sipExtension: e.target.value })
                    }
                    placeholder="masalan: operator1"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition placeholder:text-[var(--text-dim)]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Role & Salary Section */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center">
                <Briefcase className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              </div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Rol va maosh
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Rol <span className="text-[var(--econ-negative)]">*</span>
                </label>
                <div className="relative">
                  <Crown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition appearance-none"
                  >
                    <option value="operator">Operator</option>
                    <option value="admin">Admin</option>
                    <option value="rop">ROP</option>
                  </select>
                </div>
              </div>
              {formData.role === 'operator' && rops.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    Rahbar (ROP)
                  </label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                    <select
                      value={formData.supervisorId}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          supervisorId: e.target.value,
                        })
                      }
                      className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition appearance-none"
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
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Maosh (so&apos;m)
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="number"
                    value={formData.salary}
                    onChange={(e) =>
                      setFormData({ ...formData, salary: e.target.value })
                    }
                    placeholder="5 000 000"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition placeholder:text-[var(--text-dim)]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  KPI bonus (har bir lid uchun, so&apos;m)
                </label>
                <div className="relative">
                  <TrendingUp className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-dim)]" />
                  <input
                    type="number"
                    value={formData.bonusPerLead}
                    onChange={(e) =>
                      setFormData({ ...formData, bonusPerLead: e.target.value })
                    }
                    placeholder="50 000"
                    className="w-full pl-10 pr-4 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-[var(--accent)]/30 focus:border-[var(--accent)] transition placeholder:text-[var(--text-dim)]"
                  />
                </div>
              </div>
            </div>
          </div>

          {editingEmployee && (
            <div className="flex items-center justify-between p-4 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-primary)]">
              <div className="flex items-center gap-3">
                <div
                  className={`w-2.5 h-2.5 rounded-full ${formData.isActive ? 'bg-[var(--econ-positive)]' : 'bg-[var(--econ-negative)]'}`}
                />
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {formData.isActive ? 'Faol' : 'Nofaol'}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setFormData({ ...formData, isActive: !formData.isActive })
                }
                className={`relative w-12 h-6 rounded-full transition-colors duration-300 ${
                  formData.isActive
                    ? 'bg-[var(--econ-positive)] shadow-lg'
                    : 'bg-slate-400'
                }`}
              >
                <div
                  className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-[left] duration-300 ${
                    formData.isActive ? 'left-[26px]' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          )}

          <div className="flex gap-3 pt-4 border-t border-[var(--border-primary)]">
            <Button
              variant="outline"
              className="flex-1 border-[var(--border-primary)] hover:bg-[var(--bg-primary)]"
              onClick={() => {
                setShowModal(false);
                setEditingEmployee(null);
              }}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1 bg-[var(--accent-solid)] hover:brightness-110 text-white shadow-lg"
              onClick={handleSubmit}
              disabled={
                isSubmitting ||
                !formData.firstName ||
                !formData.lastName ||
                !formData.email ||
                (!editingEmployee && !formData.password)
              }
            >
              {isSubmitting
                ? 'Saqlanmoqda...'
                : editingEmployee
                  ? 'Yangilash'
                  : 'Yaratish'}
            </Button>
          </div>
        </div>
      </Modal>
      <Modal
        isOpen={showReminderModal}
        onClose={() => setShowReminderModal(false)}
        title={`Eslatma qo'shish`}
      >
        <div className="space-y-4">
          {reminderTarget && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
              <div className="w-8 h-8 rounded-full bg-[var(--bg-surface)] flex items-center justify-center">
                <BellRing className="h-4 w-4 text-[var(--text-secondary)]" />
              </div>
              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {reminderTarget.firstName} {reminderTarget.lastName}
                </p>
                <p className="text-[11px] text-[var(--text-dim)]">
                  {roleLabels[reminderTarget.role] || reminderTarget.role}
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Sarlavha *
            </label>
            <input
              type="text"
              value={reminderForm.title}
              onChange={(e) =>
                setReminderForm({ ...reminderForm, title: e.target.value })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 text-sm"
              placeholder="Eslatma sarlavhasi"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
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
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-dim)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 resize-none text-sm"
              rows={2}
              placeholder="Qo'shimcha ma'lumot..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-secondary)] mb-1.5">
              Sana va vaqt *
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
              className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 text-sm"
            />
          </div>

          <div className="flex gap-3 pt-3 border-t border-[var(--border-primary)]">
            <Button
              variant="outline"
              className="flex-1 border-[var(--border-primary)]"
              onClick={() => setShowReminderModal(false)}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1 bg-[var(--accent-solid)] hover:brightness-110 text-white"
              onClick={handleCreateReminder}
              disabled={
                reminderSubmitting ||
                !reminderForm.title.trim() ||
                !reminderForm.reminderDate
              }
            >
              {reminderSubmitting ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <BellRing className="h-4 w-4 mr-2" />
              )}
              Eslatma yaratish
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
