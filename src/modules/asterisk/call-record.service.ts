import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Cron } from '@nestjs/schedule';
import {
  CallRecord,
  CallType,
  CallStatus,
  CallbackStatus,
} from '../core/shared/entities/call-record.entity';

@Injectable()
export class CallRecordService {
  private readonly logger = new Logger(CallRecordService.name);

  /** Apply date filter to query builder.
   *  Accepts either a string preset ('today' | 'week' | 'month' | 'year' | 'custom:YYYY-MM-DD')
   *  or an explicit { start, end? } Date range. Date ranges are preferred — they let the
   *  caller share a single window across multiple aggregations so totals match.
   *
   *  Presets are computed Node-side (process timezone), midnight-aligned, and inclusive of today:
   *    week  = last 7 days incl. today  (today - 6 days)
   *    month = last 30 days incl. today (today - 29 days)
   *    year  = last 365 days incl. today (today - 364 days)
   */
  private applyDateFilter(
    qb: import('typeorm').SelectQueryBuilder<any>,
    dateFilter?: string | { start: Date; end?: Date },
    alias = 'cr',
  ) {
    if (!dateFilter) return;

    if (typeof dateFilter === 'object') {
      qb.andWhere(`${alias}.createdAt >= :rangeStart`, {
        rangeStart: dateFilter.start,
      });
      if (dateFilter.end) {
        qb.andWhere(`${alias}.createdAt <= :rangeEnd`, {
          rangeEnd: dateFilter.end,
        });
      }
      return;
    }

    if (dateFilter.startsWith('custom:')) {
      const customDate = dateFilter.replace('custom:', '');
      qb.andWhere(`${alias}.createdAt >= :customStart`, {
        customStart: `${customDate} 00:00:00`,
      });
      qb.andWhere(`${alias}.createdAt <= :customEnd`, {
        customEnd: `${customDate} 23:59:59`,
      });
      return;
    }

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    switch (dateFilter) {
      case 'today':
        break;
      case 'week':
        start.setDate(start.getDate() - 6);
        break;
      case 'month':
        start.setDate(start.getDate() - 29);
        break;
      case 'year':
        start.setDate(start.getDate() - 364);
        break;
      default:
        return;
    }
    qb.andWhere(`${alias}.createdAt >= :periodStart`, { periodStart: start });
  }

  /** Valid state transitions for call status */
  private static readonly VALID_TRANSITIONS: Record<CallStatus, CallStatus[]> =
    {
      [CallStatus.RINGING]: [
        CallStatus.ANSWERED,
        CallStatus.MISSED,
        CallStatus.BUSY,
        CallStatus.FAILED,
        CallStatus.NO_ANSWER,
        CallStatus.CANCELLED,
      ],
      [CallStatus.ANSWERED]: [CallStatus.ANSWERED], // allow idempotent answered→answered
      [CallStatus.MISSED]: [CallStatus.MISSED],
      [CallStatus.BUSY]: [CallStatus.BUSY],
      [CallStatus.FAILED]: [CallStatus.FAILED],
      [CallStatus.NO_ANSWER]: [CallStatus.NO_ANSWER],
      [CallStatus.CANCELLED]: [CallStatus.CANCELLED],
    };

  constructor(
    @InjectRepository(CallRecord)
    private readonly callRecordRepo: Repository<CallRecord>,
  ) {}

  /**
   * Find the latest ringing/active incoming call record by phone number (last 9 digits)
   * Used by lookupLead to provide the frontend with the call record ID
   */
  async findLatestRingingByPhone(last9: string): Promise<CallRecord | null> {
    return this.callRecordRepo
      .createQueryBuilder('cr')
      .where('right(cr.leadPhone, 9) = :phone', { phone: last9 })
      .andWhere('cr.type = :type', { type: CallType.INCOMING })
      .andWhere('cr.status = :status', { status: CallStatus.RINGING })
      .andWhere('cr.createdAt > :since', {
        since: new Date(Date.now() - 60000),
      })
      .orderBy('cr.createdAt', 'DESC')
      .addOrderBy('cr.id', 'DESC')
      .getOne();
  }

  /**
   * Create a new call record when originating a call
   */
  async createCallRecord(data: {
    operatorId?: string;
    operatorName?: string;
    leadId?: string;
    leadName?: string;
    leadPhone: string;
    type: CallType;
    asteriskChannel?: string;
    asteriskUniqueId?: string;
  }): Promise<CallRecord> {
    const record = this.callRecordRepo.create({
      ...data,
      status: CallStatus.RINGING,
      duration: 0,
    });
    const saved = await this.callRecordRepo.save(record);
    this.logger.log(`Call record created: ${saved.id} → ${data.leadPhone}`);
    return saved;
  }

  /**
   * Update call record when call status changes (with state machine validation)
   * BUG-11: Use save() for optimistic locking with @VersionColumn
   */
  async updateCallStatus(
    id: string,
    status: CallStatus | undefined,
    extra?: {
      duration?: number;
      recordingPath?: string;
      answeredAt?: Date;
      endedAt?: Date;
      operatorId?: string;
      operatorName?: string;
    },
  ): Promise<CallRecord | null> {
    // Fetch current record to validate transition
    const current = await this.callRecordRepo.findOne({ where: { id } });
    if (!current) {
      this.logger.warn(`updateCallStatus: record ${id} not found`);
      return null;
    }

    // If no status change, just update extra fields
    if (!status) {
      if (extra && Object.keys(extra).length > 0) {
        Object.assign(current, extra);
        return this.callRecordRepo.save(current);
      }
      return current;
    }

    // Validate state transition
    const allowed = CallRecordService.VALID_TRANSITIONS[current.status] || [];
    if (!allowed.includes(status)) {
      this.logger.warn(
        `Invalid status transition: ${current.status} → ${status} (record ${id}). Skipping.`,
      );
      return current;
    }

    // Apply changes and save (BUG-11: save() handles @VersionColumn optimistic locking)
    current.status = status;
    if (extra) {
      Object.assign(current, extra);
    }
    return this.callRecordRepo.save(current);
  }

  /**
   * Add comment/description to a call record
   */
  async addComment(id: string, comment: string): Promise<CallRecord | null> {
    await this.callRecordRepo.update(id, { comment });
    return this.callRecordRepo.findOne({ where: { id } });
  }

  /**
   * Get call history for a specific lead
   */
  async getCallsByLead(
    leadId: string,
    operatorId?: string,
  ): Promise<CallRecord[]> {
    const where: Record<string, unknown> = { leadId };
    if (operatorId) {
      where.operatorId = operatorId;
    }
    return this.callRecordRepo.find({
      where,
      order: { createdAt: 'DESC' },
      relations: ['operator'],
    });
  }

  /**
   * Get recent calls (paginated) with full filter support
   */
  async getRecentCalls(params: {
    page?: number;
    limit?: number;
    operatorId?: string;
    status?: string;
    type?: string;
    search?: string;
    dateFilter?: string;
  }): Promise<{ data: CallRecord[]; total: number }> {
    const page = params.page || 1;
    const limit = Math.min(params.limit || 20, 100);

    const qb = this.callRecordRepo
      .createQueryBuilder('cr')
      .leftJoinAndSelect('cr.operator', 'operator')
      .leftJoinAndSelect('cr.lead', 'lead');

    if (params.operatorId) {
      qb.andWhere('cr.operatorId = :opId', { opId: params.operatorId });
    }

    if (params.status) {
      qb.andWhere('cr.status = :status', { status: params.status });
    }

    if (params.type) {
      qb.andWhere('cr.type = :type', { type: params.type });
    }

    if (params.search) {
      qb.andWhere('(cr.leadName ILIKE :s OR cr.leadPhone ILIKE :s)', {
        s: `%${params.search}%`,
      });
    }

    this.applyDateFilter(qb, params.dateFilter);

    qb.orderBy('cr.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();

    return { data, total };
  }

  /**
   * Get a single call record by id
   */
  async getCallById(id: string): Promise<CallRecord | null> {
    return this.callRecordRepo.findOne({
      where: { id },
      relations: ['operator', 'lead'],
    });
  }

  /**
   * Find a call record by recording filename
   */
  async findByFilename(filename: string): Promise<CallRecord | null> {
    // recordingPath stores the filename without extension in some cases
    // We check both exact match and with .wav extension
    const baseName = filename.replace('.wav', '');
    return this.callRecordRepo.findOne({
      where: [
        { recordingPath: filename },
        { recordingPath: baseName },
      ],
      relations: ['operator', 'lead'],
    });
  }

  /**
   * Get daily call counts for the last 7 days for a given operator.
   * Pass `weekStart` to align with another window (e.g. the dashboard's periodStart).
   * Returns COUNT(*) per day so the chart line matches `getCallStats().total`.
   */
  async getWeeklyCallCounts(
    operatorId: string,
    weekStart?: Date,
  ): Promise<Map<string, number>> {
    const start = weekStart ?? (() => {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      d.setHours(0, 0, 0, 0);
      return d;
    })();

    const rows = await this.callRecordRepo
      .createQueryBuilder('c')
      .select('DATE(c.created_at)', 'day')
      .addSelect('COUNT(*)', 'cnt')
      .where('c.operator_id = :operatorId', { operatorId })
      .andWhere('c.created_at >= :weekStart', { weekStart: start })
      .groupBy('DATE(c.created_at)')
      .getRawMany();

    const map = new Map<string, number>();
    rows.forEach((r: any) => {
      const key = r.day?.toISOString?.()?.slice(0, 10) || String(r.day);
      map.set(key, parseInt(r.cnt, 10));
    });
    return map;
  }

  /**
   * Get call stats (M2: optimized single query with conditional aggregation).
   * dateFilter accepts a preset string or an explicit { start, end? } Date range.
   */
  async getCallStats(
    operatorId?: string,
    dateFilter?: string | { start: Date; end?: Date },
  ) {
    const qb = this.callRecordRepo
      .createQueryBuilder('c')
      .select('COUNT(*)', 'total')
      .addSelect(
        `SUM(CASE WHEN c.status = :answeredStatus THEN 1 ELSE 0 END)`,
        'answered',
      )
      .addSelect(
        `SUM(CASE WHEN c.status IN (:...missedStatuses) THEN 1 ELSE 0 END)`,
        'missed',
      )
      .addSelect(
        `SUM(CASE WHEN c.status IN (:...missedStatuses) AND c."callback_status" = :pendingCb THEN 1 ELSE 0 END)`,
        'missedPending',
      )
      .addSelect(
        `SUM(CASE WHEN c.status = :busyStatus THEN 1 ELSE 0 END)`,
        'busy',
      )
      .addSelect(
        `SUM(CASE WHEN c.status = :failedStatus THEN 1 ELSE 0 END)`,
        'failed',
      )
      .addSelect(
        `SUM(CASE WHEN c.type = :incomingType THEN 1 ELSE 0 END)`,
        'incoming',
      )
      .addSelect(
        `SUM(CASE WHEN c.type = :outgoingType THEN 1 ELSE 0 END)`,
        'outgoing',
      )
      .addSelect(
        `AVG(CASE WHEN c.status = :answeredStatus THEN c.duration ELSE NULL END)`,
        'avgDuration',
      )
      .addSelect(
        `SUM(CASE WHEN c.status = :answeredStatus THEN c.duration ELSE 0 END)`,
        'totalDuration',
      )
      .setParameter('answeredStatus', CallStatus.ANSWERED)
      .setParameter('missedStatuses', [CallStatus.MISSED, CallStatus.NO_ANSWER])
      .setParameter('pendingCb', CallbackStatus.PENDING)
      .setParameter('busyStatus', CallStatus.BUSY)
      .setParameter('failedStatus', CallStatus.FAILED)
      .setParameter('incomingType', CallType.INCOMING)
      .setParameter('outgoingType', CallType.OUTGOING);

    if (operatorId) {
      qb.where('c.operatorId = :operatorId', { operatorId });
    }

    // Date filtering
    this.applyDateFilter(qb, dateFilter, 'c');

    const raw = await qb.getRawOne();
    const total = parseInt(raw?.total || '0', 10);
    const answered = parseInt(raw?.answered || '0', 10);
    const missed = parseInt(raw?.missed || '0', 10);
    const busy = parseInt(raw?.busy || '0', 10);

    return {
      total,
      answered,
      missed,
      missedPending: parseInt(raw?.missedPending || '0', 10),
      busy,
      incoming: parseInt(raw?.incoming || '0', 10),
      outgoing: parseInt(raw?.outgoing || '0', 10),
      failed: parseInt(raw?.failed || '0', 10),
      avgDuration: Math.round(parseFloat(raw?.avgDuration || '0')),
      totalDuration: parseInt(raw?.totalDuration || '0', 10),
    };
  }

  /**
   * Cleanup stuck call records:
   * - RINGING older than 10 min → NO_ANSWER
   * - ANSWERED with no ended_at older than 4 hours → set ended_at (call likely dropped)
   *
   * NOTE: Previous 30-min threshold for ANSWERED was too aggressive —
   * it terminated active calls that were still in progress (when the
   * incomingCallMap entry was cleaned up by the old 5-min TTL).
   * Now with 3h map TTL + 4h cron threshold, only truly stuck records get cleaned.
   */
  @Cron('*/5 * * * *')
  async cleanupStuckRecords() {
    const now = new Date();
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);

    // Fix stuck RINGING records (10 min — generous for queue retries)
    // BUG-11: Set callbackStatus: PENDING for missed incoming calls
    const ringingResult = await this.callRecordRepo
      .createQueryBuilder()
      .update(CallRecord)
      .set({ 
        status: CallStatus.NO_ANSWER, 
        endedAt: now,
        callbackStatus: () => 
          `CASE 
            WHEN "callback_status" = 'none' AND "type" = 'incoming' THEN 'pending'
            ELSE "callback_status"
          END`,
      })
      .where('status = :status', { status: CallStatus.RINGING })
      .andWhere('"ended_at" IS NULL')
      .andWhere('"created_at" < :cutoff', { cutoff: tenMinutesAgo })
      .execute();

    if (ringingResult.affected && ringingResult.affected > 0) {
      this.logger.log(
        `Cleanup: ${ringingResult.affected} stuck RINGING records → NO_ANSWER`,
      );
    }

    // Fix stuck ANSWERED records (4 hours — only truly orphaned records)
    const answeredResult = await this.callRecordRepo
      .createQueryBuilder()
      .update(CallRecord)
      .set({
        endedAt: now,
        duration: () =>
          `EXTRACT(EPOCH FROM NOW() - COALESCE("answered_at", "created_at"))::int`,
      })
      .where('status = :status', { status: CallStatus.ANSWERED })
      .andWhere('"ended_at" IS NULL')
      .andWhere('"created_at" < :cutoff', { cutoff: fourHoursAgo })
      .execute();

    if (answeredResult.affected && answeredResult.affected > 0) {
      this.logger.log(
        `Cleanup: ${answeredResult.affected} stuck ANSWERED records → set ended_at`,
      );
    }
  }

  /**
   * Clear all call records (admin only)
   */
  async clearAllRecords(): Promise<{ success: boolean; deleted: number }> {
    const count = await this.callRecordRepo.count();
    await this.callRecordRepo.clear();
    this.logger.log(`Cleared all ${count} call records`);
    return { success: true, deleted: count };
  }

  /**
   * Get missed/unanswered incoming calls — qabul qilinmagan qo'ng'iroqlar
   */
  async getMissedCalls(params: {
    page?: number;
    limit?: number;
    callbackStatus?: string;
    operatorId?: string;
    dateFilter?: string;
  }): Promise<{ data: CallRecord[]; total: number }> {
    const page = params.page || 1;
    const limit = Math.min(params.limit || 20, 100);

    const qb = this.callRecordRepo
      .createQueryBuilder('cr')
      .leftJoinAndSelect('cr.operator', 'operator')
      .leftJoinAndSelect('cr.lead', 'lead')
      .leftJoinAndSelect('lead.operator', 'leadOperator')
      .where('cr.type = :type', { type: CallType.INCOMING })
      .andWhere('cr.status IN (:...statuses)', {
        statuses: [CallStatus.MISSED, CallStatus.NO_ANSWER, CallStatus.BUSY],
      });

    if (params.callbackStatus) {
      qb.andWhere('cr.callbackStatus = :cbs', { cbs: params.callbackStatus });
    }

    if (params.operatorId) {
      qb.andWhere('cr.operatorId = :opId', { opId: params.operatorId });
    }

    // Date filtering
    this.applyDateFilter(qb, params.dateFilter);

    qb.orderBy('cr.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [data, total] = await qb.getManyAndCount();
    return { data, total };
  }

  /**
   * Mark a missed call as called back
   */
  async markCallbackDone(
    callId: string,
    operatorId: string,
  ): Promise<CallRecord | null> {
    await this.callRecordRepo.update(callId, {
      callbackStatus: CallbackStatus.CALLED_BACK,
      callbackOperatorId: operatorId,
      callbackAt: new Date(),
    });
    return this.callRecordRepo.findOne({ where: { id: callId } });
  }

  /**
   * Auto-mark incoming missed calls as PENDING callback
   */
  async markAsPendingCallback(callId: string): Promise<void> {
    await this.callRecordRepo.update(callId, {
      callbackStatus: CallbackStatus.PENDING,
    });
  }

  /**
   * Link a newly-created lead to its most recent incoming call record.
   * Called after createLeadManual so that a call record created during
   * handleIncomingCallEvent (before the lead existed) gets the correct leadId.
   *
   * Looks for an incoming call record with matching phone that was created
   * within the last 10 minutes and has no leadId yet (or was just ringing).
   */
  async linkLeadToRecentCall(
    phone: string,
    leadId: string,
    leadName: string,
  ): Promise<void> {
    const last9 = phone.replace(/[^0-9]/g, '').slice(-9);
    if (last9.length < 9) return;

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    // Find the most recent incoming call record for this number that has no lead linked yet
    const record = await this.callRecordRepo
      .createQueryBuilder('cr')
      .where('right(cr.leadPhone, 9) = :phone', { phone: last9 })
      .andWhere('cr.type = :type', { type: CallType.INCOMING })
      .andWhere('cr.leadId IS NULL')
      .andWhere('cr.createdAt > :since', { since: tenMinutesAgo })
      .orderBy('cr.createdAt', 'DESC')
      .addOrderBy('cr.id', 'DESC')
      .getOne();

    if (!record) {
      this.logger.log(
        `linkLeadToRecentCall: no unlinked incoming record found for ${phone} (last 10 min)`,
      );
      return;
    }

    await this.callRecordRepo.update(record.id, { leadId, leadName });
    this.logger.log(
      `linkLeadToRecentCall: linked call record ${record.id} → lead ${leadId} (${leadName})`,
    );
  }

  /**
   * Telefon raqami bo'yicha oxirgi muvaffaqiyatli (answered) qo'ng'iroqdagi
   * operator ning SIP extension ni topish.
   * Smart routing uchun ishlatiladi: lead avvalgi operatorga yo'naltiriladi.
   */
  async findLastAnsweredOperatorByPhone(last9: string): Promise<string | null> {
    const record = await this.callRecordRepo
      .createQueryBuilder('cr')
      .leftJoinAndSelect('cr.operator', 'op')
      .where('right(cr.leadPhone, 9) = :phone', { phone: last9 })
      .andWhere('cr.status = :status', { status: CallStatus.ANSWERED })
      .andWhere('cr.operatorId IS NOT NULL')
      .andWhere('cr.duration > 0')
      .orderBy('cr.createdAt', 'DESC')
      .addOrderBy('cr.id', 'DESC')
      .getOne();

    if (!record?.operator?.sipExtension) {
      // operatorName da SIP extension bo'lishi mumkin (masalan "operator1")
      if (record?.operatorName && /^operator\d+$/i.test(record.operatorName)) {
        return record.operatorName;
      }
      return null;
    }

    return record.operator.sipExtension;
  }

  /**
   * Find the latest outgoing call record for an operator (created within last 30s).
   * Used to link outgoing channel → call record for recording path tracking.
   */
  async findLatestOutgoingByOperator(
    operatorId: string,
  ): Promise<CallRecord | null> {
    return this.callRecordRepo
      .createQueryBuilder('cr')
      .where('cr.operatorId = :opId', { opId: operatorId })
      .andWhere('cr.type = :type', { type: CallType.OUTGOING })
      .andWhere('cr.createdAt > :since', {
        since: new Date(Date.now() - 30000),
      })
      .orderBy('cr.createdAt', 'DESC')
      .getOne();
  }

  /**
   * Update recording path on the latest outgoing call for an operator
   * that was created after `since` and has no recording yet.
   */
  async updateLatestOutgoingRecording(
    operatorId: string,
    recordingPath: string,
    since: Date,
  ): Promise<void> {
    const record = await this.callRecordRepo
      .createQueryBuilder('cr')
      .where('cr.operatorId = :opId', { opId: operatorId })
      .andWhere('cr.type = :type', { type: CallType.OUTGOING })
      .andWhere('cr.recordingPath IS NULL')
      .andWhere('cr.createdAt > :since', { since })
      .orderBy('cr.createdAt', 'DESC')
      .getOne();

    if (record) {
      await this.callRecordRepo.update(record.id, { recordingPath });
      this.logger.log(
        `Outgoing recording linked: ${record.id} → ${recordingPath}`,
      );
    }
  }
}
