'use client';

import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout';
import {
  Card,
  Button,
  Input,
  Badge,
  DataTable,
  Modal,
  LoadingSpinner,
  Select,
} from '@/components/ui';
import { ceoApi, adminApi } from '@/lib/api';
import { useRequireAuth } from '@/lib/useRequireAuth';
import { formatDate } from '@/lib/utils';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  MapPin,
  Phone,
  Mail,
  Building2,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';

const branchSchema = z.object({
  name: z.string().min(2, "Nom kamida 2 ta belgidan iborat bo'lishi kerak"),
  code: z.string().min(2, "Kod kamida 2 ta belgidan iborat bo'lishi kerak"),
  address: z
    .string()
    .min(5, "Manzil kamida 5 ta belgidan iborat bo'lishi kerak"),
  phone: z.string().min(9, "Telefon raqam noto'g'ri"),
  email: z.string().email("Email noto'g'ri formatda"),
  regionId: z.string().min(1, 'Viloyatni tanlang'),
});

type BranchFormData = z.infer<typeof branchSchema>;

interface Branch {
  id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  email: string;
  region: { id: string; name: string };
  isActive: boolean;
  employeesCount: number;
  createdAt: string;
}

const mockBranches: Branch[] = [
  {
    id: '1',
    name: 'Toshkent Markaz',
    code: 'TSH-001',
    address: "Amir Temur ko'chasi, 1",
    phone: '+998901234567',
    email: 'tashkent@crm.uz',
    region: { id: '1', name: 'Toshkent' },
    isActive: true,
    employeesCount: 25,
    createdAt: '2024-01-01',
  },
  {
    id: '2',
    name: 'Samarqand',
    code: 'SAM-001',
    address: "Registon ko'chasi, 15",
    phone: '+998901234568',
    email: 'samarkand@crm.uz',
    region: { id: '2', name: 'Samarqand' },
    isActive: true,
    employeesCount: 18,
    createdAt: '2024-01-05',
  },
  {
    id: '3',
    name: 'Buxoro',
    code: 'BUX-001',
    address: "Navoi ko'chasi, 22",
    phone: '+998901234569',
    email: 'bukhara@crm.uz',
    region: { id: '3', name: 'Buxoro' },
    isActive: true,
    employeesCount: 15,
    createdAt: '2024-01-10',
  },
  {
    id: '4',
    name: 'Andijon',
    code: 'AND-001',
    address: "Bobur ko'chasi, 8",
    phone: '+998901234570',
    email: 'andijan@crm.uz',
    region: { id: '4', name: 'Andijon' },
    isActive: false,
    employeesCount: 12,
    createdAt: '2024-01-15',
  },
  {
    id: '5',
    name: "Farg'ona",
    code: 'FER-001',
    address: "Mustaqillik ko'chasi, 45",
    phone: '+998901234571',
    email: 'fergana@crm.uz',
    region: { id: '5', name: "Farg'ona" },
    isActive: true,
    employeesCount: 14,
    createdAt: '2024-01-20',
  },
];

const regions = [
  { value: '1', label: 'Toshkent' },
  { value: '2', label: 'Samarqand' },
  { value: '3', label: 'Buxoro' },
  { value: '4', label: 'Andijon' },
  { value: '5', label: "Farg'ona" },
  { value: '6', label: 'Namangan' },
  { value: '7', label: 'Qashqadaryo' },
  { value: '8', label: 'Surxondaryo' },
  { value: '9', label: 'Navoiy' },
  { value: '10', label: 'Xorazm' },
  { value: '11', label: 'Jizzax' },
  { value: '12', label: 'Sirdaryo' },
  { value: '13', label: "Qoraqalpog'iston" },
];

export default function BranchesPage() {
  const { isLoading: authLoading, isAuthenticated } = useRequireAuth();
  const [branches, setBranches] = useState<Branch[]>(mockBranches);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Branch | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<BranchFormData>({
    resolver: zodResolver(branchSchema),
  });

  const filteredBranches = branches.filter(
    (b) =>
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.region.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const openCreateModal = () => {
    setEditingBranch(null);
    reset({
      name: '',
      code: '',
      address: '',
      phone: '',
      email: '',
      regionId: '',
    });
    setIsModalOpen(true);
  };

  const openEditModal = (branch: Branch) => {
    setEditingBranch(branch);
    reset({
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone,
      email: branch.email,
      regionId: branch.region.id,
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: BranchFormData) => {
    try {
      const region = regions.find((r) => r.value === data.regionId);
      if (editingBranch) {
        setBranches((prev) =>
          prev.map((b) =>
            b.id === editingBranch.id
              ? {
                  ...b,
                  ...data,
                  region: { id: data.regionId, name: region?.label || '' },
                }
              : b,
          ),
        );
        toast.success('Filial muvaffaqiyatli yangilandi');
      } else {
        const newBranch: Branch = {
          id: String(Date.now()),
          ...data,
          region: { id: data.regionId, name: region?.label || '' },
          isActive: true,
          employeesCount: 0,
          createdAt: new Date().toISOString(),
        };
        setBranches((prev) => [newBranch, ...prev]);
        toast.success("Filial muvaffaqiyatli qo'shildi");
      }
      setIsModalOpen(false);
    } catch (error) {
      toast.error('Xatolik yuz berdi');
    }
  };

  const handleDelete = (branch: Branch) => {
    setBranches((prev) => prev.filter((b) => b.id !== branch.id));
    setDeleteConfirm(null);
    toast.success("Filial o'chirildi");
  };

  const toggleStatus = (branch: Branch) => {
    setBranches((prev) =>
      prev.map((b) =>
        b.id === branch.id ? { ...b, isActive: !b.isActive } : b,
      ),
    );
    toast.success(
      `Filial ${branch.isActive ? "o'chirildi" : 'faollashtirildi'}`,
    );
  };

  const columns = [
    {
      key: 'name',
      title: 'Filial',
      render: (branch: Branch) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand/10 flex items-center justify-center">
            <Building2 className="h-5 w-5 text-brand" />
          </div>
          <div>
            <p className="font-medium text-text-primary">{branch.name}</p>
            <p className="text-sm text-text-muted">{branch.code}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'region',
      title: 'Viloyat',
      render: (branch: Branch) => (
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-text-muted" />
          <span>{branch.region.name}</span>
        </div>
      ),
    },
    {
      key: 'contact',
      title: 'Aloqa',
      render: (branch: Branch) => (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm">
            <Phone className="h-3 w-3 text-text-muted" />
            <span>{branch.phone}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <Mail className="h-3 w-3" />
            <span>{branch.email}</span>
          </div>
        </div>
      ),
    },
    {
      key: 'employees',
      title: 'Xodimlar',
      render: (branch: Branch) => (
        <span className="font-medium">{branch.employeesCount}</span>
      ),
    },
    {
      key: 'status',
      title: 'Holat',
      render: (branch: Branch) => (
        <button onClick={() => toggleStatus(branch)}>
          <Badge variant={branch.isActive ? 'success' : 'error'}>
            {branch.isActive ? 'Faol' : 'Nofaol'}
          </Badge>
        </button>
      ),
    },
    {
      key: 'actions',
      title: 'Amallar',
      render: (branch: Branch) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => openEditModal(branch)}
            className="p-2 hover:bg-[var(--bg-surface)] rounded-lg transition-colors"
          >
            <Edit className="h-4 w-4 text-text-muted" />
          </button>
          <button
            onClick={() => setDeleteConfirm(branch)}
            className="p-2 hover:bg-red-900/20 rounded-lg transition-colors"
          >
            <Trash2 className="h-4 w-4 text-error" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-text-primary">Filiallar</h1>
            <p className="text-text-muted mt-1">
              Barcha filiallarni boshqaring
            </p>
          </div>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4 mr-2" />
            Yangi filial
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center">
                <Building2 className="h-6 w-6 text-brand" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Jami filiallar</p>
                <p className="text-2xl font-bold text-text-primary">
                  {branches.length}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                <Building2 className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Faol</p>
                <p className="text-2xl font-bold text-text-primary">
                  {branches.filter((b) => b.isActive).length}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-error/10 flex items-center justify-center">
                <Building2 className="h-6 w-6 text-error" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Nofaol</p>
                <p className="text-2xl font-bold text-text-primary">
                  {branches.filter((b) => !b.isActive).length}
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
                placeholder="Filial qidirish..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-background text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>
          </div>
          <DataTable columns={columns} data={filteredBranches} />
        </Card>
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={
            editingBranch ? 'Filialni tahrirlash' : "Yangi filial qo'shish"
          }
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="Filial nomi"
              placeholder="Masalan: Toshkent Markaz"
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Filial kodi"
              placeholder="Masalan: TSH-001"
              error={errors.code?.message}
              {...register('code')}
            />
            <Select
              label="Viloyat"
              options={regions}
              error={errors.regionId?.message}
              {...register('regionId')}
            />
            <Input
              label="Manzil"
              placeholder="To'liq manzilni kiriting"
              error={errors.address?.message}
              {...register('address')}
            />
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Telefon"
                placeholder="+998901234567"
                error={errors.phone?.message}
                {...register('phone')}
              />
              <Input
                label="Email"
                type="email"
                placeholder="branch@crm.uz"
                error={errors.email?.message}
                {...register('email')}
              />
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
              >
                Bekor qilish
              </Button>
              <Button type="submit">
                {editingBranch ? 'Saqlash' : "Qo'shish"}
              </Button>
            </div>
          </form>
        </Modal>
        <Modal
          isOpen={!!deleteConfirm}
          onClose={() => setDeleteConfirm(null)}
          title="Filialni o'chirish"
        >
          <p className="text-text-muted mb-6">
            <strong className="text-text-primary">{deleteConfirm?.name}</strong>{' '}
            filialini o'chirmoqchimisiz? Bu amalni ortga qaytarib bo'lmaydi.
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
