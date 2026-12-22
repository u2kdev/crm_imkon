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
} from 'lucide-react';
import { userApi } from '@/lib/api';
import { Skeleton } from '@/components/ui/Skeleton';
import { PageHeader } from '@/components/dashboard/PageHeader';
import { KpiTile } from '@/components/dashboard/KpiTile';
import { ChartCard, EmptyState } from '@/components/dashboard/ChartCard';
import { ProgressRing } from '@/components/dashboard/ProgressRing';
import { formatMoney, percentOf } from '@/components/dashboard/format';
import { cn } from '@/lib/utils';
import { CHART_RAMP, ACCENT, ECON_POSITIVE, ECON_NEGATIVE } from '@/components/dashboard/palette';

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
}

interface StatusData {
  status: string;
  documentsRequired: number;
  documentsUploaded: number;
  documentsApproved: number;
  documentsRejected: number;
  nextStep: string;
}

interface ProgressStep {
  id: string;
  title: string;
  status: 'completed' | 'current' | 'pending' | string;
}

interface PaymentSummary {
  totalAmount: number;
  totalPaid: number;
  totalPending: number;
  remainingAmount: number;
}

const VISA_META: Record<
  string,
  { label: string; color: string; soft: string }
> = {
  pending: { label: 'Kutilmoqda', color: CHART_RAMP[2], soft: `${CHART_RAMP[2]}1E` },
  processing: { label: 'Jarayonda', color: ACCENT, soft: 'var(--accent-muted)' },
  approved: { label: 'Tasdiqlangan', color: ECON_POSITIVE, soft: 'var(--econ-positive-soft)' },
  rejected: { label: 'Rad etilgan', color: ECON_NEGATIVE, soft: 'var(--econ-negative-soft)' },
};

const STEP_ICONS = [FileText, Eye, ShieldCheck, Upload, CheckCircle2, Plane];

const DEFAULT_STEPS: ProgressStep[] = [
  { id: '1', title: 'Ariza topshirildi', status: 'pending' },
  { id: '2', title: 'Operator tekshiruvi', status: 'pending' },
  { id: '3', title: 'Admin tasdiqlashi', status: 'pending' },
  { id: '4', title: 'Hujjatlar yuklash', status: 'pending' },
  { id: '5', title: 'Hujjatlar tekshiruvi', status: 'pending' },
  { id: '6', title: 'Yakunlandi', status: 'pending' },
];

function UserSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-[96px] rounded-2xl" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[240px] rounded-2xl lg:col-span-2" />
        <Skeleton className="h-[240px] rounded-2xl" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[130px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export default function UserDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [statusData, setStatusData] = useState<StatusData | null>(null);
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [payments, setPayments] = useState<PaymentSummary | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [greeting, setGreeting] = useState('');
  const [dateLabel, setDateLabel] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hour = now.getHours();
      setGreeting(hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech');
      const weekdays = [
        'Yakshanba',
        'Dushanba',
        'Seshanba',
        'Chorshanba',
        'Payshanba',
        'Juma',
        'Shanba',
      ];
      const months = [
        'yanvar',
        'fevral',
        'mart',
        'aprel',
        'may',
        'iyun',
        'iyul',
        'avgust',
        'sentyabr',
        'oktabr',
        'noyabr',
        'dekabr',
      ];
      setDateLabel(
        `${weekdays[now.getDay()]}, ${now.getDate()}-${months[now.getMonth()]}`,
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = useCallback(async (showRefresh = false) => {
    if (showRefresh) setIsRefreshing(true);
    setLoadError(false);
    try {
      const [dashRes, statusRes, progressRes, payRes] = await Promise.all([
        userApi.getDashboard(),
        userApi.getStatus().catch(() => null),
        userApi.getProgress().catch(() => null),
        userApi.getPaymentSummary().catch(() => null),
      ]);
      setData(dashRes.data);
      if (statusRes?.data) setStatusData(statusRes.data);
      if (progressRes?.data) {
        const p = progressRes.data;
        setSteps(Array.isArray(p.steps) ? p.steps : Array.isArray(p) ? p : []);
      }
      if (payRes?.data) setPayments(payRes.data);
    } catch (err) {
      console.error('Dashboard yuklashda xatolik:', err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const docs = data?.documents || {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    templates: 0,
  };

  const progressSteps = useMemo(
    () => (steps.length > 0 ? steps : DEFAULT_STEPS),
    [steps],
  );

  const progressPercent = useMemo(() => {
    const required = statusData?.documentsRequired || 0;
    if (required > 0) {
      return Math.min(100, Math.round(percentOf(statusData?.documentsApproved ?? docs.approved, required)));
    }
    if (steps.length > 0) {
      const completed = steps.filter((s) => s.status === 'completed').length;
      return Math.round((completed / steps.length) * 100);
    }
    return 0;
  }, [statusData, docs.approved, steps]);

  const visaMeta = VISA_META[data?.visa?.status || 'pending'] || VISA_META.pending;
  const firstName = data?.profile?.fullName?.split(' ')[0] || 'Foydalanuvchi';

  const paymentTotal = Number(payments?.totalAmount || 0);
  const paymentPaid = Number(payments?.totalPaid || 0);
  const paymentRemaining = Number(payments?.remainingAmount ?? paymentTotal - paymentPaid);
  const paymentPct = percentOf(paymentPaid, paymentTotal);

  const quickActions = useMemo(
    () => [
      {
        href: '/user/documents',
        icon: FileText,
        label: 'Hujjatlarim',
        desc:
          (statusData?.documentsRequired || 0) > docs.approved
            ? `${(statusData?.documentsRequired || 0) - docs.approved} ta yuklash kerak`
            : docs.pending > 0
              ? `${docs.pending} ta tekshiruvda`
              : 'Barcha hujjatlar yuklangan',
        badge: docs.pending || undefined,
      },
      {
        href: '/user/messages',
        icon: MessageSquare,
        label: 'Xabarlar',
        desc: data?.unreadMessages
          ? `${data.unreadMessages} ta yangi xabar`
          : 'Admin bilan yozishmalar',
        badge: data?.unreadMessages || undefined,
      },
      {
        href: '/user/payments',
        icon: CreditCard,
        label: "To'lovlar",
        desc: paymentRemaining > 0 ? `Qoldiq: ${formatMoney(paymentRemaining)}` : 'Payme / Click orqali',
      },
      {
        href: '/user/progress',
        icon: BarChart3,
        label: 'Jarayon',
        desc: 'Ariza bosqichlari tafsiloti',
      },
    ],
    [statusData, docs, data?.unreadMessages, paymentRemaining],
  );

  if (isLoading) {
    return <UserSkeleton />;
  }

  if (loadError && !data) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 text-center">
        <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--bg-surface)] text-[var(--text-secondary)]">
          <AlertCircle className="h-7 w-7" />
        </span>
        <h2 className="mb-1 text-base font-bold text-[var(--text-primary)]">Xatolik yuz berdi</h2>
        <p className="mb-4 text-sm text-[var(--text-muted)]">
          Ma&apos;lumotlarni yuklashda muammo bo&apos;ldi
        </p>
        <button
          type="button"
          onClick={() => fetchData()}
          className="btn btn-primary text-sm"
        >
          Qayta urinish
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 animate-fade-in sm:space-y-5">
      <PageHeader
        eyebrow="Shaxsiy kabinet"
        title={`${greeting}, ${firstName}`}
        subtitle={dateLabel}
        icon={Sparkles}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/user/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            >
              <Settings className="h-3.5 w-3.5" />
              Sozlamalar
            </Link>
            <button
              type="button"
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] p-2 text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
              aria-label="Yangilash"
            >
              <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
            </button>
          </div>
        }
      />

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        <section className="relative overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-sm)] sm:p-5 lg:col-span-2">
          <div
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-60"
            style={{
              background:
                'radial-gradient(circle, rgba(42,182,230,0.16) 0%, rgba(61,123,214,0.05) 45%, transparent 70%)',
            }}
          />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex items-center gap-3">
                <span
                  className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl"
                  style={{ background: visaMeta.soft, color: visaMeta.color }}
                >
                  <Plane className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Viza holati
                  </p>
                  <p className="text-lg font-bold leading-tight" style={{ color: visaMeta.color }}>
                    {visaMeta.label}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {data?.visa?.targetCountry && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                    <Plane className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    {data.visa.targetCountry}
                  </span>
                )}
                {data?.visa?.targetJob && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                    <Zap className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    {data.visa.targetJob}
                  </span>
                )}
                {data?.profile?.phone && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                    {data.profile.phone}
                  </span>
                )}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-muted)]">Hujjatlar holati</span>
                  <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
                    {statusData?.documentsRequired
                      ? `${statusData.documentsApproved || 0} / ${statusData.documentsRequired} tasdiqlangan`
                      : `${docs.approved} / ${docs.total} tasdiqlangan`}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-surface)]">
                  <div
                    className="h-full rounded-full transition-[width] duration-700"
                    style={{
                      width: `${Math.max(progressPercent, progressPercent > 0 ? 3 : 0)}%`,
                      background:
                        progressPercent >= 100
                          ? ECON_POSITIVE
                          : ACCENT,
                    }}
                  />
                </div>
                {statusData?.nextStep && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2">
                    <ArrowRight className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-[var(--accent-primary)]" />
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {statusData.nextStep}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col items-center gap-1.5 self-center sm:self-start">
              <ProgressRing
                value={progressPercent}
                size={104}
                stroke={9}
                color={progressPercent >= 100 ? ECON_POSITIVE : ACCENT}
              >
                <span className="text-xl font-bold text-[var(--text-primary)] tabular-nums">
                  {progressPercent}%
                </span>
              </ProgressRing>
              <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                Jarayon
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4 shadow-[var(--shadow-sm)] sm:p-5">
          <div className="flex items-center gap-3">
            <span
              className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl text-base font-bold text-white"
              style={{ background: 'var(--gradient-primary)' }}
            >
              {firstName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                {data?.profile?.fullName || 'Foydalanuvchi'}
              </p>
              <p className="truncate text-xs text-[var(--text-muted)]">
                {data?.profile?.email || '—'}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            {data?.unreadMessages ? (
              <Link
                href="/user/messages"
                className="group flex items-center gap-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2.5 transition-colors hover:border-[var(--border-hover)]"
              >
                <span className="relative flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                  <Bell className="h-4 w-4" />
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-primary)] px-1 text-[9px] font-bold text-[#04181f]">
                    {data.unreadMessages}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[var(--text-primary)]">
                    Yangi xabarlar
                  </span>
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    {data.unreadMessages} ta o&apos;qilmagan xabar
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-[var(--text-dim)] transition-transform group-hover:translate-x-0.5" />
              </Link>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] px-3 py-2.5">
                <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[var(--accent-muted)] text-[var(--accent-primary)]">
                  <MessageSquare className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    Yangi xabarlar yo&apos;q
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Admin bilan yozishmalar
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 rounded-xl border border-[var(--accent-muted)] bg-[var(--accent-muted)] p-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--accent-primary)]" />
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">Muhim eslatma</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  Hujjatlarni o&apos;z vaqtida yuklang va namunalarga qarab to&apos;ldiring.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiTile label="Namunalar" value={docs.templates} icon={FileText} tone="neutral" hint="Tayyor shablonlar" />
        <KpiTile label="Kutilmoqda" value={docs.pending} icon={Clock} tone="negative" hint="Tekshiruv kutilmoqda" />
        <KpiTile label="Tasdiqlangan" value={docs.approved} icon={CheckCircle2} tone="positive" hint="Qabul qilingan hujjatlar" />
        <KpiTile label="Rad etilgan" value={docs.rejected} icon={XCircle} tone="negative" hint="Qayta yuklash kerak" />
      </div>

      <div className="grid gap-3 sm:gap-4 lg:grid-cols-3">
        <ChartCard
          title="Ariza bosqichlari"
          subtitle="Har bir bosqich holati"
          icon={ShieldCheck}
          className="lg:col-span-2"
          actions={
            <Link
              href="/user/progress"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
            >
              Batafsil <ArrowRight className="h-3 w-3" />
            </Link>
          }
        >
          {progressSteps.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="Bosqichlar ma'lumoti yo'q" compact />
          ) : (
            <ol className="relative space-y-1">
              {progressSteps.map((step, idx) => {
                const Icon = STEP_ICONS[idx % STEP_ICONS.length];
                const completed = step.status === 'completed';
                const current = step.status === 'current';
                return (
                  <li key={step.id || idx} className="relative flex items-center gap-3 py-1.5">
                    {idx < progressSteps.length - 1 && (
                      <span
                        className="absolute left-[17px] top-9 h-[calc(100%-16px)] w-px"
                        style={{
                          background: completed
                            ? `${ECON_POSITIVE}66`
                            : 'var(--border-primary)',
                        }}
                      />
                    )}
                    <span
                      className={cn(
                        'relative z-10 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border transition-colors',
                      )}
                      style={{
                        background: completed
                          ? 'var(--econ-positive-soft)'
                          : current
                            ? 'var(--accent-muted)'
                            : 'var(--bg-surface)',
                        borderColor: completed
                          ? 'var(--econ-positive-line)'
                          : current
                            ? 'var(--border-active)'
                            : 'var(--border-primary)',
                        color: completed
                          ? ECON_POSITIVE
                          : current
                            ? 'var(--accent-primary)'
                            : 'var(--text-dim)',
                      }}
                    >
                      {completed ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'truncate text-[13px] font-semibold',
                          completed
                            ? 'text-[var(--econ-positive)]'
                            : current
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)]',
                        )}
                      >
                        {step.title}
                      </p>
                      <p className="text-[10px] text-[var(--text-dim)]">
                        {completed ? 'Bajarilgan' : current ? 'Hozirgi bosqich' : 'Kutilmoqda'}
                      </p>
                    </div>
                    {current && (
                      <span
                        className="flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold"
                        style={{ background: 'var(--accent-muted)', color: 'var(--accent-primary)' }}
                      >
                        Hozir
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </ChartCard>

        <div className="space-y-3 sm:space-y-4">
          <ChartCard
            title="To'lovlar"
            subtitle={paymentTotal > 0 ? `Jami: ${formatMoney(paymentTotal)}` : 'Payme / Click orqali'}
            icon={Wallet}
            actions={
              <Link
                href="/user/payments"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:underline"
              >
                Batafsil <ArrowRight className="h-3 w-3" />
              </Link>
            }
          >
            {paymentTotal > 0 ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                      To&apos;langan
                    </p>
                    <p className="mt-1 text-sm font-bold text-[var(--econ-positive)] tabular-nums">
                      {formatMoney(paymentPaid)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[var(--bg-surface)] p-3">
                    <p className="text-[10px] uppercase tracking-wide text-[var(--text-muted)]">
                      Qoldiq
                    </p>
                    <p className="mt-1 text-sm font-bold text-[var(--econ-negative)] tabular-nums">
                      {formatMoney(paymentRemaining)}
                    </p>
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>To&apos;lov jarayoni</span>
                    <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
                      {paymentPct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-surface)]">
                    <div
                      className="h-full rounded-full transition-[width] duration-700"
                      style={{
                        width: `${paymentPct}%`,
                        background: ACCENT,
                      }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-start gap-3">
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  To&apos;lovlar bo&apos;yicha ma&apos;lumot hozircha mavjud emas. To&apos;lovlarni
                  Payme yoki Click orqali amalga oshirishingiz mumkin.
                </p>
                <Link
                  href="/user/payments"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white"
                  style={{ background: 'var(--gradient-primary)' }}
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  To&apos;lovlarga o&apos;tish
                </Link>
              </div>
            )}
          </ChartCard>

          <ChartCard title="Tezkor amallar" icon={Zap}>
            <div className="grid grid-cols-1 gap-2">
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition hover:border-[var(--border-primary)] hover:bg-[var(--bg-surface)]"
                  >
                    <span
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl"
                      style={{ background: 'var(--accent-muted)', color: 'var(--accent-primary)' }}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                          {item.label}
                        </span>
                        {item.badge ? (
                          <span className="rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#04181f]">
                            {item.badge}
                          </span>
                        ) : null}
                      </span>
                      <span className="block truncate text-[11px] text-[var(--text-muted)]">
                        {item.desc}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-[var(--text-dim)] transition-transform group-hover:translate-x-0.5" />
                  </Link>
                );
              })}
            </div>
          </ChartCard>
        </div>
      </div>
    </div>
  );
}
