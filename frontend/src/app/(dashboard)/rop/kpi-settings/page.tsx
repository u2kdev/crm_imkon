'use client';

import { useEffect, useState, useCallback } from 'react';
import { Button, LoadingSpinner } from '@/components/ui';
import { ropApi } from '@/lib/api';
import {
  TrendingUp,
  Settings,
  Save,
  RefreshCw,
  Users,
  User,
  DollarSign,
  Plus,
  Trash2,
  Edit3,
  X,
  Headphones,
} from 'lucide-react';
interface KPISettings {
  minLeadsPerDay: number;
  targetConversionRate: number;
  bonusThreshold: number;
  penaltyThreshold: number;
  autoDistribution: boolean;
  highKpiMoreLeads: boolean;
}

interface OperatorRow {
  id: string;
  fullName: string;
  total: number;
  assigned: number;
  success: number;
  blocked: number;
  noAnswer: number;
  kpi: number;
  isActive?: boolean;
}

interface SalaryRule {
  id: string;
  months: number;
  amount: number;
}
const formatMoney = (n: number) =>
  n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const genId = () => Math.random().toString(36).slice(2, 10);

const DEFAULT_RULES: SalaryRule[] = [
  { id: genId(), months: 1, amount: 100000 },
  { id: genId(), months: 2, amount: 150000 },
  { id: genId(), months: 3, amount: 200000 },
];

export default function KPISettingsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [settings, setSettings] = useState<KPISettings>({
    minLeadsPerDay: 10,
    targetConversionRate: 30,
    bonusThreshold: 50,
    penaltyThreshold: 15,
    autoDistribution: true,
    highKpiMoreLeads: true,
  });
  const [operators, setOperators] = useState<OperatorRow[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  /* salary state */
  const [globalRules, setGlobalRules] = useState<SalaryRule[]>(
    DEFAULT_RULES.map((r) => ({ ...r })),
  );
  const [operatorSalaries, setOperatorSalaries] = useState<
    Record<string, SalaryRule[]>
  >({});
  const [editingSalaryOp, setEditingSalaryOp] = useState<string | null>(null);
  const [newRuleMonths, setNewRuleMonths] = useState(1);
  const [newRuleAmount, setNewRuleAmount] = useState(100000);
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [settingsRes, operatorsRes] = await Promise.all([
        ropApi.getKpiSettings().catch(() => ({ data: null })),
        ropApi.getOperators(),
      ]);

      if (settingsRes.data) {
        const s = settingsRes.data;
        setSettings((prev) => ({
          minLeadsPerDay: s.minLeadsPerDay ?? prev.minLeadsPerDay,
          targetConversionRate: s.targetConversionRate ?? prev.targetConversionRate,
          bonusThreshold: s.bonusThreshold ?? prev.bonusThreshold,
          penaltyThreshold: s.penaltyThreshold ?? prev.penaltyThreshold,
          autoDistribution: s.autoDistribution ?? prev.autoDistribution,
          highKpiMoreLeads: s.highKpiMoreLeads ?? prev.highKpiMoreLeads,
        }));
        if (s.globalRules) setGlobalRules(s.globalRules);
        if (s.operatorSalaries) setOperatorSalaries(s.operatorSalaries);
      }

      const raw = Array.isArray(operatorsRes.data) ? operatorsRes.data : [];
      const ops: OperatorRow[] = raw.map((op: any) => ({
        id: op.id,
        fullName:
          op.fullName ||
          `${op.firstName || ''} ${op.lastName || ''}`.trim() ||
          op.email ||
          '—',
        total: op.total ?? 0,
        assigned: op.assigned ?? 0,
        success: op.success ?? 0,
        blocked: op.blocked ?? 0,
        noAnswer: op.noAnswer ?? 0,
        kpi: op.kpi ?? 0,
        isActive: op.isActive,
      }));
      ops.sort((a, b) => b.kpi - a.kpi);
      setOperators(ops);
    } catch (err) {
      console.error('Error loading KPI data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async () => {
    setIsSaving(true);
    setSaveMsg('');
    try {
      await ropApi.updateKpiSettings({
        ...settings,
        globalRules,
        operatorSalaries,
      });
      setSaveMsg('✓ Saqlandi');
      setTimeout(() => setSaveMsg(''), 3000);
    } catch {
      setSaveMsg('Xatolik yuz berdi');
    } finally {
      setIsSaving(false);
    }
  };

  const getRulesFor = (opId: string): SalaryRule[] =>
    operatorSalaries[opId] || globalRules;

  const addRule = (target: 'global' | string) => {
    const rule: SalaryRule = { id: genId(), months: newRuleMonths, amount: newRuleAmount };
    if (target === 'global') {
      setGlobalRules((p) => [...p, rule].sort((a, b) => a.months - b.months));
    } else {
      setOperatorSalaries((p) => {
        const existing = p[target] || [...globalRules];
        return { ...p, [target]: [...existing, rule].sort((a, b) => a.months - b.months) };
      });
    }
  };

  const removeRule = (target: 'global' | string, ruleId: string) => {
    if (target === 'global') {
      setGlobalRules((p) => p.filter((r) => r.id !== ruleId));
    } else {
      setOperatorSalaries((p) => {
        const updated = (p[target] || []).filter((r) => r.id !== ruleId);
        if (!updated.length) {
          const copy = { ...p };
          delete copy[target];
          return copy;
        }
        return { ...p, [target]: updated };
      });
    }
  };

  const updateAmount = (target: 'global' | string, ruleId: string, amount: number) => {
    if (target === 'global') {
      setGlobalRules((p) => p.map((r) => (r.id === ruleId ? { ...r, amount } : r)));
    } else {
      setOperatorSalaries((p) => ({
        ...p,
        [target]: (p[target] || []).map((r) => (r.id === ruleId ? { ...r, amount } : r)),
      }));
    }
  };

  const resetToGlobal = (opId: string) => {
    setOperatorSalaries((p) => {
      const c = { ...p };
      delete c[opId];
      return c;
    });
    setEditingSalaryOp(null);
  };

  const customizeOp = (opId: string) => {
    if (!operatorSalaries[opId]) {
      setOperatorSalaries((p) => ({
        ...p,
        [opId]: globalRules.map((r) => ({ ...r, id: genId() })),
      }));
    }
    setEditingSalaryOp(opId);
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const salaryTarget = editingSalaryOp || 'global';
  const currentRules =
    salaryTarget === 'global' ? globalRules : (operatorSalaries[salaryTarget] || globalRules);
  const salaryLabel = editingSalaryOp
    ? operators.find((o) => o.id === editingSalaryOp)?.fullName || 'Operator'
    : 'Umumiy (barcha operatorlar uchun)';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            KPI Sozlamalari
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Operator samaradorligini baholash va to'lov parametrlari
          </p>
        </div>
        <div className="flex items-center gap-3">
          {saveMsg && (
            <span className={`text-sm font-medium ${saveMsg.startsWith('✓') ? 'text-[var(--econ-positive)]' : 'text-[var(--econ-negative)]'}`}>
              {saveMsg}
            </span>
          )}
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving ? <RefreshCw className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Saqlash
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--bg-card)] rounded-xl p-5 border border-[var(--border-primary)]">
          <div className="flex items-center gap-2 mb-4">
            <Settings className="h-5 w-5 text-[var(--text-dim)]" />
            <h3 className="text-sm font-medium text-[var(--text-primary)]">Asosiy sozlamalar</h3>
          </div>
          <div className="space-y-4">
            {([
              ['Kunlik minimum lidlar', 'minLeadsPerDay'],
              ['Maqsad konversiya (%)', 'targetConversionRate'],
              ['Bonus chegarasi (%)', 'bonusThreshold'],
              ['Jarima chegarasi (%)', 'penaltyThreshold'],
            ] as const).map(([label, key]) => (
              <div key={key}>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">{label}</label>
                <input
                  type="number"
                  value={settings[key]}
                  onChange={(e) => setSettings({ ...settings, [key]: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm"
                />
              </div>
            ))}

            <div className="pt-2 space-y-3">
              {([
                ['Avtomatik taqsimlash', 'autoDistribution'],
                ['Yuqori KPI → ko\'proq lid', 'highKpiMoreLeads'],
              ] as const).map(([label, key]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings[key]}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                    className="rounded border-[var(--border-primary)] text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]/40"
                  />
                  <span className="text-sm text-[var(--text-secondary)]">{label}</span>
                </label>
              ))}
              <p className="text-[11px] text-[var(--text-dim)] leading-relaxed pt-1">
                Yoqilganda yangi lidlar avtomatik ravishda eng kam yuklangan
                faol operatorga tayinlanadi. &ldquo;Yuqori KPI &rarr; ko&apos;proq
                lid&rdquo; yoqilganda yuqori KPI&apos;li operatorlar mutanosib
                ravishda ko&apos;proq lid oladi. Qo&apos;lda tayinlash ham
                mumkin.
              </p>
            </div>
          </div>
          <div className="mt-5 bg-[var(--accent-muted)] rounded-xl p-4 border border-[var(--accent-primary)]/40">
            <div className="flex items-start gap-3">
              <TrendingUp className="h-5 w-5 text-[var(--accent-primary)] mt-0.5" />
              <div>
                <p className="text-sm font-medium text-[var(--accent-primary)]">KPI hisoblash</p>
                <p className="text-xs text-[var(--accent-primary)] mt-1">
                  KPI = (Muvaffaqiyatli sotuvlar / Jami lidlar) × 100
                </p>
              </div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
          <div className="px-5 py-4 border-b border-[var(--border-primary)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-[var(--econ-positive)]" />
              <div>
                <h3 className="text-sm font-medium text-[var(--text-primary)]">Oylik to'lov sozlamalari</h3>
                <p className="text-[11px] text-[var(--text-dim)] mt-0.5">{salaryLabel}</p>
              </div>
            </div>
            {editingSalaryOp && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => resetToGlobal(editingSalaryOp)}
                  className="text-xs text-[var(--warning)] hover:text-[var(--warning)] flex items-center gap-1"
                >
                  <RefreshCw className="h-3 w-3" /> Umumiyga qaytarish
                </button>
                <button
                  onClick={() => setEditingSalaryOp(null)}
                  className="text-xs text-[var(--text-dim)] hover:text-[var(--text-muted)] flex items-center gap-1"
                >
                  <X className="h-3 w-3" /> Yopish
                </button>
              </div>
            )}
          </div>

          <div className="p-5 space-y-3">
            {currentRules.map((rule) => (
              <div key={rule.id} className="flex items-center gap-3 bg-[var(--bg-surface)] rounded-lg p-3 border border-[var(--border-primary)]">
                <div className="flex items-center gap-2 min-w-[80px]">
                  <span className="text-lg font-bold text-[var(--text-primary)]">{rule.months}</span>
                  <span className="text-xs text-[var(--text-dim)]">oy</span>
                </div>
                <div className="flex-1">
                  <input
                    type="number"
                    value={rule.amount}
                    onChange={(e) => updateAmount(salaryTarget, rule.id, Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm"
                    title={`${rule.months} oy uchun summa`}
                  />
                </div>
                <span className="text-xs text-[var(--text-dim)] min-w-[40px]">so'm</span>
                <button
                  onClick={() => removeRule(salaryTarget, rule.id)}
                  className="p-1 text-[var(--econ-negative)] hover:text-[var(--econ-negative)] hover:bg-[var(--error-soft)] rounded"
                  title="O'chirish"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-3 rounded-lg p-3 border border-dashed border-[var(--border-primary)]">
              <div className="flex items-center gap-1.5 min-w-[80px]">
                <input
                  type="number"
                  min={1}
                  max={36}
                  value={newRuleMonths}
                  onChange={(e) => setNewRuleMonths(Number(e.target.value))}
                  className="w-12 px-2 py-1 rounded border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm text-center"
                  title="Oy soni"
                />
                <span className="text-xs text-[var(--text-dim)]">oy</span>
              </div>
              <div className="flex-1">
                <input
                  type="number"
                  value={newRuleAmount}
                  onChange={(e) => setNewRuleAmount(Number(e.target.value))}
                  placeholder="Summa"
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] text-sm"
                />
              </div>
              <span className="text-xs text-[var(--text-dim)] min-w-[40px]">so'm</span>
              <button
                onClick={() => addRule(salaryTarget)}
                className="p-1.5 text-[var(--econ-positive)] hover:text-[var(--econ-positive)] hover:bg-[var(--success-soft)] rounded-lg border border-[var(--success)]/40"
                title="Qo'shish"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <p className="text-[11px] text-[var(--text-dim)] mt-2">
              Har bir oy uchun alohida summa belgilang. Qo'shimcha oy qo'shish uchun «+» tugmasini bosing.
            </p>
          </div>
        </div>
      </div>
      <div className="bg-[var(--bg-card)] rounded-xl border border-[var(--border-primary)]">
        <div className="px-5 py-4 border-b border-[var(--border-primary)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[var(--text-dim)]" />
            <h3 className="text-sm font-medium text-[var(--text-primary)]">Operatorlar reytingi</h3>
            <span className="text-xs text-[var(--text-dim)] ml-1">({operators.length} ta)</span>
          </div>
          <button
            onClick={fetchData}
            className="p-1.5 rounded-lg hover:bg-[var(--bg-surface)] text-[var(--text-dim)] hover:text-[var(--text-muted)] transition"
            title="Yangilash"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border-primary)]">
                <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3 w-24">#</th>
                <th className="text-left text-xs font-medium text-[var(--text-muted)] px-5 py-3">Operator</th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">Jami</th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">Muvaffaq</th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">Rad etilgan</th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">Konversiya</th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">KPI</th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3">Oylik to'lov</th>
                <th className="text-center text-xs font-medium text-[var(--text-muted)] px-5 py-3 w-14"></th>
              </tr>
            </thead>
            <tbody>
              {operators.map((op, idx) => {
                const convRate = op.total > 0 ? Math.round((op.success / op.total) * 100) : 0;
                const kpi = op.kpi;
                const kpiColor =
                  kpi >= settings.bonusThreshold
                    ? 'text-[var(--econ-positive)]'
                    : kpi <= settings.penaltyThreshold
                      ? 'text-[var(--econ-negative)]'
                      : 'text-[var(--text-muted)]';
                const kpiBg =
                  kpi >= settings.bonusThreshold
                    ? 'bg-[var(--success-soft)]'
                    : kpi <= settings.penaltyThreshold
                      ? 'bg-[var(--error-soft)]'
                      : 'bg-[var(--bg-surface)]';

                const opRules = getRulesFor(op.id);
                const hasCustom = !!operatorSalaries[op.id];
                const isEditing = editingSalaryOp === op.id;
                const initials = op.fullName
                  .split(' ')
                  .map((w) => w[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                const rankColors = [
                  'bg-[var(--warning-soft)] text-[var(--warning)] ring-[var(--warning)]/40',
                  'bg-[var(--bg-surface)] text-[var(--text-primary)] ring-gray-400/30',
                  'bg-[var(--warning-soft)] text-[var(--warning)] ring-[var(--warning)]/40',
                ];

                return (
                  <tr key={op.id} className={`border-b border-[var(--border-primary)]/50 transition ${isEditing ? 'bg-[var(--accent-muted)]' : 'hover:bg-[var(--bg-surface)]/50'}`}>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ring-1 ${
                            rankColors[idx] || 'bg-[var(--bg-surface)] text-[var(--text-dim)] ring-[var(--border-primary)]'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[var(--accent-primary)] to-[var(--accent-primary)] flex items-center justify-center ring-2 ring-[var(--accent-primary)]/40">
                          <Headphones className="h-3.5 w-3.5 text-white" />
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-3">
                      <div>
                        <p className="text-sm font-medium text-[var(--text-primary)]">{op.fullName}</p>
                        {hasCustom && <span className="text-[10px] text-[var(--warning)]">Maxsus to'lov</span>}
                      </div>
                    </td>

                    <td className="px-5 py-3 text-center">
                      <span className="text-sm text-[var(--text-muted)]">{op.total}</span>
                    </td>

                    <td className="px-5 py-3 text-center">
                      <span className="text-sm font-medium text-[var(--econ-positive)]">{op.success}</span>
                    </td>

                    <td className="px-5 py-3 text-center">
                      <span className="text-sm text-[var(--econ-negative)]">{op.blocked + op.noAnswer}</span>
                    </td>

                    <td className="px-5 py-3 text-center">
                      <span className="text-sm text-[var(--text-secondary)]">{convRate}%</span>
                    </td>

                    <td className="px-5 py-3 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-sm font-bold ${kpiColor} ${kpiBg}`}>
                        {kpi}%
                      </span>
                    </td>

                    <td className="px-5 py-3 text-center">
                      {isEditing ? (
                        <div className="space-y-1.5">
                          {opRules.map((r) => (
                            <div key={r.id} className="flex items-center gap-1.5 justify-center">
                              <span className="text-[11px] text-[var(--text-dim)] min-w-[28px] text-right">{r.months}oy:</span>
                              <input
                                type="number"
                                value={r.amount}
                                onChange={(e) => updateAmount(op.id, r.id, Number(e.target.value))}
                                className="w-24 px-2 py-1 rounded border border-[var(--accent-primary)]/40 bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs text-center focus:ring-1 focus:ring-[var(--accent-primary)]/40"
                                title={`${r.months} oy summa`}
                              />
                              <button
                                onClick={() => removeRule(op.id, r.id)}
                                className="p-0.5 text-[var(--econ-negative)] hover:text-[var(--econ-negative)] transition"
                                title="O'chirish"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                          <div className="flex items-center gap-1.5 justify-center pt-1">
                            <input
                              type="number"
                              min={1}
                              max={36}
                              value={newRuleMonths}
                              onChange={(e) => setNewRuleMonths(Number(e.target.value))}
                              className="w-10 px-1 py-1 rounded border border-dashed border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs text-center"
                              title="Oy soni"
                            />
                            <input
                              type="number"
                              value={newRuleAmount}
                              onChange={(e) => setNewRuleAmount(Number(e.target.value))}
                              className="w-24 px-2 py-1 rounded border border-dashed border-[var(--border-primary)] bg-[var(--bg-card)] text-[var(--text-primary)] text-xs text-center"
                              placeholder="Summa"
                              title="Yangi summa"
                            />
                            <button
                              onClick={() => addRule(op.id)}
                              className="p-0.5 text-[var(--econ-positive)] hover:text-[var(--econ-positive)] transition"
                              title="Qo'shish"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          {opRules.slice(0, 3).map((r) => (
                            <span key={r.id} className="inline-flex items-center gap-1 text-[11px] bg-[var(--bg-surface)] text-[var(--text-secondary)] px-1.5 py-0.5 rounded">
                              {r.months}oy: <b className="text-[var(--text-primary)]">{formatMoney(r.amount)}</b>
                            </span>
                          ))}
                          {opRules.length > 3 && (
                            <span className="text-[10px] text-[var(--text-dim)]">+{opRules.length - 3}</span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        {isEditing && hasCustom && (
                          <button
                            onClick={() => resetToGlobal(op.id)}
                            className="p-1 text-[var(--warning)] hover:text-[var(--warning)] transition"
                            title="Umumiyga qaytarish"
                          >
                            <RefreshCw className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          onClick={() => (isEditing ? setEditingSalaryOp(null) : customizeOp(op.id))}
                          className={`p-1.5 rounded-lg transition ${
                            isEditing
                              ? 'bg-[var(--accent-muted)] text-[var(--accent-primary)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--accent-primary)] hover:bg-[var(--accent-muted)]'
                          }`}
                          title={isEditing ? 'Yopish' : "To'lovni sozlash"}
                        >
                          {isEditing ? <X className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {operators.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-5 py-16 text-center text-[var(--text-muted)]">
                    <Users className="h-8 w-8 mx-auto mb-2 text-[var(--text-dim)]" />
                    <p>Operatorlar topilmadi</p>
                    <p className="text-xs text-[var(--text-dim)] mt-1">Avval operatorlar qo'shing</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
