'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { LoadingSpinner } from '@/components/ui';
import { userApi } from '@/lib/api';
import {
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  Settings,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  TrendingUp,
  CreditCard,
  ChevronRight,
  MessageSquare,
  Shield,
  Plane,
  Sparkles,
  Upload,
  Eye,
  Bell,
  Zap,
  BarChart3,
  ArrowUpRight,
  CircleDot,
} from 'lucide-react';

interface DashboardData {
  profile: {
    fullName: string;
    email: string;
    phone: string;
  };
  visa: {
    status: string;
    updatedAt: string;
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

const visaStatusConfig: Record<
  string,
  { label: string; color: string; bg: string; icon: React.ElementType }
> = {
  pending: {
    label: 'Kutilmoqda',
    color: 'text-amber-500',
    bg: 'bg-amber-500/10',
    icon: Clock,
  },
  processing: {
    label: 'Jarayonda',
    color: 'text-blue-500',
    bg: 'bg-blue-500/10',
    icon: TrendingUp,
  },
  approved: {
    label: 'Tasdiqlangan',
    color: 'text-emerald-500',
    bg: 'bg-emerald-500/10',
    icon: CheckCircle2,
  },
  rejected: {
    label: 'Rad etilgan',
    color: 'text-red-500',
    bg: 'bg-red-500/10',
    icon: XCircle,
  },
};

export default function UserDashboardPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [statusData, setStatusData] = useState<StatusData | null>(null);
  const [greeting, setGreeting] = useState('');
  const [currentTime, setCurrentTime] = useState('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hour = now.getHours();
      if (hour < 12) setGreeting('Xayrli tong');
      else if (hour < 18) setGreeting('Xayrli kun');
      else setGreeting('Xayrli kech');
      setCurrentTime(
        now.toLocaleDateString('uz-UZ', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }),
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  const [loadError, setLoadError] = useState(false);

  const fetchData = useCallback(async (showRefresh = false) => {
    if (showRefresh) setIsRefreshing(true);
    setLoadError(false);
    try {
      const [dashRes, statusRes] = await Promise.all([
        userApi.getDashboard(),
        userApi.getStatus().catch(() => null),
      ]);
      setData(dashRes.data);
      if (statusRes?.data) setStatusData(statusRes.data);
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

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (loadError && !data) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
        <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center mb-4">
          <AlertCircle className="h-7 w-7 text-red-500" />
        </div>
        <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">Xatolik yuz berdi</h2>
        <p className="text-sm text-[var(--text-muted)] mb-4">Ma&apos;lumotlarni yuklashda muammo bo&apos;ldi</p>
        <button
          onClick={() => fetchData()}
          className="px-4 py-2 bg-[var(--accent)] text-white rounded-lg text-sm font-medium hover:opacity-90 transition-opacity"
        >
          Qayta urinish
        </button>
      </div>
    );
  }

  const docs = data?.documents || {
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    templates: 0,
  };
  const totalRequired = statusData?.documentsRequired || 0;
  const progressPercent =
    totalRequired > 0 ? Math.round((docs.approved / totalRequired) * 100) : 0;
  const visaStatus =
    visaStatusConfig[data?.visa?.status || 'pending'] ||
    visaStatusConfig.pending;
  const VisaIcon = visaStatus.icon;

  const firstName = data?.profile?.fullName?.split(' ')[0] || 'Foydalanuvchi';

  return (
    <div className="space-y-4 sm:space-y-5 max-w-6xl mx-auto">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)' }}
      >
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -right-20 -top-20 w-64 h-64 rounded-full bg-gradient-to-br from-blue-500/[0.06] to-sky-500/[0.02]" />
          <div className="absolute -right-10 top-16 w-40 h-40 rounded-full bg-gradient-to-br from-sky-500/[0.04] to-blue-500/[0.01]" />
          <div className="absolute -left-10 -bottom-10 w-32 h-32 rounded-full bg-gradient-to-br from-emerald-500/[0.03] to-teal-500/[0.01]" />
        </div>

        <div className="relative px-4 py-4 sm:px-6 sm:py-6">
          <div className="flex items-start justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center shadow-lg shadow-blue-500/25 ring-2 ring-blue-500/10 flex-shrink-0">
                <span className="text-base sm:text-xl font-bold text-white">
                  {firstName.charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight truncate">
                    {greeting}, {firstName}
                  </h1>
                  <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-amber-400 flex-shrink-0" />
                </div>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5 capitalize truncate">
                  {currentTime}
                </p>
              </div>
            </div>
            <button
              onClick={() => fetchData(true)}
              disabled={isRefreshing}
              className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--text-dim)] transition-all"
              aria-label="Yangilash"
            >
              <RefreshCw
                className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] p-4 sm:p-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-blue-500/[0.04] to-transparent rounded-bl-full" />

            <div className="flex flex-col sm:flex-row items-start sm:justify-between relative gap-4">
              <div className="space-y-3 sm:space-y-4 flex-1 w-full">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl ${visaStatus.bg} flex items-center justify-center flex-shrink-0`}
                  >
                    <VisaIcon
                      className={`h-4 w-4 sm:h-5 sm:w-5 ${visaStatus.color}`}
                    />
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-widest">
                      Viza holati
                    </p>
                    <p
                      className={`text-base sm:text-lg font-bold ${visaStatus.color}`}
                    >
                      {visaStatus.label}
                    </p>
                  </div>
                </div>

                {(data?.visa?.targetCountry || data?.visa?.targetJob) && (
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    {data?.visa?.targetCountry && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                        <Plane className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[var(--text-muted)]" />
                        <span className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)]">
                          {data.visa.targetCountry}
                        </span>
                      </div>
                    )}
                    {data?.visa?.targetJob && (
                      <div className="flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                        <Zap className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[var(--text-muted)]" />
                        <span className="text-[11px] sm:text-xs font-medium text-[var(--text-secondary)]">
                          {data.visa.targetJob}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="flex flex-col items-center gap-1 self-center sm:self-start">
                <div className="relative w-16 h-16 sm:w-20 sm:h-20">
                  <svg
                    className="w-16 h-16 sm:w-20 sm:h-20 -rotate-90"
                    viewBox="0 0 80 80"
                  >
                    <circle
                      cx="40"
                      cy="40"
                      r="34"
                      fill="none"
                      stroke="var(--bg-surface)"
                      strokeWidth="6"
                    />
                    <circle
                      cx="40"
                      cy="40"
                      r="34"
                      fill="none"
                      stroke={progressPercent >= 100 ? '#10b981' : '#3b82f6'}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 34}`}
                      strokeDashoffset={`${2 * Math.PI * 34 * (1 - Math.min(progressPercent, 100) / 100)}`}
                      className="transition-all duration-1000 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-base sm:text-xl font-bold text-[var(--text-primary)]">
                      {progressPercent}%
                    </span>
                  </div>
                </div>
                <p className="text-[10px] font-medium text-[var(--text-dim)] uppercase tracking-wider">
                  Jarayon
                </p>
              </div>
            </div>
            <div className="mt-4 pt-4 sm:mt-5 sm:pt-5 border-t border-[var(--border-primary)]">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-2">
                <span className="font-medium">Hujjatlar holati</span>
                <span className="font-semibold text-[var(--text-secondary)]">
                  {docs.approved} / {totalRequired} ta tasdiqlangan
                </span>
              </div>
              <div className="h-2 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-1000 ease-out"
                  style={{
                    width: `${Math.min(progressPercent, 100)}%`,
                    background:
                      progressPercent >= 100
                        ? 'linear-gradient(90deg, #10b981, #34d399)'
                        : 'linear-gradient(90deg, #3b82f6, #60a5fa)',
                  }}
                />
              </div>
              {statusData?.nextStep && (
                <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-primary)]">
                  <ArrowRight className="h-3.5 w-3.5 text-blue-500 flex-shrink-0" />
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    {statusData.nextStep}
                  </p>
                </div>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            {[
              {
                label: 'Namunalar',
                value: docs.templates,
                icon: FileText,
                color: 'text-blue-500',
                bg: 'bg-blue-500/10',
                gradient: 'from-blue-500/5 to-blue-500/0',
              },
              {
                label: 'Kutilmoqda',
                value: docs.pending,
                icon: Clock,
                color: 'text-amber-500',
                bg: 'bg-amber-500/10',
                gradient: 'from-amber-500/5 to-amber-500/0',
              },
              {
                label: 'Tasdiqlangan',
                value: docs.approved,
                icon: CheckCircle2,
                color: 'text-emerald-500',
                bg: 'bg-emerald-500/10',
                gradient: 'from-emerald-500/5 to-emerald-500/0',
              },
              {
                label: 'Rad etilgan',
                value: docs.rejected,
                icon: XCircle,
                color: 'text-red-500',
                bg: 'bg-red-500/10',
                gradient: 'from-red-500/5 to-red-500/0',
              },
            ].map((stat) => (
              <div
                key={stat.label}
                className="relative overflow-hidden bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4 group hover:border-[var(--text-dim)] transition-all"
              >
                <div
                  className={`absolute inset-0 bg-gradient-to-br ${stat.gradient} opacity-0 group-hover:opacity-100 transition-opacity`}
                />
                <div className="relative">
                  <div className="flex items-center justify-between mb-3">
                    <div
                      className={`w-8 h-8 rounded-lg ${stat.bg} flex items-center justify-center`}
                    >
                      <stat.icon className={`h-4 w-4 ${stat.color}`} />
                    </div>
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                    {stat.value}
                  </p>
                  <p className="text-[9px] sm:text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-widest mt-1">
                    {stat.label}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)]">
            <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--border-primary)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Tezkor amallar
                </h2>
              </div>
            </div>
            <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                {
                  href: '/user/documents',
                  icon: FileText,
                  label: 'Hujjatlarim',
                  desc:
                    totalRequired > docs.approved
                      ? `${totalRequired - docs.approved} ta yuklash kerak`
                      : 'Barcha hujjatlar yuklangan',
                  iconBg: 'bg-blue-500/10',
                  iconColor: 'text-blue-500',
                },
                {
                  href: '/user/messages',
                  icon: MessageSquare,
                  label: 'Xabarlar',
                  desc: data?.unreadMessages
                    ? `${data.unreadMessages} ta yangi xabar`
                    : 'Admin bilan yozishmalar',
                  iconBg: 'bg-violet-500/10',
                  iconColor: 'text-violet-500',
                  badge: data?.unreadMessages,
                },
                {
                  href: '/user/payments',
                  icon: CreditCard,
                  label: "To'lovlar",
                  desc: 'Payme / Click orqali',
                  iconBg: 'bg-emerald-500/10',
                  iconColor: 'text-emerald-500',
                },
                {
                  href: '/user/progress',
                  icon: BarChart3,
                  label: 'Jarayon',
                  desc: 'Ariza bosqichlari',
                  iconBg: 'bg-amber-500/10',
                  iconColor: 'text-amber-500',
                },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-3 sm:gap-3.5 p-3 sm:p-3.5 rounded-xl hover:bg-[var(--bg-surface)] border border-transparent hover:border-[var(--border-primary)] transition-all group"
                >
                  <div
                    className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl ${item.iconBg} flex items-center justify-center flex-shrink-0`}
                  >
                    <item.icon className={`h-4 w-4 ${item.iconColor}`} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.label}
                      </p>
                      {'badge' in item && item.badge ? (
                        <span className="px-1.5 py-0.5 text-[9px] font-bold bg-violet-500 text-white rounded-full">
                          {item.badge}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[var(--text-dim)] group-hover:text-[var(--text-muted)] transition-colors" />
                </Link>
              ))}
            </div>
          </div>
          <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)]">
            <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--border-primary)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-blue-500" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Ariza bosqichlari
                </h2>
              </div>
              <Link
                href="/user/progress"
                className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 transition-colors"
              >
                Batafsil <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <div className="p-4 sm:p-6 overflow-x-auto">
              <div className="flex items-start gap-0 min-w-[480px] sm:min-w-0">
                {[
                  { name: 'Ariza', icon: FileText },
                  { name: 'Operator', icon: Eye },
                  { name: 'Admin', icon: Shield },
                  { name: 'Hujjatlar', icon: Upload },
                  { name: 'Tekshiruv', icon: CheckCircle2 },
                  { name: 'Yakun', icon: Plane },
                ].map((step, i, arr) => {
                  const isCompleted =
                    i < Math.ceil((progressPercent / 100) * 6);
                  const isCurrent =
                    i === Math.ceil((progressPercent / 100) * 6);
                  const StepIcon = step.icon;
                  return (
                    <div key={step.name} className="flex-1 relative">
                      {i < arr.length - 1 && (
                        <div className="absolute top-4 left-1/2 right-0 translate-x-1/2 h-0.5">
                          <div
                            className={`h-full w-full rounded-full transition-colors ${
                              isCompleted
                                ? 'bg-emerald-500/40'
                                : 'bg-[var(--bg-surface)]'
                            }`}
                          />
                        </div>
                      )}
                      <div className="flex flex-col items-center relative">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-medium transition-all z-10 ${
                            isCompleted
                              ? 'bg-emerald-500/15 text-emerald-500 shadow-sm shadow-emerald-500/10'
                              : isCurrent
                                ? 'bg-blue-500/15 text-blue-500 ring-2 ring-blue-500/20 shadow-sm shadow-blue-500/10'
                                : 'bg-[var(--bg-surface)] text-[var(--text-dim)] border border-[var(--border-primary)]'
                          }`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : isCurrent ? (
                            <CircleDot className="h-4 w-4" />
                          ) : (
                            <StepIcon className="h-3.5 w-3.5" />
                          )}
                        </div>
                        <p
                          className={`text-[10px] mt-2 font-semibold tracking-wide ${
                            isCompleted
                              ? 'text-emerald-500'
                              : isCurrent
                                ? 'text-blue-500'
                                : 'text-[var(--text-dim)]'
                          }`}
                        >
                          {step.name}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <div className="space-y-5">
          <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] overflow-hidden">
            <div className="bg-gradient-to-br from-blue-500/[0.06] to-sky-500/[0.02] px-4 py-4 sm:px-5 sm:py-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-sky-600 flex items-center justify-center shadow-lg shadow-blue-500/15">
                  <span className="text-lg font-bold text-white">
                    {firstName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                    {data?.profile?.fullName}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                    {data?.profile?.email}
                  </p>
                </div>
              </div>
            </div>
            <div className="px-4 py-3 sm:px-5 sm:py-4 space-y-3">
              <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                <div className="w-7 h-7 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="h-3.5 w-3.5" />
                </div>
                <span className="truncate">{data?.profile?.phone}</span>
              </div>
              {data?.visa?.targetCountry && (
                <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                  <div className="w-7 h-7 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center flex-shrink-0">
                    <Plane className="h-3.5 w-3.5" />
                  </div>
                  <span className="truncate">
                    {data.visa.targetCountry}
                    {data.visa.targetJob ? ` — ${data.visa.targetJob}` : ''}
                  </span>
                </div>
              )}
              <Link
                href="/user/settings"
                className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-primary)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--text-dim)] transition-all"
              >
                <Settings className="h-3.5 w-3.5" />
                Sozlamalar
              </Link>
            </div>
          </div>
          {data?.unreadMessages ? (
            <Link
              href="/user/messages"
              className="block bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] p-4 hover:border-violet-500/30 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-500/10 flex items-center justify-center relative">
                  <Bell className="h-4 w-4 text-violet-500" />
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-violet-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                    {data.unreadMessages}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Yangi xabarlar
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {data.unreadMessages} ta o&apos;qilmagan xabar
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--text-dim)] group-hover:text-violet-500 transition-colors" />
              </div>
            </Link>
          ) : null}
          <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                <AlertCircle className="h-4 w-4 text-amber-500" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)] mb-1">
                  Muhim eslatma
                </p>
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  Hujjatlaringizni o&apos;z vaqtida yuklang. Admin yuklagan
                  namuna hujjatlarga qarab to&apos;ldiring. Barcha majburiy
                  hujjatlar tasdiqlanishi kerak.
                </p>
              </div>
            </div>
          </div>
          <Link href="/user/payments" className="block">
            <div className="bg-[var(--bg-card)] rounded-2xl border border-[var(--border-primary)] p-4 sm:p-5 hover:border-emerald-500/30 transition-all group">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                  <CreditCard className="h-4 w-4 text-emerald-500" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    To&apos;lovlar
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Payme / Click
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-[var(--text-dim)] group-hover:text-emerald-500 transition-colors" />
              </div>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
