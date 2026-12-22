import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  Between,
  In,
  MoreThanOrEqual,
  LessThanOrEqual,
  ILike,
  DataSource,
  IsNull,
} from 'typeorm';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { v4 as uuidv4 } from 'uuid';
import {
  Lead,
  LeadHistory,
  LeadNote,
  LeadDocument,
} from '../core/leads/entities';
import { LeadCategory } from '../core/leads/entities/lead-category.entity';
import { User } from '../core/users/entities';
import {
  Vacancy,
  VacancyLink,
  VacancyQuestion,
} from '../core/vacancy/entities';
import { Country, Job } from '../core/lead-form/entities/lead-form.entity';
import { Notification, Reminder } from '../core/shared/entities';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { UserPanel, UserDocument, UserMessage } from '../user-panel/entities';
import { localMonthStart, localMonthEnd } from '../../common/utils/date.util';
import { Income } from '../ceo/entities';
import { RefreshToken } from '../auth/entities';
import {
  LeadStatus,
  STATUS_CURRENT_ROLE,
} from '../../common/constants/lead-status.constant';
import { Role } from '../../common/constants/roles.constant';
import { CallRecordService } from '../asterisk/call-record.service';
import { AsteriskService } from '../asterisk/asterisk.service';
import { NotificationGateway } from '../core/gateway/notification.gateway';
import { PayrollService } from '../payroll/payroll.service';
import {
  RopLeadFilterDto,
  DeleteRejectedLeadsDto,
  AssignToOperatorDto,
  AssignToAdminDto,
  UpdateLeadStatusDto,
  SendNotificationDto,
  CreateTaskForOperatorDto,
  SendNotificationToOperatorDto,
  CreateVacancyDto,
  UpdateVacancyDto,
  CreateVacancyLinkDto,
  CreateVacancyQuestionDto,
  CreateOperatorDto,
  UpdateOperatorDto,
  CreateCategoryDto,
  UpdateCategoryDto,
  AssignCategoryDto,
  CreateRopReminderDto,
  UpdateRopReminderDto,
  UpdateKpiSettingsDto,
  CallFilterDto,
} from './dto';
import {
  DistributionCandidate,
  pickOperatorForLead,
} from './lead-distribution.util';
import {
  assertSipLineAvailable,
  isSipExtensionConflict,
  listSipLines,
  normalizeSipExtension,
  pickFreeSipLine,
} from '../core/users/sip-extension';

const DISTRIBUTION_SUCCESS_STATUSES = [
  LeadStatus.SUCCESS_BY_OPERATOR,
  LeadStatus.ASSIGNED_TO_ADMIN,
  LeadStatus.IN_PROGRESS,
  LeadStatus.WAITING_DOCUMENTS,
  LeadStatus.SUCCESSFULLY,
];

@Injectable()
export class RopService {
  private readonly logger = new Logger(RopService.name);

  constructor(
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,
    @InjectRepository(LeadHistory)
    private historyRepository: Repository<LeadHistory>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Vacancy)
    private vacancyRepository: Repository<Vacancy>,
    @InjectRepository(VacancyLink)
    private vacancyLinkRepository: Repository<VacancyLink>,
    @InjectRepository(VacancyQuestion)
    private vacancyQuestionRepository: Repository<VacancyQuestion>,
    @InjectRepository(Notification)
    private notificationRepository: Repository<Notification>,
    @InjectRepository(Reminder)
    private reminderRepository: Repository<Reminder>,
    @InjectRepository(LeadCategory)
    private categoryRepository: Repository<LeadCategory>,
    @InjectRepository(Country)
    private countryRepository: Repository<Country>,
    @InjectRepository(Job)
    private jobRepository: Repository<Job>,
    @InjectRepository(CallRecord)
    private callRecordRepository: Repository<CallRecord>,
    @InjectRepository(UserPanel)
    private userPanelRepository: Repository<UserPanel>,
    @InjectRepository(RefreshToken)
    private refreshTokenRepository: Repository<RefreshToken>,
    private callRecordService: CallRecordService,
    private asteriskService: AsteriskService,
    private notificationGateway: NotificationGateway,
    private jwtService: JwtService,
    private configService: ConfigService,
    private dataSource: DataSource,
    private payrollService: PayrollService,
  ) {}

  // ==================== DASHBOARD ====================

  /**
   * ROP Dashboard - bugungi statistika
   * TZ v2.0: Kunlik yangi leadlar, operator KPI, eng yaxshi operatorlar
   */
  async getDashboard(ropId: string, period?: string, customDate?: string) {
    // Toshkent vaqt zonasi (UTC+5) bo'yicha bugungi kunni hisoblash
    const nowUtc = new Date();
    const tashkentOffset = 5 * 60; // UTC+5 minutlarda
    const tashkentNow = new Date(
      nowUtc.getTime() + (tashkentOffset + nowUtc.getTimezoneOffset()) * 60000,
    );
    const today = new Date(tashkentNow);
    today.setHours(0, 0, 0, 0);

    // Date range for period filter (Toshkent vaqti bilan)
    let periodStart: Date;
    let periodEnd: Date | undefined;

    if (customDate) {
      periodStart = new Date(customDate);
      periodStart.setHours(0, 0, 0, 0);
      periodEnd = new Date(customDate);
      periodEnd.setHours(23, 59, 59, 999);
    } else {
      periodStart = new Date(tashkentNow);
      switch (period) {
        case 'week':
          periodStart.setDate(periodStart.getDate() - 7);
          periodStart.setHours(0, 0, 0, 0);
          break;
        case 'month':
          periodStart.setDate(periodStart.getDate() - 30);
          periodStart.setHours(0, 0, 0, 0);
          break;
        case 'year':
          periodStart.setDate(periodStart.getDate() - 365);
          periodStart.setHours(0, 0, 0, 0);
          break;
        default: // 'today' or undefined
          periodStart.setHours(0, 0, 0, 0);
          break;
      }
    }

    const dateFilter = periodEnd
      ? Between(periodStart, periodEnd)
      : MoreThanOrEqual(periodStart);

    // Bugun tushgan yangi leadlar (sana bo'yicha)
    const newLeadsToday = await this.leadRepository.count({
      where: {
        status: LeadStatus.NEW,
        createdAt: dateFilter,
      },
    });

    // Operatorga tayinlanmagan leadlar (sana bo'yicha)
    const unassignedLeads = await this.leadRepository.count({
      where: { status: LeadStatus.NEW, createdAt: dateFilter },
    });

    // Operator muvaffaqiyatli - Adminga tayinlash kerak (sana bo'yicha)
    const successByOperator = await this.leadRepository.count({
      where: { status: LeadStatus.SUCCESS_BY_OPERATOR, updatedAt: dateFilter },
    });

    // Adminga tayinlangan leadlar (sana bo'yicha)
    const assignedToAdmin = await this.leadRepository.count({
      where: { status: LeadStatus.ASSIGNED_TO_ADMIN, updatedAt: dateFilter },
    });

    // Operatorda bo'lgan leadlar (sana bo'yicha)
    const assignedToOperator = await this.leadRepository.count({
      where: { status: LeadStatus.ASSIGNED_TO_OPERATOR, updatedAt: dateFilter },
    });

    // Qayta ishlash kerak bo'lgan leadlar
    const reprocessLeads = await this.leadRepository.count({
      where: { status: LeadStatus.REPROCESS },
    });

    // Barcha faol operatorlar (supervisorId bo'lsa - o'ziniki, bo'lmasa - hammasi)
    let myOperators = await this.userRepository.find({
      where: { supervisorId: ropId, role: Role.OPERATOR, isActive: true },
    });
    // Agar supervisorId orqali topilmasa, barcha faol operatorlarni ol
    if (myOperators.length === 0) {
      myOperators = await this.userRepository.find({
        where: { role: Role.OPERATOR, isActive: true },
      });
    }

    // Operatorlar kesimida statistika (KPI) — sana bo'yicha
    const operatorStats = await Promise.all(
      myOperators.map(async (operator) => {
        const assigned = await this.leadRepository.count({
          where: {
            operatorId: operator.id,
            status: LeadStatus.ASSIGNED_TO_OPERATOR,
            updatedAt: dateFilter,
          },
        });
        const completed = await this.leadRepository.count({
          where: {
            operatorId: operator.id,
            status: In([
              LeadStatus.SUCCESS_BY_OPERATOR,
              LeadStatus.ASSIGNED_TO_ADMIN,
              LeadStatus.IN_PROGRESS,
              LeadStatus.WAITING_DOCUMENTS,
              LeadStatus.SUCCESSFULLY,
            ]),
            updatedAt: dateFilter,
          },
        });
        const rejected = await this.leadRepository.count({
          where: {
            operatorId: operator.id,
            status: In([LeadStatus.BLOCKED, LeadStatus.NO_ANSWER]),
            updatedAt: dateFilter,
          },
        });

        // KPI hisoblash: muvaffaqiyat foizi
        const total = assigned + completed + rejected;
        const kpi = total > 0 ? Math.round((completed / total) * 100) : 0;

        return {
          id: operator.id,
          fullName: `${operator.firstName} ${operator.lastName}`,
          email: operator.email,
          assigned,
          completed,
          rejected,
          kpi,
          isActive: operator.isActive,
        };
      }),
    );

    // KPI bo'yicha tartiblash
    operatorStats.sort((a, b) => b.kpi - a.kpi);

    // Yangi leadlar - operatorga tayinlanmagan leadlar
    const recentLeads = await this.leadRepository.find({
      where: {
        status: LeadStatus.NEW,
      },
      order: { createdAt: 'DESC' },
      take: 20,
      relations: ['operator', 'country', 'job'],
    });

    // Mening vakansiya linklarim statistikasi
    const myLinks = await this.vacancyLinkRepository.find({
      where: { createdById: ropId },
      relations: ['vacancy'],
      order: { createdAt: 'DESC' },
      take: 5,
    });

    return {
      stats: {
        newLeadsToday,
        unassignedLeads,
        successByOperator,
        assignedToAdmin,
        assignedToOperator,
        reprocessLeads,
        totalOperators: myOperators.length,
        totalActiveLinks: myLinks.filter((l) => l.isActive).length,
      },
      recentLeads: recentLeads.map((lead) => ({
        id: lead.id,
        fullName: `${lead.firstName} ${lead.lastName}`,
        phone: lead.phone,
        status: lead.status,
        targetCountry: lead.targetCountry,
        targetJob: lead.targetJob,
        country: lead.country
          ? {
              id: lead.country.id,
              name: lead.country.name,
              code: lead.country.code,
              flagUrl: lead.country.flagUrl,
            }
          : null,
        job: lead.job ? { id: lead.job.id, title: lead.job.title } : null,
        operator: lead.operator
          ? {
              id: lead.operator.id,
              fullName: `${lead.operator.firstName} ${lead.operator.lastName}`,
            }
          : null,
        createdAt: lead.createdAt,
      })),
      operatorStats: operatorStats.slice(0, 10), // Top 10
      topOperators: operatorStats.slice(0, 3), // Eng yaxshi 3 ta
      recentLinks: myLinks.map((link) => ({
        id: link.id,
        code: link.code,
        name: link.name,
        vacancyTitle: link.vacancy?.title,
        totalViews: link.totalViews,
        totalSubmissions: link.totalSubmissions,
        isActive: link.isActive,
      })),
    };
  }

  // ==================== COUNTRIES & JOBS (read-only) ====================

  async getCountries() {
    const countries = await this.countryRepository.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
    return { data: countries };
  }

  async getJobs(countryId?: string) {
    const where: Record<string, unknown> = { isActive: true };
    if (countryId) where.countryId = countryId;
    const jobs = await this.jobRepository.find({
      where,
      relations: ['country'],
      order: { sortOrder: 'ASC', title: 'ASC' },
    });
    return { data: jobs };
  }

  async createJob(data: { title: string; countryId: string }) {
    // Mavjud jobni tekshirish (xuddi shu davlat + nom)
    const existing = await this.jobRepository.findOne({
      where: { countryId: data.countryId, title: data.title },
    });
    if (existing) {
      return { data: existing };
    }
    const job = this.jobRepository.create({
      title: data.title,
      countryId: data.countryId,
      isActive: true,
    });
    const saved = await this.jobRepository.save(job);
    return { data: saved };
  }

  // ==================== LEAD MANAGEMENT ====================

  /**
   * Barcha leadlarni olish (filterlar bilan)
   */
  async getLeads(filters: RopLeadFilterDto) {
    const query = this.leadRepository
      .createQueryBuilder('lead')
      .leftJoinAndSelect('lead.operator', 'operator')
      .leftJoinAndSelect('lead.admin', 'admin')
      .leftJoinAndSelect('lead.country', 'country')
      .leftJoinAndSelect('lead.job', 'job')
      .leftJoinAndSelect('lead.vacancy', 'vacancy')
      .leftJoinAndSelect('lead.category', 'category');

    if (filters.status) {
      query.andWhere('lead.status = :status', { status: filters.status });
    }

    if (filters.operatorId) {
      query.andWhere('lead.operatorId = :operatorId', {
        operatorId: filters.operatorId,
      });
    }

    if (filters.adminId) {
      query.andWhere('lead.adminId = :adminId', { adminId: filters.adminId });
    }

    if (filters.countryId) {
      query.andWhere('lead.countryId = :countryId', {
        countryId: filters.countryId,
      });
    }

    if (filters.vacancyId) {
      query.andWhere('lead.vacancyId = :vacancyId', {
        vacancyId: filters.vacancyId,
      });
    }

    if (filters.dateFrom && filters.dateTo) {
      query.andWhere('lead.createdAt BETWEEN :dateFrom AND :dateTo', {
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
      });
    }

    if (filters.search) {
      query.andWhere(
        '(lead.firstName ILIKE :search OR lead.lastName ILIKE :search OR lead.phone ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const total = await query.getCount();
    const leads = await query
      .orderBy('lead.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: leads.map((lead) => ({
        id: lead.id,
        fullName: `${lead.firstName} ${lead.lastName}`.trim(),
        firstName: lead.firstName || null,
        lastName: lead.lastName || null,
        phone: lead.phone,
        age: lead.age || null,
        birthDate: lead.birthDate || null,
        status: lead.status,
        targetCountry: lead.targetCountry || lead.country?.name || null,
        targetJob:
          (lead.targetJob && !/^global/i.test(lead.targetJob.trim())
            ? lead.targetJob
            : null) ||
          lead.job?.title ||
          (lead.vacancy?.title && !/^global/i.test(lead.vacancy.title.trim())
            ? lead.vacancy.title
            : null) ||
          null,
        country: lead.country
          ? {
              id: lead.country.id,
              name: lead.country.name,
              code: lead.country.code,
              flagUrl: lead.country.flagUrl,
            }
          : null,
        job: lead.job ? { id: lead.job.id, title: lead.job.title } : null,
        operator: lead.operator
          ? {
              id: lead.operator.id,
              fullName:
                `${lead.operator.firstName} ${lead.operator.lastName}`.trim(),
            }
          : null,
        admin: lead.admin
          ? {
              id: lead.admin.id,
              fullName: `${lead.admin.firstName} ${lead.admin.lastName}`.trim(),
            }
          : null,
        vacancy: lead.vacancy
          ? { id: lead.vacancy.id, title: lead.vacancy.title }
          : null,
        category: lead.category
          ? {
              id: lead.category.id,
              name: lead.category.name,
              color: lead.category.color,
              icon: lead.category.icon,
            }
          : null,
        selectedJobTypes: lead.selectedJobTypes || [],
        createdAt: lead.createdAt,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * SUCCESS_BY_OPERATOR leadlarni olish (tekshirish uchun)
   */
  async getSuccessLeads() {
    return this.leadRepository.find({
      where: { status: LeadStatus.SUCCESS_BY_OPERATOR },
      relations: ['operator', 'documents'],
      order: { updatedAt: 'DESC' },
    });
  }

  /**
   * Lead details
   */
  async getLeadDetails(leadId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId },
      relations: [
        'operator',
        'admin',
        'vacancy',
        'vacancyLink',
        'vacancyLink.vacancy',
        'vacancyLink.vacancy.country',
        'vacancyLink.vacancy.job',
        'vacancyLink.createdBy',
        'country',
        'job',
        'notes',
        'notes.user',
        'history',
        'history.changedBy',
        'documents',
        'category',
      ],
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    // Frontend kutgan formatga moslashtirish
    const result: any = { ...lead };
    if (lead.notes) {
      result.notes = lead.notes.map((note: any) => ({
        ...note,
        createdBy: note.user
          ? { firstName: note.user.firstName, lastName: note.user.lastName }
          : null,
      }));
    }
    if (lead.history) {
      result.history = lead.history.map((h: any) => ({
        ...h,
        changedBy: h.changedBy
          ? { firstName: h.changedBy.firstName, lastName: h.changedBy.lastName }
          : null,
      }));
    }

    return result;
  }

  // ==================== RAD ETILGAN LEADLARNI O'CHIRISH ====================

  /**
   * Rad etilgan ustundagi leadlarni (cancelled / blocked / reject_by_admin)
   * butunlay (hard delete) o'chiradi — lead ma'lumotlari, ovozli xabarlari
   * (lead_notes audio + call_records), hujjatlari va bog'liq fayllari bilan.
   *
   * - leadIds berilsa: faqat o'sha (va albatta rad etilgan statusdagi) leadlar.
   * - leadIds bo'sh bo'lsa: barcha rad etilgan leadlar.
   *
   * O'chirilgandan so'ng telefon raqami bo'shaydi va nomzod apply orqali
   * qaytadan lead bo'lib tusha oladi.
   */
  async deleteRejectedLeads(dto: DeleteRejectedLeadsDto, ropId: string) {
    const REJECTED_STATUSES = [
      LeadStatus.CANCELLED,
      LeadStatus.BLOCKED,
      LeadStatus.REJECT_BY_ADMIN,
    ];

    // BUG-06: leadIds is required and non-empty (enforced by DTO).
    // Never fall back to deleting every rejected lead.
    const targetLeads = await this.leadRepository.find({
      where: { id: In(dto.leadIds) },
    });

    const notFound = dto.leadIds.filter(
      (id) => !targetLeads.some((l) => l.id === id),
    );
    if (notFound.length > 0) {
      throw new NotFoundException(
        `Ba'zi leadlar topilmadi: ${notFound.join(', ')}`,
      );
    }

    const invalid = targetLeads.filter(
      (l) => !REJECTED_STATUSES.includes(l.status),
    );
    if (invalid.length > 0) {
      throw new BadRequestException(
        "Faqat rad etilgan ustundagi leadlarni (bekor qilingan, bloklangan, admin rad etgan) o'chirish mumkin",
      );
    }

    let deletedCount = 0;
    const failed: { id: string; phone: string; error: string }[] = [];

    for (const lead of targetLeads) {
      try {
        await this.hardDeleteLeadWithData(lead.id, REJECTED_STATUSES);
        deletedCount++;
      } catch (err: any) {
        this.logger.error(
          `Lead o'chirishda xatolik (id=${lead.id}): ${err?.message}`,
          err?.stack,
        );
        failed.push({
          id: lead.id,
          phone: lead.phone,
          error: err?.message || "Noma'lum xatolik",
        });
      }
    }

    this.logger.log(
      `ROP ${ropId} ${deletedCount} ta rad etilgan leadni o'chirdi (${failed.length} ta xato)`,
    );

    return {
      success: failed.length === 0,
      deletedCount,
      failedCount: failed.length,
      failed: failed.length > 0 ? failed : undefined,
      message:
        deletedCount > 0
          ? `${deletedCount} ta lead va ularning barcha ma'lumotlari (ovozli xabarlari bilan) butunlay o'chirildi`
          : "Hech qanday lead o'chirilmadi",
    };
  }

  /**
   * Bitta leadni va unga tegishli BARCHA ma'lumotni bitta tranzaksiyada
   * butunlay o'chiradi. FK bloklarini (incomes, user_panels) oldindan hal qiladi.
   */
  private async hardDeleteLeadWithData(
    leadId: string,
    requiredStatuses?: LeadStatus[],
  ): Promise<void> {
    // 1) Tranzaksiyadan oldin diskdagi fayl yo'llarini yig'amiz
    const lead = await this.leadRepository.findOne({
      where: { id: leadId },
      relations: ['notes', 'documents'],
    });
    if (!lead) return;

    const filePaths: string[] = [];
    if (lead.checkImagePath) filePaths.push(lead.checkImagePath);
    for (const doc of lead.documents || []) {
      if (doc.filePath) filePaths.push(doc.filePath);
    }
    for (const note of lead.notes || []) {
      if (note.audioUrl) filePaths.push(note.audioUrl);
    }

    const phones = [lead.phone, lead.additionalPhone].filter(
      (p): p is string => !!p,
    );

    // Ovozli qo'ng'iroq yozuvlari (recording_path) — fayllarni keyin Asterisk
    // serveridagi diskdan ham o'chiramiz (juda ko'p joy egallaydi).
    const callRecordWhere: Record<string, unknown>[] = [{ leadId }];
    if (phones.length > 0) {
      callRecordWhere.push({ leadId: IsNull(), leadPhone: In(phones) });
    }
    const callRecords = await this.callRecordRepository.find({
      where: callRecordWhere,
      select: ['id', 'recordingPath'],
    });
    const recordingFiles = callRecords
      .map((c) => c.recordingPath)
      .filter((p): p is string => !!p);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    const m = queryRunner.manager;
    try {
      // BUG-06: Re-check lead existence/status inside the transaction under a
      // row lock to eliminate TOCTOU races (e.g. status changed concurrently).
      const locked = await m.findOne(Lead, {
        where: { id: leadId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!locked) {
        throw new NotFoundException('Lead topilmadi');
      }
      if (requiredStatuses && !requiredStatuses.includes(locked.status)) {
        throw new BadRequestException(
          "Lead statusi o'zgargan — faqat rad etilgan leadlarni o'chirish mumkin",
        );
      }

      // BUG-06: Clean up reminders linked to this lead
      await m.delete(Reminder, { leadId });

      // 2) incomes — FK blokini ochish (moliya yozuvi saqlanadi, faqat lead bog'lanishi uziladi)
      await m.update(Income, { leadId }, { leadId: null as any });

      // 3) user_panels (faqat SUCCESSFULLY leadlarda bo'ladi — rad etilganlarda odatda yo'q),
      //    bola yozuvlari bilan birga
      const panel = await m.findOne(UserPanel, {
        where: { leadId },
        withDeleted: true,
      });
      if (panel) {
        await m.delete(UserMessage, { userPanelId: panel.id });
        await m.delete(UserDocument, { userPanelId: panel.id });
        await m.delete(UserPanel, { id: panel.id });
      }

      // 4) Ovozli / qo'ng'iroq yozuvlari — DB ni bo'shatadi
      await m.delete(CallRecord, { leadId });
      if (phones.length > 0) {
        // shu raqamga tegishli, hech qaysi leadga bog'lanmagan (orphan) yozuvlar ham
        await m.delete(CallRecord, { leadId: IsNull(), leadPhone: In(phones) });
      }

      // 5) Lead bolalari — DB cascade'iga tayanmasdan aniq o'chiramiz (prod-safe)
      await m.delete(LeadNote, { leadId });
      await m.delete(LeadDocument, { leadId });
      await m.delete(LeadHistory, { leadId });

      // 6) Lead'ning o'zi — haqiqiy (hard) delete, soft delete EMAS
      await m.delete(Lead, { id: leadId });

      await queryRunner.commitTransaction();
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }

    // 7) Tranzaksiya muvaffaqiyatli — endi yetim qolmasligi uchun lokal fayllarni o'chiramiz
    await this.deleteLocalFiles(filePaths, leadId);

    // 8) Asterisk serveridagi qo'ng'iroq yozuv (.wav) fayllarini ham o'chiramiz.
    //    Backend `ubuntu` userida ishlaydi, recording papkasi esa `asterisk`
    //    egaligida — shuning uchun AMI System() orqali (asterisk user nomidan)
    //    o'chiramiz. Disk juda ko'p joy egallaydi (~20GB).
    if (recordingFiles.length > 0) {
      try {
        await this.asteriskService.deleteRecordings(recordingFiles);
      } catch (err: any) {
        this.logger.warn(
          `Asterisk yozuvlarini o'chirishda xatolik (lead=${leadId}): ${err?.message}`,
        );
      }
    }
  }

  /**
   * uploads/ ichidagi lokal fayllarni xavfsiz o'chiradi (path traversaldan himoyalangan).
   * Tashqi yoki Asterisk URL'lari e'tiborsiz qoldiriladi.
   */
  private async deleteLocalFiles(
    paths: string[],
    leadId?: string,
  ): Promise<void> {
    if (!paths || paths.length === 0) return;
    const fs = await import('fs/promises');
    const pathMod = await import('path');
    const uploadsRoot = pathMod.resolve(process.cwd(), 'uploads');
    // SEC-19: faqat ma'lum xavfsiz subpapkalardagi fayllarni o'chiramiz.
    // Masalan, operator note.audioUrl orqali boshqa leadning hujjatiga
    // ishora qilib, uni o'chirib yubora olmasligi kerak.
    const allowedSubdirs = ['checks', 'documents', 'notes', 'audio'];

    for (const raw of paths) {
      if (!raw || typeof raw !== 'string') continue;
      try {
        let rel = raw.trim().replace(/\\/g, '/');
        const upIdx = rel.indexOf('/uploads/');
        if (upIdx >= 0) {
          rel = rel.substring(upIdx);
        } else if (!rel.startsWith('uploads/') && !rel.startsWith('/uploads')) {
          // uploads bilan bog'liq bo'lmagan (tashqi/asterisk) manzil — o'tkazib yuboramiz
          continue;
        }
        rel = rel.replace(/^\/+/, '');
        const parts = rel.split('/');
        // uploads/<allowedSubdir>/<file> — path traversal va notanish papkalarni rad etamiz
        if (
          parts.length < 3 ||
          parts[0] !== 'uploads' ||
          !allowedSubdirs.includes(parts[1]) ||
          parts.some((p) => p === '..' || p === '.')
        ) {
          continue;
        }
        const abs = pathMod.resolve(process.cwd(), rel);
        // Xavfsizlik: faqat uploads/ papkasi ichidagi fayllar
        if (abs !== uploadsRoot && !abs.startsWith(uploadsRoot + pathMod.sep)) {
          continue;
        }
        // SEC-19: boshqa lead hali ham shu faylga ishora qilmasligini tekshiramiz
        if (leadId) {
          const otherRefs: any[] = await this.leadRepository.manager.query(
            `SELECT 1 FROM lead_documents ld WHERE ld.file_path = $1 AND ld.lead_id <> $2
             UNION ALL
             SELECT 1 FROM leads l WHERE l.check_image_path = $1 AND l.id <> $2
             UNION ALL
             SELECT 1 FROM lead_notes n WHERE n.audio_url = $1 AND n.lead_id <> $2
             LIMIT 1`,
            [raw, leadId],
          );
          if (otherRefs.length > 0) continue;
        }
        await fs.unlink(abs).catch(() => undefined);
      } catch {
        // fayl o'chirish xatosi umumiy jarayonni to'xtatmasligi kerak
      }
    }
  }

  // ==================== OPERATOR TAYINLASH ====================

  /**
   * Leadni operatorga tayinlash
   * TZ v2.0: ROP NEW statusdagi leadni operatorga tayinlaydi
   */
  // ==================== AVTOMATIK TAQSIMLASH ====================

  private isAutoDistributionEnabled(rop: User): boolean {
    const settings = (rop.kpiSettings || {}) as Record<string, any>;
    return settings.autoDistribution !== false;
  }

  private isHighKpiMoreLeadsEnabled(rop: User): boolean {
    const settings = (rop.kpiSettings || {}) as Record<string, any>;
    return settings.highKpiMoreLeads !== false;
  }

  /**
   * Build load/KPI stats for active operators supervised by the given ROPs.
   */
  private async buildDistributionCandidates(
    rops: User[],
  ): Promise<DistributionCandidate[]> {
    if (rops.length === 0) return [];

    const ropById = new Map(rops.map((rop) => [rop.id, rop]));
    let operators: Array<{ id: string; supervisorId: string | null }> =
      await this.userRepository.find({
        where: {
          role: Role.OPERATOR,
          isActive: true,
          supervisorId: In(rops.map((rop) => rop.id)),
        },
        select: ['id', 'supervisorId'],
      });

    // Backward compatibility: operators created before supervisorId was
    // populated (including seed accounts) have supervisorId = NULL.
    // Same fallback rule as getMyOperators(): if the ROP has no owned
    // operators, use active unowned operators for the first enabled ROP.
    if (operators.length === 0) {
      const unowned = await this.userRepository.find({
        where: {
          role: Role.OPERATOR,
          isActive: true,
          supervisorId: IsNull(),
        },
        select: ['id', 'supervisorId'],
      });
      const fallbackRopId = rops[0].id;
      operators = unowned.map((op) => ({
        id: op.id,
        supervisorId: fallbackRopId,
      }));
    }
    if (operators.length === 0) return [];

    const rows = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.operatorId', 'operatorId')
      .addSelect('COUNT(*)', 'total')
      .addSelect(
        'SUM(CASE WHEN lead.status IN (:...successStatuses) THEN 1 ELSE 0 END)',
        'success',
      )
      .addSelect(
        'SUM(CASE WHEN lead.status = :activeStatus THEN 1 ELSE 0 END)',
        'active',
      )
      .addSelect('MAX(lead.assignedToOperatorAt)', 'lastAssignedAt')
      .where('lead.operatorId IN (:...ids)', {
        ids: operators.map((op) => op.id),
      })
      .setParameters({
        successStatuses: DISTRIBUTION_SUCCESS_STATUSES,
        activeStatus: LeadStatus.ASSIGNED_TO_OPERATOR,
      })
      .groupBy('lead.operatorId')
      .getRawMany();

    const statsMap = new Map<string, any>(
      rows.map((row: any) => [String(row.operatorId), row]),
    );

    return operators
      .filter(
        (op): op is { id: string; supervisorId: string } => !!op.supervisorId,
      )
      .map((op) => {
      const stats: any = statsMap.get(op.id) || {};
      const total = Number(stats.total) || 0;
      const success = Number(stats.success) || 0;
      const lastAssignedAt = stats.lastAssignedAt
        ? new Date(stats.lastAssignedAt)
        : null;
      const supervisor = ropById.get(op.supervisorId);
      return {
        operatorId: op.id,
        ropId: op.supervisorId,
        activeLeads: Number(stats.active) || 0,
        totalLeads: total,
        kpi: total > 0 ? Math.round((success / total) * 100) : 0,
        lastAssignedAt:
          lastAssignedAt && !isNaN(lastAssignedAt.getTime())
            ? lastAssignedAt
            : null,
        highKpiMoreLeads: supervisor
          ? this.isHighKpiMoreLeadsEnabled(supervisor)
          : true,
      };
    });
  }

  /**
   * Atomically assigns one NEW unassigned lead to the best operator of the pool.
   * Returns assigned=false when the lead is not eligible or no operator exists.
   */
  private async distributeLeadToPool(
    lead: Lead,
    rops: User[],
  ): Promise<{
    assigned: boolean;
    operatorId?: string;
    reason?: 'no_operators' | 'already_assigned';
  }> {
    const candidates = await this.buildDistributionCandidates(rops);
    const pick = pickOperatorForLead(candidates);
    if (!pick) return { assigned: false, reason: 'no_operators' };

    const updateResult = await this.leadRepository
      .createQueryBuilder()
      .update(Lead)
      .set({
        status: LeadStatus.ASSIGNED_TO_OPERATOR,
        operatorId: pick.operatorId,
        assignedToOperatorAt: new Date(),
        currentRole: 'operator',
      })
      .where('id = :id', { id: lead.id })
      .andWhere('operator_id IS NULL')
      .andWhere('status = :status', { status: LeadStatus.NEW })
      .execute();

    if (!updateResult.affected) {
      return { assigned: false, reason: 'already_assigned' };
    }

    try {
      await this.historyRepository.save({
        leadId: lead.id,
        fromStatus: lead.status,
        toStatus: LeadStatus.ASSIGNED_TO_OPERATOR,
        changedById: pick.ropId,
        comment: 'Avtomatik taqsimlash',
        metadata: { auto: true, operatorId: pick.operatorId },
      });
      await this.notificationRepository.save({
        userId: pick.operatorId,
        title: 'Yangi lead tayinlandi',
        message: `${lead.firstName} ${lead.lastName} - ${lead.phone}`,
        type: 'notification',
        category: 'lead',
        entityId: lead.id,
      });
    } catch (error: any) {
      this.logger.warn(
        `Auto-distribution side effects failed for lead ${lead.id}: ${error?.message || error}`,
      );
    }

    return { assigned: true, operatorId: pick.operatorId };
  }

  /**
   * Auto-distribute a freshly created lead. Respects each active ROP's
   * `kpiSettings.autoDistribution` switch (default: enabled).
   */
  async autoDistributeLead(leadId: string): Promise<{
    assigned: boolean;
    operatorId?: string;
    reason?: string;
  }> {
    const lead = await this.leadRepository.findOne({ where: { id: leadId } });
    if (!lead || lead.operatorId || lead.status !== LeadStatus.NEW) {
      return { assigned: false, reason: 'not_eligible' };
    }

    const rops = await this.userRepository.find({
      where: { role: Role.ROP, isActive: true },
      select: ['id', 'kpiSettings'],
    });
    const enabledRops = rops.filter((rop) =>
      this.isAutoDistributionEnabled(rop),
    );
    if (enabledRops.length === 0) {
      return { assigned: false, reason: 'disabled' };
    }

    const result = await this.distributeLeadToPool(lead, enabledRops);
    return result;
  }

  /**
   * ROP-triggered auto-distribution of all pending NEW leads to this ROP's
   * active operators. Requires autoDistribution to be enabled in KPI settings.
   */
  async autoDistributePendingLeads(ropId: string) {
    const rop = await this.userRepository.findOne({
      where: { id: ropId, role: Role.ROP, isActive: true },
    });
    if (!rop) {
      throw new NotFoundException('ROP topilmadi');
    }
    if (!this.isAutoDistributionEnabled(rop)) {
      throw new BadRequestException(
        "Avtomatik taqsimlash o'chirilgan. Avval KPI sozlamalarida yoqing",
      );
    }

    const pendingLeads = await this.leadRepository.find({
      where: { status: LeadStatus.NEW, operatorId: IsNull() },
      order: { createdAt: 'ASC' },
      take: 100,
    });

    let assigned = 0;
    for (const lead of pendingLeads) {
      const result = await this.distributeLeadToPool(lead, [rop]);
      if (result.assigned) assigned++;
    }

    return {
      success: true,
      total: pendingLeads.length,
      assigned,
      skipped: pendingLeads.length - assigned,
    };
  }

  async assignToOperator(
    leadId: string,
    dto: AssignToOperatorDto,
    ropId: string,
  ) {
    const lead = await this.leadRepository.findOne({ where: { id: leadId } });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    if (
      lead.status !== LeadStatus.NEW &&
      lead.status !== LeadStatus.REPROCESS &&
      lead.status !== LeadStatus.NO_ANSWER &&
      lead.status !== LeadStatus.BLOCKED &&
      lead.status !== LeadStatus.CANCELLED &&
      lead.status !== LeadStatus.REJECT_BY_ADMIN
    ) {
      throw new BadRequestException(
        "Bu statusdagi leadni operatorga tayinlab bo'lmaydi",
      );
    }

    // Operator mavjudligini tekshirish
    const operator = await this.userRepository.findOne({
      where: { id: dto.operatorId, role: Role.OPERATOR, isActive: true },
    });

    if (!operator) {
      throw new NotFoundException('Operator topilmadi');
    }

    // History saqlash
    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: LeadStatus.ASSIGNED_TO_OPERATOR,
      changedById: ropId,
      comment: dto.comment,
      metadata: { operatorId: dto.operatorId },
    });

    // Lead yangilash
    lead.status = LeadStatus.ASSIGNED_TO_OPERATOR;
    lead.operatorId = dto.operatorId;
    lead.assignedToOperatorAt = new Date();
    lead.currentRole = 'operator';
    await this.leadRepository.save(lead);

    // Operatorga notification
    await this.notificationRepository.save({
      userId: dto.operatorId,
      title: 'Yangi lead tayinlandi',
      message: `${lead.firstName} ${lead.lastName} - ${lead.phone}`,
      type: 'notification',
      category: 'lead',
      entityId: lead.id,
    });

    return { success: true, message: 'Lead operatorga tayinlandi', lead };
  }

  // ==================== ADMIN TAYINLASH ====================

  /**
   * SUCCESS_BY_OPERATOR leadni tekshirib ADMIN ga tayinlash
   * TZ v2.0: ROP operator muvaffaqiyatli yakunlagan leadni tekshiradi va adminga yuboradi
   */
  async assignToAdmin(leadId: string, dto: AssignToAdminDto, ropId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId },
      relations: ['documents'],
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    if (lead.status !== LeadStatus.SUCCESS_BY_OPERATOR) {
      throw new BadRequestException(
        'Faqat SUCCESS_BY_OPERATOR statusdagi leadlarni adminga tayinlash mumkin',
      );
    }

    // To'lov qabul qilinganligini tekshirish
    if (!lead.paymentReceived) {
      throw new BadRequestException(
        "To'lov qabul qilinmagan lead adminga yuborilmaydi",
      );
    }

    // Admin mavjudligini tekshirish
    const admin = await this.userRepository.findOne({
      where: { id: dto.adminId, role: Role.ADMIN, isActive: true },
    });

    if (!admin) {
      throw new NotFoundException('Admin topilmadi');
    }

    // History saqlash
    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: LeadStatus.ASSIGNED_TO_ADMIN,
      changedById: ropId,
      comment: dto.comment,
      metadata: { adminId: dto.adminId, verifiedByRop: true },
    });

    // Lead yangilash
    lead.status = LeadStatus.ASSIGNED_TO_ADMIN;
    lead.adminId = dto.adminId;
    lead.assignedToAdminAt = new Date();
    lead.currentRole = 'admin';
    await this.leadRepository.save(lead);

    // Operatorning KPI ni hisoblash
    if (!lead.countedForKpi) {
      lead.countedForKpi = true;
      await this.leadRepository.save(lead);
    }

    // Adminga notification
    await this.notificationRepository.save({
      userId: dto.adminId,
      title: 'Yangi lead tasdiqlandi',
      message: `${lead.firstName} ${lead.lastName} - ROP tasdiqladi`,
      type: 'success',
      category: 'lead',
      entityId: lead.id,
    });

    return { success: true, message: 'Lead adminga tayinlandi', lead };
  }

  // ==================== CHECK IMAGE UPLOAD ====================

  /**
   * Chek rasmi yuklash (muvaffaqiyatli status uchun)
   */
  async saveCheckImage(
    leadId: string,
    file: Express.Multer.File,
    note: string,
    ropId: string,
  ) {
    const lead = await this.leadRepository.findOne({ where: { id: leadId } });
    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    // Save check image path to lead notes
    const checkPath = file ? `/uploads/checks/${file.filename}` : null;

    // Save check image path on lead entity
    if (checkPath) {
      lead.checkImagePath = checkPath;
      await this.leadRepository.save(lead);
    }

    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: lead.status,
      changedById: ropId,
      comment: `Chek yuklandi: ${note || 'Chek rasmi'}`,
      metadata: {
        type: 'check_image',
        checkImagePath: checkPath,
      },
    });

    return {
      success: true,
      message: 'Chek rasmi yuklandi',
      path: checkPath,
    };
  }

  // ==================== LEAD STATUS UPDATE (DRAG-AND-DROP) ====================

  /**
   * ROP uchun lead statusini o'zgartirish
   * Drag-and-drop orqali leadni boshqa ustun (qator) ga ko'chirish
   * Ruxsat etilgan o'tishlar:
   *   - Operator ustunidagi → Yangi (qaytarish)
   *   - Operator ustunidagi → Rad etilgan (bloklash)
   *   - Admin tayyor → Rad etilgan
   *   - Rad etilgan → Yangi (qayta ishlash)
   *   - Rad etilgan → Operator (qayta tayinlash)
   */
  async updateLeadStatus(
    leadId: string,
    dto: UpdateLeadStatusDto,
    ropId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId },
      relations: ['operator', 'admin'],
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    const fromStatus = lead.status;
    const toStatus = dto.status;

    if (fromStatus === toStatus) {
      return { success: true, message: "Status o'zgarmadi", lead };
    }

    // Ruxsat etilgan o'tishlarni tekshirish
    // ROP barcha statuslar orasida ko'chirish huquqiga ega
    const allowedTransitions: Record<string, string[]> = {
      [LeadStatus.NEW]: [
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
        LeadStatus.BLOCKED,
        LeadStatus.CANCELLED,
        LeadStatus.REJECT_BY_ADMIN,
      ],
      [LeadStatus.ASSIGNED_TO_OPERATOR]: [
        LeadStatus.NEW,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
        LeadStatus.BLOCKED,
        LeadStatus.CANCELLED,
        LeadStatus.REJECT_BY_ADMIN,
      ],
      [LeadStatus.NO_ANSWER]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
        LeadStatus.BLOCKED,
        LeadStatus.CANCELLED,
        LeadStatus.REJECT_BY_ADMIN,
      ],
      [LeadStatus.REPROCESS]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
        LeadStatus.BLOCKED,
        LeadStatus.CANCELLED,
        LeadStatus.REJECT_BY_ADMIN,
      ],
      [LeadStatus.SUCCESS_BY_OPERATOR]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
        LeadStatus.BLOCKED,
        LeadStatus.CANCELLED,
        LeadStatus.REJECT_BY_ADMIN,
      ],
      [LeadStatus.ASSIGNED_TO_ADMIN]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.BLOCKED,
        LeadStatus.CANCELLED,
        LeadStatus.REJECT_BY_ADMIN,
      ],
      [LeadStatus.IN_PROGRESS]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
        LeadStatus.BLOCKED,
        LeadStatus.CANCELLED,
        LeadStatus.REJECT_BY_ADMIN,
      ],
      [LeadStatus.WAITING_DOCUMENTS]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
        LeadStatus.BLOCKED,
        LeadStatus.CANCELLED,
        LeadStatus.REJECT_BY_ADMIN,
      ],
      [LeadStatus.BLOCKED]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.REPROCESS,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
      ],
      [LeadStatus.CANCELLED]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.REPROCESS,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
      ],
      [LeadStatus.REJECT_BY_ADMIN]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.REPROCESS,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
      ],
      [LeadStatus.PAYMENT_RETURNED]: [
        LeadStatus.NEW,
        LeadStatus.ASSIGNED_TO_OPERATOR,
        LeadStatus.REPROCESS,
        LeadStatus.SUCCESS_BY_OPERATOR,
        LeadStatus.ASSIGNED_TO_ADMIN,
      ],
    };

    const allowed = allowedTransitions[fromStatus] || [];
    if (!allowed.includes(toStatus)) {
      throw new BadRequestException(
        `"${fromStatus}" statusidan "${toStatus}" statusiga o'tish mumkin emas`,
      );
    }

    // History saqlash
    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus,
      toStatus,
      changedById: ropId,
      comment:
        dto.comment || `Status o'zgartirildi: ${fromStatus} → ${toStatus}`,
    });

    // Lead yangilash
    lead.status = toStatus as LeadStatus;

    // Agar yangi statusga qaytarilsa
    if (toStatus === LeadStatus.NEW) {
      lead.currentRole = 'rop';
    } else if (
      toStatus === LeadStatus.BLOCKED ||
      toStatus === LeadStatus.CANCELLED ||
      toStatus === LeadStatus.REJECT_BY_ADMIN
    ) {
      lead.currentRole = 'rop';
    } else if (toStatus === LeadStatus.REPROCESS) {
      lead.currentRole = 'operator';
    } else if (toStatus === LeadStatus.ASSIGNED_TO_OPERATOR) {
      lead.currentRole = 'operator';
    } else if (toStatus === LeadStatus.SUCCESS_BY_OPERATOR) {
      // BUG-06: Validate payment received before marking SUCCESS_BY_OPERATOR
      if (!lead.paymentReceived) {
        throw new BadRequestException('To\'lov qabul qilinmaguncha SUCCESS_BY_OPERATOR statusiga o\'tish mumkin emas');
      }
      lead.currentRole = 'rop';
    } else if (toStatus === LeadStatus.ASSIGNED_TO_ADMIN) {
      // BUG-06: Require adminId when assigning to admin
      if (!dto.assignToAdmin) {
        throw new BadRequestException('ASSIGNED_TO_ADMIN statusi uchun adminId (assignToAdmin) majburiy');
      }
      // Verify admin exists
      const admin = await this.userRepository.findOne({
        where: { id: dto.assignToAdmin, role: Role.ADMIN, isActive: true },
      });
      if (!admin) {
        throw new NotFoundException('Admin topilmadi');
      }
      lead.currentRole = 'admin';
      lead.adminId = dto.assignToAdmin;
      lead.assignedToAdminAt = new Date();
      // BUG-03: mark lead as verified for payroll/KPI at the moment ROP assigns it
      lead.countedForKpi = true;
    }

    await this.leadRepository.save(lead);

    return {
      success: true,
      message: `Lead statusi "${toStatus}" ga o'zgartirildi`,
      lead,
    };
  }

  // ==================== OPERATOR BOSHQARUVI ====================

  /**
   * Mening operatorlarim
   */
  async getMyOperators(ropId: string, date?: string) {
    // Barcha faol operatorlarni olish (ROP barcha operatorlarni ko'radi)
    const operators = await this.userRepository.find({
      where: { role: Role.OPERATOR, isActive: true },
      order: { createdAt: 'DESC' },
    });

    const operatorIds = operators.map((o) => o.id);

    // Lead statistikalari
    let leadStats: any[] = [];
    if (operatorIds.length > 0) {
      try {
        leadStats = await this.leadRepository
          .createQueryBuilder('lead')
          .select('lead.operatorId', 'operatorId')
          .addSelect('COUNT(*)', 'total')
          .addSelect(
            `SUM(CASE WHEN lead.status IN ('${LeadStatus.SUCCESS_BY_OPERATOR}', '${LeadStatus.ASSIGNED_TO_ADMIN}', '${LeadStatus.IN_PROGRESS}', '${LeadStatus.WAITING_DOCUMENTS}', '${LeadStatus.SUCCESSFULLY}') THEN 1 ELSE 0 END)`,
            'success',
          )
          .addSelect(
            `SUM(CASE WHEN lead.status = '${LeadStatus.ASSIGNED_TO_OPERATOR}' THEN 1 ELSE 0 END)`,
            'active',
          )
          .where('lead.operatorId IN (:...ids)', { ids: operatorIds })
          .groupBy('lead.operatorId')
          .getRawMany();
      } catch {
        /* skip */
      }
    }

    // Qo'ng'iroq statistikasi (tanlangan sana yoki bugun)
    const dayStart = date ? new Date(date + 'T00:00:00') : new Date();
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(23, 59, 59, 999);
    let todayCallStats: any[] = [];
    if (operatorIds.length > 0) {
      try {
        todayCallStats = await this.callRecordRepository
          .createQueryBuilder('call')
          .select('call.operatorId', 'operatorId')
          .addSelect('COUNT(*)', 'totalCalls')
          .addSelect('COALESCE(SUM(call.duration), 0)', 'totalDuration')
          .where('call.operatorId IN (:...ids)', { ids: operatorIds })
          .andWhere('call.createdAt >= :dayStart', { dayStart })
          .andWhere('call.createdAt <= :dayEnd', { dayEnd })
          .groupBy('call.operatorId')
          .getRawMany();
      } catch {
        /* skip */
      }
    }

    // Oxirgi qo'ng'iroqlar (har bir operator uchun oxirgi gaplashgan lead)
    let lastCallMap = new Map<string, any>();
    if (operatorIds.length > 0) {
      try {
        const lastCalls = await this.callRecordRepository
          .createQueryBuilder('call')
          .select(
            'DISTINCT ON (call.operator_id) call.operator_id',
            'operatorId',
          )
          .addSelect('call.lead_name', 'leadName')
          .addSelect('call.lead_phone', 'leadPhone')
          .addSelect('call.created_at', 'createdAt')
          .addSelect('call.duration', 'duration')
          .addSelect('call.status', 'status')
          .where('call.operator_id IN (:...ids)', { ids: operatorIds })
          .orderBy('call.operator_id')
          .addOrderBy('call.created_at', 'DESC')
          .getRawMany();
        lastCallMap = new Map(lastCalls.map((c) => [c.operatorId, c]));
      } catch {
        // DISTINCT ON ishlmasa, oddiy query bilan
        for (const opId of operatorIds) {
          try {
            const lastCall = await this.callRecordRepository.findOne({
              where: { operatorId: opId },
              order: { createdAt: 'DESC' },
            });
            if (lastCall) {
              lastCallMap.set(opId, {
                operatorId: opId,
                leadName: lastCall.leadName,
                leadPhone: lastCall.leadPhone,
                createdAt: lastCall.createdAt,
                duration: lastCall.duration,
                status: lastCall.status,
              });
            }
          } catch {
            /* skip */
          }
        }
      }
    }

    const statsMap = new Map(leadStats.map((s) => [s.operatorId, s]));
    const callsMap = new Map(todayCallStats.map((s) => [s.operatorId, s]));

    // Online: WebSocket orqali haqiqiy online statusni tekshirish

    // Hozir gaplashayotganlarni aniqlash (RINGING yoki ANSWERED status)
    let onCallSet = new Set<string>();
    if (operatorIds.length > 0) {
      try {
        const activeCalls = await this.callRecordRepository
          .createQueryBuilder('call')
          .select('call.operatorId', 'operatorId')
          .where('call.operatorId IN (:...ids)', { ids: operatorIds })
          .andWhere('call.status IN (:...statuses)', {
            statuses: ['ringing', 'answered'],
          })
          .andWhere('call.endedAt IS NULL')
          .getRawMany();
        onCallSet = new Set(activeCalls.map((c) => c.operatorId));
      } catch {
        /* skip */
      }
    }

    const operatorsWithKpi = operators.map((op) => {
      const s = statsMap.get(op.id);
      const c = callsMap.get(op.id);
      const lastCall = lastCallMap.get(op.id);
      const total = parseInt(s?.total || '0');
      const success = parseInt(s?.success || '0');
      const activeLeads = parseInt(s?.active || '0');
      const isOnline = this.notificationGateway.isUserOnline(op.id);
      const isOnCall = onCallSet.has(op.id);

      return {
        id: op.id,
        fullName:
          `${op.firstName || ''} ${op.lastName || ''}`.trim() || op.email,
        firstName: op.firstName,
        lastName: op.lastName,
        email: op.email,
        phone: op.phone,
        avatar: op.avatar,
        isActive: op.isActive,
        isOnline,
        isOnCall,
        telegramLinked: Boolean(op.telegramId),
        lastLoginAt: op.lastLoginAt,
        sipExtension: op.sipExtension,
        total,
        success,
        activeLeads,
        kpi: total > 0 ? Math.round((success / total) * 100) : 0,
        todayCalls: parseInt(c?.totalCalls || '0'),
        todayCallDuration: parseInt(c?.totalDuration || '0'),
        lastCall: lastCall
          ? {
              leadName: lastCall.leadName,
              leadPhone: lastCall.leadPhone,
              duration: parseInt(lastCall.duration || '0'),
              status: lastCall.status,
              createdAt: lastCall.createdAt,
            }
          : null,
        createdAt: op.createdAt,
      };
    });

    return operatorsWithKpi;
  }

  /**
   * Operator KPI statistikasi
   */
  /**
   * period/customDate asosida date filter yaratish
   * period: 'today' | 'month' | 'year'
   * customDate: 'YYYY-MM-DD' (aniq bir kun)
   */
  private buildDateFilter(period?: string, customDate?: string): any {
    if (customDate) {
      const d = new Date(customDate);
      if (!isNaN(d.getTime())) {
        const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0);
        const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
        return Between(start, end);
      }
    }
    if (!period || period === 'all') return undefined;

    const now = new Date();
    if (period === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      return Between(start, end);
    }
    if (period === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      return MoreThanOrEqual(start);
    }
    if (period === 'year') {
      const start = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
      return MoreThanOrEqual(start);
    }
    return undefined;
  }

  async getOperatorKpi(
    operatorId: string,
    ropId: string,
    period?: string,
    customDate?: string,
  ) {
    // SEC-16: verify target is an OPERATOR under this ROP
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR, supervisorId: ropId },
      select: ['id'],
    });
    if (!operator) {
      throw new NotFoundException('Operator topilmadi');
    }

    const dateFilter = this.buildDateFilter(period, customDate);
    const baseWhere = (status: LeadStatus | LeadStatus[]) => {
      const w: any = { operatorId, status: Array.isArray(status) ? In(status) : status };
      if (dateFilter) w.updatedAt = dateFilter;
      return w;
    };

    // Muvaffaqiyatli leadlar — operator muvaffaqiyatli yakunlagan va keyingi bosqichlarga o'tgan leadlar HAM sanaladi
    const SUCCESS_STATUSES = [
      LeadStatus.SUCCESS_BY_OPERATOR,
      LeadStatus.ASSIGNED_TO_ADMIN,
      LeadStatus.IN_PROGRESS,
      LeadStatus.WAITING_DOCUMENTS,
      LeadStatus.SUCCESSFULLY,
    ];

    const [assigned, success, blocked, noAnswer, reprocess] = await Promise.all([
      this.leadRepository.count({ where: baseWhere(LeadStatus.ASSIGNED_TO_OPERATOR) }),
      this.leadRepository.count({ where: baseWhere(SUCCESS_STATUSES) }),
      this.leadRepository.count({ where: baseWhere(LeadStatus.BLOCKED) }),
      this.leadRepository.count({ where: baseWhere(LeadStatus.NO_ANSWER) }),
      this.leadRepository.count({ where: baseWhere(LeadStatus.REPROCESS) }),
    ]);

    const total = assigned + success + blocked + noAnswer;
    const kpi = total > 0 ? Math.round((success / total) * 100) : 0;

    return {
      assigned,
      success,
      blocked,
      noAnswer,
      reprocess,
      total,
      kpi,
    };
  }

  /**
   * Operator yaratish
   */
  async createOperator(dto: CreateOperatorDto, ropId: string) {
    // Email tekshirish (soft-deleted foydalanuvchilarni ham tekshirish)
    const existing = await this.userRepository.findOne({
      where: { email: dto.email },
      withDeleted: true,
    });

    if (existing && !existing.deletedAt) {
      throw new BadRequestException('Bu email bilan foydalanuvchi mavjud');
    }

    const requestedLine = normalizeSipExtension(dto.sipExtension);

    // Agar soft-deleted foydalanuvchi bo'lsa — uni qayta tiklash
    if (existing && existing.deletedAt) {
      const hashedPassword = await bcrypt.hash(dto.password, 12);
      existing.password = hashedPassword;
      existing.firstName = dto.firstName;
      existing.lastName = dto.lastName;
      existing.phone = dto.phone || existing.phone;
      existing.role = Role.OPERATOR;
      existing.supervisorId = ropId;
      existing.createdById = ropId;
      existing.isActive = true;
      existing.deletedAt = null as any;

      // Keep the old line only when it is still free and configured.
      let keepLine: string | null = null;
      if (!requestedLine) {
        try {
          const oldLine = normalizeSipExtension(existing.sipExtension);
          if (oldLine) {
            try {
              await assertSipLineAvailable(
                this.userRepository,
                oldLine,
                existing.id,
              );
              keepLine = oldLine;
              existing.sipExtension = oldLine as any;
            } catch {
              keepLine = null;
            }
          }
        } catch {
          keepLine = null;
        }
      }

      const restored = await this.saveOperatorWithSipLine(
        existing,
        requestedLine,
        keepLine,
      );
      return { ...restored, password: undefined };
    }

    const hashedPassword = await bcrypt.hash(dto.password, 12);
    const operator = {
      email: dto.email,
      password: hashedPassword,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
      role: Role.OPERATOR,
      supervisorId: ropId,
      createdById: ropId,
      isActive: true,
    } as unknown as User;

    const saved = await this.saveOperatorWithSipLine(operator, requestedLine);
    return { ...saved, password: undefined };
  }

  /**
   * Assign a SIP line and persist the operator.
   * The partial unique index on users.sip_extension guarantees that two
   * concurrent requests can never keep the same line: the loser gets 23505
   * and retries with the next free line.
   */
  private async saveOperatorWithSipLine(
    operator: User,
    explicitLine: string | null,
    keepLine: string | null = null,
  ): Promise<User> {
    let line = explicitLine || keepLine;
    if (explicitLine) {
      await assertSipLineAvailable(
        this.userRepository,
        explicitLine,
        operator.id,
      );
    }
    if (!line) {
      line = await pickFreeSipLine(this.userRepository);
      if (!line) {
        throw new BadRequestException(
          "Bo'sh SIP liniya topilmadi. Barcha liniyalar band.",
        );
      }
    }
    operator.sipExtension = line as any;

    const maxAttempts = explicitLine ? 1 : 25;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await this.userRepository.save(operator);
      } catch (error: any) {
        if (isSipExtensionConflict(error)) {
          if (explicitLine) {
            throw new BadRequestException(
              `operator${explicitLine} liniyasi allaqachon band. Boshqa liniya tanlang.`,
            );
          }
          if (attempt >= maxAttempts) break;
          const nextLine = await pickFreeSipLine(this.userRepository);
          if (!nextLine) {
            throw new BadRequestException(
              "Bo'sh SIP liniya topilmadi. Barcha liniyalar band.",
            );
          }
          operator.sipExtension = nextLine as any;
          continue;
        }
        if (error?.code === '23505') {
          throw new BadRequestException('Bu email bilan foydalanuvchi mavjud');
        }
        throw error;
      }
    }
    throw new BadRequestException(
      "Bo'sh SIP liniya topilmadi. Barcha liniyalar band.",
    );
  }

  /**
   * Operator yangilash
   */
  async updateOperator(
    operatorId: string,
    dto: UpdateOperatorDto,
    ropId: string,
  ) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR },
    });

    if (!operator) {
      throw new NotFoundException('Operator topilmadi');
    }

    const wasActive = !!operator.isActive;
    const { sipExtension, ...rest } = dto as UpdateOperatorDto & {
      sipExtension?: string | null;
    };
    Object.assign(operator, rest);

    let previousLine: string | null = null;
    try {
      previousLine = normalizeSipExtension(operator.sipExtension);
    } catch {
      previousLine = null;
    }

    if ('sipExtension' in (dto as Record<string, unknown>)) {
      const line = normalizeSipExtension(sipExtension);
      const reactivating = !wasActive && operator.isActive === true;
      if (line && (line !== previousLine || reactivating)) {
        await assertSipLineAvailable(this.userRepository, line, operator.id);
      }
      operator.sipExtension = line as any;
    } else if (!wasActive && operator.isActive === true && previousLine) {
      // Reactivation without touching the line: it may have been given away.
      await assertSipLineAvailable(
        this.userRepository,
        previousLine,
        operator.id,
      );
    }

    try {
      await this.userRepository.save(operator);
    } catch (error: any) {
      if (isSipExtensionConflict(error)) {
        throw new BadRequestException(
          'Bu SIP liniya allaqachon band. Boshqa liniya tanlang.',
        );
      }
      if (error?.code === '23505') {
        throw new BadRequestException('Bu email bilan foydalanuvchi mavjud');
      }
      throw error;
    }

    return { ...operator, password: undefined };
  }

  /** SIP lines with current holders (free/busy for the operator form). */
  async getSipLines() {
    return listSipLines(this.userRepository);
  }

  /**
   * Operator o'chirish (soft delete)
   */
  async deleteOperator(operatorId: string, ropId: string) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR },
    });

    if (!operator) {
      throw new NotFoundException('Operator topilmadi');
    }

    operator.isActive = false;
    await this.userRepository.save(operator);
    await this.userRepository.softDelete(operatorId);

    return { success: true, message: "Operator o'chirildi" };
  }

  /**
   * Operator detail — ma'lumotlari + KPI + statistika
   */
  async getOperatorDetail(operatorId: string, ropId: string, period?: string, customDate?: string) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR, supervisorId: ropId },
    });

    if (!operator) {
      throw new NotFoundException('Operator topilmadi');
    }

    const stats = await this.getOperatorKpi(operatorId, ropId, period, customDate);

    return {
      id: operator.id,
      firstName: operator.firstName,
      lastName: operator.lastName,
      fullName: `${operator.firstName} ${operator.lastName}`.trim(),
      email: operator.email,
      phone: operator.phone,
      sipExtension: operator.sipExtension || null,
      isActive: operator.isActive,
      createdAt: operator.createdAt,
      ...stats,
    };
  }

  /**
   * Operatorga tayinlangan leadlar — notes (description) va call info bilan
   */
  async getOperatorLeads(operatorId: string, ropId: string, period?: string, customDate?: string) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR, supervisorId: ropId },
    });

    if (!operator) {
      throw new NotFoundException('Operator topilmadi');
    }

    const dateFilter = this.buildDateFilter(period, customDate);
    const where: any = { operatorId };
    if (dateFilter) where.updatedAt = dateFilter;

    const leads = await this.leadRepository.find({
      where,
      relations: [
        'notes',
        'notes.user',
        'country',
        'job',
        'history',
        'history.changedBy',
      ],
      order: { updatedAt: 'DESC' },
    });

    return leads.map((lead) => ({
      id: lead.id,
      fullName: `${lead.firstName} ${lead.lastName}`.trim(),
      phone: lead.phone,
      age: lead.age || null,
      status: lead.status,
      description: lead.description || null,
      country: lead.country
        ? {
            id: lead.country.id,
            name: lead.country.name,
            code: lead.country.code,
          }
        : null,
      job: lead.job ? { id: lead.job.id, title: lead.job.title } : null,
      createdAt: lead.createdAt,
      updatedAt: lead.updatedAt,
      notes: (lead.notes || []).map((note) => ({
        id: note.id,
        content: note.content,
        noteType: note.noteType,
        callDuration: note.callDuration || null,
        callResult: note.callResult || null,
        audioUrl: note.audioUrl || null,
        createdAt: note.createdAt,
        user: note.user
          ? {
              id: note.user.id,
              fullName: `${note.user.firstName} ${note.user.lastName}`.trim(),
            }
          : null,
      })),
      history: (lead.history || []).map((h) => ({
        id: h.id,
        fromStatus: h.fromStatus,
        toStatus: h.toStatus,
        comment: h.comment,
        createdAt: h.createdAt,
        changedBy: h.changedBy
          ? {
              id: h.changedBy.id,
              fullName:
                `${h.changedBy.firstName} ${h.changedBy.lastName}`.trim(),
            }
          : null,
      })),
    }));
  }

  // ==================== ADMIN RO'YXATI ====================

  /**
   * Adminlar ro'yxati (lead tayinlash uchun)
   */
  async getAdmins() {
    const admins = await this.userRepository.find({
      where: { role: Role.ADMIN, isActive: true },
      select: ['id', 'firstName', 'lastName', 'email'],
    });
    return admins.map((a) => ({
      id: a.id,
      email: a.email,
      fullName: `${a.firstName} ${a.lastName}`.trim(),
    }));
  }

  // ==================== VACANCY MANAGEMENT ====================

  /**
   * Vakansiyalar ro'yxati
   */
  async getVacancies(ropId: string) {
    return this.vacancyRepository.find({
      where: { createdById: ropId },
      relations: ['country', 'job', 'links'],
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Vakansiya yaratish
   * TZ v2.0: ROP aniq davlat va ish uchun vakansiya yaratadi
   */
  async createVacancy(dto: CreateVacancyDto, ropId: string) {
    const vacancyData: Record<string, unknown> = {
      ...dto,
      createdById: ropId,
    };

    if (dto.expiresAt) {
      vacancyData.expiresAt = new Date(dto.expiresAt);
    }

    const vacancy = await this.vacancyRepository.save(vacancyData);

    return vacancy;
  }

  /**
   * Vakansiya yangilash
   */
  async updateVacancy(vacancyId: string, dto: UpdateVacancyDto, ropId: string) {
    const vacancy = await this.vacancyRepository.findOne({
      where: { id: vacancyId, createdById: ropId },
    });

    if (!vacancy) {
      throw new NotFoundException('Vakansiya topilmadi');
    }

    Object.assign(vacancy, dto);
    if (dto.expiresAt) {
      vacancy.expiresAt = new Date(dto.expiresAt);
    }

    await this.vacancyRepository.save(vacancy);
    return vacancy;
  }

  /**
   * Vakansiya o'chirish
   */
  async deleteVacancy(vacancyId: string, ropId: string) {
    const vacancy = await this.vacancyRepository.findOne({
      where: { id: vacancyId, createdById: ropId },
    });

    if (!vacancy) {
      throw new NotFoundException('Vakansiya topilmadi');
    }

    await this.vacancyRepository.softDelete(vacancyId);
    return { success: true };
  }

  // ==================== VACANCY LINK MANAGEMENT ====================

  /**
   * Vakansiya uchun link yaratish
   * Agar platforms[] berilsa — har bir platforma uchun alohida link yaratadi
   * Har bir link o'z utm_source va platform qiymatiga ega bo'ladi
   */
  async createVacancyLink(dto: CreateVacancyLinkDto, ropId: string) {
    // Vakansiya mavjudligini tekshirish
    const vacancy = await this.vacancyRepository.findOne({
      where: { id: dto.vacancyId },
    });

    if (!vacancy) {
      throw new NotFoundException('Vakansiya topilmadi');
    }

    const platforms = dto.platforms?.length ? dto.platforms : [null];
    // Guruh ID — bir nechta platforma linklarini birlashitirish uchun
    const groupId =
      platforms.length > 1 ? require('crypto').randomUUID() : null;

    const createdLinks: Record<string, unknown>[] = [];

    for (const platform of platforms) {
      const code = this.generateLinkCode();
      const linkData: Record<string, unknown> = {
        code,
        vacancyId: dto.vacancyId,
        name: dto.name,
        utmSource: platform || dto.utmSource,
        utmMedium: dto.utmMedium,
        utmCampaign: dto.utmCampaign,
        platform: platform || null,
        groupId,
        createdById: ropId,
      };

      if (dto.expiresAt) {
        linkData.expiresAt = new Date(dto.expiresAt);
      }

      const link = await this.vacancyLinkRepository.save(linkData);
      createdLinks.push({
        ...link,
        fullUrl: `/apply/${link.code}`,
      });
    }

    // Agar bitta link bo'lsa — eski formatda qaytarish (backward-compat)
    if (createdLinks.length === 1) {
      return createdLinks[0];
    }

    return {
      groupId,
      links: createdLinks,
    };
  }

  /**
   * Mening linklarim — guruhlab qaytarish
   */
  async getMyLinks(ropId: string) {
    const links = await this.vacancyLinkRepository.find({
      where: { createdById: ropId },
      relations: ['vacancy', 'vacancy.country', 'vacancy.job'],
      order: { createdAt: 'DESC' },
    });

    return links.map((link) => ({
      ...link,
      fullUrl: `/apply/${link.code}`,
    }));
  }

  /**
   * Link statistikasi
   */
  async getLinkStats(linkId: string, ropId: string) {
    const link = await this.vacancyLinkRepository.findOne({
      where: { id: linkId, createdById: ropId },
      relations: ['vacancy'],
    });

    if (!link) {
      throw new NotFoundException('Link topilmadi');
    }

    // Bu link orqali kelgan leadlar
    const leads = await this.leadRepository.find({
      where: { vacancyLinkId: linkId },
      relations: ['operator'],
      order: { createdAt: 'DESC' },
    });

    const statusStats = {};
    for (const lead of leads) {
      statusStats[lead.status] = (statusStats[lead.status] || 0) + 1;
    }

    return {
      link: {
        ...link,
        fullUrl: `/apply/${link.code}`,
      },
      totalLeads: leads.length,
      statusStats,
      leads: leads.slice(0, 20),
    };
  }

  /**
   * Link faollashtirish/o'chirish
   */
  async toggleLinkStatus(linkId: string, ropId: string) {
    const link = await this.vacancyLinkRepository.findOne({
      where: { id: linkId, createdById: ropId },
    });

    if (!link) {
      throw new NotFoundException('Link topilmadi');
    }

    link.isActive = !link.isActive;
    await this.vacancyLinkRepository.save(link);

    return link;
  }

  async deleteVacancyLink(linkId: string, ropId: string) {
    const link = await this.vacancyLinkRepository.findOne({
      where: { id: linkId, createdById: ropId },
    });

    if (!link) {
      throw new NotFoundException('Link topilmadi');
    }

    // Leads jadvalidagi vacancy_link_id ni NULL qilib qo'yamiz (FK constraint)
    await this.leadRepository
      .createQueryBuilder()
      .update()
      .set({ vacancyLinkId: () => 'NULL' })
      .where('"vacancy_link_id" = :linkId', { linkId })
      .execute();

    await this.vacancyLinkRepository.remove(link);

    return { success: true, message: "Link o'chirildi" };
  }

  // ==================== VAKANSIYA SAVOLLARI ====================

  /**
   * Vakansiyaga savol qo'shish
   */
  async addVacancyQuestion(dto: CreateVacancyQuestionDto, ropId: string) {
    const vacancy = await this.vacancyRepository.findOne({
      where: { id: dto.vacancyId, createdById: ropId },
    });

    if (!vacancy) {
      throw new NotFoundException('Vakansiya topilmadi');
    }

    return this.vacancyQuestionRepository.save(dto);
  }

  /**
   * Vakansiya savollari
   */
  async getVacancyQuestions(vacancyId: string) {
    return this.vacancyQuestionRepository.find({
      where: { vacancyId },
      order: { sortOrder: 'ASC' },
    });
  }

  // ==================== NOTIFICATIONS ====================

  /**
   * Bildirishnoma yuborish (barcha yoki bitta operatorga)
   */
  async sendNotification(dto: SendNotificationDto, ropId: string) {
    const rop = await this.userRepository.findOne({ where: { id: ropId } });
    const ropName = rop ? `${rop.firstName} ${rop.lastName}` : 'ROP';

    if (dto.recipientType === 'all') {
      // Barcha operatorlarga yuborish
      const operators = await this.userRepository.find({
        where: { supervisorId: ropId, role: Role.OPERATOR, isActive: true },
        select: ['id', 'firstName', 'lastName'],
      });

      const notifications: any[] = [];
      for (const op of operators) {
        const notif = await this.notificationRepository.save({
          userId: op.id,
          title: dto.title,
          message: dto.message,
          type: dto.type || 'notification',
          category: 'rop_message',
          createdById: ropId,
          metadata: { senderName: ropName, recipientType: 'all' },
        });
        notifications.push(notif);
      }

      return {
        success: true,
        message: `${operators.length} ta operatorga yuborildi`,
        data: notifications,
      };
    } else {
      // Bitta operatorga yuborish
      const operatorId = dto.recipientId;
      if (!operatorId) throw new NotFoundException('Operator tanlanmagan');

      const operator = await this.userRepository.findOne({
        where: { id: operatorId, role: Role.OPERATOR },
      });
      if (!operator) throw new NotFoundException('Operator topilmadi');

      const notification = await this.notificationRepository.save({
        userId: operatorId,
        title: dto.title,
        message: dto.message,
        type: dto.type || 'notification',
        category: 'rop_message',
        createdById: ropId,
        isRead: false,
        metadata: {
          senderName: ropName,
          recipientType: 'operator',
          recipientName: `${operator.firstName} ${operator.lastName}`,
        },
      });

      return {
        success: true,
        message: `"${operator.firstName} ${operator.lastName}" ga yuborildi`,
        data: notification,
      };
    }
  }

  /**
   * Operatorga notification yuborish (ROP → Operator)
   */
  async sendNotificationToOperator(
    operatorId: string,
    dto: SendNotificationToOperatorDto,
    ropId: string,
  ) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR },
    });
    if (!operator) throw new NotFoundException('Operator topilmadi');

    const notification = await this.notificationRepository.save({
      userId: operatorId,
      title: dto.title,
      message: dto.message,
      type: dto.type || 'notification',
      category: 'rop_message',
      isRead: false,
    });

    return {
      success: true,
      message: `"${operator.firstName} ${operator.lastName}" ga bildirishnoma yuborildi`,
      data: notification,
    };
  }

  /**
   * Operatorga task yuborish (ROP → Operator)
   */
  async createTaskForOperator(
    operatorId: string,
    dto: CreateTaskForOperatorDto,
    ropId: string,
  ) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR },
    });
    if (!operator) throw new NotFoundException('Operator topilmadi');

    // Task = notification with type='task', category encodes priority & dueDate
    const taskData: Record<string, unknown> = {
      userId: operatorId,
      title: dto.title,
      message: dto.description || '',
      type: 'task',
      category: `task_priority_${dto.priority || 'medium'}`,
      isRead: false,
    };

    if (dto.dueDate) {
      taskData.message = dto.description
        ? `${dto.description}\n[Deadline: ${dto.dueDate}]`
        : `[Deadline: ${dto.dueDate}]`;
    }

    const task = await this.notificationRepository.save(taskData);

    return {
      success: true,
      message: `"${operator.firstName} ${operator.lastName}" ga task tayinlandi`,
      data: task,
    };
  }

  /**
   * Operatordagi tasklar ro'yxati (ROP ko'rishi uchun)
   */
  async getTasksForOperator(operatorId: string, ropId: string) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR },
    });
    if (!operator) throw new NotFoundException('Operator topilmadi');

    const tasks = await this.notificationRepository.find({
      where: { userId: operatorId, type: 'task' },
      order: { createdAt: 'DESC' },
    });

    return {
      operator: {
        id: operator.id,
        fullName: `${operator.firstName} ${operator.lastName}`,
      },
      tasks,
      total: tasks.length,
    };
  }

  // ==================== KPI SETTINGS ====================

  /**
   * KPI sozlamalarini olish
   */
  async getKpiSettings(ropId: string) {
    const rop = await this.userRepository.findOne({
      where: { id: ropId },
      select: ['id', 'kpiSettings'],
    });
    const saved = rop?.kpiSettings || {};
    return {
      minLeadsPerDay: saved.minLeadsPerDay ?? 10,
      targetConversionRate: saved.targetConversionRate ?? 30,
      bonusThreshold: saved.bonusThreshold ?? 50,
      penaltyThreshold: saved.penaltyThreshold ?? 15,
      autoDistribution: saved.autoDistribution ?? true,
      highKpiMoreLeads: saved.highKpiMoreLeads ?? true,
      globalRules: saved.globalRules || [],
      operatorSalaries: saved.operatorSalaries || {},
    };
  }

  /**
   * KPI sozlamalarini saqlash
   */
  async updateKpiSettings(ropId: string, data: UpdateKpiSettingsDto) {
    const rop = await this.userRepository.findOne({ where: { id: ropId } });
    if (!rop) throw new NotFoundException('ROP topilmadi');

    const oldSettings = rop.kpiSettings || {};

    // Track bonusPerLead history
    if ((data as any).bonusPerLead !== undefined) {
      const oldBonus = oldSettings.bonusPerLead;
      const newBonus = Number((data as any).bonusPerLead) || 0;
      const history: any[] = oldSettings.history || [];
      if (oldBonus !== undefined && oldBonus !== newBonus) {
        history.push({
          bonusPerLead: oldBonus,
          changedAt: new Date().toISOString(),
        });
      }
      rop.kpiSettings = { ...oldSettings, ...data, history };
    } else {
      rop.kpiSettings = { ...oldSettings, ...data };
    }

    await this.userRepository.save(rop);

    // BUG-03: snapshot affected operators' rates so past months don't change
    await this.payrollService.recordRopRuleChanges({
      ropId,
      changedById: ropId,
      oldSettings,
      newSettings: rop.kpiSettings,
    });

    return {
      success: true,
      message: 'KPI sozlamalari saqlandi',
      data: rop.kpiSettings,
    };
  }

  // ==================== CALLS ====================

  /**
   * Qo'ng'iroqlar ro'yxati — haqiqiy CallRecord dan
   */
  async getCalls(ropId: string, params: CallFilterDto) {
    return this.callRecordService.getRecentCalls({
      page: params.page ? +params.page : 1,
      limit: params.limit ? +params.limit : 20,
      operatorId: params.operatorId || undefined,
      status: params.status || undefined,
      type: params.type || undefined,
      search: params.search || undefined,
      dateFilter: params.dateFilter || undefined,
    });
  }

  /**
   * Qo'ng'iroqlar statistikasi — haqiqiy CallRecord dan
   */
  async getCallStats(ropId: string) {
    return this.callRecordService.getCallStats();
  }

  /**
   * Qo'ng'iroq detallari
   */
  async getCallDetails(callId: string, ropId: string) {
    const record = await this.callRecordService.getCallById(callId);
    if (!record) throw new NotFoundException("Qo'ng'iroq topilmadi");
    return record;
  }

  /**
   * Bildirishnomalar ro'yxati
   */
  async getNotifications(ropId: string) {
    // ROP o'zi yuborgan xabarlar (createdById) + eski xabarlar (createdById null)
    const notifications = await this.notificationRepository
      .createQueryBuilder('n')
      .leftJoinAndSelect('n.user', 'user')
      .where(
        "(n.category = :cat AND (n.createdById = :ropIdText OR (n.createdById IS NULL AND n.userId IN (SELECT id FROM users WHERE supervisor_id = CAST(:ropIdUuid AS uuid))))) OR (n.category = 'reminder' AND n.userId = CAST(:ropIdUuid AS uuid))",
        { cat: 'rop_message', ropIdText: ropId, ropIdUuid: ropId },
      )
      .orderBy('n.createdAt', 'DESC')
      .take(50)
      .getMany();

    return notifications.map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      type: n.type,
      category: n.category,
      recipientType: n.metadata?.recipientType || 'operator',
      recipientName: n.user
        ? `${n.user.firstName} ${n.user.lastName}`
        : n.metadata?.recipientName || "Noma'lum",
      isRead: n.isRead,
      createdAt: n.createdAt,
    }));
  }

  async markNotificationAsRead(notificationId: string, ropId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { id: notificationId, userId: ropId },
    });
    if (!notification) {
      throw new NotFoundException('Bildirishnoma topilmadi');
    }
    notification.isRead = true;
    notification.readAt = new Date();
    return this.notificationRepository.save(notification);
  }

  // ==================== REMINDERS ====================

  /**
   * Mening eslatmalarim
   */
  async getMyReminders(ropId: string) {
    return this.reminderRepository.find({
      where: { userId: ropId, isCompleted: false },
      order: { reminderDate: 'ASC' },
    });
  }

  /**
   * Eslatma yaratish
   */
  async createReminder(data: CreateRopReminderDto, ropId: string) {
    return this.reminderRepository.save({
      title: data.title,
      description: data.description,
      reminderDate: new Date(data.reminderDate),
      leadId: data.leadId,
      userId: ropId,
    });
  }

  /**
   * Eslatmani bajarildi deb belgilash
   */
  async updateReminder(
    reminderId: string,
    data: UpdateRopReminderDto,
    ropId: string,
  ) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: ropId },
    });

    if (!reminder) {
      throw new NotFoundException('Eslatma topilmadi');
    }

    if (data.title !== undefined) reminder.title = data.title;
    if (data.description !== undefined) reminder.description = data.description;
    if (data.reminderDate !== undefined) {
      reminder.reminderDate = new Date(data.reminderDate);
    }
    if (data.isCompleted !== undefined) {
      reminder.isCompleted = data.isCompleted;
      (reminder as any).completedAt = data.isCompleted ? new Date() : null;
    }

    return this.reminderRepository.save(reminder);
  }

  async completeReminder(reminderId: string, ropId: string) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: ropId },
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
  async deleteReminder(reminderId: string, ropId: string) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: ropId },
    });

    if (!reminder) {
      throw new NotFoundException('Eslatma topilmadi');
    }

    await this.reminderRepository.remove(reminder);
    return { success: true, message: "Eslatma o'chirildi" };
  }

  // ==================== TASKS ====================

  /**
   * Menga tayinlangan tasklar
   */
  async getTasks(ropId: string) {
    return this.notificationRepository.find({
      where: { userId: ropId, type: 'task' },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Task tafsilotlari
   */
  async getTaskDetails(taskId: string, ropId: string) {
    const task = await this.notificationRepository.findOne({
      where: { id: taskId, userId: ropId, type: 'task' },
    });
    if (!task) throw new NotFoundException('Task topilmadi');
    return task;
  }

  /**
   * Task statusini yangilash
   */
  async updateTaskStatus(
    taskId: string,
    dto: { status: string; comment?: string },
    ropId: string,
  ) {
    const task = await this.notificationRepository.findOne({
      where: { id: taskId, userId: ropId, type: 'task' },
    });
    if (!task) throw new NotFoundException('Task topilmadi');

    // Update category (used by frontend for display) AND metadata
    const newCategory =
      dto.status === 'done'
        ? 'task_done'
        : dto.status === 'in_progress'
          ? 'task_in_progress'
          : 'task';
    task.category = newCategory;

    const metadata = task.metadata || {};
    metadata.taskStatus = newCategory;
    if (dto.comment) metadata.statusComment = dto.comment;
    task.metadata = metadata;
    if (dto.status === 'done') {
      task.isRead = true;
    }
    return this.notificationRepository.save(task);
  }

  // ==================== HELPERS ====================

  /**
   * Unique link code yaratish
   * Chalkash harflar (l, I, O, 0) olib tashlangan
   */
  private generateLinkCode(): string {
    const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  // ==================== CATEGORY MANAGEMENT ====================

  /**
   * Barcha kategoriyalarni olish
   */
  async getCategories() {
    const categories = await this.categoryRepository.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', createdAt: 'ASC' },
    });

    // Har bir kategoriya uchun lead sonini hisoblash
    const result = await Promise.all(
      categories.map(async (cat) => {
        const leadCount = await this.leadRepository.count({
          where: { categoryId: cat.id },
        });
        return {
          id: cat.id,
          name: cat.name,
          color: cat.color,
          icon: cat.icon,
          sortOrder: cat.sortOrder,
          leadCount,
          createdAt: cat.createdAt,
        };
      }),
    );

    return { data: result };
  }

  /**
   * Kategoriya yaratish
   */
  async createCategory(dto: CreateCategoryDto, ropId: string) {
    const category = this.categoryRepository.create({
      name: dto.name,
      color: dto.color || '#3b82f6',
      icon: dto.icon || 'folder',
      sortOrder: dto.sortOrder || 0,
      createdById: ropId,
    });
    await this.categoryRepository.save(category);
    return {
      message: 'Kategoriya yaratildi',
      data: {
        id: category.id,
        name: category.name,
        color: category.color,
        icon: category.icon,
        sortOrder: category.sortOrder,
      },
    };
  }

  /**
   * Kategoriya yangilash
   */
  async updateCategory(
    categoryId: string,
    dto: UpdateCategoryDto,
    ropId: string,
  ) {
    const category = await this.categoryRepository.findOne({
      where: { id: categoryId, createdById: ropId },
    });
    if (!category)
      throw new NotFoundException(
        'Kategoriya topilmadi yoki sizga tegishli emas',
      );

    if (dto.name !== undefined) category.name = dto.name;
    if (dto.color !== undefined) category.color = dto.color;
    if (dto.icon !== undefined) category.icon = dto.icon;
    if (dto.sortOrder !== undefined) category.sortOrder = dto.sortOrder;
    if (dto.isActive !== undefined) category.isActive = dto.isActive;

    await this.categoryRepository.save(category);
    return { message: 'Kategoriya yangilandi', data: category };
  }

  /**
   * Kategoriya o'chirish — undagi leadlarning categoryId = null bo'ladi
   */
  async deleteCategory(categoryId: string, ropId: string) {
    const category = await this.categoryRepository.findOne({
      where: { id: categoryId, createdById: ropId },
    });
    if (!category)
      throw new NotFoundException(
        'Kategoriya topilmadi yoki sizga tegishli emas',
      );

    // Undagi barcha leadlarning categoryId = null qilish
    await this.leadRepository
      .createQueryBuilder()
      .update(Lead)
      .set({ categoryId: null as any })
      .where('categoryId = :categoryId', { categoryId })
      .execute();

    await this.categoryRepository.remove(category);
    return { message: "Kategoriya o'chirildi, leadlar status ustuniga qaytdi" };
  }

  /**
   * Leadga kategoriya tayinlash (yoki olib tashlash)
   */
  async assignCategory(leadId: string, dto: AssignCategoryDto) {
    const lead = await this.leadRepository.findOne({ where: { id: leadId } });
    if (!lead) throw new NotFoundException('Lead topilmadi');

    if (dto.categoryId) {
      const category = await this.categoryRepository.findOne({
        where: { id: dto.categoryId },
      });
      if (!category) throw new NotFoundException('Kategoriya topilmadi');
    }

    lead.categoryId = dto.categoryId ?? null;
    await this.leadRepository.save(lead);
    return {
      message: dto.categoryId
        ? 'Lead kategoriyaga tayinlandi'
        : 'Lead kategoriyadan chiqarildi',
    };
  }

  // ==================== USER PANELS ====================

  async getUserPanels(params?: {
    search?: string;
    country?: string;
    page?: number;
    limit?: number;
  }) {
    const page = params?.page || 1;
    const limit = params?.limit || 50;

    const qb = this.userPanelRepository
      .createQueryBuilder('panel')
      .leftJoinAndSelect('panel.lead', 'lead')
      .leftJoinAndSelect('lead.country', 'country')
      .orderBy('panel.createdAt', 'DESC');

    if (params?.search) {
      const s = `%${params.search}%`;
      qb.andWhere(
        '(panel.fullName ILIKE :s OR panel.phone ILIKE :s OR panel.login ILIKE :s)',
        { s },
      );
    }

    if (params?.country) {
      qb.andWhere('country.id = :countryId', { countryId: params.country });
    }

    const [data, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return { data, total, page, limit };
  }

  async impersonateUserPanel(userPanelId: string) {
    const panel = await this.userPanelRepository.findOne({
      where: { id: userPanelId, isActive: true },
    });

    if (!panel) {
      throw new NotFoundException('User Panel topilmadi yoki faol emas');
    }

    const payload = {
      sub: panel.id,
      email: panel.email,
      role: 'user',
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get('jwt.accessSecret'),
      expiresIn: '2h',
    });

    const refreshToken = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 1);
    await this.refreshTokenRepository.save({
      userId: panel.id,
      token: refreshToken,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: '2h',
      user: {
        id: panel.id,
        fullName: panel.fullName,
        role: 'user',
      },
    };
  }

  /**
   * Exchange impersonation code for access token (SEC-22)
   * Used for secure cross-role impersonation without JWT in URL
   */
  async exchangeImpersonationCode(exchangeCode: string) {
    const record = await this.refreshTokenRepository.findOne({
      where: { token: exchangeCode, isRevoked: false },
    });

    if (!record) {
      throw new UnauthorizedException('Invalid or expired exchange code');
    }

    if (new Date() > record.expiresAt) {
      throw new UnauthorizedException('Exchange code has expired');
    }

    const panel = await this.userPanelRepository.findOne({
      where: { id: record.userId, isActive: true },
    });

    if (!panel) {
      throw new NotFoundException('User Panel topilmadi');
    }

    // Revoke the used exchange code
    await this.refreshTokenRepository.update(record.id, { isRevoked: true });

    // Issue new tokens for the target user panel
    const payload = {
      sub: panel.id,
      email: panel.email,
      role: 'user',
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get('jwt.accessSecret'),
      expiresIn: '2h',
    });

    const refreshToken = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 1);
    await this.refreshTokenRepository.save({
      userId: panel.id,
      token: refreshToken,
      expiresAt,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: '2h',
      user: {
        id: panel.id,
        fullName: panel.fullName,
        role: 'user',
      },
    };
  }

  /**
   * Operator oylik maosh tarixi — ROP uchun
   */
  async getOperatorSalaryHistory(operatorId: string, ropId: string) {
    // Verify operator belongs to this ROP
    const user = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR, supervisorId: ropId },
      select: ['id'],
    });
    if (!user) throw new NotFoundException('Operator topilmadi');

    // BUG-03: unified payroll calculation (same as operator & CEO)
    return this.payrollService.getSalaryHistory(operatorId, 6);
  }
}
