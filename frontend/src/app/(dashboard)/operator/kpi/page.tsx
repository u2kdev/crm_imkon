'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Button, LoadingSpinner } from '@/components/ui';
import { operatorApi } from '@/lib/api';
import {
  TrendingUp,
  Target,
  CheckCircle2,
  XCircle,
  Phone,
  Clock,
  Award,
  BarChart3,
} from 'lucide-react';

interface KPIData {
  totalLeads: number;
  successLeads: number;
  noAnswerLeads: number;
  blockedLeads: number;
  reprocessLeads: number;
  conversionRate: number;
  kpiScore: number;
  rank: number;
  totalOperators: number;
  dailyStats: {
    date: string;
    leads: number;
    success: number;
  }[];
  monthlyTarget: number;
  monthlyAchieved: number;
}

export default function OperatorKPIPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [kpiData, setKpiData] = useState<KPIData | null>(null);
  const [period, setPeriod] = useState('month');

  const fetchKPI = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await operatorApi.getKpi();
      const stats = response.data || {};

      const totalLeads = stats.totalLeads || 0;
      const successLeads = stats.successLeads || 0;
      const conversionRate =
        stats.conversionRate ??
        (totalLeads > 0 ? (successLeads / totalLeads) * 100 : 0);

      setKpiData({
        totalLeads,
        successLeads,
        noAnswerLeads: stats.noAnswerLeads || 0,
        blockedLeads: stats.blockedLeads || 0,
        reprocessLeads: stats.reprocessLeads || 0,
        conversionRate: Number(Number(conversionRate).toFixed(1)),
        kpiScore: stats.kpiScore || Number(Number(conversionRate).toFixed(1)),
        rank: stats.rank || 0,
        totalOperators: stats.totalOperators || 0,
        dailyStats: stats.dailyStats || [],
        monthlyTarget: stats.monthlyTarget || 0,
        monthlyAchieved: stats.monthlyAchieved || successLeads,
      });
    } catch (err) {
      console.error('Error loading KPI:', err);
    } finally {
      setIsLoading(false);
    }
  }, [period]);

  useEffect(() => {
    fetchKPI();
  }, [fetchKPI]);

  const progressPercent = useMemo(() => {
    if (!kpiData?.monthlyTarget) return 0;
    return Math.min(
      100,
      (kpiData.monthlyAchieved / kpiData.monthlyTarget) * 100,
    );
  }, [kpiData?.monthlyTarget, kpiData?.monthlyAchieved]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            Mening KPI
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Samaradorlik ko'rsatkichlari
          </p>
        </div>
        <select
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className="px-4 py-2 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-surface)] text-sm"
        >
          <option value="week">Hafta</option>
          <option value="month">Oy</option>
          <option value="quarter">Chorak</option>
        </select>
      </div>
      <div className="bg-gradient-to-r from-[var(--accent-primary)] to-[var(--accent-primary)] rounded-xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[var(--accent-primary)] text-sm">KPI Ball</p>
            <p className="text-5xl font-bold mt-2">{kpiData?.kpiScore || 0}%</p>
            <p className="text-[var(--accent-primary)] text-sm mt-2">
              {kpiData?.rank ? `Reyting: #${kpiData.rank}` : ''}
            </p>
          </div>
          <div className="w-24 h-24 rounded-full bg-white/20 flex items-center justify-center">
            <Award className="h-12 w-12" />
          </div>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">
            Oylik maqsad
          </h3>
          <span className="text-sm text-[var(--text-muted)]">
            {kpiData?.monthlyAchieved || 0} / {kpiData?.monthlyTarget || 0} lid
          </span>
        </div>
        <div className="h-3 bg-[var(--bg-surface)] rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[var(--success)] to-[var(--success)] rounded-full transition-[width] duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <p className="text-xs text-[var(--text-muted)] mt-2">
          {progressPercent.toFixed(0)}% bajarildi
        </p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Jami lidlar
            </span>
            <Target className="h-4 w-4 text-[var(--accent-primary)]" />
          </div>
          <p className="text-2xl font-semibold text-[var(--text-primary)]">
            {kpiData?.totalLeads || 0}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Muvaffaqiyatli
            </span>
            <CheckCircle2 className="h-4 w-4 text-[var(--econ-positive)]" />
          </div>
          <p className="text-2xl font-semibold text-[var(--econ-positive)]">
            {kpiData?.successLeads || 0}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Javob yo'q
            </span>
            <Phone className="h-4 w-4 text-[var(--warning)]" />
          </div>
          <p className="text-2xl font-semibold text-[var(--warning)]">
            {kpiData?.noAnswerLeads || 0}
          </p>
        </div>

        <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[var(--text-muted)] uppercase tracking-wide">
              Bloklangan
            </span>
            <XCircle className="h-4 w-4 text-[var(--econ-negative)]" />
          </div>
          <p className="text-2xl font-semibold text-[var(--econ-negative)]">
            {kpiData?.blockedLeads || 0}
          </p>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-[var(--text-primary)]">
            Konversiya taqsimoti
          </h3>
          <BarChart3 className="h-4 w-4 text-[var(--text-dim)]" />
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[var(--text-muted)] flex items-center gap-2">
                <CheckCircle2 className="h-3 w-3 text-[var(--econ-positive)]" />
                Muvaffaqiyatli
              </span>
              <span className="font-medium text-[var(--text-primary)]">
                {kpiData?.conversionRate || 0}%
              </span>
            </div>
            <div className="h-2 bg-[var(--bg-surface)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--success-soft)] rounded-full transition-[width] duration-700"
                style={{ width: `${kpiData?.conversionRate || 0}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[var(--text-muted)] flex items-center gap-2">
                <Phone className="h-3 w-3 text-[var(--warning)]" />
                Javob yo'q
              </span>
              <span className="font-medium text-[var(--text-primary)]">
                {kpiData?.totalLeads
                  ? (
                      (kpiData.noAnswerLeads / kpiData.totalLeads) *
                      100
                    ).toFixed(1)
                  : 0}
                %
              </span>
            </div>
            <div className="h-2 bg-[var(--bg-surface)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--warning-soft)] rounded-full transition-[width] duration-700"
                style={{
                  width: `${kpiData?.totalLeads ? (kpiData.noAnswerLeads / kpiData.totalLeads) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[var(--text-muted)] flex items-center gap-2">
                <Clock className="h-3 w-3 text-[var(--warning)]" />
                Qayta ishlash
              </span>
              <span className="font-medium text-[var(--text-primary)]">
                {kpiData?.totalLeads
                  ? (
                      (kpiData.reprocessLeads / kpiData.totalLeads) *
                      100
                    ).toFixed(1)
                  : 0}
                %
              </span>
            </div>
            <div className="h-2 bg-[var(--bg-surface)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--warning-soft)] rounded-full transition-[width] duration-700"
                style={{
                  width: `${kpiData?.totalLeads ? (kpiData.reprocessLeads / kpiData.totalLeads) * 100 : 0}%`,
                }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[var(--text-muted)] flex items-center gap-2">
                <XCircle className="h-3 w-3 text-[var(--econ-negative)]" />
                Bloklangan
              </span>
              <span className="font-medium text-[var(--text-primary)]">
                {kpiData?.totalLeads
                  ? ((kpiData.blockedLeads / kpiData.totalLeads) * 100).toFixed(
                      1,
                    )
                  : 0}
                %
              </span>
            </div>
            <div className="h-2 bg-[var(--bg-surface)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--error-soft)] rounded-full transition-[width] duration-700"
                style={{
                  width: `${kpiData?.totalLeads ? (kpiData.blockedLeads / kpiData.totalLeads) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="bg-[var(--accent-muted)] rounded-xl p-4 border border-[var(--accent-primary)]/40">
        <div className="flex items-start gap-3">
          <TrendingUp className="h-5 w-5 text-[var(--accent-primary)] mt-0.5" />
          <div>
            <p className="text-sm font-medium text-[var(--accent-primary)]">
              KPI hisoblash formulasi
            </p>
            <p className="text-xs text-[var(--accent-primary)] mt-1">
              KPI = (Muvaffaqiyatli sotuvlar / Jami lidlar) × 100. Admin reject
              qilgan lidlar KPI ga ta'sir qilmaydi.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
