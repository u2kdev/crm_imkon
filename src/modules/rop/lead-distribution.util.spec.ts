import {
  DistributionCandidate,
  distributionWeightPct,
  pickOperatorForLead,
} from './lead-distribution.util';

function candidate(overrides: Partial<DistributionCandidate> = {}): DistributionCandidate {
  return {
    operatorId: 'op-a',
    ropId: 'rop-1',
    activeLeads: 0,
    totalLeads: 0,
    kpi: 0,
    lastAssignedAt: null,
    highKpiMoreLeads: true,
    ...overrides,
  };
}

describe('pickOperatorForLead', () => {
  it('returns null when there are no active operators', () => {
    expect(pickOperatorForLead([])).toBeNull();
  });

  it('prefers the operator with the lowest active load', () => {
    const pick = pickOperatorForLead([
      candidate({ operatorId: 'busy', activeLeads: 3 }),
      candidate({ operatorId: 'free', activeLeads: 0 }),
      candidate({ operatorId: 'mid', activeLeads: 1 }),
    ]);
    expect(pick?.operatorId).toBe('free');
  });

  it('gives higher-KPI operators proportionally more leads when enabled', () => {
    const list = [
      candidate({ operatorId: 'high', kpi: 100, activeLeads: 1 }),
      candidate({ operatorId: 'low', kpi: 0, activeLeads: 1 }),
    ];
    // high: load 1 / weight 2.0 = 0.5, low: load 1 / weight 1.0 = 1.0
    expect(pickOperatorForLead(list)?.operatorId).toBe('high');
    expect(distributionWeightPct(list[0])).toBe(200);
  });

  it('ignores KPI when highKpiMoreLeads is off', () => {
    const pick = pickOperatorForLead([
      candidate({ operatorId: 'high', kpi: 100, activeLeads: 1, highKpiMoreLeads: false }),
      candidate({ operatorId: 'low', kpi: 0, activeLeads: 1, highKpiMoreLeads: false }),
    ]);
    // Equal load -> tie-break by totalLeads (both 0), lastAssignedAt (null), id
    expect(pick?.operatorId).toBe('high');
  });

  it('balances a KPI-weighted pair in the expected 2:1 ratio over a sequence', () => {
    const ops = [
      candidate({ operatorId: 'high', kpi: 100, activeLeads: 0 }),
      candidate({ operatorId: 'low', kpi: 0, activeLeads: 0 }),
    ];
    const counts: Record<string, number> = { high: 0, low: 0 };
    const active = new Map(ops.map((o) => [o.operatorId, 0]));
    for (let i = 0; i < 30; i++) {
      const pool = ops.map((o) => ({ ...o, activeLeads: active.get(o.operatorId)! }));
      const pick = pickOperatorForLead(pool)!;
      counts[pick.operatorId]++;
      active.set(pick.operatorId, active.get(pick.operatorId)! + 1);
    }
    expect(counts.high).toBe(20);
    expect(counts.low).toBe(10);
  });

  it('breaks ties by lifetime total then oldest lastAssignedAt then operatorId', () => {
    const t1 = new Date('2026-01-01T10:00:00Z');
    const t2 = new Date('2026-01-02T10:00:00Z');

    expect(
      pickOperatorForLead([
        candidate({ operatorId: 'op-b', totalLeads: 10 }),
        candidate({ operatorId: 'op-a', totalLeads: 2 }),
      ])?.operatorId,
    ).toBe('op-a');

    expect(
      pickOperatorForLead([
        candidate({ operatorId: 'op-a', lastAssignedAt: t2 }),
        candidate({ operatorId: 'op-b', lastAssignedAt: t1 }),
      ])?.operatorId,
    ).toBe('op-b');

    expect(
      pickOperatorForLead([
        candidate({ operatorId: 'op-b' }),
        candidate({ operatorId: 'op-a' }),
      ])?.operatorId,
    ).toBe('op-a');
  });

  it('does not depend on input order', () => {
    const input = [
      candidate({ operatorId: 'b', activeLeads: 2, totalLeads: 5 }),
      candidate({ operatorId: 'a', activeLeads: 2, totalLeads: 5 }),
      candidate({ operatorId: 'c', activeLeads: 1, totalLeads: 9 }),
    ];
    const reversed = [...input].reverse();
    expect(pickOperatorForLead(input)?.operatorId).toBe('c');
    expect(pickOperatorForLead(reversed)?.operatorId).toBe('c');
  });
});
