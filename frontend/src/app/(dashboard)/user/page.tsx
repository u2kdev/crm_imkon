'use client';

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
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatMoney, timeAgo } from '@/components/dashboard/format';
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
import { ProgressRing } from '@/components/dashboard/ProgressRing';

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
    <div className="space-y-4 animate-fade-in">
      <Skeleton className="h-[120px] rounded-2xl" />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[112px] rounded-2xl" />)}
      </div>
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <Skeleton className="h-[280px] rounded-2xl" />
        <Skeleton className="h-[280px] rounded-2xl" />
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
      const res = await userApi.getDashboard();
      const raw = res.data || {};
      setData({
        profile: {
          fullName: raw.profile?.fullName || '',
          email: raw.profile?.email || '',
          phone: raw.profile?.phone || '',
        },
        visa: {
          status: raw.visa?.status || 'pending',
          updatedAt: raw.visa?.updatedAt ?? null,
          targetCountry: raw.visa?.targetCountry || '',
          targetJob: raw.visa?.targetJob || '',
        },
        documents: {
          total: raw.documents?.total ?? 0,
          pending: raw.documents?.pending ?? 0,
          approved: raw.documents?.approved ?? 0,
          rejected: raw.documents?.rejected ?? 0,
          templates: raw.documents?.templates ?? 0,
        },
        unreadMessages: raw.unreadMessages ?? 0,
        payments: {
          totalPaid: raw.payments?.totalPaid ?? 0,
          totalDue: raw.payments?.totalDue ?? 0,
          nextPayment: raw.payments?.nextPayment ?? null,
        },
        tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
      });
      setLastUpdated(new Date());
    } catch (err) {
      console.error('User dashboard yuklashda xatolik:', err);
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
        <Button variant="primary" size="sm" onClick={() => fetchDashboard()}>
          Qayta urinish
        </Button>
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

        <div className="grid grid-cols-2 gap-2.5">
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
  // DESKTOP RENDER (>= 768px)
  // ============================================================
  return (
    <div className="space-y-4 animate-fade-in sm:space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-page-title text-[var(--text-primary)]">
            {greeting}{userName ? `, ${userName}` : ''}
          </h1>
          <p className="mt-1 text-body text-[var(--text-secondary)]">
            {visa.targetCountry ? `Viza: ${visa.targetCountry} · ${visa.targetJob}` : 'Visa jarayoni kuzatilmoqda'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {lastUpdated && (
            <span className="hidden items-center gap-1.5 rounded-full bg-[var(--bg-surface)] px-3 py-1.5 text-xs text-[var(--text-muted)] sm:inline-flex">
              <RefreshCw className="h-3 w-3 text-[var(--econ-positive)]" />
              <span className="tabular-nums">{lastUpdated.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}</span>
            </span>
          )}
          <IconButton
            onClick={() => fetchDashboard(true)}
            disabled={refreshing}
            aria-label="Yangilash"
            variant="ghost"
            size="md"
          >
            <RefreshCw className={cn('h-5 w-5', refreshing && 'animate-spin')} />
          </IconButton>
        </div>
      </div>

      {/* KPI Grid - 4 tiles */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Visa holati</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">{visaStatus.label}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">{visa.targetCountry}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: visaStatus.color === '#34C759' ? 'var(--success-soft)' : visaStatus.color === '#FF3B30' ? 'var(--error-soft)' : 'var(--accent-muted)', color: visaStatus.color }}>
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 hoverable" onClick={() => window.location.href = '/user/documents'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Hujjatlar</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums">{documents.approved}/{documents.total}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Tasdiqlangan: {documents.approved}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
              <FileText className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 hoverable" onClick={() => window.location.href = '/user/payments'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">To'lovlar</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums" style={{ color: 'var(--econ-positive)' }}>{formatMoney(payments.totalPaid)}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Qoldiq: {formatMoney(payments.totalDue)}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--success-soft)] text-[var(--success)]">
              <CreditCard className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card className="p-4 hoverable" onClick={() => window.location.href = '/user/messages'}>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-body-sm font-medium text-[var(--text-secondary)]">Xabarlar</p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)] tabular-nums" style={{ color: unreadMessages > 0 ? 'var(--accent-primary)' : 'var(--text-primary)' }}>{unreadMessages}</p>
              <p className="mt-1.5 text-xs font-medium text-[var(--text-muted)]">Yangi</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: unreadMessages > 0 ? 'var(--accent-muted)' : 'var(--accent-muted)', color: unreadMessages > 0 ? 'var(--accent-primary)' : 'var(--text-secondary)' }}>
              <MessageSquare className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Visa Progress + Documents */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <Card className="p-4">
          <CardHeader className="pb-2">
            <CardTitle icon={<ShieldCheck className="h-5 w-5" />} subtitle={visa.targetCountry}>Visa jarayoni</CardTitle>
            <Link href="/user/progress" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Batafsil <ArrowRight className="h-3.5 w-3.5" /></Link>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-center h-[200px]">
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
          </CardContent>
        </Card>

        <Card className="p-4">
          <CardHeader className="pb-2">
            <CardTitle icon={<FileText className="h-5 w-5" />} subtitle={`${documents.total} ta hujjat`}>Hujjatlar holati</CardTitle>
            <Link href="/user/documents" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Batafsil <ArrowRight className="h-3.5 w-3.5" /></Link>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Tasdiqlangan</p>
                <p className="mt-1 text-lg font-bold text-[var(--econ-positive)] tabular-nums">{documents.approved}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Ko'rib chiqilmoqda</p>
                <p className="mt-1 text-lg font-bold text-[var(--accent-primary)] tabular-nums">{documents.pending}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Rad etilgan</p>
                <p className="mt-1 text-lg font-bold text-[var(--econ-negative)] tabular-nums">{documents.rejected}</p>
              </div>
            </div>
            <div className="mt-3 space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[var(--text-secondary)]">Shablonlar</span>
                <span className="font-semibold text-[var(--accent-primary)]">{documents.templates}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Payments + Tasks */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <Card className="p-4">
          <CardHeader className="pb-2">
            <CardTitle icon={<CreditCard className="h-5 w-5" />} subtitle="Moliya hisob-kitobi">To'lovlar</CardTitle>
            <Link href="/user/payments" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Batafsil <ArrowRight className="h-3.5 w-3.5" /></Link>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">To'langan</p>
                <p className="mt-1 text-lg font-bold text-[var(--econ-positive)] tabular-nums">{formatMoney(payments.totalPaid)}</p>
              </div>
              <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">Qoldiq</p>
                <p className="mt-1 text-lg font-bold text-[var(--econ-negative)] tabular-nums">{formatMoney(payments.totalDue)}</p>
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
          </CardContent>
        </Card>

        <Card className="p-0">
          <CardHeader className="p-4 pb-2">
            <CardTitle icon={<ClipboardList className="h-5 w-5" />} subtitle={`${tasks.length} ta faol`}>Vazifalar</CardTitle>
            <Link href="/user/progress" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3.5 w-3.5" /></Link>
          </CardHeader>
          <CardContent className="p-0">
            {tasks.length > 0 ? (
              <div className="divide-y divide-[var(--border-primary)]">
                {tasks.map((task) => (
                  <Link key={task.id} href={`/user/progress#task-${task.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--bg-surface)] sm:px-5">
                    <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--accent-muted)] text-[var(--accent-primary)]">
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
          </CardContent>
        </Card>
      </div>

      {/* Messages + Quick Actions */}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <Card className="p-4">
          <CardHeader className="pb-2">
            <CardTitle icon={<MessageSquare className="h-5 w-5" />} subtitle={`${unreadMessages} ta yangilik`}>Xabarlar</CardTitle>
            <Link href="/user/messages" className="text-body-sm font-semibold text-[var(--accent-primary)] hover:underline">Barchasi <ArrowRight className="h-3.5 w-3.5" /></Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Link href="/user/messages" className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-[var(--bg-surface)]">
                <MessageSquare className="h-8 w-8 flex-shrink-0 text-[var(--accent-primary)]" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Yangi xabarlar</p>
                  <p className="text-[11px] text-[var(--text-muted)]">{unreadMessages} ta o'qilmagan</p>
                </div>
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="p-4">
          <CardHeader>
            <CardTitle icon={<ArrowRight className="h-5 w-5" />} subtitle="Asosiy bo'limlar">Tezkor harakatlar</CardTitle>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}