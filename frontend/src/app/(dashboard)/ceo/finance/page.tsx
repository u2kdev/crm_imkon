'use client';
import { formatLocalDate } from '@/lib/date';

import { useEffect, useState, useCallback } from 'react';
import { ceoApi } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/ConfirmProvider';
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
import { CHART_RAMP, ACCENT, ECON_POSITIVE, ECON_NEGATIVE, STEEL, MUTED } from '@/components/dashboard/palette';
import { PageHeader } from '@/components/dashboard/PageHeader';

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
    income: Array<{ month: string; currency?: string; income: string | number }>;
    expense: Array<{ month: string; currency?: string; expense: string | number }>;
  };
  byCategory: {
    income: Array<{ category: string; currency?: string; total: string | number }>;
    expense: Array<{ category: string; currency?: string; total: string | number }>;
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

const PIE_COLORS = CHART_RAMP;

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
  salary: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
  rent: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
  marketing: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
  equipment: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
  utilities: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
  service: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
  lead: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
  bonus: 'text-[var(--accent-primary)] bg-[var(--accent-muted)]',
  other: 'text-[var(--text-secondary)] bg-[var(--bg-surface)]',
};

const CATEGORY_FALLBACK = 'text-[var(--text-secondary)] bg-[var(--bg-surface)]';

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
  const confirm = useConfirm();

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
    a.download = `${activeTab === 'expenses' ? 'xarajatlar' : 'daromadlar'}-${formatLocalDate(new Date())}.csv`;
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
    const ok = await confirm({
      title: "O'chirishni tasdiqlash",
      message:
        type === 'expense'
          ? "Xarajatni o'chirishni tasdiqlaysizmi?"
          : "Daromadni o'chirishni tasdiqlaysizmi?",
      confirmText: "O'chirish",
    });
    if (!ok) return;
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
    // BUG-13: don't mix currencies — show primary currency (UZS)
    const monthlyIncome = (report?.monthly?.income || []).filter(
      (m) => !m.currency || m.currency === 'UZS',
    );
    const monthlyExpense = (report?.monthly?.expense || []).filter(
      (m) => !m.currency || m.currency === 'UZS',
    );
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
      <PageHeader
        title="Moliya"
        subtitle="Daromad, xarajat va foyda tahlili"
        icon={Wallet}
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--econ-positive)] px-3.5 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" />
              Daromad
            </button>
            <button
              onClick={() => openModal('expense')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--econ-negative-line)] bg-[var(--econ-negative-soft)] px-3.5 text-xs font-semibold text-[var(--econ-negative)] transition-colors hover:bg-[var(--econ-negative-soft)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Xarajat
            </button>
            <button
              onClick={fetchData}
              aria-label="Ma'lumotlarni yangilash"
              title="Yangilash"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-primary)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        }
      />

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className="rounded-xl border border-[var(--border-primary)] p-4"
          style={{ background: 'var(--bg-card)' }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-[var(--econ-positive-soft)] flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-[var(--econ-positive)]" />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Daromad
            </span>
          </div>
          <p className="text-xl font-black text-[var(--econ-positive)] tracking-tight">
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
            <div className="w-8 h-8 rounded-lg bg-[var(--econ-negative-soft)] flex items-center justify-center">
              <TrendingDown className="h-4 w-4 text-[var(--econ-negative)]" />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Xarajat
            </span>
          </div>
          <p className="text-xl font-black text-[var(--econ-negative)] tracking-tight">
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
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center">
              <Wallet className="h-4 w-4 text-[var(--accent-primary)]" />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Sof foyda
            </span>
          </div>
          <p
            className={`text-xl font-black tracking-tight ${netProfit >= 0 ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'}`}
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
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-muted)] flex items-center justify-center">
              <Receipt className="h-4 w-4 text-[var(--accent-primary)]" />
            </div>
            <span className="text-[11px] text-[var(--text-muted)] font-medium">
              Rentabellik
            </span>
          </div>
          <p className="text-xl font-black text-[var(--accent-primary)] tracking-tight">
            {profitMargin}%
          </p>
          <div className="mt-1.5 h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
            <div
              className="h-full bg-[var(--accent-primary)] rounded-full transition-[width]"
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="flex gap-1 p-1 rounded-xl border border-[var(--border-primary)]"
              style={{ background: 'var(--bg-card)' }}
            >
              <button
                onClick={() => setActiveTab('expenses')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === 'expenses'
                    ? 'bg-[var(--econ-negative-soft)] text-[var(--econ-negative)]'
                    : 'text-[var(--text-dim)] hover:text-[var(--text-primary)]'
                }`}
              >
                <TrendingDown className="h-3.5 w-3.5" /> Xarajatlar (
                {expenseMeta.total})
              </button>
              <button
                onClick={() => setActiveTab('incomes')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                  activeTab === 'incomes'
                    ? 'bg-[var(--econ-positive-soft)] text-[var(--econ-positive)]'
                    : 'text-[var(--text-dim)] hover:text-[var(--text-primary)]'
                }`}
              >
                <TrendingUp className="h-3.5 w-3.5" /> Daromadlar (
                {incomeMeta.total})
              </button>
            </div>
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-dim)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Qidirish..."
                className="pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-dim)] focus:ring-2 focus:ring-[var(--accent)]/20 outline-none w-full sm:w-48 transition"
              />
            </div>
          </div>

          {/* Table (desktop) */}
          <div
            className="hidden md:block rounded-xl border border-[var(--border-primary)] overflow-x-auto"
            style={{ background: 'var(--bg-card)' }}
          >
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-2 px-4 py-2.5 min-w-[640px] border-b border-[var(--border-primary)] bg-[var(--bg-surface)]/50">
              <span className="col-span-4 truncate text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wide">
                Sarlavha
              </span>
              <span className="col-span-2 truncate text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wide">
                Kategoriya
              </span>
              <span className="col-span-2 text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                Sana
              </span>
              <span className="col-span-2 truncate text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wide text-right">
                Summa
              </span>
              <span className="col-span-2 truncate text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wide text-right">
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
                          className="grid grid-cols-12 gap-2 px-4 py-3 items-center hover:bg-[var(--bg-surface)]/30 transition-colors min-w-[640px]"
                        >
                          <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${categoryColors[exp.category] || CATEGORY_FALLBACK}`}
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
                            <span className="text-sm font-bold text-[var(--econ-negative)]">
                              -{formatCurrency(exp.amount)}
                            </span>
                          </div>
                          <div className="col-span-2 flex items-center justify-end gap-1">
                            <button onClick={() => openEditModal('expense', exp)} className="p-1.5 rounded-lg hover:bg-[var(--accent-muted)] text-[var(--text-dim)] hover:text-[var(--accent-primary)] transition-colors">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => handleDelete('expense', exp.id)} className="p-1.5 rounded-lg hover:bg-[var(--econ-negative)]/10 text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors">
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
                        className="grid grid-cols-12 gap-2 px-4 py-3 items-center hover:bg-[var(--bg-surface)]/30 transition-colors min-w-[640px]"
                      >
                        <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${categoryColors[inc.category] || CATEGORY_FALLBACK}`}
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
                          <span className="text-sm font-bold text-[var(--econ-positive)]">
                            +{formatCurrency(inc.amount)}
                          </span>
                        </div>
                        <div className="col-span-2 flex items-center justify-end gap-1">
                          <button onClick={() => openEditModal('income', inc)} className="p-1.5 rounded-lg hover:bg-[var(--accent-muted)] text-[var(--text-dim)] hover:text-[var(--accent-primary)] transition-colors">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => handleDelete('income', inc.id)} className="p-1.5 rounded-lg hover:bg-[var(--econ-negative)]/10 text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors">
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
              <div className="px-4 py-3 border-t border-[var(--border-primary)] flex items-center justify-between bg-[var(--bg-surface)]/30 min-w-[640px]">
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

          {/* Transactions (mobile cards) */}
          <div className="md:hidden space-y-2">
            {activeTab === 'expenses' ? (
              expenses.length === 0 ? (
                <div className="rounded-xl border border-[var(--border-primary)] p-8 text-center" style={{ background: 'var(--bg-card)' }}>
                  <TrendingDown className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-2 opacity-30" />
                  <p className="text-sm text-[var(--text-muted)] mb-3">Xarajatlar topilmadi</p>
                  <Button onClick={() => openModal('expense')} className="text-xs">
                    <Plus className="h-3.5 w-3.5 mr-1.5" /> Birinchi xarajat
                  </Button>
                </div>
              ) : (
                expenses
                  .filter(
                    (e) =>
                      !searchQuery ||
                      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      (categoryLabels[e.category] || e.category)
                        .toLowerCase()
                        .includes(searchQuery.toLowerCase()),
                  )
                  .map((exp) => {
                    const CatIcon = categoryIcons[exp.category] || MoreHorizontal;
                    return (
                      <div
                        key={exp.id}
                        className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3.5"
                      >
                        <div className="flex items-start gap-3">
                          <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${categoryColors[exp.category] || CATEGORY_FALLBACK}`}>
                            <CatIcon className="h-4 w-4" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[var(--text-primary)] truncate">{exp.title}</p>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                              <span className="text-[10.5px] px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                                {categoryLabels[exp.category] || exp.category}
                              </span>
                              <span className="text-[10.5px] text-[var(--text-dim)]">
                                {new Date(exp.expenseDate).toLocaleDateString('uz-UZ')}
                              </span>
                              {exp.relatedUser && (
                                <span className="text-[10.5px] text-[var(--text-dim)] truncate">
                                  {exp.relatedUser.firstName} {exp.relatedUser.lastName}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                            <span className="text-sm font-bold text-[var(--econ-negative)] tabular-nums">
                              -{formatCurrency(exp.amount)}
                            </span>
                            <div className="flex gap-0.5">
                              <button onClick={() => openEditModal('expense', exp)} className="p-1.5 rounded-lg hover:bg-[var(--accent-muted)] text-[var(--text-dim)] hover:text-[var(--accent-primary)] transition-colors" aria-label="Tahrirlash">
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button onClick={() => handleDelete('expense', exp.id)} className="p-1.5 rounded-lg hover:bg-[var(--econ-negative)]/10 text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors" aria-label="O'chirish">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
              )
            ) : incomes.length === 0 ? (
              <div className="rounded-xl border border-[var(--border-primary)] p-8 text-center" style={{ background: 'var(--bg-card)' }}>
                <TrendingUp className="h-8 w-8 text-[var(--text-dim)] mx-auto mb-2 opacity-30" />
                <p className="text-sm text-[var(--text-muted)] mb-3">Daromadlar topilmadi</p>
                <Button onClick={() => openModal('income')} className="text-xs">
                  <Plus className="h-3.5 w-3.5 mr-1.5" /> Birinchi daromad
                </Button>
              </div>
            ) : (
              incomes
                .filter(
                  (i) =>
                    !searchQuery ||
                    i.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    (categoryLabels[i.category] || i.category)
                      .toLowerCase()
                      .includes(searchQuery.toLowerCase()),
                )
                .map((inc) => {
                  const CatIcon = categoryIcons[inc.category] || MoreHorizontal;
                  return (
                    <div
                      key={inc.id}
                      className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3.5"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${categoryColors[inc.category] || CATEGORY_FALLBACK}`}>
                          <CatIcon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{inc.title}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="text-[10.5px] px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] text-[var(--text-secondary)]">
                              {categoryLabels[inc.category] || inc.category}
                            </span>
                            <span className="text-[10.5px] text-[var(--text-dim)]">
                              {new Date(inc.incomeDate).toLocaleDateString('uz-UZ')}
                            </span>
                            {inc.clientName && (
                              <span className="text-[10.5px] text-[var(--text-dim)] truncate">
                                {inc.clientName}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                          <span className="text-sm font-bold text-[var(--econ-positive)] tabular-nums">
                            +{formatCurrency(inc.amount)}
                          </span>
                          <div className="flex gap-0.5">
                            <button onClick={() => openEditModal('income', inc)} className="p-1.5 rounded-lg hover:bg-[var(--accent-muted)] text-[var(--text-dim)] hover:text-[var(--accent-primary)] transition-colors" aria-label="Tahrirlash">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button onClick={() => handleDelete('income', inc.id)} className="p-1.5 rounded-lg hover:bg-[var(--econ-negative)]/10 text-[var(--text-dim)] hover:text-[var(--econ-negative)] transition-colors" aria-label="O'chirish">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
            )}

            {/* Mobile pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-1 pt-1">
                <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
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
                        setExpenseMeta((m) => ({ ...m, page: Math.max(1, m.page - 1) }));
                      else
                        setIncomeMeta((m) => ({ ...m, page: Math.max(1, m.page - 1) }));
                    }}
                    disabled={currentMeta.page === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-xs text-[var(--text-muted)] px-2 tabular-nums">
                    {currentMeta.page} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (activeTab === 'expenses')
                        setExpenseMeta((m) => ({ ...m, page: Math.min(totalPages, m.page + 1) }));
                      else
                        setIncomeMeta((m) => ({ ...m, page: Math.min(totalPages, m.page + 1) }));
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
              <BarChart3 className="h-4 w-4 text-[var(--accent-primary)]" />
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
                        stopColor={ECON_POSITIVE}
                        stopOpacity={0.2}
                      />
                      <stop offset="95%" stopColor={ECON_POSITIVE} stopOpacity={0} />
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
                        stopColor={ECON_NEGATIVE}
                        stopOpacity={0.2}
                      />
                      <stop offset="95%" stopColor={ECON_NEGATIVE} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border-secondary)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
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
                    stroke={ECON_POSITIVE}
                    strokeWidth={1.9}
                    fill="url(#colorIncome)"
                    name="Daromad"
                  />
                  <Area
                    type="monotone"
                    dataKey="xarajat"
                    stroke={ECON_NEGATIVE}
                    strokeWidth={1.9}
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
                    stroke="var(--border-secondary)"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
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
                    fill={ECON_POSITIVE}
                    radius={[3, 3, 0, 0]}
                    name="Daromad"
                  />
                  <Bar
                    dataKey="xarajat"
                    fill={ECON_NEGATIVE}
                    radius={[3, 3, 0, 0]}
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
                <DollarSign className="h-4 w-4 text-[var(--econ-negative)]" />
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
                <TrendingUp className="h-4 w-4 text-[var(--econ-positive)]" />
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
                            className="h-full bg-[var(--econ-positive)] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-[var(--econ-positive)] w-14 text-right">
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
                <TrendingDown className="h-4 w-4 text-[var(--econ-negative)]" />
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
                            className="h-full bg-[var(--econ-negative)] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-[var(--econ-negative)] w-14 text-right">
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
                className={`p-3 rounded-xl border-2 transition text-center ${
                  modalType === 'income'
                    ? 'border-[var(--econ-positive-line)] bg-[var(--econ-positive-soft)]'
                    : 'border-[var(--border-primary)] hover:border-[var(--econ-positive-line)]'
                }`}
              >
                <TrendingUp
                  className={`h-5 w-5 mx-auto mb-1.5 ${modalType === 'income' ? 'text-[var(--econ-positive)]' : 'text-[var(--text-muted)]'}`}
                />
                <span className="font-medium text-sm">Daromad</span>
              </button>
              <button
                onClick={() => setModalType('expense')}
                className={`p-3 rounded-xl border-2 transition text-center ${
                  modalType === 'expense'
                    ? 'border-[var(--econ-negative-line)] bg-[var(--econ-negative-soft)]'
                    : 'border-[var(--border-primary)] hover:border-[var(--econ-negative-line)]'
                }`}
              >
                <TrendingDown
                  className={`h-5 w-5 mx-auto mb-1.5 ${modalType === 'expense' ? 'text-[var(--econ-negative)]' : 'text-[var(--text-muted)]'}`}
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
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition text-sm"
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
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition text-sm"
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
                className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition text-sm"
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
                className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition text-sm"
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
              className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition text-sm"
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
                className="w-full px-4 py-2.5 bg-[var(--bg-surface)] border border-[var(--border-primary)] rounded-xl focus:ring-2 focus:ring-[var(--accent)]/20 focus:border-[var(--accent)] outline-none transition text-sm"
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
