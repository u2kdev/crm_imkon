'use client';

import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Eye,
  FileText,
  MessageSquare,
  Plane,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  Wallet,
  XCircle,
  Zap,
  DollarSign,
  ClipboardList,
  User,
  Calendar,
} from 'lucide-react';
import { userApi } from '@/lib/api';
import { Skeleton } from '@/components/ui/Skeleton';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { KpiTile } from '@/components/dashboard/KpiTile';
import { ChartCard, EmptyState } from '@/components/dashboard/ChartCard';
import { ProgressRing } from '@/components/dashboard/ProgressRing';
import { formatMoney, percentOf, timeAgo } from '@/components/dashboard/format';
import { cn } from '@/lib/utils';
import { CHART_RAMP, ACCENT, ECON_POSITIVE, ECON_NEGATIVE } from '@/components/dashboard/palette';
import { useAuthStore } from '@/store';
import { useIsMobile } from '@/hooks/useIsMobile';
import {
  MobileKpiTile,
  MobileQuickActions,
  MobileChartPreview,
  MobileRecentList,
  MobileWelcomeStrip,
} from '@/components/mobile';
import { Target } from 'lucide-react';

interface DashboardData {
  profile: {
    fullName: string;
    email: string;
    phone: string;
  };
  visa: {
    status: string;
    updatedAt: string | null;
    targetCountry: string;
    targetJob: string;
  };
  documents: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    templates: number;
  };
  unreadMessages: number;
  payments: {
    totalPaid: number;
    totalDue: number;
    nextPayment: { amount: number; date: string } | null;
  };
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    dueDate: string;
  }>;
}

interface StatusData {
  status: string;
  label: string;
  color: string;
  icon: React.ReactNode;
}

const VISA_STATUS_MAP: Record<string, StatusData> = {
  pending: { status: 'pending', label: 'Kutilmoqda', color: '#FF9500', icon: <Clock className="h-4 w-4" /> },
  in_progress: { status: 'in_progress', label: 'Jarayonda', color: '#007AFF', icon: <Zap className="h-4 w-4" /> },
  documents_review: { status: 'documents_review', label: 'Hujjatlar ko\'rib chiqilmoqda', color: '#007AFF', icon: <FileText className="h-4 w-4" /> },
  interview_scheduled: { status: 'interview_scheduled', label: 'Interview belgilandi', color: '#5856D6', icon: <Calendar className="h-4 w-4" /> },
  approved: { status: 'approved', label: 'Tasdiqlandi', color: '#34C759', icon: <CheckCircle2 className="h-4 w-4" /> },
  visa_issued: { status: 'visa_issued', label: 'Viza berildi', color: '#34C759', icon: <ShieldCheck className="h-4 w-4" /> },
  departed: { status: 'departed', label: 'Ketgan', color: '#34C759', icon: <Plane className="h-4 w-4" /> },
  rejected: { status: 'rejected', label: 'Rad etilgan', color: '#FF3B30', icon: <XCircle className="h-4 w-4" /> },
  problematic: { status: 'problematic', label: 'Muammoli', color: '#FF9500', icon: <AlertCircle className="h-4 w-4" /> },
};

function UserSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[120px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[128px] rounded-2xl" />)}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-[320px] rounded-2xl" />
        <Skeleton className="h-[320px] rounded-2xl" />
      </div>
    </div>
  );
}

export default function UserDashboardPage() {
  const { user } = useAuthStore();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const isMobile = useIsMobile();

  const fetchDashboard = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      // Ensure token is available before making the request
      let token = typeof window !== 'undefined' ? (localStorage.getItem('access_token') || sessionStorage.getItem('access_token')) : null;
      let retries = 0;
      while (!token && retries < 10) {
        await new Promise(r => setTimeout(r, 100));
        token = localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
        retries++;
      }
      // Use axios directly with explicit token to bypass any interceptor issues
      const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
      const res = await axios.get(`${API_URL}/user-panel/dashboard`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      setData(res.data);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('User dashboard yuklashda xatolik:', err);
      // If 401, redirect to login
      if (err?.response?.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        sessionStorage.removeItem('access_token');
        sessionStorage.removeItem('refresh_token');
        window.location.href = '/user-login';
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    const interval = setInterval(() => fetchDashboard(true), 60000);
    return () => clearInterval(interval);
  }, [fetchDashboard]);

  const userName = user?.fullName?.split(' ')[0] || '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech';
  const todayFormatted = new Date().toLocaleDateString('uz-UZ', { day: 'numeric', month: 'long' });

  if (loading) return <UserSkeleton />;

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20">
        <AlertCircle className="h-10 w-10 text-[var(--text-secondary)]" />
        <p className="text-sm text-[var(--text-muted)]">Ma'lumotlar yuklanmadi</p>
        <button type="button" onClick={() => fetchDashboard()} className="btn btn-primary text-sm">
          Qayta urinish
        </button>
      </div>
    );
  }

  const { profile, visa, documents, unreadMessages, payments, tasks } = data;
  const visaStatus = VISA_STATUS_MAP[visa?.status || 'pending'] || VISA_STATUS_MAP.pending;

  // ============================================================
  // MOBILE RENDER
  // ============================================================
  if (isMobile === true) {
    const quickActions = [
      { label: 'Progress', href: '/user/progress', icon: BarChart3, tone: 'accent' as const },
      { label: 'Hujjatlar', href: '/user/documents', icon: FileText, tone: 'neutral' as const },
      { label: 'To\'lovlar', href: '/user/payments', icon: CreditCard, tone: 'neutral' as const },
      { label: 'Xabarlar', href: '/user/messages', icon: MessageSquare, tone: 'neutral' as const },
    ];

    const kpiTiles = [
      { label: 'Visa holati', value: visaStatus.label, icon: ShieldCheck, tone: visaStatus.color === '#34C759' ? 'positive' : visaStatus.color === '#FF3B30' ? 'negative' : 'neutral', hint: visa.targetCountry },
      { label: 'Hujjatlar', value: `${documents.approved}/${documents.total}`, icon: FileText, tone: 'neutral' as const, hint: `Tasdiqlangan: ${documents.approved}` },
      { label: 'To\'lovlar', value: formatMoney(payments.totalPaid), icon: CreditCard, tone: 'positive' as const, hint: `Qoldiq: ${formatMoney(payments.totalDue)}` },
      { label: 'Xabarlar', value: unreadMessages, icon: MessageSquare, tone: unreadMessages > 0 ? 'accent' : 'neutral', hint: 'Yangi' },
      { label: 'Vazifalar', value: tasks.length, icon: ClipboardList, tone: 'neutral' as const, hint: 'Faol' },
      { label: 'Keyingi to\'lov', value: payments.nextPayment ? formatMoney(payments.nextPayment.amount) : '—', icon: DollarSign, tone: 'neutral' as const, hint: payments.nextPayment ? payments.nextPayment.date : 'Yo\'q' },
    ];

    const taskItems = tasks.slice(0, 4).map((task) => ({
      title: task.title,
      subtitle: task.dueDate,
      meta: task.status,
      href: `/user/progress#task-${task.id}`,
      icon: ClipboardList,
      tone: task.status === 'completed' ? 'positive' : 'neutral' as const,
    }));

    const docItems = [
      { title: 'Tasdiqlangan', meta: `${documents.approved} ta`, icon: CheckCircle2, tone: 'positive' as const },
      { title: 'Ko\'rib chiqilmoqda', meta: `${documents.pending} ta`, icon: Clock, tone: 'neutral' as const },
      { title: 'Rad etilgan', meta: `${documents.rejected} ta`, icon: XCircle, tone: 'negative' as const },
    ].filter((d) => Number(d.meta.split(' ')[0]) > 0).map((d) => ({ ...d, href: '/user/documents' }));

    return (
      <div className="space-y-4 animate-fade-in">
        <MobileWelcomeStrip
          greeting={greeting}
          userName={userName}
          roleLabel="Mijoz"
          todayFormatted={todayFormatted}
          onRefresh={() => fetchDashboard(true)}
          refreshing={refreshing}
          icon={User}
        />

        <MobileQuickActions items={quickActions} />

        <div className="grid grid-cols-3 gap-2">
          {kpiTiles.map((tile, idx) => (
            <MobileKpiTile key={tile.label + idx} {...tile} />
          ))}
        </div>

        <MobileChartPreview
          title="Visa jarayoni"
          subtitle={visa.targetCountry}
          icon={ShieldCheck}
          action={{ label: 'Batafsil', href: '/user/progress' }}
        >
          <ProgressRing
            progress={visaStatus.status === 'approved' || visaStatus.status === 'visa_issued' || visaStatus.status === 'departed' ? 100 :
              visaStatus.status === 'rejected' ? 0 : 50}
            size={140}
            strokeWidth={8}
            showLabel
            label={`${visaStatus.label}`}
            color={visaStatus.color}
          />
        </MobileChartPreview>

        <MobileRecentList
          title="Hujjatlar"
          items={docItems}
          action={{ label: 'Barchasi', href: '/user/documents' }}
          icon={FileText}
          maxItems={3}
        />

        <MobileRecentList
          title="Vazifalar"
          items={taskItems}
          action={{ label: 'Barchasi', href: '/user/progress' }}
          icon={ClipboardList}
          maxItems={4}
        />
      </div>
    );
  }

  // ============================================================
  // DESKTOP RENDER (existing)
  // ============================================================
  return (
    <div className="space-y-4 animate-fade-in sm:space-y-5">
      <PageHeader
        eyebrow="Mijoz kabineti"
        title={`${greeting}${userName ? `, ${userName}` : ''}`}
        subtitle={visa.targetCountry ? `Viza: ${visa.targetCountry} · ${visa.targetJob}` : 'Visa jarayoni kuzatilmoqda'}
        icon={User}
        actions={
          <>
            {lastUpdated && (
              <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] sm:inline-flex">
                <RefreshCw className="h-3 w-3 text-[var(--econ-positive)]" />
                {lastUpdated.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              onClick={() => fetchDashboard(true)}
              disabled={refreshing}
              className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] p-2 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              aria-label="Yangilash"
            >
              <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <KpiTile
          label="Visa holati"
          value={visaStatus.label}
          icon={ShieldCheck}
          tone={visaStatus.color === '#34C759' ? 'positive' : visaStatus.color === '#FF3B30' ? 'negative' : 'neutral'}
          hint={visa.targetCountry}
        />
        <KpiTile
          label="Hujjatlar"
          value={`${documents.approved}/${documents.total}`}
          icon={FileText}
          tone="neutral"
          hint={`Tasdiqlangan: ${documents.approved}`}
          href="/user/documents"
        />
        <KpiTile
          label="To'lovlar"
          value={formatMoney(payments.totalPaid)}
          icon={CreditCard}
          tone="positive"
          hint={`Qoldiq: ${formatMoney(payments.totalDue)}`}
          href="/user/payments"
        />
        <KpiTile
          label="Xabarlar"
          value={unreadMessages}
          icon={MessageSquare}
          tone={unreadMessages > 0 ? 'accent' : 'neutral'}
          hint="Yangi"
          href="/user/messages"
        />
      </div>

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <ChartCard title="Visa jarayoni" subtitle={visa.targetCountry} icon={ShieldCheck} className="md:col-span-1">
          <div className="flex flex-col items-center justify-center h-[200px]">
            <ProgressRing
              progress={visaStatus.status === 'approved' || visaStatus.status === 'visa_issued' || visaStatus.status === 'departed' ? 100 :
                visaStatus.status === 'rejected' ? 0 : 50}
              size={160}
              strokeWidth={10}
              showLabel
              label={`${visaStatus.label}`}
              color={visaStatus.color}
            />
            <p className="mt-4 text-center text-sm text-[var(--text-muted)]">
              {visa.targetJob && `Lavozim: ${visa.targetJob}`}
            </p>
          </div>
        </ChartCard>

        <ChartCard title="Hujjatlar holati" subtitle={`${documents.total} ta hujjat`} icon={FileText} className="md:col-span-1" actions={<Link href="/user/documents" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Batafsil <ArrowRight className="h-3 w-3" /></Link>}>
          <div className="grid gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Tasdiqlangan</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--econ-positive)] tabular-nums">{documents.approved}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Ko'rib chiqilmoqda</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{documents.pending}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Rad etilgan</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--econ-negative)] tabular-nums">{documents.rejected}</p>
            </div>
          </div>
          <div className="mt-3 space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--text-secondary)]">Shablonlar</span>
              <span className="font-semibold text-[var(--accent-primary)]">{documents.templates}</span>
            </div>
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <ChartCard title="To'lovlar" subtitle="Moliya hisob-kitobi" icon={CreditCard} actions={<Link href="/user/payments" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Batafsil <ArrowRight className="h-3 w-3" /></Link>}>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">To'langan</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--econ-positive)] tabular-nums">{formatMoney(payments.totalPaid)}</p>
            </div>
            <div className="rounded-xl bg-[var(--bg-surface)] px-3 py-2.5">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Qoldiq</p>
              <p className="mt-0.5 text-lg font-bold text-[var(--econ-negative)] tabular-nums">{formatMoney(payments.totalDue)}</p>
            </div>
          </div>
          {payments.nextPayment && (
            <div className="mt-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3">
              <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Keyingi to'lov</p>
              <div className="flex items-center justify-between mt-1">
                <p className="font-semibold text-[var(--text-primary)]">{formatMoney(payments.nextPayment.amount)}</p>
                <p className="text-sm text-[var(--text-muted)]">{payments.nextPayment.date}</p>
              </div>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Vazifalar" subtitle={`${tasks.length} ta faol`} icon={ClipboardList} actions={<Link href="/user/progress" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>} bodyClassName="p-0">
          {tasks.length > 0 ? (
            <div className="divide-y divide-[var(--border-primary)]">
              {tasks.map((task) => (
                <Link key={task.id} href={`/user/progress#task-${task.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
                  <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                    <ClipboardList className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--text-primary)]">{task.title}</p>
                    <p className="truncate text-[11px] text-[var(--text-muted)]">{task.dueDate} · {task.status}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState icon={ClipboardList} title="Vazifalar yo'q" compact />
          )}
        </ChartCard>
      </div>

      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <ChartCard title="Xabarlar" subtitle={`${unreadMessages} ta yangilik`} icon={MessageSquare} actions={<Link href="/user/messages" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3 w-3" /></Link>}>
          <div className="space-y-2">
            <Link href="/user/messages" className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-[var(--bg-surface)]">
              <MessageSquare className="h-8 w-8 flex-shrink-0 text-[var(--accent-primary)]" />
              <div>
                <p className="font-semibold text-[var(--text-primary)]">Yangi xabarlar</p>
                <p className="text-[11px] text-[var(--text-muted)]">{unreadMessages} ta o'qilmagan</p>
              </div>
            </Link>
          </div>
        </ChartCard>

        <ChartCard title="Tezkor harakatlar" subtitle="Asosiy bo'limlar" icon={ArrowRight}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'Progress', href: '/user/progress', icon: BarChart3 },
              { label: 'Hujjatlar', href: '/user/documents', icon: FileText },
              { label: 'To\'lovlar', href: '/user/payments', icon: CreditCard },
              { label: 'Xabarlar', href: '/user/messages', icon: MessageSquare },
            ].map((link) => {
              const Icon = link.icon;
              return (
                <Link key={link.href} href={link.href} className="group flex flex-col items-center gap-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3 transition-colors hover:border-[var(--border-hover)]">
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-colors group-hover:border-[var(--border-active)] group-hover:text-[var(--accent-primary)]">
                    <Icon className="h-[16px] w-[16px]" />
                  </span>
                  <span className="text-[11px] font-medium text-center text-[var(--text-primary)]">{link.label}</span>
                </Link>
              );
            })}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}