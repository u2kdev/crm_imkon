'use client';

import { useEffect, useState, useCallback } from 'react';
import { DashboardLayout } from '@/components/layout';
import { Card, Button, Badge, LoadingSpinner } from '@/components/ui';
import { formatDate, formatCurrency } from '@/lib/utils';
import { useAuthStore } from '@/store';
import { useRequireAuth } from '@/lib/useRequireAuth';
import { ceoApi, ropApi } from '@/lib/api';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Download,
  Calendar,
  RefreshCw,
  Users,
  FileText,
  DollarSign,
  Activity,
  CheckCircle,
  XCircle,
  Clock,
  Shield,
} from 'lucide-react';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart as RechartsPie,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
} from 'recharts';

interface ReportStats {
  totalLeads: number;
  newLeads: number;
  inProgress: number;
  completed: number;
  rejected?: number;
  employees?: number;
  totalIncome?: number;
  totalExpense?: number;
}

interface Analytics {
  leadsByStatus: Array<{ status: string; count: number }>;
  leadsBySource: Array<{ source: string; count: number }>;
  leadsByCountry: Array<{ country: string; count: number }>;
  monthlyTrend?: Array<{ month: string; leads: number; completed: number }>;
}

const statusLabels: Record<string, string> = {
  new: 'Yangi',
  assigned_to_operator: 'Operatorga tayinlangan',
  no_answer: 'Javob bermadi',
  reprocess: 'Qayta ishlash',
  blocked: 'Bloklangan',
  success_by_operator: 'Operator tasdiqladi',
  assigned_to_admin: 'Adminga tayinlangan',
  in_progress: 'Jarayonda',
  waiting_documents: 'Hujjat kutilmoqda',
  reject_by_admin: 'Admin rad etdi',
  successfully: 'Muvaffaqiyatli',
};

const statusColors: Record<string, string> = {
  new: '#2563EB',
  assigned_to_operator: '#8B5CF6',
  no_answer: '#F59E0B',
  reprocess: '#F97316',
  blocked: '#DC2626',
  success_by_operator: '#14B8A6',
  assigned_to_admin: '#6366F1',
  in_progress: '#A855F7',
  waiting_documents: '#D97706',
  reject_by_admin: '#EF4444',
  successfully: '#22C55E',
};

const COLORS = [
  '#2563EB',
  '#16A34A',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#0891B2',
  '#EF4444',
  '#10B981',
];

export default function ReportsPage() {
  const { isLoading: authLoading, isAuthenticated } = useRequireAuth();
  const { user } = useAuthStore();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<ReportStats | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [period, setPeriod] = useState('month');

  const canViewReports =
    user?.role === 'ceo' || user?.role === 'rop' || user?.role === 'admin';

  const fetchReports = useCallback(async () => {
    if (!user?.role || !canViewReports) return;

    setIsLoading(true);
    setError(null);

    try {
      let dashboardResponse;
      let analyticsResponse;

      switch (user.role) {
        case 'ceo':
          dashboardResponse = await ceoApi.getDashboard();
          try {
            analyticsResponse = await ceoApi.getLeadAnalytics({ period });
          } catch (e) {
            // analytics endpoint not available
          }
          break;
        case 'rop':
          dashboardResponse = await ropApi.getDashboard();
          try {
            analyticsResponse = await ropApi.getReports({ period });
          } catch (e) {
            // reports endpoint not available
          }
          break;
        case 'admin':
          dashboardResponse = await ceoApi.getDashboard();
          try {
            analyticsResponse = await ceoApi.getLeadAnalytics({ period });
          } catch (e) {
            // analytics endpoint not available
          }
          break;
        default:
          throw new Error("Bu sahifaga kirish huquqingiz yo'q");
      }

      setStats(dashboardResponse.data?.stats || dashboardResponse.data);

      if (analyticsResponse?.data) {
        setAnalytics(analyticsResponse.data);
      }
    } catch (err: any) {
      console.error('Hisobotlarni yuklashda xatolik:', err);
      setError(
        err.response?.data?.message || "Ma'lumotlarni yuklashda xatolik",
      );
    } finally {
      setIsLoading(false);
    }
  }, [user?.role, period, canViewReports]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // Prepare chart data
  const pieData =
    analytics?.leadsByStatus?.map((item, index) => ({
      name: statusLabels[item.status] || item.status,
      value: item.count,
      color: statusColors[item.status] || COLORS[index % COLORS.length],
    })) || [];

  const sourceData =
    analytics?.leadsBySource?.map((item, index) => ({
      name: item.source || "Noma'lum",
      value: item.count,
      color: COLORS[index % COLORS.length],
    })) || [];

  const countryData =
    analytics?.leadsByCountry?.slice(0, 5).map((item) => ({
      name: item.country,
      count: item.count,
    })) || [];

  if (!canViewReports) {
    return (
      <DashboardLayout>
        <Card className="p-8 text-center">
          <Shield className="h-16 w-16 text-text-muted mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-text-primary mb-2">
            Ruxsat yo'q
          </h2>
          <p className="text-text-muted">
            Bu sahifani ko'rish uchun CEO, ROP yoki Admin huquqi kerak.
          </p>
        </Card>
      </DashboardLayout>
    );
  }

  if (isLoading) {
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
            <h1 className="text-2xl font-bold text-text-primary">Hisobotlar</h1>
            <p className="text-text-muted mt-1">
              Tizim statistikasi va tahlillari
            </p>
          </div>
          <div className="flex gap-3">
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="px-4 py-2 border border-border rounded-lg bg-background text-text-primary focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
            >
              <option value="week">Bu hafta</option>
              <option value="month">Bu oy</option>
              <option value="quarter">Bu chorak</option>
              <option value="year">Bu yil</option>
            </select>
            <Button variant="outline" onClick={fetchReports}>
              <RefreshCw
                className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`}
              />
              Yangilash
            </Button>
          </div>
        </div>

        {error && (
          <Card className="p-4 bg-warning/10 border-warning">
            <p className="text-warning text-sm">{error}</p>
          </Card>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-muted">Jami lidlar</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats?.totalLeads?.toLocaleString() || 0}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-brand/10 flex items-center justify-center">
                <FileText className="h-6 w-6 text-brand" />
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-muted">Yangi lidlar</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats?.newLeads?.toLocaleString() || 0}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-info/10 flex items-center justify-center">
                <Activity className="h-6 w-6 text-info" />
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-muted">Jarayonda</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats?.inProgress?.toLocaleString() || 0}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-warning/10 flex items-center justify-center">
                <Clock className="h-6 w-6 text-warning" />
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-muted">Yakunlangan</p>
                <p className="text-2xl font-bold text-text-primary">
                  {stats?.completed?.toLocaleString() || 0}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-success" />
              </div>
            </div>
          </Card>
        </div>
        {user?.role === 'ceo' && stats?.totalIncome !== undefined && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-text-muted">Xodimlar</p>
                  <p className="text-2xl font-bold text-text-primary">
                    {stats?.employees?.toLocaleString() || 0}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center">
                  <Users className="h-6 w-6 text-purple-500" />
                </div>
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-text-muted">Jami daromad</p>
                  <p className="text-2xl font-bold text-text-primary">
                    {formatCurrency(stats?.totalIncome || 0)}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-success/10 flex items-center justify-center">
                  <TrendingUp className="h-6 w-6 text-success" />
                </div>
              </div>
            </Card>
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-text-muted">Jami xarajat</p>
                  <p className="text-2xl font-bold text-text-primary">
                    {formatCurrency(stats?.totalExpense || 0)}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-error/10 flex items-center justify-center">
                  <TrendingDown className="h-6 w-6 text-error" />
                </div>
              </div>
            </Card>
          </div>
        )}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-text-primary">
                Lidlar holati bo'yicha
              </h3>
              <p className="text-sm text-text-muted">Status taqsimoti</p>
            </div>
            {pieData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={250}>
                  <RechartsPie>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      dataKey="value"
                      paddingAngle={3}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </RechartsPie>
                </ResponsiveContainer>
                <div className="grid grid-cols-2 gap-2 mt-4">
                  {pieData.slice(0, 6).map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-sm p-2 bg-[var(--bg-surface)] rounded-lg"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-text-muted truncate">
                          {item.name}
                        </span>
                      </div>
                      <span className="font-medium text-text-primary ml-2">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex items-center justify-center h-64 text-text-muted">
                Ma'lumot yo'q
              </div>
            )}
          </Card>
          <Card className="p-6">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-text-primary">
                Manbalar bo'yicha
              </h3>
              <p className="text-sm text-text-muted">Lidlar qayerdan kelgan</p>
            </div>
            {sourceData.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={sourceData} layout="vertical">
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="var(--border)"
                    />
                    <XAxis
                      type="number"
                      stroke="var(--text-muted)"
                      fontSize={12}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      stroke="var(--text-muted)"
                      fontSize={12}
                      width={100}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--card)',
                        border: '1px solid var(--border)',
                        borderRadius: '8px',
                      }}
                    />
                    <Bar dataKey="value" fill="#2563EB" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </>
            ) : (
              <div className="flex items-center justify-center h-64 text-text-muted">
                Ma'lumot yo'q
              </div>
            )}
          </Card>
        </div>
        {countryData.length > 0 && (
          <Card className="p-6">
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-text-primary">
                Mamlakatlar bo'yicha lidlar
              </h3>
              <p className="text-sm text-text-muted">Top 5 mamlakat</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {countryData.map((item, index) => (
                <div
                  key={item.name}
                  className="p-4 bg-[var(--bg-surface)] rounded-xl text-center"
                >
                  <p className="text-2xl font-bold text-text-primary mb-1">
                    {item.count}
                  </p>
                  <p className="text-sm text-text-muted">{item.name}</p>
                  <Badge
                    variant={index === 0 ? 'success' : 'default'}
                    className="mt-2"
                  >
                    #{index + 1}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        )}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">
            Qisqacha xulosa
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-brand/10 flex items-center justify-center">
                  <BarChart3 className="h-4 w-4 text-brand" />
                </div>
                <span className="text-sm text-text-muted">Konversiya</span>
              </div>
              <p className="text-xl font-bold text-text-primary">
                {stats?.totalLeads && stats?.completed
                  ? ((stats.completed / stats.totalLeads) * 100).toFixed(1)
                  : 0}
                %
              </p>
            </div>
            <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center">
                  <CheckCircle className="h-4 w-4 text-success" />
                </div>
                <span className="text-sm text-text-muted">Muvaffaqiyat</span>
              </div>
              <p className="text-xl font-bold text-text-primary">
                {stats?.completed || 0} ta
              </p>
            </div>
            <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-warning/10 flex items-center justify-center">
                  <Clock className="h-4 w-4 text-warning" />
                </div>
                <span className="text-sm text-text-muted">Jarayonda</span>
              </div>
              <p className="text-xl font-bold text-text-primary">
                {stats?.inProgress || 0} ta
              </p>
            </div>
            <div className="p-4 bg-[var(--bg-surface)] rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-lg bg-info/10 flex items-center justify-center">
                  <Activity className="h-4 w-4 text-info" />
                </div>
                <span className="text-sm text-text-muted">Yangi</span>
              </div>
              <p className="text-xl font-bold text-text-primary">
                {stats?.newLeads || 0} ta
              </p>
            </div>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
