'use client';

import { useEffect, useState, useCallback } from 'react';
import { LoadingSpinner } from '@/components/ui';
import { userApi } from '@/lib/api';
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  FileText,
  UserCheck,
  Shield,
  Upload,
  Search,
  Trophy,
  ArrowRight,
  ChevronDown,
} from 'lucide-react';
import Link from 'next/link';

interface Step {
  id: string;
  title: string;
  status: 'completed' | 'current' | 'pending';
}

interface ProgressData {
  currentStatus: string;
  steps: Step[];
  updatedAt?: string;
}

const stepDetails: Record<
  string,
  { description: string; icon: React.ElementType; tip: string }
> = {
  '1': {
    description: 'Arizangiz muvaffaqiyatli qabul qilindi',
    icon: FileText,
    tip: 'Arizangiz tizimga kiritildi',
  },
  '2': {
    description: "Operator arizangizni ko'rib chiqmoqda",
    icon: UserCheck,
    tip: "Operator ma'lumotlaringizni tekshirmoqda",
  },
  '3': {
    description: 'Admin arizangizni tasdiqlashi kerak',
    icon: Shield,
    tip: 'Admin tasdiqlashi kutilmoqda',
  },
  '4': {
    description: 'Kerakli hujjatlarni yuklang',
    icon: Upload,
    tip: "Hujjatlar bo'limiga o'ting va yuklang",
  },
  '5': {
    description: 'Hujjatlaringiz tekshirilmoqda',
    icon: Search,
    tip: "Mutaxassis hujjatlarni ko'rib chiqmoqda",
  },
  '6': {
    description: 'Jarayon muvaffaqiyatli yakunlandi',
    icon: Trophy,
    tip: 'Tabriklaymiz! Jarayon yakunlandi',
  },
};

export default function UserProgressPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [progressData, setProgressData] = useState<ProgressData | null>(null);
  const [expandedStep, setExpandedStep] = useState<string | null>(null);

  const fetchProgress = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await userApi.getProgress();
      setProgressData(response.data);
    } catch (err) {
      console.error('Error loading progress:', err);
      try {
        const dashRes = await userApi.getDashboard();
        const status = dashRes.data?.visa?.status || 'pending';
        const steps: Step[] = [
          { id: '1', title: 'Ariza topshirildi', status: 'completed' },
          {
            id: '2',
            title: 'Operator tekshiruvi',
            status: status === 'pending' ? 'current' : 'completed',
          },
          {
            id: '3',
            title: 'Admin tasdiqlashi',
            status:
              status === 'processing'
                ? 'current'
                : status === 'approved'
                  ? 'completed'
                  : 'pending',
          },
          { id: '4', title: 'Hujjatlar yuklash', status: 'pending' },
          { id: '5', title: 'Hujjatlar tekshiruvi', status: 'pending' },
          { id: '6', title: 'Yakunlandi', status: 'pending' },
        ];
        setProgressData({
          currentStatus: status,
          steps,
          updatedAt: new Date().toISOString(),
        });
      } catch {}
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProgress();
  }, [fetchProgress]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const steps = progressData?.steps || [];
  const completedSteps = steps.filter((s) => s.status === 'completed').length;
  const currentStepIndex = steps.findIndex((s) => s.status === 'current');
  const progressPercent =
    steps.length > 0 ? Math.round((completedSteps / steps.length) * 100) : 0;

  return (
    <div className="space-y-3 max-w-4xl mx-auto">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border-primary)]"
        style={{ background: 'var(--bg-card)', boxShadow: 'var(--shadow-sm)' }}
      >
        <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.04] to-[var(--accent-primary)]/[0.02]" />
        <div className="absolute -right-5 top-10 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--accent-primary)]/[0.03] to-[var(--accent-primary)]/[0.01]" />

        <div className="relative px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center shadow-lg  ring-2 ring-[var(--accent-primary)]/40 flex-shrink-0">
                <Trophy className="h-4.5 w-4.5 sm:h-5 sm:w-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight leading-none">
                  Jarayon
                </h1>
                <p className="text-[11px] text-[var(--text-dim)] mt-1 font-medium">
                  Arizangiz bosqichlari va holati
                </p>
              </div>
            </div>
            <button
              onClick={fetchProgress}
              className="p-2 rounded-lg border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Yangilash"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div>
            <p className="text-[10px] sm:text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Umumiy jarayon
            </p>
            <div className="flex items-baseline gap-1.5 sm:gap-2 mt-1">
              <span className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                {progressPercent}%
              </span>
              <span className="text-xs sm:text-sm text-[var(--text-muted)]">
                yakunlangan
              </span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] sm:text-xs text-[var(--text-muted)]">
              Bajarilgan
            </p>
            <p className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
              {completedSteps}
              <span className="text-[var(--text-muted)] text-base">
                /{steps.length}
              </span>
            </p>
          </div>
        </div>

        <div className="h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--success-soft)] rounded-full transition-[width] duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex items-center justify-between mt-3 sm:mt-4">
          {steps.map((step, i) => (
            <div key={step.id} className="flex items-center flex-1">
              <div
                className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center text-[8px] sm:text-[9px] font-bold flex-shrink-0 ${
                  step.status === 'completed'
                    ? 'bg-[var(--success-soft)] text-[var(--econ-positive)]'
                    : step.status === 'current'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] ring-1 ring-[var(--border-primary)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-dim)]'
                }`}
              >
                {step.status === 'completed' ? (
                  <CheckCircle2 className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                ) : (
                  i + 1
                )}
              </div>
              {i < steps.length - 1 && (
                <div
                  className={`flex-1 h-px mx-1 ${step.status === 'completed' ? 'bg-[var(--success-soft)]' : 'bg-[var(--border-primary)]'}`}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-b border-[var(--border-primary)]">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">
            Bosqichlar
          </h3>
        </div>
        <div className="p-3 sm:p-5 space-y-0">
          {steps.map((step, index) => {
            const detail = stepDetails[step.id] || stepDetails['1'];
            const StepIcon = detail.icon;
            const isExpanded = expandedStep === step.id;

            return (
              <div key={step.id} className="relative">
                {index < steps.length - 1 && (
                  <div
                    className={`absolute left-[15px] sm:left-[18px] top-[40px] sm:top-[44px] w-px h-[calc(100%-14px)] sm:h-[calc(100%-16px)] ${
                      step.status === 'completed'
                        ? 'bg-[var(--success-soft)]'
                        : 'bg-[var(--border-primary)]'
                    }`}
                  />
                )}

                <button
                  onClick={() => setExpandedStep(isExpanded ? null : step.id)}
                  className={`w-full flex items-start gap-2.5 sm:gap-3.5 p-2.5 sm:p-3 rounded-lg transition-colors ${
                    step.status === 'current'
                      ? 'bg-[var(--bg-surface)]'
                      : isExpanded
                        ? 'bg-[var(--bg-surface)]'
                        : 'hover:bg-[var(--bg-surface)]'
                  }`}
                >
                  <div
                    className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                      step.status === 'completed'
                        ? 'bg-[var(--success-soft)]'
                        : step.status === 'current'
                          ? 'bg-[var(--bg-card)] border border-[var(--border-primary)]'
                          : 'bg-[var(--bg-surface)]'
                    }`}
                  >
                    {step.status === 'completed' ? (
                      <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
                    ) : step.status === 'current' ? (
                      <StepIcon className="h-4 w-4 text-[var(--text-primary)]" />
                    ) : (
                      <span className="text-xs font-medium text-[var(--text-dim)]">
                        {index + 1}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 pt-0.5 text-left">
                    <div className="flex items-center justify-between">
                      <h4
                        className={`text-sm font-medium ${
                          step.status === 'completed'
                            ? 'text-[var(--text-primary)]'
                            : step.status === 'current'
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {step.title}
                      </h4>
                      <div className="flex items-center gap-2">
                        {step.status === 'completed' && (
                          <span className="text-[10px] font-medium text-[var(--econ-positive)]">
                            Bajarildi
                          </span>
                        )}
                        {step.status === 'current' && (
                          <span className="flex items-center gap-1 text-[10px] font-medium text-[var(--text-primary)]">
                            <Clock className="h-3 w-3" /> Hozirgi
                          </span>
                        )}
                        <ChevronDown
                          className={`h-3.5 w-3.5 text-[var(--text-dim)] transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        />
                      </div>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {detail.description}
                    </p>
                  </div>
                </button>

                {isExpanded && (
                  <div className="ml-[42px] sm:ml-[52px] mt-1 mb-3 p-2.5 sm:p-3 bg-[var(--bg-surface)] rounded-lg border border-[var(--border-primary)]">
                    <p className="text-xs text-[var(--text-muted)]">
                      {detail.tip}
                    </p>
                    {step.status === 'current' && step.id === '4' && (
                      <Link
                        href="/user/documents"
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:underline"
                      >
                        <Upload className="h-3 w-3" />
                        Hujjatlarni yuklash <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {currentStepIndex >= 0 && (
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)] p-3 sm:p-4">
          <div className="flex items-start gap-3">
            <Clock className="h-4 w-4 text-[var(--text-muted)] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Hozirgi bosqich: {steps[currentStepIndex]?.title}
              </p>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {stepDetails[steps[currentStepIndex]?.id]?.tip}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
