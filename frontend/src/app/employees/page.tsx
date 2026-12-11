'use client';

import { useEffect, useState, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout';
import {
  Card,
  Button,
  Input,
  Badge,
  DataTable,
  Modal,
  Select,
  LoadingSpinner,
} from '@/components/ui';
import { formatDate } from '@/lib/utils';
import { useAuthStore } from '@/store';
import { useRequireAuth } from '@/lib/useRequireAuth';
import { ceoApi } from '@/lib/api';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  User,
  Phone,
  Mail,
  Building2,
  Shield,
  RefreshCw,
  Filter,
  ChevronLeft,
  ChevronRight,
  UserPlus,
  Eye,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';

const employeeSchema = z.object({
  fullName: z.string().min(2, "Ism kamida 2 ta belgidan iborat bo'lishi kerak"),
  email: z.string().email("Email noto'g'ri formatda"),
  phone: z.string().min(9, "Telefon raqam noto'g'ri"),
  role: z.string().min(1, 'Rolni tanlang'),
  password: z
    .string()
    .min(6, "Parol kamida 6 ta belgidan iborat bo'lishi kerak")
    .optional()
    .or(z.literal('')),
});

type EmployeeFormData = z.infer<typeof employeeSchema>;

interface Employee {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  isActive: boolean;
  avatar?: string;
  salary?: number;
  createdAt: string;
  updatedAt?: string;
}

const roles = [
  { value: 'rop', label: 'ROP' },
  { value: 'admin', label: 'Administrator' },
  { value: 'operator', label: 'Operator' },
];

const roleLabels: Record<string, string> = {
  ceo: 'CEO',
  rop: 'ROP',
  admin: 'Administrator',
  operator: 'Operator',
  user: 'Foydalanuvchi',
};

const roleColors: Record<string, string> = {
  ceo: 'bg-purple-900/30 text-purple-400',
  rop: 'bg-blue-900/30 text-blue-400',
  admin: 'bg-orange-900/30 text-orange-400',
  operator: 'bg-cyan-900/30 text-cyan-400',
  user: 'bg-[var(--bg-surface)] text-[var(--text-muted)]',
};

export default function EmployeesPage() {
  const { isLoading: authLoading, isAuthenticated } = useRequireAuth();
  const { user } = useAuthStore();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [viewEmployee, setViewEmployee] = useState<Employee | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Employee | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 10;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EmployeeFormData>({
    resolver: zodResolver(employeeSchema),
  });

  const canManageEmployees = user?.role === 'ceo';

  const fetchEmployees = useCallback(async () => {
    if (!user?.role) return;

    setIsLoading(true);
    setError(null);

    try {
      let response;
      const params = {
        page,
        limit,
        search: searchQuery || undefined,
        role: filterRole || undefined,
      };

      if (user.role === 'ceo') {
        response = await ceoApi.getEmployees(params);
      } else if (user.role === 'admin') {
        response = await ceoApi.getEmployees(params);
      } else {
        throw new Error("Bu sahifaga kirish huquqingiz yo'q");
      }

      const data = response.data;

      if (Array.isArray(data)) {
        setEmployees(data);
        setTotal(data.length);
        setTotalPages(1);
      } else if (data.data) {
        setEmployees(data.data);
        setTotal(data.meta?.total || data.data.length);
        setTotalPages(data.meta?.totalPages || 1);
      } else {
        setEmployees([]);
        setTotal(0);
        setTotalPages(1);
      }
    } catch (err: any) {
      console.error('Xodimlarni yuklashda xatolik:', err);
      setError(
        err.response?.data?.message || "Ma'lumotlarni yuklashda xatolik",
      );
      setEmployees([]);
    } finally {
      setIsLoading(false);
    }
  }, [user?.role, page, searchQuery, filterRole]);

  useEffect(() => {
    if (canManageEmployees) {
      fetchEmployees();
    }
  }, [fetchEmployees, canManageEmployees]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, filterRole]);

  const filteredEmployees = employees.filter((e) => {
    const matchesSearch =
      !searchQuery ||
      e.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = !filterRole || e.role === filterRole;
    return matchesSearch && matchesRole;
  });

  const openCreateModal = () => {
    setEditingEmployee(null);
    reset({
      fullName: '',
      email: '',
      phone: '',
      role: '',
      password: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (employee: Employee) => {
    setEditingEmployee(employee);
    reset({
      fullName: employee.fullName,
      email: employee.email,
      phone: employee.phone,
      role: employee.role,
      password: '',
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: EmployeeFormData) => {
    setIsSubmitting(true);
    try {
      if (editingEmployee) {
        // Update employee
        const updateData: any = {
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          role: data.role,
        };
        if (data.password) {
          updateData.password = data.password;
        }

        if (user?.role === 'ceo') {
          await ceoApi.updateEmployee(editingEmployee.id, updateData);
        }
        toast.success('Xodim muvaffaqiyatli yangilandi');
      } else {
        // Create employee
        const createData = {
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          role: data.role,
          password: data.password,
        };

        if (!createData.password) {
          toast.error('Yangi xodim uchun parol kiritish majburiy');
          setIsSubmitting(false);
          return;
        }

        if (user?.role === 'ceo') {
          await ceoApi.createEmployee(createData);
        }
        toast.success("Xodim muvaffaqiyatli qo'shildi");
      }
      setIsModalOpen(false);
      fetchEmployees();
    } catch (err: any) {
      console.error('Xodim saqlashda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (employee: Employee) => {
    try {
      if (user?.role === 'ceo') {
        await ceoApi.deleteEmployee(employee.id);
      }
      toast.success("Xodim o'chirildi");
      setDeleteConfirm(null);
      fetchEmployees();
    } catch (err: any) {
      console.error("Xodimni o'chirishda xatolik:", err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    }
  };

  const toggleStatus = async (employee: Employee) => {
    try {
      if (user?.role === 'ceo') {
        await ceoApi.updateEmployee(employee.id, {
          isActive: !employee.isActive,
        });
      }
      toast.success(
        `Xodim ${employee.isActive ? 'nofaol qilindi' : 'faollashtirildi'}`,
      );
      fetchEmployees();
    } catch (err: any) {
      console.error('Status yangilashda xatolik:', err);
      toast.error(err.response?.data?.message || 'Xatolik yuz berdi');
    }
  };

  const columns = [
    {
      key: 'name',
      title: 'Xodim',
      render: (employee: Employee) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-brand/10 flex items-center justify-center">
            {employee.avatar ? (
              <img
                src={employee.avatar}
                alt={employee.fullName}
                className="w-10 h-10 rounded-full object-cover"
              />
            ) : (
              <User className="h-5 w-5 text-brand" />
            )}
          </div>
          <div>
            <p className="font-medium text-text-primary">{employee.fullName}</p>
            <p className="text-sm text-text-muted">{employee.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      title: 'Lavozim',
      render: (employee: Employee) => (
        <span
          className={`px-3 py-1 rounded-full text-xs font-medium ${roleColors[employee.role] || roleColors.user}`}
        >
          {roleLabels[employee.role] || employee.role}
        </span>
      ),
    },
    {
      key: 'phone',
      title: 'Telefon',
      render: (employee: Employee) => (
        <div className="flex items-center gap-2">
          <Phone className="h-4 w-4 text-text-muted" />
          <span>{employee.phone}</span>
        </div>
      ),
    },
    {
      key: 'status',
      title: 'Holat',
      render: (employee: Employee) => (
        <button onClick={() => canManageEmployees && toggleStatus(employee)}>
          <Badge variant={employee.isActive ? 'success' : 'error'}>
            {employee.isActive ? 'Faol' : 'Nofaol'}
          </Badge>
        </button>
      ),
    },
    {
      key: 'date',
      title: 'Yaratilgan',
      render: (employee: Employee) => (
        <span className="text-sm text-text-muted">
          {formatDate(employee.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      title: 'Amallar',
      render: (employee: Employee) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewEmployee(employee)}
            className="p-2 hover:bg-[var(--bg-surface)] rounded-lg transition-colors"
            title="Ko'rish"
          >
            <Eye className="h-4 w-4 text-text-muted" />
          </button>
          {user?.role === 'ceo' && (
            <>
              <button
                onClick={() => openEditModal(employee)}
                className="p-2 hover:bg-[var(--bg-surface)] rounded-lg transition-colors"
                title="Tahrirlash"
              >
                <Edit className="h-4 w-4 text-text-muted" />
              </button>
              <button
                onClick={() => setDeleteConfirm(employee)}
                className="p-2 hover:bg-red-900/20 rounded-lg transition-colors"
                title="O'chirish"
              >
                <Trash2 className="h-4 w-4 text-error" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  // Stats
  const stats = {
    total: total,
    active: employees.filter((e) => e.isActive).length,
    inactive: employees.filter((e) => !e.isActive).length,
  };

  if (!canManageEmployees) {
    return (
      <DashboardLayout>
        <Card className="p-8 text-center">
          <Shield className="h-16 w-16 text-text-muted mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-text-primary mb-2">
            Ruxsat yo'q
          </h2>
          <p className="text-text-muted">
            Bu sahifani ko'rish uchun CEO huquqi kerak.
          </p>
        </Card>
      </DashboardLayout>
    );
  }

  if (isLoading && employees.length === 0) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-96">
          <LoadingSpinner size="lg" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Xodimlar</h1>
            <p className="text-text-muted mt-1">Barcha xodimlarni boshqaring</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={fetchEmployees}>
              <RefreshCw
                className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`}
              />
              Yangilash
            </Button>
            {user?.role === 'ceo' && (
              <Button onClick={openCreateModal}>
                <UserPlus className="h-4 w-4 mr-2" />
                Yangi xodim
              </Button>
            )}
          </div>
        </div>

        {error && (
          <Card className="p-4 bg-warning/10 border-warning">
            <p className="text-warning text-sm">{error}</p>
          </Card>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center">
                <User className="h-6 w-6 text-brand" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Jami xodimlar</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.total}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                <User className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Faol</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.active}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-error/10 flex items-center justify-center">
                <User className="h-6 w-6 text-error" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Nofaol</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats.inactive}
                </p>
              </div>
            </div>
          </Card>
        </div>
        <Card className="p-6">
          <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-text-muted" />
              <input
                type="text"
                placeholder="Ism yoki email bo'yicha qidirish..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-background text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-text-muted" />
              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className="px-4 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              >
                <option value="">Barcha lavozimlar</option>
                {roles.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredEmployees.length > 0 ? (
            <DataTable columns={columns} data={filteredEmployees} />
          ) : (
            <div className="text-center py-12">
              <User className="h-12 w-12 text-text-muted mx-auto mb-4" />
              <p className="text-text-muted">Xodimlar topilmadi</p>
            </div>
          )}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
              <p className="text-sm text-text-muted">Jami: {total} ta xodim</p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="px-3 py-1 text-sm">
                  {page} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(page + 1)}
                  disabled={page >= totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={
            editingEmployee ? 'Xodimni tahrirlash' : "Yangi xodim qo'shish"
          }
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="To'liq ism"
              placeholder="Ism Familiya"
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              label="Email"
              type="email"
              placeholder="email@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Telefon"
              placeholder="+998901234567"
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Select
              label="Lavozim"
              options={roles}
              error={errors.role?.message}
              {...register('role')}
            />
            <Input
              label={editingEmployee ? 'Yangi parol (ixtiyoriy)' : 'Parol'}
              type="password"
              placeholder="******"
              error={errors.password?.message}
              {...register('password')}
            />
            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
              >
                Bekor qilish
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <LoadingSpinner size="sm" />
                    <span className="ml-2">Saqlanmoqda...</span>
                  </>
                ) : editingEmployee ? (
                  'Saqlash'
                ) : (
                  "Qo'shish"
                )}
              </Button>
            </div>
          </form>
        </Modal>
        <Modal
          isOpen={!!viewEmployee}
          onClose={() => setViewEmployee(null)}
          title="Xodim ma'lumotlari"
        >
          {viewEmployee && (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full bg-brand/10 flex items-center justify-center">
                  {viewEmployee.avatar ? (
                    <img
                      src={viewEmployee.avatar}
                      alt={viewEmployee.fullName}
                      className="w-20 h-20 rounded-full object-cover"
                    />
                  ) : (
                    <User className="h-10 w-10 text-brand" />
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-text-primary">
                    {viewEmployee.fullName}
                  </h3>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${roleColors[viewEmployee.role] || roleColors.user}`}
                  >
                    {roleLabels[viewEmployee.role] || viewEmployee.role}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
                  <div className="flex items-center gap-2 text-text-muted mb-1">
                    <Mail className="h-4 w-4" />
                    <span className="text-sm">Email</span>
                  </div>
                  <p className="font-medium text-text-primary">
                    {viewEmployee.email}
                  </p>
                </div>
                <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
                  <div className="flex items-center gap-2 text-text-muted mb-1">
                    <Phone className="h-4 w-4" />
                    <span className="text-sm">Telefon</span>
                  </div>
                  <p className="font-medium text-text-primary">
                    {viewEmployee.phone}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-[var(--bg-surface)] rounded-xl">
                <span className="text-text-muted">Holat</span>
                <Badge variant={viewEmployee.isActive ? 'success' : 'error'}>
                  {viewEmployee.isActive ? 'Faol' : 'Nofaol'}
                </Badge>
              </div>

              <div className="text-sm text-text-muted">
                Yaratilgan: {formatDate(viewEmployee.createdAt)}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                {user?.role === 'ceo' && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setViewEmployee(null);
                      openEditModal(viewEmployee);
                    }}
                  >
                    <Edit className="h-4 w-4 mr-2" />
                    Tahrirlash
                  </Button>
                )}
                <Button variant="outline" onClick={() => setViewEmployee(null)}>
                  Yopish
                </Button>
              </div>
            </div>
          )}
        </Modal>
        <Modal
          isOpen={!!deleteConfirm}
          onClose={() => setDeleteConfirm(null)}
          title="Xodimni o'chirish"
        >
          <p className="text-text-muted mb-6">
            <strong className="text-text-primary">
              {deleteConfirm?.fullName}
            </strong>{' '}
            xodimini o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Bekor qilish
            </Button>
            <Button
              variant="danger"
              onClick={() => deleteConfirm && handleDelete(deleteConfirm)}
            >
              O'chirish
            </Button>
          </div>
        </Modal>
      </div>
    </DashboardLayout>
  );
}
