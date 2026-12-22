import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  In,
  LessThanOrEqual,
  Between,
  MoreThanOrEqual,
} from 'typeorm';
import {
  Lead,
  LeadHistory,
  LeadNote,
  LeadDocument,
} from '../core/leads/entities';
import { Reminder, Notification } from '../core/shared/entities';
import { Country } from '../core/lead-form/entities/lead-form.entity';
import { User } from '../core/users/entities/user.entity';
import {
  LeadStatus,
  ROLE_ALLOWED_STATUSES,
  STATUS_FLOW,
  OPERATOR_SUCCESS_STATUSES,
} from '../../common/constants/lead-status.constant';
import {
  OperatorLeadFilterDto,
  UpdateLeadStatusDto,
  AcceptPaymentDto,
  AddNoteDto,
  CreateReminderDto,
  ScheduleReprocessDto,
  CreateLeadManualDto,
  EditLeadDto,
} from './dto';
import { CallRecordService } from '../asterisk/call-record.service';
import { Income } from '../ceo/entities';
import { PayrollService } from '../payroll/payroll.service';
import {
  formatLocalDate,
  localMonthStart,
  localMonthEnd,
  localDayStart,
  localWeekStart,
  localMonthStartDate,
} from '../../common/utils/date.util';

@Injectable()
export class OperatorService {
  constructor(
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,
    @InjectRepository(LeadHistory)
    private historyRepository: Repository<LeadHistory>,
    @InjectRepository(LeadNote)
    private noteRepository: Repository<LeadNote>,
    @InjectRepository(LeadDocument)
    private documentRepository: Repository<LeadDocument>,
    @InjectRepository(Reminder)
    private reminderRepository: Repository<Reminder>,
    @InjectRepository(Notification)
    private notificationRepository: Repository<Notification>,
    @InjectRepository(Country)
    private countryRepository: Repository<Country>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Income)
    private incomeRepository: Repository<Income>,
    @Inject(forwardRef(() => CallRecordService))
    private readonly callRecordService: CallRecordService,
    private readonly payrollService: PayrollService,
  ) {}

  /**
   * BUG-07: Operator faqat currentRole === 'operator' bo'lgan leadni tahrirlaydi.
   * Admin bosqichiga o'tgan lead operator uchun faqat o'qish uchun (read-only).
   */
  private assertOperatorCanEdit(lead: Lead): void {
    if (lead.currentRole && lead.currentRole !== 'operator') {
      throw new BadRequestException(
        "Lead boshqa bosqichga o'tgan — operator faqat ko'rishi mumkin, tahrirlash mumkin emas",
      );
    }
  }

  /**
   * BUG-07: Lead to'lovini CEO incomes jadvali bilan sinxronlaydi.
   */
  private async syncLeadPaymentIncome(
    lead: Lead,
    operatorId: string,
    payment: {
      amount?: number;
      currency?: string;
      method?: string;
    },
  ): Promise<void> {
    const existing = await this.incomeRepository.findOne({
      where: { leadId: lead.id, category: 'service' },
    });
    const amount = payment.amount ?? lead.paymentAmount ?? 0;
    if (!amount || Number(amount) <= 0) {
      if (existing) {
        await this.incomeRepository.delete(existing.id);
      }
      return;
    }
    const currency = payment.currency || lead.paymentCurrency || 'USD';
    const title = `Lead to'lovi: ${lead.firstName || ''} ${lead.lastName || ''}`.trim();
    const description = payment.method
      ? `To'lov usuli: ${payment.method}`
      : undefined;

    if (existing) {
      existing.title = title;
      existing.amount = amount;
      existing.currency = currency;
      existing.description = description as any;
      existing.incomeDate = existing.incomeDate || new Date();
      await this.incomeRepository.save(existing);
    } else {
      await this.incomeRepository.save({
        leadId: lead.id,
        title,
        description,
        amount,
        currency,
        category: 'service',
        incomeDate: new Date(),
        createdById: operatorId,
      });
    }
  }

  private async removeLeadPaymentIncome(leadId: string): Promise<void> {
    await this.incomeRepository.delete({ leadId, category: 'service' });
  }

  // ==================== DASHBOARD ====================

  // Operator muvaffaqiyatli deb belgilagan lead, keyinchalik adminga o'tsa ham operator KPI'sida qoladi
  // BUG-08: Use unified OPERATOR_SUCCESS_STATUSES
  private readonly SUCCESS_STATUSES = OPERATOR_SUCCESS_STATUSES;

  /**
   * Operator Dashboard
   * TZ v2.0: Tayinlangan leadlar, qayta ishlash kerak, muvaffaqiyatlar
   */
  async getDashboard(operatorId: string, period?: string, customDate?: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Date range for period filter
    let periodStart: Date;
    let periodEnd: Date | undefined;

    if (customDate) {
      // Custom date: show data for that specific day
      periodStart = new Date(customDate);
      periodStart.setHours(0, 0, 0, 0);
      periodEnd = new Date(customDate);
      periodEnd.setHours(23, 59, 59, 999);
    } else {
      // Midnight-aligned, inclusive-of-today windows so KPI counts,
      // weekly chart, and call stats all share the same boundary.
      periodStart = new Date(today);
      switch (period) {
        case 'week':
          periodStart.setDate(periodStart.getDate() - 6); // 7 days incl. today
          break;
        case 'month':
          periodStart.setDate(periodStart.getDate() - 29); // 30 days incl. today
          break;
        case 'year':
          periodStart.setDate(periodStart.getDate() - 364); // 365 days incl. today
          break;
        default: // 'today' or undefined — periodStart already = today midnight
          break;
      }
    }

    // Date filter helper for period-based queries
    const dateFilter = periodEnd
      ? Between(periodStart, periodEnd)
      : MoreThanOrEqual(periodStart);

    // Yangi tayinlangan leadlar (sana bo'yicha)
    const newAssigned = await this.leadRepository.count({
      where: {
        operatorId,
        status: LeadStatus.ASSIGNED_TO_OPERATOR,
        updatedAt: dateFilter,
      },
    });

    // Qayta ishlash vaqti yetgan leadlar
    const reprocessDue = await this.leadRepository.count({
      where: {
        operatorId,
        status: LeadStatus.REPROCESS,
        nextContactDate: LessThanOrEqual(new Date()),
      },
    });

    // Kelgusi qayta ishlash kerak
    const reprocessPending = await this.leadRepository.count({
      where: {
        operatorId,
        status: LeadStatus.REPROCESS,
      },
    });

    // Tanlangan davr ichida ishlangan (history orqali)
    const processedToday = await this.historyRepository.count({
      where: {
        changedById: operatorId,
        createdAt: dateFilter,
      },
    });

    // Muvaffaqiyatli (sana bo'yicha — updatedAt orqali)
    const successCount = await this.leadRepository.count({
      where: {
        operatorId,
        status: In(this.SUCCESS_STATUSES),
        updatedAt: dateFilter,
      },
    });

    // Bloklangan (sana bo'yicha)
    const blockedCount = await this.leadRepository.count({
      where: {
        operatorId,
        status: LeadStatus.BLOCKED,
        updatedAt: dateFilter,
      },
    });

    // Javob bermadi (sana bo'yicha)
    const noAnswerCount = await this.leadRepository.count({
      where: {
        operatorId,
        status: LeadStatus.NO_ANSWER,
        updatedAt: dateFilter,
      },
    });

    // Bugungi eslatmalar
    const todayReminders = await this.reminderRepository.find({
      where: {
        userId: operatorId,
        isCompleted: false,
        reminderDate: Between(
          today,
          new Date(today.getTime() + 24 * 60 * 60 * 1000),
        ),
      },
      order: { reminderDate: 'ASC' },
    });

    // Eslatmalar uchun lead ma'lumotlarini olish (SEC-17: verify ownership)
    const remindersWithLead = await Promise.all(
      todayReminders.slice(0, 5).map(async (r) => {
        let leadName = '';
        let phone = '';
        if (r.leadId) {
          // Only fetch lead info if it belongs to this operator
          const lead = await this.leadRepository.findOne({
            where: { id: r.leadId, operatorId },
            select: ['id', 'firstName', 'lastName', 'phone'],
          });
          if (lead) {
            leadName = `${lead.firstName || ''} ${lead.lastName || ''}`.trim();
            phone = lead.phone || '';
          }
        }
        return {
          id: r.id,
          leadId: r.leadId || '',
          leadName: leadName || r.title || '',
          phone,
          scheduledAt: r.reminderDate,
          note: r.description || r.title || '',
        };
      }),
    );

    // O'qilmagan bildirishnomalar
    const unreadNotifications = await this.notificationRepository.count({
      where: { userId: operatorId, isRead: false },
    });

    // So'nggi tayinlangan leadlar
    const recentLeads = await this.leadRepository.find({
      where: {
        operatorId,
        status: In([LeadStatus.ASSIGNED_TO_OPERATOR, LeadStatus.REPROCESS]),
      },
      order: { assignedToOperatorAt: 'DESC' },
      take: 5,
    });

    // Jami tayinlangan leadlar (sana bo'yicha)
    const totalLeads = await this.leadRepository.count({
      where: {
        operatorId,
        updatedAt: dateFilter,
      },
    });

    // KPI hisoblash (formula: getMyKpi bilan bir xil)
    const conversionRate =
      totalLeads > 0 ? (successCount / totalLeads) * 100 : 0;
    const kpi = Math.min(100, Math.round(conversionRate * 2));

    // Haftalik grafik uchun ma'lumotlar (oxirgi 7 kun) — 2 queries instead of 14
    const dayNames = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - 6);

    const [processedByDay, successByDay, callsByDayMap] = await Promise.all([
      this.historyRepository
        .createQueryBuilder('h')
        .select('DATE(h.created_at)', 'day')
        .addSelect('COUNT(*)', 'count')
        .where('h.changed_by_id = :id', { id: operatorId })
        .andWhere('h.created_at >= :start', { start: weekStart })
        .groupBy('DATE(h.created_at)')
        .getRawMany(),
      this.leadRepository
        .createQueryBuilder('lead')
        .select('DATE(lead.updated_at)', 'day')
        .addSelect('COUNT(*)', 'count')
        .where('lead.operator_id = :id', { id: operatorId })
        .andWhere('lead.status IN (:...statuses)', {
          statuses: this.SUCCESS_STATUSES,
        })
        .andWhere('lead.updated_at >= :start', { start: weekStart })
        .groupBy('DATE(lead.updated_at)')
        .getRawMany(),
      this.callRecordService.getWeeklyCallCounts(operatorId, weekStart),
    ]);

    const processedMap = new Map(
      processedByDay.map((r: any) => [
        r.day?.toISOString?.()?.slice(0, 10) || r.day,
        parseInt(r.count),
      ]),
    );
    const successMap = new Map(
      successByDay.map((r: any) => [
        r.day?.toISOString?.()?.slice(0, 10) || r.day,
        parseInt(r.count),
      ]),
    );

    const weeklyChart: {
      day: string;
      date: string;
      processed: number;
      successful: number;
      calls: number;
    }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const dateKey = formatLocalDate(d);
      weeklyChart.push({
        day: dayNames[d.getDay()],
        date: dateKey.slice(5),
        processed: processedMap.get(dateKey) || 0,
        successful: successMap.get(dateKey) || 0,
        calls: callsByDayMap.get(dateKey) || 0,
      });
    }

    // Call stats for this operator — share the SAME window as KPI counts above
    // so the dashboard's numbers stay internally consistent.
    const callStats = await this.callRecordService.getCallStats(
      operatorId,
      periodEnd
        ? { start: periodStart, end: periodEnd }
        : { start: periodStart },
    );

    return {
      stats: {
        totalLeads,
        newAssigned,
        reprocessDue,
        reprocessPending,
        processedToday,
        successCount,
        blockedCount,
        noAnswerCount,
        kpi,
        unreadNotifications,
        // Call stats
        totalCalls: callStats.total,
        answeredCalls: callStats.answered,
        missedCalls: callStats.missed,
        incomingCalls: callStats.incoming,
        outgoingCalls: callStats.outgoing,
        avgCallDuration: callStats.avgDuration,
        totalCallDuration: callStats.totalDuration,
      },
      weeklyChart,
      todayReminders: remindersWithLead,
      recentLeads: recentLeads.map((lead) => ({
        id: lead.id,
        fullName: `${lead.firstName} ${lead.lastName}`,
        phone: lead.phone,
        status: lead.status,
        targetCountry: lead.targetCountry,
        targetJob: lead.targetJob,
        nextContactDate: lead.nextContactDate,
        createdAt: lead.createdAt,
      })),
    };
  }

  // ==================== LEAD BILAN ISHLASH ====================

  /**
   * Menga tayinlangan leadlar
   */
  async getMyLeads(operatorId: string, filters: OperatorLeadFilterDto) {
    const query = this.leadRepository
      .createQueryBuilder('lead')
      .leftJoinAndSelect('lead.job', 'job')
      .leftJoinAndSelect('lead.country', 'country')
      .leftJoinAndSelect('lead.vacancy', 'vacancy')
      .where('lead.operatorId = :operatorId', { operatorId });

    if (filters.status) {
      query.andWhere('lead.status = :status', { status: filters.status });
    }
    // Default: operator o'z barcha leadlarini ko'radi (hamma statuslar)

    if (filters.search) {
      query.andWhere(
        '(lead.firstName ILIKE :search OR lead.lastName ILIKE :search OR lead.phone ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    if (filters.dateFrom && filters.dateTo) {
      query.andWhere('lead.createdAt BETWEEN :dateFrom AND :dateTo', {
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const total = await query.getCount();
    const leads = await query
      .orderBy('lead.assignedToOperatorAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: leads.map((lead) => {
        // Global link orqali kelganlarda targetJob = "Global Link" bo'lishi mumkin
        // Bu holatda job.title ni ishlat
        const rawTarget = lead.targetJob;
        const isGlobal = rawTarget && /^global/i.test(rawTarget.trim());
        const resolvedJob =
          (!isGlobal && rawTarget) ||
          lead.job?.title ||
          (lead.vacancy?.title && !/^global/i.test(lead.vacancy.title.trim())
            ? lead.vacancy.title
            : null) ||
          null;

        return {
          ...lead,
          targetJob: resolvedJob,
          job: lead.job ? { id: lead.job.id, title: lead.job.title } : null,
          country: lead.country
            ? {
                id: lead.country.id,
                name: lead.country.name,
                code: (lead.country as any).code,
                flagUrl: (lead.country as any).flagUrl,
              }
            : null,
          vacancy: lead.vacancy
            ? { id: lead.vacancy.id, title: lead.vacancy.title }
            : null,
        };
      }),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Qayta ishlash kerak bo'lgan leadlar (vaqti yetgan)
   */
  async getReprocessLeads(operatorId: string) {
    return this.leadRepository.find({
      where: {
        operatorId,
        status: LeadStatus.REPROCESS,
        nextContactDate: LessThanOrEqual(new Date()),
      },
      order: { nextContactDate: 'ASC' },
    });
  }

  /**
   * Lead ma'lumotlarini olish
   */
  async getLeadDetails(leadId: string, operatorId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
      relations: [
        'country',
        'job',
        'notes',
        'notes.user',
        'history',
        'history.changedBy',
        'documents',
        'vacancy',
        'vacancyLink',
        'vacancyLink.vacancy',
        'vacancyLink.vacancy.country',
        'vacancyLink.vacancy.job',
        'vacancyLink.createdBy',
      ],
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    return lead;
  }

  /**
   * Lead ma'lumotlarini tahrirlash
   * Operator faqat o'ziga tayinlangan leadni tahrirlashi mumkin
   */
  async editLead(leadId: string, dto: EditLeadDto, operatorId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    this.assertOperatorCanEdit(lead);

    // Terminal statusdagi leadlarni tahrirlash mumkin emas
    const terminalStatuses = [
      LeadStatus.BLOCKED,
      LeadStatus.CANCELLED,
      LeadStatus.SUCCESSFULLY,
      LeadStatus.REJECT_BY_ADMIN,
    ];
    if (terminalStatuses.includes(lead.status as LeadStatus)) {
      throw new BadRequestException(
        `"${lead.status}" statusidagi leadni tahrirlash mumkin emas`,
      );
    }

    // Telefon raqami o'zgartirilsa, duplikat tekshirish
    if (dto.phone !== undefined && dto.phone !== lead.phone) {
      const existing = await this.leadRepository.findOne({
        where: { phone: dto.phone },
      });
      if (existing && existing.id !== lead.id) {
        throw new BadRequestException(
          `Bu telefon raqami boshqa lead uchun ro'yxatdan o'tgan (ID: ${existing.id})`,
        );
      }
    }

    // Faqat ruxsat berilgan fieldlarni yangilash
    if (dto.firstName !== undefined) lead.firstName = dto.firstName;
    if (dto.lastName !== undefined) lead.lastName = dto.lastName;
    if (dto.phone !== undefined) lead.phone = dto.phone;
    if (dto.email !== undefined) lead.email = dto.email;
    if (dto.age !== undefined) lead.age = dto.age;
    if (dto.targetCountry !== undefined) lead.targetCountry = dto.targetCountry;
    if (dto.targetJob !== undefined) lead.targetJob = dto.targetJob;
    if (dto.additionalPhone !== undefined)
      lead.additionalPhone = dto.additionalPhone;
    if (dto.description !== undefined) lead.description = dto.description;

    await this.leadRepository.save(lead);

    // History saqlash
    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: lead.status,
      changedById: operatorId,
      comment: "Lead ma'lumotlari tahrirlandi",
    });

    return { success: true, message: "Lead ma'lumotlari yangilandi", lead };
  }

  /**
   * Lead statusini o'zgartirish
   * TZ v2.0: SUCCESS_BY_OPERATOR, BLOCKED, NO_ANSWER, REPROCESS
   */
  async updateLeadStatus(
    leadId: string,
    dto: UpdateLeadStatusDto,
    operatorId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    this.assertOperatorCanEdit(lead);

    // Operator faqat belgilangan statuslarni qo'ya oladi
    const allowedStatuses = ROLE_ALLOWED_STATUSES.operator;
    if (!allowedStatuses.includes(dto.status)) {
      throw new BadRequestException(
        `Operator faqat ${allowedStatuses.join(', ')} statuslarini qo'ya oladi`,
      );
    }

    // STATUS_FLOW tekshirish: joriy status → yangi status o'tishi to'g'rimi
    const allowedTransitions = STATUS_FLOW[lead.status as LeadStatus] || [];
    if (!allowedTransitions.includes(dto.status as LeadStatus)) {
      throw new BadRequestException(
        `"${lead.status}" statusidan "${dto.status}" statusiga o'tish mumkin emas`,
      );
    }

    // SUCCESS_BY_OPERATOR uchun chek rasmi tekshirish
    if (dto.status === LeadStatus.SUCCESS_BY_OPERATOR && !lead.checkImagePath) {
      throw new BadRequestException(
        "Muvaffaqiyatli o'tqazish uchun avval chek qog'ozi rasmini yuklang",
      );
    }

    // Chek rasmi bo'lsa paymentReceived ham avtomatik true
    if (dto.status === LeadStatus.SUCCESS_BY_OPERATOR && lead.checkImagePath) {
      lead.paymentReceived = true;
      if (!lead.paymentReceivedAt) {
        lead.paymentReceivedAt = new Date();
        lead.paymentReceivedById = operatorId;
      }
    }

    // REPROCESS uchun nextContactDate kerak
    if (dto.status === LeadStatus.REPROCESS) {
      if (!dto.nextContactDate) {
        throw new BadRequestException("Qayta ishlash uchun sana ko'rsating");
      }
      lead.nextContactDate = new Date(dto.nextContactDate);
      lead.reprocessCount += 1;
      if (dto.description) {
        lead.reprocessReason = dto.description;
      }
    }

    // History saqlash
    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: dto.status,
      changedById: operatorId,
      comment: dto.description,
    });

    // Izoh qo'shish
    if (dto.description) {
      await this.noteRepository.save({
        leadId: lead.id,
        userId: operatorId,
        content: dto.description,
        noteType: 'status_change',
      });
    }

    // Lead yangilash
    lead.status = dto.status;
    if (dto.description) {
      lead.description = dto.description;
    }

    // SUCCESS_BY_OPERATOR bo'lsa, current_role = 'rop' (ROP tekshiradi)
    if (dto.status === LeadStatus.SUCCESS_BY_OPERATOR) {
      lead.currentRole = 'rop';
    }

    await this.leadRepository.save(lead);

    // BUG-07: payment sync with CEO incomes
    if (lead.paymentReceived) {
      await this.syncLeadPaymentIncome(lead, operatorId, {
        amount: lead.paymentAmount,
        currency: lead.paymentCurrency,
        method: lead.paymentMethod,
      });
    }

    return { success: true, message: 'Lead statusi yangilandi', lead };
  }

  // ==================== TO'LOV QABUL QILISH ====================

  /**
   * To'lov qabul qilish
   * TZ v2.0: Operator birinchi to'lovni qabul qiladi (operator_card, telegram, cash)
   */
  async acceptPayment(
    leadId: string,
    dto: AcceptPaymentDto,
    operatorId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    this.assertOperatorCanEdit(lead);

    if (lead.paymentReceived) {
      throw new BadRequestException(
        "Bu lead uchun to'lov allaqachon qabul qilingan",
      );
    }

    // To'lov ma'lumotlarini saqlash
    lead.paymentReceived = true;
    lead.paymentStatus = 'confirmed';
    lead.paymentAmount = dto.amount;
    lead.paymentCurrency = dto.currency || 'USD';
    lead.paymentMethod = dto.paymentMethod;
    lead.paymentReceivedAt = new Date();
    lead.paymentReceivedById = operatorId;
    if (dto.note) {
      lead.paymentNote = dto.note;
    }

    await this.leadRepository.save(lead);

    // BUG-07: sync payment with CEO incomes
    await this.syncLeadPaymentIncome(lead, operatorId, {
      amount: dto.amount,
      currency: dto.currency || 'USD',
      method: dto.paymentMethod,
    });

    // Izoh qo'shish
    await this.noteRepository.save({
      leadId: lead.id,
      userId: operatorId,
      content: `To'lov qabul qilindi: ${dto.amount} ${dto.currency || 'USD'} (${dto.paymentMethod})${dto.note ? '. ' + dto.note : ''}`,
      noteType: 'payment',
    });

    // History
    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: lead.status,
      changedById: operatorId,
      comment: "To'lov qabul qilindi",
      metadata: {
        amount: dto.amount,
        currency: dto.currency || 'USD',
        method: dto.paymentMethod,
      },
    });

    return {
      success: true,
      message: "To'lov muvaffaqiyatli qabul qilindi",
      lead,
    };
  }

  // ==================== CHEK RASMI ====================

  /**
   * Chek rasmi saqlash (muvaffaqiyatli status uchun)
   */
  async saveCheckImage(
    leadId: string,
    file: Express.Multer.File,
    note: string,
    operatorId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    this.assertOperatorCanEdit(lead);

    if (!file) {
      throw new BadRequestException('Fayl yuklanmadi');
    }

    const checkPath = `/uploads/checks/${file.filename}`;

    // Save check image path on lead entity
    lead.checkImagePath = checkPath;
    await this.leadRepository.save(lead);

    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: lead.status,
      changedById: operatorId,
      comment: `Chek yuklandi: ${note || 'Chek rasmi'}`,
    });

    return {
      success: true,
      message: 'Chek rasmi yuklandi',
      path: checkPath,
    };
  }

  // ==================== HUJJATLAR ====================

  /**
   * Hujjat yuklash
   * TZ v2.0: Operator boshlang'ich passport va kichik hujjatlarni yuklaydi
   */
  async uploadDocument(
    leadId: string,
    file: Express.Multer.File,
    documentType: string,
    operatorId: string,
  ) {
    if (!file) {
      throw new BadRequestException('Fayl yuklanmadi');
    }

    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    this.assertOperatorCanEdit(lead);

    const document = await this.documentRepository.save({
      leadId: lead.id,
      name: documentType,
      documentType,
      filePath: `/uploads/documents/${file.filename}`,
      fileName: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
      uploadedById: operatorId,
      stage: 'operator',
    });

    // Boshlang'ich hujjatlar yuklandi
    lead.initialDocumentsUploaded = true;
    await this.leadRepository.save(lead);

    return { success: true, document };
  }

  /**
   * Lead hujjatlari
   */
  async getLeadDocuments(leadId: string, operatorId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    return this.documentRepository.find({
      where: { leadId },
      order: { createdAt: 'DESC' },
    });
  }

  // ==================== IZOHLAR ====================

  /**
   * Izoh qo'shish
   */
  async addNote(leadId: string, dto: AddNoteDto, operatorId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    this.assertOperatorCanEdit(lead);

    // SEC-19: operator audioUrl orqali uploads/ ichidagi boshqa fayllarni
    // ko'rsatib qo'yishi mumkin emas — faqat uploads/notes/ ichidagi faylga ruxsat
    let audioUrl: string | undefined;
    if (dto.audioUrl) {
      const normalized = dto.audioUrl.trim().replace(/\\/g, '/');
      if (
        normalized.includes('..') ||
        !/^\/?uploads\/notes\/[A-Za-z0-9._-]+$/.test(normalized)
      ) {
        throw new BadRequestException(
          "audioUrl faqat uploads/notes/ papkasidagi faylga ishora qilishi mumkin",
        );
      }
      audioUrl = normalized.startsWith('/') ? normalized : `/${normalized}`;
    }

    const note = await this.noteRepository.save({
      leadId: lead.id,
      userId: operatorId,
      content: dto.content,
      callDuration: dto.callDuration,
      callResult: dto.callResult,
      audioUrl,
      noteType: dto.callDuration ? 'call' : 'note',
    });

    return note;
  }

  /**
   * Lead izohlari
   */
  async getLeadNotes(leadId: string, operatorId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    return this.noteRepository.find({
      where: { leadId },
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }

  // ==================== ESLATMALAR ====================

  /**
   * Mening eslatmalarim
   */
  async getMyReminders(operatorId: string) {
    return this.reminderRepository.find({
      where: { userId: operatorId, isCompleted: false },
      order: { reminderDate: 'ASC' },
    });
  }

  /**
   * Eslatma yaratish
   */
  async createReminder(dto: CreateReminderDto, operatorId: string) {
    // SEC-17: Verify lead belongs to this operator (if leadId provided)
    if (dto.leadId) {
      const lead = await this.leadRepository.findOne({
        where: { id: dto.leadId, operatorId },
      });
      if (!lead) {
        throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
      }
    }
    return this.reminderRepository.save({
      userId: operatorId,
      title: dto.title,
      description: dto.description,
      reminderDate: new Date(dto.reminderDate),
      leadId: dto.leadId,
    });
  }

  /**
   * Eslatmani bajarildi deb belgilash
   */
  async completeReminder(reminderId: string, operatorId: string) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: operatorId },
    });

    if (!reminder) {
      throw new NotFoundException('Eslatma topilmadi');
    }

    reminder.isCompleted = true;
    reminder.completedAt = new Date();
    await this.reminderRepository.save(reminder);

    return reminder;
  }

  /**
   * Eslatmani o'chirish
   */
  async deleteReminder(reminderId: string, operatorId: string) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: operatorId },
    });

    if (!reminder) {
      throw new NotFoundException('Eslatma topilmadi');
    }

    await this.reminderRepository.remove(reminder);
    return { success: true, message: "Eslatma o'chirildi" };
  }

  // ==================== BILDIRISHNOMALAR ====================

  /**
   * Mening bildirishnomalarim
   */
  async getMyNotifications(operatorId: string) {
    return this.notificationRepository.find({
      where: { userId: operatorId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  /**
   * Bildirishnomani o'qildi deb belgilash
   */
  async markNotificationAsRead(notificationId: string, operatorId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { id: notificationId, userId: operatorId },
    });

    if (!notification) {
      throw new NotFoundException('Bildirishnoma topilmadi');
    }

    notification.isRead = true;
    notification.readAt = new Date();
    await this.notificationRepository.save(notification);

    return notification;
  }

  /**
   * Barcha bildirishnomalarni o'qildi deb belgilash
   */
  async markAllNotificationsAsRead(operatorId: string) {
    await this.notificationRepository.update(
      { userId: operatorId, isRead: false },
      { isRead: true, readAt: new Date() },
    );

    return { success: true };
  }

  // ==================== QO'LDA LEAD YARATISH ====================

  /**
   * Kiruvchi qo'ng'iroq asosida lead yaratish
   */
  async createLeadManual(dto: CreateLeadManualDto, operatorId: string) {
    // Duplikat telefon tekshirish
    if (dto.phone) {
      const existing = await this.leadRepository.findOne({
        where: { phone: dto.phone },
      });
      if (existing) {
        throw new BadRequestException(
          `Bu telefon raqami bilan lead mavjud (ID: ${existing.id})`,
        );
      }
    }

    const newLead = this.leadRepository.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      middleName: dto.middleName,
      phone: dto.phone,
      email: dto.email,
      birthDate: dto.birthDate ? new Date(dto.birthDate) : undefined,
      age: dto.birthDate
        ? (() => {
            const birth = new Date(dto.birthDate);
            const today = new Date();
            let age = today.getFullYear() - birth.getFullYear();
            const m = today.getMonth() - birth.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
            return age;
          })()
        : undefined,
      targetCountry: dto.targetCountry,
      targetJob: dto.targetJob,
      description: dto.description,
      status: LeadStatus.ASSIGNED_TO_OPERATOR,
      operatorId,
      assignedToOperatorAt: new Date(),
      currentRole: 'operator',
      sourceType: 'manual',
      source: dto.source || 'operator_manual',
    });

    const lead = await this.leadRepository.save(newLead);

    // History
    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: LeadStatus.NEW,
      toStatus: LeadStatus.ASSIGNED_TO_OPERATOR,
      changedById: operatorId,
      comment: "Kiruvchi qo'ng'iroq asosida yaratildi",
    });

    // Link any in-progress incoming call record to this new lead
    const fullName = `${dto.firstName} ${dto.lastName}`.trim();
    try {
      await this.callRecordService.linkLeadToRecentCall(
        dto.phone,
        lead.id,
        fullName,
      );
    } catch {
      // Non-critical — don't fail lead creation if linking fails
    }

    return { success: true, lead };
  }

  // ==================== STATISTIKA ====================

  /**
   * Mening statistikam
   */
  async getMyStats(operatorId: string) {
    // B4: use local boundaries (not UTC) and ISO week Monday–Sunday.
    const today = localDayStart();
    const thisWeekStart = localWeekStart(today);
    const thisMonthStart = localMonthStartDate(today);

    // Bugungi
    const todaySuccess = await this.leadRepository.count({
      where: {
        operatorId,
        status: In(this.SUCCESS_STATUSES),
        updatedAt: MoreThanOrEqual(today),
      },
    });

    // Haftalik
    const weekSuccess = await this.leadRepository.count({
      where: {
        operatorId,
        status: In(this.SUCCESS_STATUSES),
        updatedAt: MoreThanOrEqual(thisWeekStart),
      },
    });

    // Oylik
    const monthSuccess = await this.leadRepository.count({
      where: {
        operatorId,
        status: In(this.SUCCESS_STATUSES),
        updatedAt: MoreThanOrEqual(thisMonthStart),
      },
    });

    // Umumiy
    const totalSuccess = await this.leadRepository.count({
      where: { operatorId, status: In(this.SUCCESS_STATUSES) },
    });
    const totalBlocked = await this.leadRepository.count({
      where: { operatorId, status: LeadStatus.BLOCKED },
    });
    const totalNoAnswer = await this.leadRepository.count({
      where: { operatorId, status: LeadStatus.NO_ANSWER },
    });

    const total = totalSuccess + totalBlocked + totalNoAnswer;
    const kpi = total > 0 ? Math.round((totalSuccess / total) * 100) : 0;

    return {
      today: { success: todaySuccess },
      week: { success: weekSuccess },
      month: { success: monthSuccess },
      total: {
        success: totalSuccess,
        blocked: totalBlocked,
        noAnswer: totalNoAnswer,
        kpi,
      },
    };
  }

  // ==================== HUJJATLAR (ALL DOCUMENTS) ====================

  /**
   * Barcha hujjatlar
   */
  async getAllDocuments(operatorId: string, params: any) {
    const { status, page = 1, limit = 20 } = params;

    const queryBuilder = this.documentRepository
      .createQueryBuilder('doc')
      .leftJoinAndSelect('doc.lead', 'lead')
      .where('lead.operatorId = :operatorId', { operatorId });

    if (status) {
      queryBuilder.andWhere('doc.status = :status', { status });
    }

    const [documents, total] = await queryBuilder
      .orderBy('doc.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: documents,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Hujjat detallari — H9: Ownership check
   * SEC-17: Deny access if lead has no operatorId (admin's manual leads)
   */
  async getDocumentDetails(documentId: string, operatorId: string) {
    const document = await this.documentRepository.findOne({
      where: { id: documentId },
      relations: ['lead'],
    });

    if (!document) {
      throw new NotFoundException('Hujjat topilmadi');
    }

    // SEC-17: Operator can only access documents for their own leads
    // If lead is null or lead.operatorId is null (admin manual lead), deny access
    if (
      !document.lead ||
      !(document.lead as any).operatorId ||
      (document.lead as any).operatorId !== operatorId
    ) {
      throw new NotFoundException('Hujjat topilmadi');
    }

    return document;
  }

  /**
   * Hujjatni tekshirish — H9: Ownership check
   * SEC-17: Deny access if lead has no operatorId (admin's manual leads)
   */
  async reviewDocument(
    documentId: string,
    data: { status: string; comment?: string },
    operatorId: string,
  ) {
    const document = await this.documentRepository.findOne({
      where: { id: documentId },
      relations: ['lead'],
    });

    if (!document) {
      throw new NotFoundException('Hujjat topilmadi');
    }

    // SEC-17: Operator can only review documents for their own leads
    // If lead is null or lead.operatorId is null (admin manual lead), deny access
    if (
      !document.lead ||
      !(document.lead as any).operatorId ||
      (document.lead as any).operatorId !== operatorId
    ) {
      throw new NotFoundException('Hujjat topilmadi');
    }

    // BUG-07: admin bosqichidagi lead hujjatini operator o'zgartira olmaydi
    if (
      (document.lead as any).currentRole &&
      (document.lead as any).currentRole !== 'operator'
    ) {
      throw new BadRequestException(
        "Lead boshqa bosqichga o'tgan — operator faqat ko'rishi mumkin",
      );
    }

    document.status = data.status as any;
    if (data.comment) {
      document.comment = data.comment;
    }
    document.reviewedAt = new Date();
    document.reviewedById = operatorId;

    await this.documentRepository.save(document);
    return { success: true, document };
  }

  // ==================== TO'LOVLAR ====================

  /**
   * To'lovlar ro'yxati
   */
  async getPayments(operatorId: string, params: any) {
    const { status, page = 1, limit = 20 } = params;

    // Bizda Payment entity yo'q, Lead orqali simulatsiya qilamiz
    const queryBuilder = this.leadRepository
      .createQueryBuilder('lead')
      .where('lead.operatorId = :operatorId', { operatorId })
      .andWhere('lead.paymentStatus IS NOT NULL');

    if (status) {
      queryBuilder.andWhere('lead.paymentStatus = :status', { status });
    }

    const [leads, total] = await queryBuilder
      .orderBy('lead.updatedAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: leads.map((lead) => ({
        id: lead.id,
        leadId: lead.id,
        fullName: lead.firstName + ' ' + lead.lastName,
        phone: lead.phone,
        amount: lead.paymentAmount || 0,
        method: lead.paymentMethod || 'unknown',
        status: lead.paymentStatus || 'pending',
        createdAt: lead.updatedAt,
      })),
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * To'lov detallari
   */
  async getPaymentDetails(paymentId: string, operatorId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: paymentId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException("To'lov topilmadi");
    }

    return {
      id: lead.id,
      leadId: lead.id,
      fullName: lead.firstName + ' ' + lead.lastName,
      phone: lead.phone,
      amount: lead.paymentAmount || 0,
      method: lead.paymentMethod || 'unknown',
      status: lead.paymentStatus || 'pending',
      createdAt: lead.updatedAt,
    };
  }

  /**
   * To'lovni tasdiqlash
   */
  async confirmPayment(
    paymentId: string,
    data: { method: string; notes?: string },
    operatorId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: paymentId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    this.assertOperatorCanEdit(lead);

    lead.paymentStatus = 'confirmed';
    lead.paymentMethod = data.method;
    lead.paymentConfirmedAt = new Date();
    lead.paymentConfirmedBy = operatorId;

    await this.leadRepository.save(lead);

    // BUG-07: sync payment with CEO incomes
    await this.syncLeadPaymentIncome(lead, operatorId, {
      amount: lead.paymentAmount,
      currency: lead.paymentCurrency,
      method: data.method,
    });

    return { success: true, message: "To'lov tasdiqlandi" };
  }

  /**
   * To'lovni rad etish
   */
  async rejectPayment(
    paymentId: string,
    data: { reason: string },
    operatorId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: paymentId, operatorId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    this.assertOperatorCanEdit(lead);

    // BUG-07: reset paymentReceived so the lead doesn't stay in a deadlock
    lead.paymentStatus = 'rejected';
    lead.paymentReceived = false;
    lead.paymentReceivedAt = null as any;
    lead.paymentReceivedById = null as any;
    lead.paymentConfirmedAt = null as any;
    lead.paymentConfirmedBy = null as any;
    lead.paymentRejectedAt = new Date();
    lead.paymentRejectedReason = data.reason;

    await this.leadRepository.save(lead);

    // BUG-07: remove linked income from CEO finances
    await this.removeLeadPaymentIncome(lead.id);

    return { success: true, message: "To'lov rad etildi" };
  }

  // ==================== KPI ====================

  /**
   * Mening KPI
   */
  async getMyKpi(operatorId: string) {
    const totalLeads = await this.leadRepository.count({
      where: { operatorId },
    });

    const successLeads = await this.leadRepository.count({
      where: { operatorId, status: In(this.SUCCESS_STATUSES) },
    });

    const blockedLeads = await this.leadRepository.count({
      where: { operatorId, status: LeadStatus.BLOCKED },
    });

    const noAnswerLeads = await this.leadRepository.count({
      where: { operatorId, status: LeadStatus.NO_ANSWER },
    });

    const conversionRate =
      totalLeads > 0 ? ((successLeads / totalLeads) * 100).toFixed(1) : 0;
    const kpiScore = Math.min(100, Math.round(Number(conversionRate) * 2));

    // Calculate rank among all operators by success count
    const allOperatorStats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.operatorId', 'opId')
      .addSelect(
        'COUNT(CASE WHEN lead.status IN (:...successStatuses) THEN 1 END)',
        'successCount',
      )
      .where('lead.operatorId IS NOT NULL')
      .setParameter('successStatuses', this.SUCCESS_STATUSES)
      .groupBy('lead.operatorId')
      .orderBy('"successCount"', 'DESC')
      .getRawMany();

    const myIndex = allOperatorStats.findIndex((s) => s.opId === operatorId);
    const rank = myIndex >= 0 ? myIndex + 1 : allOperatorStats.length + 1;

    return {
      totalLeads,
      successLeads,
      blockedLeads,
      noAnswerLeads,
      conversionRate: Number(conversionRate),
      kpiScore,
      rank,
    };
  }

  /**
   * KPI detallari
   */
  async getKpiDetails(operatorId: string, params: any) {
    const today = new Date();
    const last7Days = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

    const weekly = await this.leadRepository.count({
      where: {
        operatorId,
        status: In(this.SUCCESS_STATUSES),
        updatedAt: MoreThanOrEqual(last7Days),
      },
    });

    const monthly = await this.leadRepository.count({
      where: {
        operatorId,
        status: In(this.SUCCESS_STATUSES),
        updatedAt: MoreThanOrEqual(last30Days),
      },
    });

    return {
      weekly: { success: weekly },
      monthly: { success: monthly },
      targets: {
        daily: 5,
        weekly: 25,
        monthly: 100,
      },
    };
  }

  /**
   * Oylik maosh tarixi — har oy uchun o'sha paytdagi bonusPerLead bilan
   * history array: [{ bonusPerLead, changedAt }] — eski qiymatlar
   * Hozirgi bonusPerLead: kpiSettings.bonusPerLead
   */
  async getSalaryHistory(operatorId: string) {
    // BUG-03: unified payroll calculation (counted_for_kpi + rate history)
    const user = await this.userRepository.findOne({
      where: { id: operatorId },
      select: ['id'],
    });
    if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');
    return this.payrollService.getSalaryHistory(operatorId, 6);
  }

  /**
   * Muvaffaqiyatli lidlar ro'yxati — BUG-03: bir xil PayrollService mantiq
   * (counted_for_kpi, deleted_at IS NULL, konversiya sanasi).
   */
  async getSuccessLeadsList(operatorId: string, dateFrom?: string, dateTo?: string) {
    const now = new Date();
    const df = dateFrom || localMonthStart(now.getFullYear(), now.getMonth());
    const dt = dateTo || localMonthEnd(now.getFullYear(), now.getMonth());

    const leadIds = await this.payrollService.getCountedLeadIds(
      operatorId,
      df,
      dt,
    );
    if (leadIds.length === 0) return [];

    // Lead ma'lumotlarini olish
    const leads = await this.leadRepository
      .createQueryBuilder('lead')
      .leftJoinAndSelect('lead.job', 'job')
      .leftJoinAndSelect('lead.country', 'country')
      .where('lead.id IN (:...leadIds)', { leadIds })
      .getMany();

    // leadIds tartibida qaytarish
    return leads.map((lead) => ({
      id: lead.id,
      firstName: lead.firstName,
      lastName: lead.lastName,
      phone: lead.phone,
      status: lead.status,
      targetJob: lead.targetJob || lead.job?.title || null,
      targetCountry: lead.targetCountry || lead.country?.name || null,
      createdAt: lead.createdAt,
    }));
  }

  // ==================== CALLBACKS ====================

  /**
   * Callback leadlar
   */
  async getCallbacks(operatorId: string, params: any) {
    const { filter, page = 1, limit = 20 } = params;

    const queryBuilder = this.leadRepository
      .createQueryBuilder('lead')
      .where('lead.operatorId = :operatorId', { operatorId })
      .andWhere('lead.status = :status', { status: LeadStatus.REPROCESS });

    if (filter === 'today') {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      queryBuilder.andWhere(
        'lead.nextContactDate BETWEEN :today AND :tomorrow',
        { today, tomorrow },
      );
    } else if (filter === 'overdue') {
      queryBuilder.andWhere('lead.nextContactDate < :now', { now: new Date() });
    }

    const [leads, total] = await queryBuilder
      .orderBy('lead.nextContactDate', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      data: leads,
      total,
      page: Number(page),
      totalPages: Math.ceil(total / limit),
    };
  }

  // ==================== COUNTRIES (read-only) ====================

  async getCountries() {
    const countries = await this.countryRepository.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
    return { data: countries };
  }
}
