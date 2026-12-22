export interface DistributionCandidate {
  operatorId: string;
  ropId: string;
  /** Leads currently waiting for the operator (status assigned_to_operator). */
  activeLeads: number;
  /** Lifetime leads assigned to the operator. */
  totalLeads: number;
  /** Success rate 0..100. */
  kpi: number;
  lastAssignedAt: Date | null;
  /** ROP setting: give higher-KPI operators proportionally more leads. */
  highKpiMoreLeads: boolean;
}

function clampKpi(kpi: number): number {
  if (!Number.isFinite(kpi)) return 0;
  return Math.max(0, Math.min(100, kpi));
}

/**
 * Relative capacity (%) used for load comparison.
 * With highKpiMoreLeads: KPI 0 -> 100, KPI 50 -> 150, KPI 100 -> 200.
 */
export function distributionWeightPct(candidate: DistributionCandidate): number {
  return candidate.highKpiMoreLeads ? 100 + clampKpi(candidate.kpi) : 100;
}

/**
 * Deterministic auto-distribution pick.
 * 1. Lowest normalized load: activeLeads / weight (higher KPI can hold more active leads).
 * 2. Fewer lifetime leads (fairness).
 * 3. Least recently assigned.
 * 4. operatorId lexical order (stable result for identical inputs).
 */
export function pickOperatorForLead<T extends DistributionCandidate>(
  candidates: T[],
): T | null {
  if (!candidates || candidates.length === 0) return null;

  const sorted = [...candidates].sort((a, b) => {
    const wa = distributionWeightPct(a);
    const wb = distributionWeightPct(b);

    // a.active / wa vs b.active / wb, compared without floating point
    const loadDiff = a.activeLeads * wb - b.activeLeads * wa;
    if (loadDiff !== 0) return loadDiff;

    if (a.totalLeads !== b.totalLeads) return a.totalLeads - b.totalLeads;

    const ta = a.lastAssignedAt ? a.lastAssignedAt.getTime() : 0;
    const tb = b.lastAssignedAt ? b.lastAssignedAt.getTime() : 0;
    if (ta !== tb) return ta - tb;

    return a.operatorId.localeCompare(b.operatorId);
  });

  return sorted[0];
}
