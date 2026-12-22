import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { User } from '../core/users/entities';
import { Lead } from '../core/leads/entities';
import { Role } from '../../common/constants/roles.constant';
import { SalaryRateHistory } from './entities';
import { localMonthStart, localMonthEnd } from '../../common/utils/date.util';

export interface SalaryRule {
  months: number;
  amount: number;
}

export interface OperatorRateResolution {
  salary: number;
  bonusPerLead: number;
  salaryRules: SalaryRule[];
  workMonths: number;
}

export interface SalaryHistoryMonth {
  month: string;
  label: string;
  dateFrom: string;
  dateTo: string;
  successCount: number;
  bonusPerLead: number;
  bonus: number;
  salary: number;
  total: number;
  isCurrent: boolean;
}

const MONTH_NAMES = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

/**
 * Statuses that prove the lead passed ROP verification (or further).
 * Used as a safe legacy fallback when `counted_for_kpi` was not set yet.
 */
const VERIFIED_SUCCESS_STATUSES = [
  'assigned_to_admin',
  'in_progress',
  'waiting_documents',
  'successfully',
  'contract_given',
  'deposit_paid',
  'submitted_migration',
  'permit_received',
  'visa_submitted',
  'visa_ready',
  'departed',
];

const REJECTED_STATUSES = [
  'reject_by_admin',
  'payment_returned',
  'blocked',
  'cancelled',
  'reprocess',
];

const VERIFIED_IN = VERIFIED_SUCCESS_STATUSES.map((s) => `'${s}'`).join(',');
const REJECTED_IN = REJECTED_STATUSES.map((s) => `'${s}'`).join(',');

/**
 * BUG-03: single source of truth for salary / bonus calculation.
 *
 * Rules:
 *  - Only leads counted for KPI (`counted_for_kpi = true`, set when ROP
 *    verifies the lead) count toward the bonus. Self-marked
 *    `success_by_operator` without ROP verification does NOT count.
 *  - Soft-deleted leads (`deleted_at IS NOT NULL`) and rejected leads are
 *    excluded.
 *  - Conversion date is `assigned_to_admin_at` (when ROP verified), not the
 *    moment the operator pressed the button.
 *  - Rates come from an immutable history table (`salary_rate_history`) so
 *    changing salary/rate never rewrites past months.
 */
@Injectable()
export class PayrollService implements OnModuleInit {
  private readonly logger = new Logger(PayrollService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Lead)
    private readonly leadRepository: Repository<Lead>,
    @InjectRepository(SalaryRateHistory)
    private readonly rateHistoryRepository: Repository<SalaryRateHistory>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * BUG-03: ensure the rate-history table exists on deployments without
   * TypeORM synchronize (project runs with synchronize: false).
   */
  async onModuleInit(): Promise<void> {
    try {
      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS salary_rate_history (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id uuid NOT NULL,
          salary numeric(12,2) NOT NULL DEFAULT 0,
          bonus_per_lead numeric(12,2) NOT NULL DEFAULT 0,
          changed_by_id uuid NULL,
          effective_from timestamptz NOT NULL DEFAULT now(),
          created_at timestamptz NOT NULL DEFAULT now()
        )
      `);
      await this.dataSource.query(
        `CREATE INDEX IF NOT EXISTS idx_salary_rate_history_user_effective ON salary_rate_history (user_id, effective_from)`,
      );
    } catch (err) {
      this.logger.warn(
        `salary_rate_history table check failed: ${(err as Error).message}`,
      );
    }
  }

  /** Resolve the operator's current salary/bonus rate (CEO + ROP + Operator share this). */
  resolveOperatorRate(
    operator: User,
    supervisor?: Pick<User, 'id' | 'kpiSettings'> | null,
  ): OperatorRateResolution {
    const now = new Date();
    const startDate = new Date(operator.createdAt);
    const workMonths = Math.max(
      1,
      Math.ceil(
        (now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30),
      ),
    );

    const ropKpiSettings: Record<string, any> = supervisor?.kpiSettings || {};
    const operatorSalaries = ropKpiSettings.operatorSalaries || {};
    const globalRules = ropKpiSettings.globalRules || [];
    const salaryRules: SalaryRule[] = (
      operatorSalaries[operator.id] || globalRules
    ) as SalaryRule[];

    const sortedRules = [...salaryRules].sort((a, b) => a.months - b.months);
    let currentRule = sortedRules[sortedRules.length - 1];
    for (const rule of sortedRules) {
      if (workMonths <= rule.months) {
        currentRule = rule;
        break;
      }
    }

    // Priority: operator's own kpiSettings.bonusPerLead > ROP salary rules
    const operatorOwnBonus = operator.kpiSettings?.bonusPerLead
      ? Number(operator.kpiSettings.bonusPerLead)
      : 0;
    const bonusPerLead = operatorOwnBonus || Number(currentRule?.amount) || 0;

    return {
      salary: operator.salary ? Number(operator.salary) : 0,
      bonusPerLead,
      salaryRules: sortedRules,
      workMonths,
    };
  }

  /** Load user + supervisor and resolve the effective rate. */
  async resolveRateForUser(
    userId: string,
  ): Promise<OperatorRateResolution | null> {
    const user = await this.userRepository.findOne({
      where: { id: userId },
      select: ['id', 'salary', 'kpiSettings', 'createdAt', 'supervisorId'],
    });
    if (!user) return null;
    let supervisor: User | null = null;
    if (user.supervisorId) {
      supervisor = await this.userRepository.findOne({
        where: { id: user.supervisorId },
        select: ['id', 'kpiSettings'],
      });
    }
    return this.resolveOperatorRate(user, supervisor);
  }

  /**
   * Record a salary/bonus rate change. The first change also writes a
   * baseline row with the previous values so past months stay intact.
   */
  async recordRateChange(params: {
    userId: string;
    changedById?: string | null;
    oldSalary: number;
    oldBonusPerLead: number;
    newSalary: number;
    newBonusPerLead: number;
    effectiveFrom?: Date;
  }): Promise<void> {
    const {
      userId,
      changedById = null,
      oldSalary,
      oldBonusPerLead,
      newSalary,
      newBonusPerLead,
      effectiveFrom = new Date(),
    } = params;

    const existingCount = await this.rateHistoryRepository.count({
      where: { userId },
    });

    if (existingCount === 0) {
      await this.rateHistoryRepository.save(
        this.rateHistoryRepository.create({
          userId,
          salary: Number(oldSalary) || 0,
          bonusPerLead: Number(oldBonusPerLead) || 0,
          changedById,
          effectiveFrom: new Date(0),
        }),
      );
    }

    await this.rateHistoryRepository.save(
      this.rateHistoryRepository.create({
        userId,
        salary: Number(newSalary) || 0,
        bonusPerLead: Number(newBonusPerLead) || 0,
        changedById,
        effectiveFrom,
      }),
    );
  }

  /**
   * When ROP/CEO edits globalRules or operatorSalaries, snapshot the effective
   * bonus of every affected operator so historical months don't change.
   */
  async recordRopRuleChanges(params: {
    ropId: string;
    changedById?: string | null;
    oldSettings: Record<string, any>;
    newSettings: Record<string, any>;
  }): Promise<void> {
    const { ropId, changedById = null, oldSettings, newSettings } = params;
    const operators = await this.userRepository.find({
      where: { role: Role.OPERATOR, supervisorId: ropId },
      select: ['id', 'salary', 'kpiSettings', 'createdAt', 'supervisorId'],
    });
    if (operators.length === 0) return;

    const oldRop = { id: ropId, kpiSettings: oldSettings } as any;
    const newRop = { id: ropId, kpiSettings: newSettings } as any;

    for (const op of operators) {
      const oldRate = this.resolveOperatorRate(op, oldRop);
      const newRate = this.resolveOperatorRate(op, newRop);
      if (Number(oldRate.bonusPerLead) === Number(newRate.bonusPerLead)) {
        continue;
      }
      const salary = op.salary ? Number(op.salary) : 0;
      await this.recordRateChange({
        userId: op.id,
        changedById,
        oldSalary: salary,
        oldBonusPerLead: oldRate.bonusPerLead,
        newSalary: salary,
        newBonusPerLead: newRate.bonusPerLead,
      });
    }
  }

  /** Counted leads per month (conversion date = ROP verification date). */
  async getCountedSuccessByMonth(
    operatorId: string,
    sinceDate: Date,
  ): Promise<Map<string, number>> {
    const rows: { month: string; cnt: string }[] =
      await this.leadRepository.query(
        `SELECT TO_CHAR(COALESCE(l.assigned_to_admin_at, l.updated_at), 'YYYY-MM') AS month,
                COUNT(DISTINCT l.id)::text AS cnt
         FROM leads l
         WHERE l.deleted_at IS NULL
           AND l.operator_id = $1
           AND (
             l.counted_for_kpi = true
             OR l.status IN (${VERIFIED_IN})
           )
           AND l.status NOT IN (${REJECTED_IN})
           AND COALESCE(l.assigned_to_admin_at, l.updated_at) >= $2
         GROUP BY TO_CHAR(COALESCE(l.assigned_to_admin_at, l.updated_at), 'YYYY-MM')`,
        [operatorId, sinceDate],
      );
    const map = new Map<string, number>();
    for (const row of rows) {
      map.set(row.month, parseInt(row.cnt || '0', 10));
    }
    return map;
  }

  /** Counted success leads for a single operator within [start, endExclusive). */
  async getCountedSuccessInRange(
    operatorId: string,
    start: Date,
    endExclusive: Date,
  ): Promise<number> {
    const rows: { cnt: string }[] = await this.leadRepository.query(
      `SELECT COUNT(DISTINCT l.id)::text AS cnt
       FROM leads l
       WHERE l.deleted_at IS NULL
         AND l.operator_id = $1
         AND (
           l.counted_for_kpi = true
           OR l.status IN (${VERIFIED_IN})
         )
         AND l.status NOT IN (${REJECTED_IN})
         AND COALESCE(l.assigned_to_admin_at, l.updated_at) >= $2
         AND COALESCE(l.assigned_to_admin_at, l.updated_at) < $3`,
      [operatorId, start, endExclusive],
    );
    return parseInt(rows?.[0]?.cnt || '0', 10);
  }

  /** Batch version of getCountedSuccessInRange for KPI dashboards. */
  async getCountedSuccessByOperator(
    operatorIds: string[],
    start: Date,
    endExclusive: Date,
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (operatorIds.length === 0) return map;

    const rows: { operator_id: string; cnt: string }[] =
      await this.leadRepository.query(
        `SELECT l.operator_id, COUNT(DISTINCT l.id)::text AS cnt
         FROM leads l
         WHERE l.deleted_at IS NULL
           AND l.operator_id = ANY($1::uuid[])
           AND (
             l.counted_for_kpi = true
             OR l.status IN (${VERIFIED_IN})
           )
           AND l.status NOT IN (${REJECTED_IN})
           AND COALESCE(l.assigned_to_admin_at, l.updated_at) >= $2
           AND COALESCE(l.assigned_to_admin_at, l.updated_at) < $3
         GROUP BY l.operator_id`,
        [operatorIds, start, endExclusive],
      );
    for (const row of rows) {
      map.set(row.operator_id, parseInt(row.cnt || '0', 10));
    }
    return map;
  }

  /** Counted lead ids for the success-leads list (same logic as salary). */
  async getCountedLeadIds(
    operatorId: string,
    dateFrom: string,
    dateTo: string,
  ): Promise<string[]> {
    const rows: { lead_id: string }[] = await this.leadRepository.query(
      `SELECT DISTINCT l.id AS lead_id
       FROM leads l
       WHERE l.deleted_at IS NULL
         AND l.operator_id = $1
         AND (
           l.counted_for_kpi = true
           OR l.status IN (${VERIFIED_IN})
         )
         AND l.status NOT IN (${REJECTED_IN})
         AND COALESCE(l.assigned_to_admin_at, l.updated_at) >= $2::date
         AND COALESCE(l.assigned_to_admin_at, l.updated_at) < ($3::date + interval '1 day')
       ORDER BY l.id`,
      [operatorId, dateFrom, dateTo],
    );
    return rows.map((r) => r.lead_id);
  }

  /**
   * Unified monthly salary history for the last `monthsCount` months.
   * Used by both Operator and ROP endpoints.
   */
  async getSalaryHistory(
    operatorId: string,
    monthsCount = 6,
  ): Promise<SalaryHistoryMonth[]> {
    const user = await this.userRepository.findOne({
      where: { id: operatorId },
      select: ['id', 'salary', 'kpiSettings', 'createdAt', 'supervisorId'],
    });
    if (!user) return [];

    let supervisor: User | null = null;
    if (user.supervisorId) {
      supervisor = await this.userRepository.findOne({
        where: { id: user.supervisorId },
        select: ['id', 'kpiSettings'],
      });
    }

    const currentRate = this.resolveOperatorRate(user, supervisor);
    const kpiSettings = user.kpiSettings || {};
    const currentBonus = kpiSettings.bonusPerLead
      ? Number(kpiSettings.bonusPerLead)
      : 0;
    const legacyHistory: { bonusPerLead: number; changedAt: string }[] =
      kpiSettings.history || [];

    const rateRows = await this.rateHistoryRepository.find({
      where: { userId: operatorId },
      order: { effectiveFrom: 'ASC' },
    });

    const now = new Date();
    const sinceDate = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1), 1);
    const countMap = await this.getCountedSuccessByMonth(operatorId, sinceDate);

    const sortedLegacy = [...legacyHistory].sort(
      (a, b) => new Date(a.changedAt).getTime() - new Date(b.changedAt).getTime(),
    );

    const months: SalaryHistoryMonth[] = [];

    for (let i = 0; i < monthsCount; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const monthEndExclusive = new Date(year, month + 1, 1);
      const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

      let salary = currentRate.salary;
      let bonusForMonth = currentRate.bonusPerLead;

      if (rateRows.length > 0) {
        // Latest snapshot effective at month end (past months keep old rates)
        const applicable = rateRows.filter(
          (r) => new Date(r.effectiveFrom).getTime() < monthEndExclusive.getTime(),
        );
        if (applicable.length > 0) {
          const row = applicable[applicable.length - 1];
          salary = Number(row.salary) || 0;
          bonusForMonth = Number(row.bonusPerLead) || 0;
        } else {
          const first = rateRows[0];
          salary = Number(first.salary) || 0;
          bonusForMonth = Number(first.bonusPerLead) || 0;
        }
      } else if (sortedLegacy.length > 0) {
        // Legacy kpiSettings.history semantics (no history table yet)
        const lastDay = new Date(year, month + 1, 0, 23, 59, 59, 999);
        bonusForMonth = sortedLegacy[0].bonusPerLead;
        for (let h = 0; h < sortedLegacy.length; h++) {
          if (new Date(sortedLegacy[h].changedAt) <= lastDay) {
            bonusForMonth =
              h < sortedLegacy.length - 1
                ? sortedLegacy[h + 1].bonusPerLead
                : currentBonus || currentRate.bonusPerLead;
          }
        }
      }

      const successCount = countMap.get(monthKey) || 0;
      const bonus = bonusForMonth * successCount;

      months.push({
        month: monthKey,
        label: `${MONTH_NAMES[month]} ${year}`,
        dateFrom: localMonthStart(year, month),
        dateTo: localMonthEnd(year, month),
        successCount,
        bonusPerLead: bonusForMonth,
        bonus,
        salary,
        total: salary + bonus,
        isCurrent: i === 0,
      });
    }

    return months;
  }
}
