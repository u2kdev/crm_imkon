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
  Select,
} from '@/components/ui';
import { formatDate, formatCurrency } from '@/lib/utils';
import { useRequireAuth } from '@/lib/useRequireAuth';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  User,
  Phone,
  Mail,
  MapPin,
  FileText,
  Eye,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import Link from 'next/link';

const clientSchema = z.object({
  firstName: z
    .string()
    .min(2, "Ism kamida 2 ta belgidan iborat bo'lishi kerak"),
  lastName: z
    .string()
    .min(2, "Familiya kamida 2 ta belgidan iborat bo'lishi kerak"),
  middleName: z.string().optional(),
  phone: z.string().min(9, "Telefon raqam noto'g'ri"),
  email: z
    .string()
    .email("Email noto'g'ri formatda")
    .optional()
    .or(z.literal('')),
  passportSeries: z.string().min(2, "Pasport seriyasi noto'g'ri"),
  passportNumber: z.string().min(7, "Pasport raqami noto'g'ri"),
  birthDate: z.string().min(1, "Tug'ilgan sanani kiriting"),
  address: z.string().min(5, 'Manzilni kiriting'),
  workplace: z.string().optional(),
  position: z.string().optional(),
  monthlyIncome: z.string().optional(),
});

type ClientFormData = z.infer<typeof clientSchema>;

interface Client {
  id: string;
  firstName: string;
  lastName: string;
  middleName?: string;
  phone: string;
  email?: string;
  passportSeries: string;
  passportNumber: string;
  birthDate: string;
  address: string;
  workplace?: string;
  position?: string;
  monthlyIncome?: number;
  applicationsCount: number;
  totalAmount: number;
  createdAt: string;
}

const mockClients: Client[] = [
  {
    id: '1',
    firstName: 'Abdullayev',
    lastName: 'Jasur',
    middleName: 'Karimovich',
    phone: '+998901234567',
    email: 'jasur@mail.uz',
    passportSeries: 'AA',
    passportNumber: '1234567',
    birthDate: '1990-05-15',
    address: 'Toshkent sh., Yunusobod t.',
    workplace: 'IT Park',
    position: 'Dasturchi',
    monthlyIncome: 15000000,
    applicationsCount: 3,
    totalAmount: 45000000,
    createdAt: '2024-01-01',
  },
  {
    id: '2',
    firstName: 'Karimova',
    lastName: 'Dilnoza',
    middleName: 'Shavkatovna',
    phone: '+998901234568',
    email: 'dilnoza@mail.uz',
    passportSeries: 'AB',
    passportNumber: '2345678',
    birthDate: '1985-08-20',
    address: 'Toshkent sh., Chilonzor t.',
    workplace: 'Ipoteka Bank',
    position: 'Buxgalter',
    monthlyIncome: 12000000,
    applicationsCount: 2,
    totalAmount: 80000000,
    createdAt: '2024-01-05',
  },
  {
    id: '3',
    firstName: 'Toshmatov',
    lastName: 'Bekzod',
    phone: '+998901234569',
    passportSeries: 'AC',
    passportNumber: '3456789',
    birthDate: '1992-03-10',
    address: "Samarqand sh., Registon ko'chasi",
    workplace: 'Savdo markazi',
    position: 'Sotuvchi',
    monthlyIncome: 8000000,
    applicationsCount: 1,
    totalAmount: 25000000,
    createdAt: '2024-01-10',
  },
  {
    id: '4',
    firstName: 'Rahimova',
    lastName: 'Gulnora',
    middleName: 'Rustamovna',
    phone: '+998901234570',
    email: 'gulnora@mail.uz',
    passportSeries: 'AD',
    passportNumber: '4567890',
    birthDate: '1988-11-25',
    address: "Buxoro sh., Navoi ko'chasi",
    workplace: 'Maktab',
    position: "O'qituvchi",
    monthlyIncome: 6000000,
    applicationsCount: 4,
    totalAmount: 120000000,
    createdAt: '2024-01-15',
  },
  {
    id: '5',
    firstName: 'Saidov',
    lastName: 'Akmal',
    phone: '+998901234571',
    passportSeries: 'AE',
    passportNumber: '5678901',
    birthDate: '1995-07-08',
    address: "Andijon sh., Bobur ko'chasi",
    workplace: 'Zavod',
    position: 'Muhandis',
    monthlyIncome: 10000000,
    applicationsCount: 2,
    totalAmount: 35000000,
    createdAt: '2024-01-20',
  },
];

export default function ClientsPage() {
  const { isLoading: authLoading, isAuthenticated } = useRequireAuth();
  const [clients, setClients] = useState<Client[]>(mockClients);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Client | null>(null);
  const [viewClient, setViewClient] = useState<Client | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
  });

  const filteredClients = clients.filter(
    (c) =>
      `${c.firstName} ${c.lastName}`
        .toLowerCase()
        .includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery) ||
      `${c.passportSeries}${c.passportNumber}`.includes(searchQuery),
  );

  const openCreateModal = () => {
    setEditingClient(null);
    reset({});
    setIsModalOpen(true);
  };

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    reset({
      firstName: client.firstName,
      lastName: client.lastName,
      middleName: client.middleName,
      phone: client.phone,
      email: client.email,
      passportSeries: client.passportSeries,
      passportNumber: client.passportNumber,
      birthDate: client.birthDate,
      address: client.address,
      workplace: client.workplace,
      position: client.position,
      monthlyIncome: client.monthlyIncome?.toString(),
    });
    setIsModalOpen(true);
  };

  const onSubmit = async (data: ClientFormData) => {
    try {
      if (editingClient) {
        setClients((prev) =>
          prev.map((c) =>
            c.id === editingClient.id
              ? {
                  ...c,
                  ...data,
                  monthlyIncome: data.monthlyIncome
                    ? parseInt(data.monthlyIncome)
                    : undefined,
                }
              : c,
          ),
        );
        toast.success('Mijoz muvaffaqiyatli yangilandi');
      } else {
        const newClient: Client = {
          id: String(Date.now()),
          ...data,
          monthlyIncome: data.monthlyIncome
            ? parseInt(data.monthlyIncome)
            : undefined,
          applicationsCount: 0,
          totalAmount: 0,
          createdAt: new Date().toISOString(),
        };
        setClients((prev) => [newClient, ...prev]);
        toast.success("Mijoz muvaffaqiyatli qo'shildi");
      }
      setIsModalOpen(false);
    } catch (error) {
      toast.error('Xatolik yuz berdi');
    }
  };

  const handleDelete = (client: Client) => {
    setClients((prev) => prev.filter((c) => c.id !== client.id));
    setDeleteConfirm(null);
    toast.success("Mijoz o'chirildi");
  };

  const columns = [
    {
      key: 'name',
      title: 'Mijoz',
      render: (client: Client) => (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-brand/10 flex items-center justify-center">
            <User className="h-5 w-5 text-brand" />
          </div>
          <div>
            <p className="font-medium text-text-primary">
              {client.firstName} {client.lastName}
            </p>
            <p className="text-sm text-text-muted">
              {client.passportSeries} {client.passportNumber}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'contact',
      title: 'Aloqa',
      render: (client: Client) => (
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm">
            <Phone className="h-3 w-3 text-text-muted" />
            <span>{client.phone}</span>
          </div>
          {client.email && (
            <div className="flex items-center gap-2 text-sm text-text-muted">
              <Mail className="h-3 w-3" />
              <span>{client.email}</span>
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'applications',
      title: 'Arizalar',
      render: (client: Client) => (
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-text-muted" />
          <span className="font-medium">{client.applicationsCount}</span>
        </div>
      ),
    },
    {
      key: 'amount',
      title: 'Umumiy summa',
      render: (client: Client) => (
        <span className="font-medium text-success">
          {formatCurrency(client.totalAmount)}
        </span>
      ),
    },
    {
      key: 'created',
      title: "Qo'shilgan",
      render: (client: Client) => (
        <span className="text-text-muted">{formatDate(client.createdAt)}</span>
      ),
    },
    {
      key: 'actions',
      title: 'Amallar',
      render: (client: Client) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewClient(client)}
            className="p-2 hover:bg-[var(--bg-surface)] rounded-lg transition-colors"
          >
            <Eye className="h-4 w-4 text-text-muted" />
          </button>
          <button
            onClick={() => openEditModal(client)}
            className="p-2 hover:bg-[var(--bg-surface)] rounded-lg transition-colors"
          >
            <Edit className="h-4 w-4 text-text-muted" />
          </button>
          <button
            onClick={() => setDeleteConfirm(client)}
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
            <h1 className="text-2xl font-bold text-text-primary">Mijozlar</h1>
            <p className="text-text-muted mt-1">Barcha mijozlarni boshqaring</p>
          </div>
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4 mr-2" />
            Yangi mijoz
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center">
                <User className="h-6 w-6 text-brand" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Jami mijozlar</p>
                <p className="text-2xl font-bold text-text-primary">
                  {clients.length}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                <FileText className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-text-muted">Jami arizalar</p>
                <p className="text-2xl font-bold text-text-primary">
                  {clients.reduce((a, c) => a + c.applicationsCount, 0)}
                </p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-warning/10 flex items-center justify-center">
                <span className="text-warning font-bold">$</span>
              </div>
              <div>
                <p className="text-sm text-text-muted">Umumiy summa</p>
                <p className="text-2xl font-bold text-text-primary">
                  {formatCurrency(
                    clients.reduce((a, c) => a + c.totalAmount, 0),
                  )}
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
                placeholder="Mijoz qidirish (ism, telefon, pasport)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-background text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
              />
            </div>
          </div>
          <DataTable columns={columns} data={filteredClients} />
        </Card>
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={editingClient ? 'Mijozni tahrirlash' : "Yangi mijoz qo'shish"}
          size="lg"
        >
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <Input
                label="Familiya"
                placeholder="Familiya"
                error={errors.lastName?.message}
                {...register('lastName')}
              />
              <Input
                label="Ism"
                placeholder="Ism"
                error={errors.firstName?.message}
                {...register('firstName')}
              />
              <Input
                label="Otasining ismi"
                placeholder="Otasining ismi"
                {...register('middleName')}
              />
            </div>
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
                placeholder="email@mail.uz"
                error={errors.email?.message}
                {...register('email')}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Input
                label="Pasport seriyasi"
                placeholder="AA"
                error={errors.passportSeries?.message}
                {...register('passportSeries')}
              />
              <Input
                label="Pasport raqami"
                placeholder="1234567"
                error={errors.passportNumber?.message}
                {...register('passportNumber')}
              />
              <Input
                label="Tug'ilgan sana"
                type="date"
                error={errors.birthDate?.message}
                {...register('birthDate')}
              />
            </div>
            <Input
              label="Manzil"
              placeholder="To'liq manzilni kiriting"
              error={errors.address?.message}
              {...register('address')}
            />
            <div className="grid grid-cols-3 gap-4">
              <Input
                label="Ish joyi"
                placeholder="Kompaniya nomi"
                {...register('workplace')}
              />
              <Input
                label="Lavozimi"
                placeholder="Lavozim"
                {...register('position')}
              />
              <Input
                label="Oylik daromad"
                type="number"
                placeholder="0"
                {...register('monthlyIncome')}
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
                {editingClient ? 'Saqlash' : "Qo'shish"}
              </Button>
            </div>
          </form>
        </Modal>
        <Modal
          isOpen={!!viewClient}
          onClose={() => setViewClient(null)}
          title="Mijoz ma'lumotlari"
          size="lg"
        >
          {viewClient && (
            <div className="space-y-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-brand/10 flex items-center justify-center">
                  <User className="h-8 w-8 text-brand" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-text-primary">
                    {viewClient.lastName} {viewClient.firstName}{' '}
                    {viewClient.middleName}
                  </h3>
                  <p className="text-text-muted">
                    {viewClient.passportSeries} {viewClient.passportNumber}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-text-muted">Telefon</p>
                    <p className="font-medium text-text-primary">
                      {viewClient.phone}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Email</p>
                    <p className="font-medium text-text-primary">
                      {viewClient.email || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Tug'ilgan sana</p>
                    <p className="font-medium text-text-primary">
                      {formatDate(viewClient.birthDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Manzil</p>
                    <p className="font-medium text-text-primary">
                      {viewClient.address}
                    </p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-text-muted">Ish joyi</p>
                    <p className="font-medium text-text-primary">
                      {viewClient.workplace || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Lavozimi</p>
                    <p className="font-medium text-text-primary">
                      {viewClient.position || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Oylik daromad</p>
                    <p className="font-medium text-text-primary">
                      {viewClient.monthlyIncome
                        ? formatCurrency(viewClient.monthlyIncome)
                        : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-text-muted">Ro'yxatdan o'tgan</p>
                    <p className="font-medium text-text-primary">
                      {formatDate(viewClient.createdAt)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border">
                <Card className="p-4">
                  <p className="text-sm text-text-muted">Arizalar soni</p>
                  <p className="text-2xl font-bold text-brand">
                    {viewClient.applicationsCount}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-sm text-text-muted">Umumiy summa</p>
                  <p className="text-2xl font-bold text-success">
                    {formatCurrency(viewClient.totalAmount)}
                  </p>
                </Card>
              </div>

              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setViewClient(null)}>
                  Yopish
                </Button>
                <Link href={`/applications?clientId=${viewClient.id}`}>
                  <Button>Arizalarni ko'rish</Button>
                </Link>
              </div>
            </div>
          )}
        </Modal>
        <Modal
          isOpen={!!deleteConfirm}
          onClose={() => setDeleteConfirm(null)}
          title="Mijozni o'chirish"
        >
          <p className="text-text-muted mb-6">
            <strong className="text-text-primary">
              {deleteConfirm?.firstName} {deleteConfirm?.lastName}
            </strong>{' '}
            mijozini o'chirmoqchimisiz?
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
