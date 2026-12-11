'use client';

import { useEffect, useState, useCallback } from 'react';
import { ceoApi } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Breadcrumb } from '@/components/ui/Breadcrumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button, Modal } from '@/components/ui';
import {
  DollarSign,
  Plus,
  TrendingUp,
  TrendingDown,
  Calendar,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Wallet,
  Receipt,
  BarChart3,
  FileSpreadsheet,
  Search,
  Briefcase,
  Home,
  Megaphone,
  Monitor,
  Zap,
  Gift,
  Users,
  MoreHorizontal,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
} from 'recharts';

interface Expense {
  id: string;
  title: string;
  description?: string;
  amount: number;
  category: string;
  expenseDate: string;
  relatedUser?: { firstName: string; lastName: string };
  createdBy?: { firstName: string; lastName: string };
}

interface Income {
  id: string;
  title: string;
  description?: string;
  amount: number;
  category: string;
  incomeDate: string;
  clientName?: string;
  lead?: { firstName: string; lastName: string };
}

interface FinanceReport {
  period: { startDate: string; endDate: string };
  monthly: {
    income: Array<{ month: string; income: string }>;
    expense: Array<{ month: string; expense: string }>;
  };
  byCategory: {
    income: Array<{ category: string; total: string }>;
    expense: Array<{ category: string; total: string }>;
  };
}

const categoryLabels: Record<string, string> = {
  salary: 'Maosh',
  rent: 'Ijara',
  service: 'Xizmat',
  lead: 'Lead',
  bonus: 'Bonus',
  marketing: 'Marketing',
  equipment: 'Jihozlar',
  utilities: 'Kommunal',
  other: 'Boshqa',
};

const expenseCategories = [
  'salary',
  'rent',
  'marketing',
  'equipment',
  'utilities',
  'other',
];
const incomeCategories = ['service', 'lead', 'bonus', 'other'];

const PIE_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#8b5cf6',
  '#ef4444',
  '#f97316',
  '#6b7280',
];

const tooltipStyleFlat = {
  borderRadius: '12px',
  border: '1px solid var(--border-primary)',
  background: 'var(--bg-card)',
  fontSize: '12px',
  color: 'var(--text-primary)',
  boxShadow: '0 8px 32px rgba(0,0,0,0.2)',
  padding: '10px 14px',
};

const categoryIcons: Record<string, React.ElementType> = {
  salary: Briefcase,
  rent: Home,
  marketing: Megaphone,
  equipment: Monitor,
  utilities: Zap,
  service: Users,
  lead: TrendingUp,
  bonus: Gift,
  other: MoreHorizontal,
};

const categoryColors: Record<string, string> = {
  salary: 'text-blue-400 bg-blue-500/10',
  rent: 'text-orange-400 bg-orange-500/10',
  marketing: 'text-purple-400 bg-purple-500/10',
  equipment: 'text-cyan-400 bg-cyan-500/10',
  utilities: 'text-yellow-400 bg-yellow-500/10',
  service: 'text-emerald-400 bg-emerald-500/10',
  lead: 'text-sky-400 bg-sky-500/10',
  bonus: 'text-pink-400 bg-pink-500/10',
  other: 'text-gray-400 bg-gray-500/10',
};

function FinancePageSkeleton() {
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
          <Skeleton className="h-8 w-36 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="rounded-xl border border-[var(--border-primary)] p-5"
            style={{ background: 'var(--bg-card)' }}
          >
            <Skeleton className="h-9 w-9 rounded-lg mb-3" />
            <Skeleton className="h-7 w-32 mb-1" />
            <Skeleton className="h-3 w-20" />
          </div>
        ))}
      </div>
      <Skeleton className="h-10 w-full rounded-lg" />
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="rounded-xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <Skeleton className="h-14 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export default function CeoFinancePage() {
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'expenses' | 'incomes'>(
    'expenses',
  );
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenseMeta, setExpenseMeta] = useState({
    total: 0,
    totalAmount: 0,
    page: 1,
  });
  const [incomeMeta, setIncomeMeta] = useState({
    total: 0,
    totalAmount: 0,
    page: 1,
  });
  const [report, setReport] = useState<FinanceReport | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState<'expense' | 'income'>('expense');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    amount: '',
    category: 'other',
    date: '',
    clientName: '',
  });
  const toast = useToast();

  const limit = 15;
  const [searchQuery, setSearchQuery] = useState('');

  const exportToExcel = () => {
    const items = activeTab === 'expenses' ? expenses : incomes;
    if (items.length === 0) return;

    const headers =
      activeTab === 'expenses'
        ? ['#', 'Sarlavha', 'Summa', 'Kategoriya', 'Sana', 'Xodim']
        : ['#', 'Sarlavha', 'Summa', 'Kategoriya', 'Sana', 'Mijoz'];

    const rows = items.map((item, idx) => {
      if (activeTab === 'expenses') {
        const exp = item as Expense;
        return [
          idx + 1,
          exp.title,
          exp.amount,
          categoryLabels[exp.category] || exp.category,
          new Date(exp.expenseDate).toLocaleDateString('uz-UZ'),
          exp.relatedUser
            ? `${exp.relatedUser.firstName} ${exp.relatedUser.lastName}`
            : '',
        ];
      } else {
        const inc = item as Income;
        return [
          idx + 1,
          inc.title,
          inc.amount,
          categoryLabels[inc.category] || inc.category,
          new Date(inc.incomeDate).toLocaleDateString('uz-UZ'),
          inc.clientName || '',
        ];
      }
    });

    const csv =
      '\uFEFF' + [headers, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTab === 'expenses' ? 'xarajatlar' : 'daromadlar'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Fayl yuklab olindi');
  };

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [expRes, incRes, repRes] = await Promise.all([
        ceoApi.getExpenses({ page: expenseMeta.page, limit }),
        ceoApi.getIncomes({ page: incomeMeta.page, limit }),
        ceoApi.getFinanceReport({}),
      ]);
      setExpenses(expRes.data?.data || []);
      setExpenseMeta({
        total: expRes.data?.meta?.total || 0,
        totalAmount: Number(expRes.data?.meta?.totalAmount || 0),
        page: expRes.data?.meta?.page || 1,
      });
      setIncomes(incRes.data?.data || []);
      setIncomeMeta({
        total: incRes.data?.meta?.total || 0,
        totalAmount: Number(incRes.data?.meta?.totalAmount || 0),
        page: incRes.data?.meta?.page || 1,
      });
      setReport(repRes.data);
    } catch {
      toast.error("Ma'lumotlarni yuklashda xatolik");
    } finally {
      setIsLoading(false);
    }
  }, [expenseMeta.page, incomeMeta.page]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSubmit = async () => {
    if (!formData.title || !formData.amount) {
      toast.error('Sarlavha va summani kiriting');
      return;
    }
    setIsSubmitting(true);
    try {
      if (editingId) {
        // Update existing
        if (modalType === 'expense') {
          await ceoApi.updateExpense(editingId, {
            title: formData.title,
            description: formData.description || undefined,
            amount: parseFloat(formData.amount),
            category: formData.category,
            expenseDate: formData.date || undefined,
          });
          toast.success('Xarajat yangilandi');
        } else {
          await ceoApi.updateIncome(editingId, {
            title: formData.title,
            description: formData.description || undefined,
            amount: parseFloat(formData.amount),
            category: formData.category,
            clientName: formData.clientName || undefined,
            incomeDate: formData.date || undefined,
          });
          toast.success('Daromad yangilandi');
        }
      } else {
        // Create new
        if (modalType === 'expense') {
          await ceoApi.createExpense({
            title: formData.title,
            description: formData.description || undefined,
            amount: parseFloat(formData.amount),
            category: formData.category,
            expenseDate: formData.date || undefined,
          });
          toast.success("Xarajat muvaffaqiyatli qo'shildi");
        } else {
          await ceoApi.createIncome({
            title: formData.title,
            description: formData.description || undefined,
            amount: parseFloat(formData.amount),
            category: formData.category,
            clientName: formData.clientName || undefined,
            incomeDate: formData.date || undefined,
          });
          toast.success("Daromad muvaffaqiyatli qo'shildi");
        }
      }
      setShowModal(false);
      setEditingId(null);
      resetForm();
      fetchData();
    } catch {
      toast.error('Saqlashda xatolik yuz berdi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      amount: '',
      category: 'other',
      date: '',
      clientName: '',
    });
  };

  const openModal = (type: 'expense' | 'income') => {
    setModalType(type);
    setEditingId(null);
    setFormData({
      title: '',
      description: '',
      amount: '',
      category: type === 'expense' ? 'salary' : 'service',
      date: '',
      clientName: '',
    });
    setShowModal(true);
  };

  const openEditModal = (type: 'expense' | 'income', item: Expense | Income) => {
    setModalType(type);
    setEditingId(item.id);
    if (type === 'expense') {
      const exp = item as Expense;
      setFormData({
        title: exp.title,
        description: exp.description || '',
        amount: String(exp.amount),
        category: exp.category,
        date: exp.expenseDate ? exp.expenseDate.slice(0, 10) : '',
        clientName: '',
      });
    } else {
      const inc = item as Income;
      setFormData({
        title: inc.title,
        description: inc.description || '',
        amount: String(inc.amount),
        category: inc.category,
        date: inc.incomeDate ? inc.incomeDate.slice(0, 10) : '',
        clientName: inc.clientName || '',
      });
    }
    setShowModal(true);
  };

  const handleDelete = async (type: 'expense' | 'income', id: string) => {
    if (!confirm(type === 'expense' ? "Xarajatni o'chirishni tasdiqlaysizmi?" : "Daromadni o'chirishni tasdiqlaysizmi?")) return;
    try {
      if (type === 'expense') {
        await ceoApi.deleteExpense(id);
        toast.success("Xarajat o'chirildi");
      } else {
        await ceoApi.deleteIncome(id);
        toast.success("Daromad o'chirildi");
      }
      fetchData();
    } catch {
      toast.error("O'chirishda xatolik");
    }
  };

  const formatCurrency = (val: number) => {
    if (!val) return '0';
    return val.toLocaleString();
  };

  const formatShortCurrency = (val: number) => {
    if (!val) return '0';
    if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
    if (val >= 1_000) return `${(val / 1_000).toFixed(0)}K`;
    return val.toLocaleString();
  };

  if (isLoading) return <FinancePageSkeleton />;

  const totalIncome = Number(incomeMeta.totalAmount || 0);
  const totalExpense = Number(expenseMeta.totalAmount || 0);
  const netProfit = totalIncome - totalExpense;
  const profitMargin =
    totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : '0';

  const currentMeta = activeTab === 'expenses' ? expenseMeta : incomeMeta;
  const totalPages = Math.ceil(currentMeta.total / limit);

  // Build chart data
  const trendData = (() => {
    const monthlyIncome = report?.monthly?.income || [];
    const monthlyExpense = report?.monthly?.expense || [];
    const months = new Set([
      ...monthlyIncome.map((m) => m.month),
      ...monthlyExpense.map((m) => m.month),
    ]);
    return Array.from(months)
      .sort()
      .map((month) => ({
        name: month,
        daromad: Number(
          monthlyIncome.find((m) => m.month === month)?.income || 0,
        ),
        xarajat: Number(
          monthlyExpense.find((m) => m.month === month)?.expense || 0,
        ),
      }));
  })();

  return (
    <div className="space-y-4 animate-fade-in">
      <Breadcrumb
        items={[{ label: 'Bosh sahifa', href: '/ceo' }, { label: 'Moliya' }]}
      />

      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--text-primary)] tracking-tight">
            Moliya
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Daromad, xarajat va foyda tahlili
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={exportToExcel}
            variant="outline"
            className="h-9 text-xs"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 mr-1.5" />
            Excel
          </Button>
          <button
            onClick={() => openModal('income')}
            className="inline-flex items-center gap-1.5 px-4 h-9 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
          >
            <Plus className="h-3.5 w-3.5" />
            Daromad
          </button>
          <button
            onClick={() => openModal('expense')}
            className="inline-flex items-center gap-1.5 px-4 h-9 text-xs font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-sm transition-all"
          >
            <Plus className="h-3.5 w-3.5" />
            Xarajat
          </button>
          <button
            onClick={fetchData}
            className="w-9 h-9 rounded-xl border border-[var(--border-primary)] flex items-center justify-center text-[var(--text-dim)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] transition-all"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className="rounded-xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-emerald-500" />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Daromad
            </span>
          </div>
          <p className="text-xl font-black text-emerald-500 tracking-tight">
            {formatShortCurrency(totalIncome)}
          </p>
          <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
            {incomeMeta.total} ta yozuv
          </p>
        </div>

        <div
          className="rounded-xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
              <TrendingDown className="h-4 w-4 text-red-500" />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Xarajat
            </span>
          </div>
          <p className="text-xl font-black text-red-500 tracking-tight">
            {formatShortCurrency(totalExpense)}
          </p>
          <p className="text-[10px] text-[var(--text-dim)] mt-0.5">
            {expenseMeta.total} ta yozuv
          </p>
        </div>

        <div
          className="rounded-xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center">
              <Wallet className="h-4 w-4 text-blue-500" />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Sof foyda
            </span>
          </div>
          <p
            className={`text-xl font-black tracking-tight ${netProfit >= 0 ? 'text-blue-500' : 'text-red-500'}`}
          >
            {netProfit >= 0 ? '+' : ''}
            {formatShortCurrency(netProfit)}
          </p>
          <p className="text-[10px] text-[var(--text-dim)] mt-0.5">so&apos;m</p>
        </div>

        <div
          className="rounded-xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-violet-500/10 flex items-center justify-center">
              <Receipt className="h-4 w-4 text-violet-500" />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Rentabellik
            </span>
          </div>
          <p className="text-xl font-black text-violet-500 tracking-tight">
            {profitMargin}%
          </p>
          <div className="mt-1.5 h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
            <div
              className="h-full bg-violet-500 rounded-full transition-all"
              style={{
                width: `${Math.min(100, Math.max(0, parseFloat(profitMargin)))}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Main Content: 3-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: Transactions (2 cols) */}
        <div className="lg:col-span-2 space-y-3">
          {/* Tabs + Search */}
          <div className="flex items-center justify-between gap-3">
            <div
              className="flex gap-1 p-1 rounded-xl border border-[var(--border-primary)]"
              style={{ background: 'var(--bg-card)' }}
            >
              <button
                onClick={() => setActiveTab('expenses')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'expenses'
                    ? 'bg-red-500/15 text-red-400'
                    : 'text-[var(--text-dim)] hover:text-[var(--text-primary)]'
                }`}
              >
                <TrendingDown className="h-3.5 w-3.5" /> Xarajatlar (
                {expenseMeta.total})
              </button>
              <button
                onClick={() => setActiveTab('incomes')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'incomes'
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'text-[var(--text-dim)] hover:text-[var(--text-primary)]'
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" /> Daromadlar (
                {incomeMeta.total})
              </button>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-dim)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Qidirish..."
                className="pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:ring-2 focus:ring-[var(--accent)]/20 outline-none w-48 transition-all"
              />
            </div>
          </div>

          {/* Table */}
          <div
            className="rounded-xl border border-[var(--border-primary)] overflow-hidden"
            style={{ background: 'var(--bg-card)' }}
          >
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-2 px-4 py-2.5 border-b border-[var(--border-primary)] bg-[var(--bg-surface)]/50">
              <span className="col-span-4 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                Sarlavha
              </span>
              <span className="col-span-2 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                Kategoriya
              </span>
              <span className="col-span-2 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                Sana
              </span>
              <span className="col-span-2 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider text-right">
                Summa
              </span>
              <span className="col-span-2 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider text-right">
                Amallar
              </span>
            </div>

            {/* Table Body */}
            {activeTab === 'expenses' ? (
              expenses.length === 0 ? (
                <div className="p-10 text-center">
                  <TrendingDown className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-2 opacity-30" />
                  <p className="text-sm text-[var(--text-muted)] mb-3">
                    Xarajatlar topilmadi
                  </p>
                  <Button
                    onClick={() => openModal('expense')}
                    className="text-xs"
                  >
                    <Plus className="h-3.5 w-3.5 mr-1.5" /> Birinchi xarajat
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-primary)]">
                  {expenses
                    .filter(
                      (e) =>
                        !searchQuery ||
                        e.title
                          .toLowerCase()
                          .includes(searchQuery.toLowerCase()) ||
                        (categoryLabels[e.category] || e.category)
                          .toLowerCase()
                          .includes(searchQuery.toLowerCase()),
                    )
                    .map((exp) => {
                      const CatIcon =
                        categoryIcons[exp.category] || MoreHorizontal;
                      return (
                        <div
                          key={exp.id}
                          className="grid grid-cols-12 gap-2 px-4 py-3 items-center hover:bg-[var(--bg-surface)]/30 transition-colors"
                        >
                          <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${categoryColors[exp.category] || 'text-gray-400 bg-gray-500/10'}`}
                            >
                              <CatIcon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                                {exp.title}
                              </p>
                              {exp.relatedUser && (
                                <p className="text-[10px] text-[var(--text-dim)] truncate">
                                  {exp.relatedUser.firstName}{' '}
                                  {exp.relatedUser.lastName}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="col-span-2">
                            <span className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)] font-medium">
                              {categoryLabels[exp.category] || exp.category}
                            </span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-xs text-[var(--text-muted)]">
                              {new Date(exp.expenseDate).toLocaleDateString(
                                'uz-UZ',
                              )}
                            </span>
                          </div>
                          <div className="col-span-2 text-right">
                            <span className="text-sm font-bold text-red-400">
                              -{formatCurrency(exp.amount)}
                            </span>
                          </div>
                          <div className="col-span-2 flex items-center justify-end gap-1">
                            <button onClick={() => openEditModal('expense', exp)} className="p-1.5 rounded-lg hover:bg-blue-500/10 text-[var(--text-dim)] hover:text-blue-400 transition-colors">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => handleDelete('expense', exp.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-dim)] hover:text-red-400 transition-colors">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )
            ) : incomes.length === 0 ? (
              <div className="p-10 text-center">
                <TrendingUp className="h-10 w-10 text-[var(--text-dim)] mx-auto mb-2 opacity-30" />
                <p className="text-sm text-[var(--text-muted)] mb-3">
                  Daromadlar topilmadi
                </p>
                <Button onClick={() => openModal('income')} className="text-xs">
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Birinchi daromad
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-primary)]">
                {incomes
                  .filter(
                    (i) =>
                      !searchQuery ||
                      i.title
                        .toLowerCase()
                        .includes(searchQuery.toLowerCase()) ||
                      (categoryLabels[i.category] || i.category)
                        .toLowerCase()
                        .includes(searchQuery.toLowerCase()),
                  )
                  .map((inc) => {
                    const CatIcon =
                      categoryIcons[inc.category] || MoreHorizontal;
                    return (
                      <div
                        key={inc.id}
                        className="grid grid-cols-12 gap-2 px-4 py-3 items-center hover:bg-[var(--bg-surface)]/30 transition-colors"
                      >
                        <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${categoryColors[inc.category] || 'text-gray-400 bg-gray-500/10'}`}
                          >
                            <CatIcon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">
                              {inc.title}
                            </p>
                            {inc.clientName && (
                              <p className="text-[10px] text-[var(--text-dim)] truncate">
                                {inc.clientName}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="col-span-2">
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)] font-medium">
                            {categoryLabels[inc.category] || inc.category}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-xs text-[var(--text-muted)]">
                            {new Date(inc.incomeDate).toLocaleDateString(
                              'uz-UZ',
                            )}
                          </span>
                        </div>
                        <div className="col-span-2 text-right">
                          <span className="text-sm font-bold text-emerald-400">
                            +{formatCurrency(inc.amount)}
                          </span>
                        </div>
                        <div className="col-span-2 flex items-center justify-end gap-1">
                          <button onClick={() => openEditModal('income', inc)} className="p-1.5 rounded-lg hover:bg-blue-500/10 text-[var(--text-dim)] hover:text-blue-400 transition-colors">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => handleDelete('income', inc.id)} className="p-1.5 rounded-lg hover:bg-red-500/10 text-[var(--text-dim)] hover:text-red-400 transition-colors">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="px-4 py-3 border-t border-[var(--border-primary)] flex items-center justify-between bg-[var(--bg-surface)]/30">
                <p className="text-[11px] text-[var(--text-muted)]">
                  {(currentMeta.page - 1) * limit + 1}–
                  {Math.min(currentMeta.page * limit, currentMeta.total)} /{' '}
                  {currentMeta.total}
                </p>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (activeTab === 'expenses')
                        setExpenseMeta((m) => ({
                          ...m,
                          page: Math.max(1, m.page - 1),
                        }));
                      else
                        setIncomeMeta((m) => ({
                          ...m,
                          page: Math.max(1, m.page - 1),
                        }));
                    }}
                    disabled={currentMeta.page === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-xs text-[var(--text-muted)] px-2">
                    {currentMeta.page} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (activeTab === 'expenses')
                        setExpenseMeta((m) => ({
                          ...m,
                          page: Math.min(totalPages, m.page + 1),
                        }));
                      else
                        setIncomeMeta((m) => ({
                          ...m,
                          page: Math.min(totalPages, m.page + 1),
                        }));
                    }}
                    disabled={currentMeta.page === totalPages}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Charts (1 col) */}
        <div className="space-y-3">
          {/* Monthly Trend Chart */}
          <div
            className="rounded-xl border border-[var(--border-primary)] p-4"
            style={{ background: 'var(--bg-card)' }}
          >
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="h-4 w-4 text-blue-400" />
              <h3 className="text-xs font-bold text-[var(--text-primary)]">
                Oylik trend
              </h3>
            </div>
            {trendData.length > 1 ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient
                      id="colorIncome"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#10b981"
                        stopOpacity={0.25}
                      />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient
                      id="colorExpense"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="#ef4444"
                        stopOpacity={0.25}
                      />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(78,124,255,0.06)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: '#5f7ea0' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#5f7ea0' }}
                    axisLine={false}
                    tickLine={false}
                    width={45}
                    tickFormatter={(v) =>
                      v >= 1e6
                        ? `${(v / 1e6).toFixed(0)}M`
                        : v >= 1e3
                          ? `${(v / 1e3).toFixed(0)}K`
                          : v
                    }
                  />
                  <Tooltip
                    contentStyle={tooltipStyleFlat}
                    formatter={(value: number) => [
                      `${value.toLocaleString()} so'm`,
                      '',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="daromad"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#colorIncome)"
                    name="Daromad"
                  />
                  <Area
                    type="monotone"
                    dataKey="xarajat"
                    stroke="#ef4444"
                    strokeWidth={2}
                    fill="url(#colorExpense)"
                    name="Xarajat"
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart
                  data={[
                    {
                      name: 'Jami',
                      daromad: totalIncome,
                      xarajat: totalExpense,
                    },
                  ]}
                  barCategoryGap="30%"
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="rgba(78,124,255,0.06)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#5f7ea0' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#5f7ea0' }}
                    axisLine={false}
                    tickLine={false}
                    width={45}
                    tickFormatter={(v) =>
                      v >= 1e6
                        ? `${(v / 1e6).toFixed(0)}M`
                        : v >= 1e3
                          ? `${(v / 1e3).toFixed(0)}K`
                          : v
                    }
                  />
                  <Tooltip
                    contentStyle={tooltipStyleFlat}
                    formatter={(value: number) => [
                      `${value.toLocaleString()} so'm`,
                      '',
                    ]}
                  />
                  <Bar
                    dataKey="daromad"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                    name="Daromad"
                  />
                  <Bar
                    dataKey="xarajat"
                    fill="#ef4444"
                    radius={[6, 6, 0, 0]}
                    name="Xarajat"
                  />
                  <Legend
                    wrapperStyle={{ fontSize: '10px', paddingTop: '8px' }}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Expense Breakdown Pie */}
          {report && report.byCategory.expense?.length > 0 && (
            <div
              className="rounded-xl border border-[var(--border-primary)] p-4"
              style={{ background: 'var(--bg-card)' }}
            >
              <div className="flex items-center gap-2 mb-3">
                <DollarSign className="h-4 w-4 text-red-400" />
                <h3 className="text-xs font-bold text-[var(--text-primary)]">
                  Xarajat taqsimoti
                </h3>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-[110px] h-[110px] flex-shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={report.byCategory.expense.map((c) => ({
                          name: categoryLabels[c.category] || c.category,
                          value: Number(c.total),
                        }))}
                        cx="50%"
                        cy="50%"
                        innerRadius={30}
                        outerRadius={50}
                        dataKey="value"
                        stroke="none"
                        paddingAngle={3}
                      >
                        {report.byCategory.expense.map((_, idx) => (
                          <Cell
                            key={idx}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyleFlat}
                        formatter={(value: number) => [
                          `${value.toLocaleString()} so'm`,
                          '',
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-1 min-w-0">
                  {report.byCategory.expense.map((c, idx) => (
                    <div
                      key={c.category}
                      className="flex items-center justify-between text-[11px]"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{
                            background: PIE_COLORS[idx % PIE_COLORS.length],
                          }}
                        />
                        <span className="text-[var(--text-secondary)] truncate">
                          {categoryLabels[c.category] || c.category}
                        </span>
                      </div>
                      <span className="font-bold text-[var(--text-primary)] ml-2">
                        {formatShortCurrency(Number(c.total))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Income Categories */}
          {report && report.byCategory.income?.length > 0 && (
            <div
              className="rounded-xl border border-[var(--border-primary)] p-4"
              style={{ background: 'var(--bg-card)' }}
            >
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="h-4 w-4 text-emerald-400" />
                <h3 className="text-xs font-bold text-[var(--text-primary)]">
                  Daromad kategoriyalari
                </h3>
              </div>
              <div className="space-y-2">
                {report.byCategory.income.map((cat) => {
                  const pct =
                    totalIncome > 0
                      ? (Number(cat.total) / totalIncome) * 100
                      : 0;
                  return (
                    <div
                      key={cat.category}
                      className="flex items-center justify-between"
                    >
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {categoryLabels[cat.category] || cat.category}
                      </span>
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-emerald-400 w-14 text-right">
                          {formatShortCurrency(Number(cat.total))}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Expense Categories */}
          {report && report.byCategory.expense?.length > 0 && (
            <div
              className="rounded-xl border border-[var(--border-primary)] p-4"
              style={{ background: 'var(--bg-card)' }}
            >
              <div className="flex items-center gap-2 mb-3">
                <TrendingDown className="h-4 w-4 text-red-400" />
                <h3 className="text-xs font-bold text-[var(--text-primary)]">
                  Xarajat kategoriyalari
                </h3>
              </div>
              <div className="space-y-2">
                {report.byCategory.expense.map((cat) => {
                  const pct =
                    totalExpense > 0
                      ? (Number(cat.total) / totalExpense) * 100
                      : 0;
                  return (
                    <div
                      key={cat.category}
                      className="flex items-center justify-between"
                    >
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {categoryLabels[cat.category] || cat.category}
                      </span>
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-red-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-red-400 w-14 text-right">
                          {formatShortCurrency(Number(cat.total))}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? (modalType === 'expense' ? 'Xarajatni tahrirlash' : 'Daromadni tahrirlash') : (modalType === 'expense' ? 'Yangi xarajat' : 'Yangi daromad')}
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-2">
              Turi
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setModalType('income')}
                className={`p-3 rounded-xl border-2 transition-all text-center ${
                  modalType === 'income'
                    ? 'border-emerald-500 bg-emerald-500/5'
                    : 'border-[var(--border-primary)] hover:border-emerald-500/50'
                }`}
              >
                <TrendingUp
                  className={`h-5 w-5 mx-auto mb-1.5 ${modalType === 'income' ? 'text-emerald-500' : 'text-[var(--text-muted)]'}`}
                />
                <span className="font-medium text-sm">Daromad</span>
              </button>
              <button
                onClick={() => setModalType('expense')}
                className={`p-3 rounded-xl border-2 transition-all text-center ${
                  modalType === 'expense'
                    ? 'border-red-500 bg-red-500/5'
                    : 'border-[var(--border-primary)] hover:border-red-500/50'
                }`}
              >
                <TrendingDown
                  className={`h-5 w-5 mx-auto mb-1.5 ${modalType === 'expense' ? 'text-red-500' : 'text-[var(--text-muted)]'}`}
                />
                <span className="font-medium text-sm">Xarajat</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Sarlavha *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              placeholder="Masalan: Xizmat haqi"
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition-all text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Summa (so&apos;m) *
            </label>
            <input
              type="number"
              value={formData.amount}
              onChange={(e) =>
                setFormData({ ...formData, amount: e.target.value })
              }
              placeholder="1000000"
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition-all text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Kategoriya
              </label>
              <select
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
                className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition-all text-sm"
              >
                {(modalType === 'expense'
                  ? expenseCategories
                  : incomeCategories
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {categoryLabels[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Sana
              </label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) =>
                  setFormData({ ...formData, date: e.target.value })
                }
                className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition-all text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
              Tavsif
            </label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
              placeholder="Qo'shimcha ma'lumot..."
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition-all text-sm"
            />
          </div>

          {modalType === 'income' && (
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Mijoz nomi
              </label>
              <input
                type="text"
                value={formData.clientName}
                onChange={(e) =>
                  setFormData({ ...formData, clientName: e.target.value })
                }
                placeholder="Mijoz ismi"
                className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition-all text-sm"
              />
            </div>
          )}

          <div className="flex gap-3 pt-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setShowModal(false)}
            >
              Bekor qilish
            </Button>
            <Button
              className="flex-1"
              onClick={handleSubmit}
              disabled={isSubmitting || !formData.title || !formData.amount}
            >
              {isSubmitting ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
