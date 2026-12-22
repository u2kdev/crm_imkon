import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Repository,
  Between,
  In,
  MoreThanOrEqual,
  IsNull,
  Not,
  DataSource,
  Brackets,
} from 'typeorm';
import * as bcrypt from 'bcrypt';
import { join } from 'path';
import {
  Lead,
  LeadHistory,
  LeadNote,
  LeadDocument,
} from '../core/leads/entities';
import {
  Country,
  Job,
  Questionnaire,
  JobType,
} from '../core/lead-form/entities';
import { UserPanel, UserDocument, UserMessage } from '../user-panel/entities';
import {
  assertSipLineAvailable,
  normalizeSipExtension,
} from '../core/users/sip-extension';
import { Reminder, Notification } from '../core/shared/entities';
import { User } from '../core/users/entities';
import {
  LeadStatus,
  ROLE_ALLOWED_STATUSES,
  STATUS_FLOW,
} from '../../common/constants/lead-status.constant';
import { Role } from '../../common/constants/roles.constant';
import {
  AdminLeadFilterDto,
  AdminUpdateStatusDto,
  CreateUserPanelDto,
  UpdateUserPanelDto,
  CreateRopDto,
  UpdateRopDto,
  CreateCountryDto,
  UpdateCountryDto,
  CreateJobDto,
  UpdateJobDto,
  CreateQuestionnaireDto,
  UpdateQuestionnaireDto,
  CreateReminderDto,
  UpdateReminderDto,
  AddNoteDto,
  DashboardFilterDto,
  AnalyticsQueryDto,
  CreateKanbanStageDto,
  UpdateKanbanStageDto,
  UpdateLeadStageDto,
  CreateAdminLeadDto,
  UpdateAdminLeadDto,
  CreateJobTypeDto,
  UpdateJobTypeDto,
} from './dto';
import { AdminKanbanStage, RequiredDocumentType } from './entities';
import { NotificationGateway } from '../core/gateway';
import { generateUserPanelPassword } from './user-panel-password.util';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,
    @InjectRepository(LeadHistory)
    private historyRepository: Repository<LeadHistory>,
    @InjectRepository(LeadNote)
    private noteRepository: Repository<LeadNote>,
    @InjectRepository(LeadDocument)
    private documentRepository: Repository<LeadDocument>,
    @InjectRepository(Country)
    private countryRepository: Repository<Country>,
    @InjectRepository(Job)
    private jobRepository: Repository<Job>,
    @InjectRepository(Questionnaire)
    private questionnaireRepository: Repository<Questionnaire>,
    @InjectRepository(UserPanel)
    private userPanelRepository: Repository<UserPanel>,
    @InjectRepository(UserDocument)
    private userDocumentRepository: Repository<UserDocument>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Reminder)
    private reminderRepository: Repository<Reminder>,
    @InjectRepository(Notification)
    private notificationRepository: Repository<Notification>,
    @InjectRepository(AdminKanbanStage)
    private kanbanStageRepository: Repository<AdminKanbanStage>,
    @InjectRepository(RequiredDocumentType)
    private requiredDocTypeRepository: Repository<RequiredDocumentType>,
    @InjectRepository(UserMessage)
    private userMessageRepository: Repository<UserMessage>,
    @InjectRepository(JobType)
    private jobTypeRepository: Repository<JobType>,
    private notificationGateway: NotificationGateway,
    private dataSource: DataSource,
  ) {}

  async getDashboard(adminId: string, filters?: DashboardFilterDto) {
    const now = new Date();
    let dateFrom = new Date();
    dateFrom.setHours(0, 0, 0, 0);

    const period = filters?.period || 'week';
    switch (period) {
      case 'today':
        break;
      case 'yesterday':
        dateFrom.setDate(dateFrom.getDate() - 1);
        break;
      case 'week':
        dateFrom.setDate(dateFrom.getDate() - 7);
        break;
      case 'month':
        dateFrom.setMonth(dateFrom.getMonth() - 1);
        break;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const assignedLeads = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.ASSIGNED_TO_ADMIN },
    });

    const inProgressLeads = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.IN_PROGRESS },
    });

    const contractGiven = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.CONTRACT_GIVEN },
    });

    const depositPaid = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.DEPOSIT_PAID },
    });

    const submittedMigration = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.SUBMITTED_MIGRATION },
    });

    const permitReceived = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.PERMIT_RECEIVED },
    });

    const visaSubmitted = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.VISA_SUBMITTED },
    });

    const visaReady = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.VISA_READY },
    });

    const departedCount = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.DEPARTED },
    });

    const visaRejected = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.VISA_REJECTED },
    });

    const problematicCount = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.PROBLEMATIC },
    });

    const waitingDocuments = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.WAITING_DOCUMENTS },
    });

    const successCount = await this.leadRepository.count({
      where: { adminId, status: In([LeadStatus.SUCCESSFULLY, LeadStatus.DEPARTED]) },
    });

    const rejectCount = await this.leadRepository.count({
      where: { adminId, status: LeadStatus.REJECT_BY_ADMIN },
    });

    const totalUserPanels = await this.userPanelRepository.count();

    const todayUserPanels = await this.userPanelRepository.count({
      where: { createdAt: MoreThanOrEqual(today) },
    });

    const processedToday = await this.historyRepository.count({
      where: {
        changedById: adminId,
        createdAt: MoreThanOrEqual(today),
      },
    });

    const unreadNotifications = await this.notificationRepository.count({
      where: { userId: adminId, isRead: false },
    });

    const upcomingReminders = await this.reminderRepository.find({
      where: {
        userId: adminId,
        isCompleted: false,
        reminderDate: Between(
          today,
          new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000),
        ),
      },
      order: { reminderDate: 'ASC' },
      take: 5,
    });

    const recentLeads = await this.leadRepository.find({
      where: { adminId },
      order: { assignedToAdminAt: 'DESC' },
      take: 10,
      relations: ['operator'],
    });

    return {
      stats: {
        assignedLeads,
        inProgressLeads,
        contractGiven,
        depositPaid,
        submittedMigration,
        permitReceived,
        visaSubmitted,
        visaReady,
        departedCount,
        visaRejected,
        problematicCount,
        waitingDocuments,
        successCount,
        rejectCount,
        totalUserPanels,
        todayUserPanels,
        processedToday,
        unreadNotifications,
      },
      upcomingReminders,
      recentLeads: recentLeads.map((lead) => ({
        id: lead.id,
        fullName: `${lead.firstName} ${lead.lastName}`,
        phone: lead.phone,
        status: lead.status,
        operator: lead.operator
          ? `${lead.operator.firstName} ${lead.operator.lastName}`
          : null,
        paymentReceived: lead.paymentReceived,
        paymentAmount: lead.paymentAmount,
        assignedAt: lead.assignedToAdminAt,
      })),
    };
  }

  async getMyLeads(adminId: string, filters: AdminLeadFilterDto) {
    const query = this.leadRepository
      .createQueryBuilder('lead')
      .leftJoinAndSelect('lead.operator', 'operator')
      .leftJoinAndSelect('lead.country', 'country')
      .leftJoinAndSelect('lead.job', 'job')
      .where('lead.adminId = :adminId', { adminId });

    if (filters.status) {
      query.andWhere('lead.status = :status', { status: filters.status });
    } else {
      // default kanban statuses
      query.andWhere('lead.status IN (:...statuses)', {
        statuses: [
          LeadStatus.ASSIGNED_TO_ADMIN,
          LeadStatus.IN_PROGRESS,
          LeadStatus.CONTRACT_GIVEN,
          LeadStatus.DEPOSIT_PAID,
          LeadStatus.SUBMITTED_MIGRATION,
          LeadStatus.PERMIT_RECEIVED,
          LeadStatus.VISA_SUBMITTED,
          LeadStatus.VISA_READY,
          LeadStatus.DEPARTED,
          LeadStatus.VISA_REJECTED,
          LeadStatus.PAYMENT_RETURNED,
          LeadStatus.PROBLEMATIC,
          LeadStatus.WAITING_DOCUMENTS,
          LeadStatus.SUCCESSFULLY,
          LeadStatus.REJECT_BY_ADMIN,
        ],
      });
    }

    if (filters.search) {
      const searchTerm = `%${filters.search}%`;
      query.andWhere(
        new Brackets((qb) => {
          qb.where('lead.firstName ILIKE :search', { search: searchTerm })
            .orWhere('lead.lastName ILIKE :search', { search: searchTerm })
            .orWhere('lead.phone ILIKE :search', { search: searchTerm })
            .orWhere('lead.email ILIKE :search', { search: searchTerm })
            .orWhere('country.name ILIKE :search', { search: searchTerm })
            .orWhere('job.title ILIKE :search', { search: searchTerm })
            .orWhere(
              "CONCAT(lead.firstName, ' ', lead.lastName) ILIKE :search",
              { search: searchTerm },
            );
        }),
      );
    }

    if (filters.dateFrom && filters.dateTo) {
      query.andWhere('lead.assignedToAdminAt BETWEEN :dateFrom AND :dateTo', {
        dateFrom: filters.dateFrom,
        dateTo: filters.dateTo,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 20;

    const total = await query.getCount();
    const leads = await query
      .orderBy('lead.assignedToAdminAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: leads,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getLeadDetails(leadId: string, adminId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
      relations: [
        'operator',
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
      throw new NotFoundException('Lead topilmadi');
    }

    // User panel orqali yuklangan hujjatlarni ham qo'shish
    let userDocuments: any[] = [];
    if (lead.userPanelId) {
      userDocuments = await this.userDocumentRepository.find({
        where: { userPanelId: lead.userPanelId, isTemplate: false },
        order: { createdAt: 'DESC' },
      });
    }

    return { ...lead, userDocuments };
  }

  async updateLeadStatus(
    leadId: string,
    dto: AdminUpdateStatusDto,
    adminId: string,
    files?: {
      rejectScreenshot?: Express.Multer.File[];
      paymentReturnReceipt?: Express.Multer.File[];
    },
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }
    const allowedStatuses = ROLE_ALLOWED_STATUSES.admin;
    if (!allowedStatuses.includes(dto.status)) {
      throw new BadRequestException(
        `Admin faqat ${allowedStatuses.join(', ')} statuslarini qo'ya oladi`,
      );
    }
    const allowedFlow = STATUS_FLOW[lead.status as LeadStatus];
    if (allowedFlow && !allowedFlow.includes(dto.status as LeadStatus)) {
      throw new BadRequestException(
        `"${lead.status}" statusidan "${dto.status}" statusiga o'tish mumkin emas`,
      );
    }

    if ((dto.status === LeadStatus.REJECT_BY_ADMIN || dto.status === LeadStatus.PAYMENT_RETURNED) && !dto.description) {
      throw new BadRequestException('Izoh yozish majburiy');
    }

    // "Hujjatlar kutilmoqda" ga o'tish uchun User Panel yaratilgan bo'lishi kerak
    if (dto.status === LeadStatus.WAITING_DOCUMENTS && !lead.userPanelId) {
      throw new BadRequestException(
        '"Hujjatlar kutilmoqda" statusiga o\'tish uchun avval User Panel yaratish kerak',
      );
    }

    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: lead.status,
      toStatus: dto.status,
      changedById: adminId,
      comment: dto.description,
    });

    if (dto.description) {
      await this.noteRepository.save({
        leadId: lead.id,
        userId: adminId,
        content: dto.description,
        noteType: 'status_change',
      });
    }

    lead.status = dto.status;
    if (dto.description) {
      lead.description = dto.description;
    }

    if (dto.status === LeadStatus.SUCCESSFULLY || dto.status === LeadStatus.DEPARTED) {
      lead.completedAt = new Date();
      lead.currentRole = 'none';
    }

    if (dto.status === LeadStatus.REJECT_BY_ADMIN) {
      lead.currentRole = 'none';
    }

    if (dto.status === LeadStatus.PAYMENT_RETURNED) {
      lead.currentRole = 'admin';
    }

    if (files?.rejectScreenshot && files.rejectScreenshot.length > 0) {
      lead.rejectScreenshotPath = `/uploads/status-images/${files.rejectScreenshot[0].filename}`;
    }
    if (files?.paymentReturnReceipt && files.paymentReturnReceipt.length > 0) {
      lead.paymentReturnReceiptPath = `/uploads/status-images/${files.paymentReturnReceipt[0].filename}`;
    }

    await this.leadRepository.save(lead);

    return { success: true, message: 'Lead statusi yangilandi', lead };
  }

  async updateLead(
    leadId: string,
    dto: any,
    adminId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });
    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tayinlanmagan');
    }

    if (dto.firstName !== undefined) lead.firstName = dto.firstName;
    if (dto.lastName !== undefined) lead.lastName = dto.lastName;
    if (dto.phone !== undefined) lead.phone = dto.phone;
    if (dto.email !== undefined) lead.email = dto.email;
    if (dto.birthDate !== undefined) {
      lead.birthDate = dto.birthDate ? new Date(dto.birthDate) : (null as any);
      if (dto.birthDate) {
        const birth = new Date(dto.birthDate);
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const monthDiff = today.getMonth() - birth.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
          age--;
        }
        lead.age = age;
      } else {
        (lead as any).age = null;
      }
    }
    if (dto.description !== undefined) lead.description = dto.description;

    if (dto.countryId !== undefined) {
      if (dto.countryId) {
        const country = await this.countryRepository.findOne({ where: { id: dto.countryId } });
        if (country) {
          lead.countryId = dto.countryId;
          lead.targetCountry = country.name;
        }
      } else {
        lead.countryId = null as any;
        lead.targetCountry = null as any;
      }
    }

    if (dto.jobId !== undefined) {
      if (dto.jobId) {
        const job = await this.jobRepository.findOne({ where: { id: dto.jobId } });
        if (job) {
          lead.jobId = dto.jobId;
          lead.targetJob = job.title;
        }
      } else {
        lead.jobId = null as any;
        (lead as any).targetJob = null;
      }
    }

    await this.leadRepository.save(lead);

    const updatedLead = await this.leadRepository.findOne({
      where: { id: leadId },
      relations: ['country', 'job', 'notes', 'notes.user', 'operator', 'admin'],
    });

    return updatedLead;
  }

  async updatePaymentPercent(
    leadId: string,
    dto: { paymentPercent: number; depositAmount?: number; paymentDate?: string },
    adminId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    const percent = Math.max(0, Math.min(100, Math.round(dto.paymentPercent)));
    lead.paymentPercent = percent;

    if (dto.depositAmount !== undefined && dto.depositAmount !== null) {
      lead.paymentAmount = dto.depositAmount;
    }

    if (dto.paymentDate) {
      lead.paymentReceivedAt = new Date(dto.paymentDate);
    }

    await this.leadRepository.save(lead);

    return {
      success: true,
      paymentPercent: percent,
      paymentAmount: lead.paymentAmount,
      paymentReceivedAt: lead.paymentReceivedAt,
    };
  }

  async addNote(leadId: string, dto: AddNoteDto, adminId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    const note = await this.noteRepository.save({
      leadId: lead.id,
      userId: adminId,
      content: dto.content,
      noteType: 'note',
    });

    return note;
  }

  async createUserPanel(dto: CreateUserPanelDto, adminId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: dto.leadId, adminId },
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    if (
      lead.status !== LeadStatus.IN_PROGRESS &&
      lead.status !== LeadStatus.WAITING_DOCUMENTS &&
      lead.status !== LeadStatus.SUCCESSFULLY &&
      lead.status !== LeadStatus.CONTRACT_GIVEN &&
      lead.status !== LeadStatus.DEPOSIT_PAID &&
      lead.status !== LeadStatus.SUBMITTED_MIGRATION &&
      lead.status !== LeadStatus.PERMIT_RECEIVED &&
      lead.status !== LeadStatus.VISA_SUBMITTED &&
      lead.status !== LeadStatus.VISA_READY &&
      lead.status !== LeadStatus.DEPARTED
    ) {
      throw new BadRequestException(
        'User Panel faqat Jarayonda yoki undan keyingi statusdagi lead uchun yaratiladi',
      );
    }

    const existingPanel = await this.userPanelRepository.findOne({
      where: { leadId: dto.leadId },
    });

    if (existingPanel) {
      throw new BadRequestException(
        'Bu lead uchun User Panel allaqachon yaratilgan',
      );
    }

    const login = dto.login || lead.firstName.toLowerCase();
    // SEC: never derive the password from personal data (phone digits).
    // Use an admin-provided password or a random one-time password.
    const password = dto.password || generateUserPanelPassword();

    let finalLogin = login;
    let counter = 1;
    while (
      await this.userPanelRepository.findOne({ where: { login: finalLogin } })
    ) {
      finalLogin = `${login}${counter}`;
      counter++;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // txn
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const userPanel = await queryRunner.manager.save(UserPanel, {
        leadId: lead.id,
        login: finalLogin,
        passwordHash,
        fullName: `${lead.firstName} ${lead.lastName}`,
        phone: lead.phone,
        email: lead.email || '',
        visaStatus: 'processing',
        assignedAdminId: adminId,
      });

      lead.userPanelId = userPanel.id;
      lead.userPanelCreatedAt = new Date();
      await queryRunner.manager.save(Lead, lead);

      await queryRunner.manager.save(Notification, {
        userId: adminId,
        title: 'User Panel yaratildi',
        message: `${lead.firstName} ${lead.lastName} uchun User Panel yaratildi. Login: ${finalLogin}`,
        type: 'success',
        category: 'user_panel',
        entityId: userPanel.id,
        createdById: adminId,
      });

      await queryRunner.commitTransaction();

      return {
        success: true,
        message: 'User Panel muvaffaqiyatli yaratildi',
        userPanel: {
          id: userPanel.id,
          login: finalLogin,
          password,
          fullName: userPanel.fullName,
        },
      };
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }
  async getUserPanels(adminId: string) {
    return this.userPanelRepository.find({
      where: { assignedAdminId: adminId },
      relations: ['lead'],
      order: { createdAt: 'DESC' },
    });
  }

  async getUserPanelDetails(adminId: string, userPanelId: string) {
    const panel = await this.userPanelRepository.findOne({
      where: { id: userPanelId, assignedAdminId: adminId },
      relations: ['lead', 'documents'],
    });

    if (!panel) {
      throw new NotFoundException('User Panel topilmadi');
    }

    return panel;
  }

  async getRops() {
    const rops = await this.userRepository.find({
      where: { role: Role.ROP },
      select: [
        'id',
        'firstName',
        'lastName',
        'email',
        'phone',
        'sipExtension',
        'isActive',
        'createdAt',
        'telegramId',
      ],
      order: { createdAt: 'DESC' },
    });

    return rops.map(({ telegramId, ...rop }) => ({
      ...rop,
      telegramLinked: Boolean(telegramId),
    }));
  }

  async createRop(dto: CreateRopDto, adminId: string) {
    const existing = await this.userRepository.findOne({
      where: { email: dto.email },
    });
    if (existing) {
      throw new BadRequestException('Bu email bilan foydalanuvchi mavjud');
    }

    const sipExtension = normalizeSipExtension(dto.sipExtension);
    if (sipExtension) {
      await assertSipLineAvailable(this.userRepository, sipExtension);
    }

    const hashedPassword = await bcrypt.hash(dto.password, 12);

    const rop = await this.userRepository.save({
      email: dto.email,
      password: hashedPassword,
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
      sipExtension: sipExtension as string,
      role: Role.ROP,
      createdById: adminId,
      isActive: true,
    });

    return { ...rop, password: undefined };
  }

  async updateRop(ropId: string, dto: UpdateRopDto, adminId?: string) {
    const whereClause: Record<string, unknown> = { id: ropId, role: Role.ROP };
    if (adminId) whereClause.createdById = adminId;
    const rop = await this.userRepository.findOne({
      where: whereClause,
    });

    if (!rop) {
      throw new NotFoundException('ROP topilmadi');
    }

    // H10: Explicitly set only safe fields, hash password if present
    const { password, role, id, createdById, ...safeFields } = dto as Record<
      string,
      unknown
    >;
    if ('sipExtension' in safeFields) {
      const line = normalizeSipExtension(safeFields.sipExtension);
      let previousLine: string | null = null;
      try {
        previousLine = normalizeSipExtension(rop.sipExtension);
      } catch {
        // legacy malformed value
      }
      // Check only a changed line, so other edits never fail on someone else's line
      if (line && rop.isActive && line !== previousLine) {
        await assertSipLineAvailable(this.userRepository, line, rop.id);
      }
      safeFields.sipExtension = line;
    }
    Object.assign(rop, safeFields);
    if (password) {
      rop.password = await bcrypt.hash(password as string, 12);
    }
    await this.userRepository.save(rop);

    return { ...rop, password: undefined };
  }

  async deleteRop(ropId: string, adminId?: string) {
    const whereClause: Record<string, unknown> = { id: ropId, role: Role.ROP };
    if (adminId) whereClause.createdById = adminId;
    const rop = await this.userRepository.findOne({
      where: whereClause,
    });

    if (!rop) {
      throw new NotFoundException('ROP topilmadi');
    }

    rop.isActive = false;
    await this.userRepository.save(rop);
    await this.userRepository.softDelete(ropId);

    return { success: true };
  }

  async getRopDetail(ropId: string) {
    const rop = await this.userRepository.findOne({
      where: { id: ropId, role: Role.ROP },
      select: [
        'id',
        'firstName',
        'lastName',
        'email',
        'phone',
        'avatar',
        'isActive',
        'salary',
        'lastLoginAt',
        'createdAt',
      ],
    });

    if (!rop) {
      throw new NotFoundException('ROP topilmadi');
    }
    const operators = await this.userRepository.find({
      where: { supervisorId: ropId, role: Role.OPERATOR },
      select: [
        'id',
        'firstName',
        'lastName',
        'email',
        'phone',
        'isActive',
        'avatar',
        'lastLoginAt',
        'createdAt',
      ],
      order: { createdAt: 'DESC' },
    });

    const operatorIds = operators.map((o) => o.id);
    const operatorsWithStats = await Promise.all(
      operators.map(async (op) => {
        const totalLeads = await this.leadRepository.count({
          where: { operatorId: op.id },
        });
        const successLeads = await this.leadRepository.count({
          where: {
            operatorId: op.id,
            status: In([
              LeadStatus.SUCCESS_BY_OPERATOR,
              LeadStatus.ASSIGNED_TO_ADMIN,
              LeadStatus.IN_PROGRESS,
              LeadStatus.WAITING_DOCUMENTS,
              LeadStatus.SUCCESSFULLY,
            ]),
          },
        });
        const activeLeads = await this.leadRepository.count({
          where: {
            operatorId: op.id,
            status: In([
              LeadStatus.ASSIGNED_TO_OPERATOR,
              LeadStatus.NO_ANSWER,
              LeadStatus.REPROCESS,
            ]),
          },
        });
        return {
          ...op,
          totalLeads,
          successLeads,
          activeLeads,
          conversionRate:
            totalLeads > 0 ? Math.round((successLeads / totalLeads) * 100) : 0,
        };
      }),
    );

    return {
      ...rop,
      password: undefined,
      operators: operatorsWithStats,
      totalOperators: operators.length,
      activeOperators: operators.filter((o) => o.isActive).length,
    };
  }
  async getRopStats(ropId: string) {
    const rop = await this.userRepository.findOne({
      where: { id: ropId, role: Role.ROP },
    });

    if (!rop) {
      throw new NotFoundException('ROP topilmadi');
    }

    // Get all operator IDs under this ROP
    const operators = await this.userRepository.find({
      where: { supervisorId: ropId, role: Role.OPERATOR },
      select: ['id'],
    });
    const operatorIds = operators.map((o) => o.id);

    // If no operators, return empty stats
    if (operatorIds.length === 0) {
      return {
        totalLeads: 0,
        successfulLeads: 0,
        activeLeads: 0,
        blockedLeads: 0,
        rejectedLeads: 0,
        conversionRate: 0,
        monthlyData: [],
        statusBreakdown: [],
      };
    }

    // Total leads through this ROP's operators
    const totalLeads = await this.leadRepository.count({
      where: { operatorId: In(operatorIds) },
    });

    const successfulLeads = await this.leadRepository.count({
      where: { operatorId: In(operatorIds), status: LeadStatus.SUCCESSFULLY },
    });

    const activeLeads = await this.leadRepository.count({
      where: {
        operatorId: In(operatorIds),
        status: In([
          LeadStatus.NEW,
          LeadStatus.ASSIGNED_TO_OPERATOR,
          LeadStatus.NO_ANSWER,
          LeadStatus.REPROCESS,
          LeadStatus.SUCCESS_BY_OPERATOR,
          LeadStatus.ASSIGNED_TO_ADMIN,
          LeadStatus.IN_PROGRESS,
          LeadStatus.WAITING_DOCUMENTS,
        ]),
      },
    });

    const blockedLeads = await this.leadRepository.count({
      where: { operatorId: In(operatorIds), status: LeadStatus.BLOCKED },
    });

    const rejectedLeads = await this.leadRepository.count({
      where: {
        operatorId: In(operatorIds),
        status: LeadStatus.REJECT_BY_ADMIN,
      },
    });

    // Status breakdown
    const statusCounts = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('lead.operator_id IN (:...operatorIds)', { operatorIds })
      .groupBy('lead.status')
      .getRawMany();

    const statusBreakdown = statusCounts.map((s) => ({
      status: s.status,
      count: parseInt(s.count, 10),
    }));

    // Monthly data (last 6 months)
    const monthlyData: {
      month: string;
      label: string;
      total: number;
      success: number;
    }[] = [];
    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(
        date.getFullYear(),
        date.getMonth() + 1,
        0,
        23,
        59,
        59,
      );

      const total = await this.leadRepository.count({
        where: {
          operatorId: In(operatorIds),
          createdAt: Between(startOfMonth, endOfMonth),
        },
      });

      const success = await this.leadRepository.count({
        where: {
          operatorId: In(operatorIds),
          status: LeadStatus.SUCCESSFULLY,
          createdAt: Between(startOfMonth, endOfMonth),
        },
      });

      monthlyData.push({
        month: startOfMonth.toISOString().slice(0, 7),
        label: startOfMonth.toLocaleDateString('uz-UZ', { month: 'short' }),
        total,
        success,
      });
    }

    return {
      totalLeads,
      successfulLeads,
      activeLeads,
      blockedLeads,
      rejectedLeads,
      conversionRate:
        totalLeads > 0 ? Math.round((successfulLeads / totalLeads) * 100) : 0,
      monthlyData,
      statusBreakdown,
    };
  }

  //  COUNTRY MANAGEMENT

  /**
   * Davlatlar ro'yxati
   */
  async getCountries() {
    return this.countryRepository.find({
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  /**
   * Davlat yaratish
   */
  async createCountry(dto: CreateCountryDto) {
    return this.countryRepository.save(dto);
  }

  /**
   * Davlat yangilash
   */
  async updateCountry(countryId: string, dto: UpdateCountryDto) {
    const country = await this.countryRepository.findOne({
      where: { id: countryId },
    });

    if (!country) {
      throw new NotFoundException('Davlat topilmadi');
    }

    Object.assign(country, dto);
    await this.countryRepository.save(country);

    return country;
  }

  /**
   * Davlat o'chirish
   */
  async deleteCountry(countryId: string) {
    await this.countryRepository.softDelete(countryId);
    return { success: true };
  }

  //  JOB MANAGEMENT

  /**
   * Ishlar ro'yxati
   */
  async getJobs(countryId?: string) {
    const query: Record<string, unknown> = {};
    if (countryId) {
      query.countryId = countryId;
    }

    return this.jobRepository.find({
      where: query,
      relations: ['country'],
      order: { sortOrder: 'ASC', title: 'ASC' },
    });
  }

  /**
   * Ish yaratish
   */
  async createJob(dto: CreateJobDto) {
    return this.jobRepository.save(dto);
  }

  /**
   * Ish yangilash
   */
  async updateJob(jobId: string, dto: UpdateJobDto) {
    const job = await this.jobRepository.findOne({
      where: { id: jobId },
    });

    if (!job) {
      throw new NotFoundException('Ish topilmadi');
    }

    Object.assign(job, dto);
    await this.jobRepository.save(job);

    return job;
  }

  /**
   * Ish o'chirish
   */
  async deleteJob(jobId: string) {
    await this.jobRepository.softDelete(jobId);
    return { success: true };
  }

  // ─── JOB TYPES (Ish turlari) ───

  /**
   * Ishga tegishli ish turlari ro'yxati
   */
  async getJobTypes(jobId: string) {
    try {
      return await this.jobTypeRepository.find({
        where: { jobId },
        order: { sortOrder: 'ASC', title: 'ASC' },
      });
    } catch {
      return [];
    }
  }

  /**
   * Ish turi yaratish
   */
  async createJobType(jobId: string, dto: CreateJobTypeDto) {
    const job = await this.jobRepository.findOne({ where: { id: jobId } });
    if (!job) {
      throw new NotFoundException('Ish topilmadi');
    }
    try {
      return await this.jobTypeRepository.save({ ...dto, jobId });
    } catch (e) {
      throw new NotFoundException('Ish turlari jadvali hali yaratilmagan');
    }
  }

  /**
   * Ish turini yangilash
   */
  async updateJobType(id: string, dto: UpdateJobTypeDto) {
    const jobType = await this.jobTypeRepository.findOne({ where: { id } });
    if (!jobType) {
      throw new NotFoundException('Ish turi topilmadi');
    }
    Object.assign(jobType, dto);
    return this.jobTypeRepository.save(jobType);
  }

  /**
   * Ish turini o'chirish
   */
  async deleteJobType(id: string) {
    const jobType = await this.jobTypeRepository.findOne({ where: { id } });
    if (!jobType) {
      throw new NotFoundException('Ish turi topilmadi');
    }
    await this.jobTypeRepository.delete(id);
    return { success: true };
  }

  //  QUESTIONNAIRE MANAGEMENT

  /**
   * Anketa savollari
   */
  async getQuestionnaires(jobId?: string) {
    const query: Record<string, unknown> = {};
    if (jobId) {
      query.jobId = jobId;
    }

    return this.questionnaireRepository.find({
      where: query,
      relations: ['job', 'job.country'],
      order: { sortOrder: 'ASC' },
    });
  }

  /**
   * Savol yaratish
   */
  async createQuestionnaire(dto: CreateQuestionnaireDto) {
    return this.questionnaireRepository.save(dto);
  }

  /**
   * Savol yangilash
   */
  async updateQuestionnaire(
    questionnaireId: string,
    dto: UpdateQuestionnaireDto,
  ) {
    const questionnaire = await this.questionnaireRepository.findOne({
      where: { id: questionnaireId },
    });

    if (!questionnaire) {
      throw new NotFoundException('Savol topilmadi');
    }

    Object.assign(questionnaire, dto);
    await this.questionnaireRepository.save(questionnaire);

    return questionnaire;
  }

  /**
   * Savol o'chirish
   */
  async deleteQuestionnaire(questionnaireId: string) {
    await this.questionnaireRepository.delete(questionnaireId);
    return { success: true };
  }

  //  REMINDERS

  async getMyReminders(adminId: string) {
    return this.reminderRepository.find({
      where: { userId: adminId, isCompleted: false },
      order: { reminderDate: 'ASC' },
    });
  }

  async createReminder(dto: CreateReminderDto, adminId: string) {
    return this.reminderRepository.save({
      userId: adminId,
      title: dto.title,
      description: dto.description,
      reminderDate: new Date(dto.reminderDate),
      leadId: dto.leadId,
    });
  }

  async completeReminder(reminderId: string, adminId: string) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: adminId },
    });

    if (!reminder) {
      throw new NotFoundException('Eslatma topilmadi');
    }

    reminder.isCompleted = true;
    reminder.completedAt = new Date();
    await this.reminderRepository.save(reminder);

    return reminder;
  }

  async deleteReminder(reminderId: string, adminId: string) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: adminId },
    });

    if (!reminder) {
      throw new NotFoundException('Eslatma topilmadi');
    }

    await this.reminderRepository.remove(reminder);
    return { success: true, message: "Eslatma o'chirildi" };
  }

  //  NOTIFICATIONS

  async getMyNotifications(adminId: string) {
    return this.notificationRepository.find({
      where: { userId: adminId },
      order: { createdAt: 'DESC' },
      take: 50,
    });
  }

  async markNotificationAsRead(notificationId: string, adminId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { id: notificationId, userId: adminId },
    });

    if (!notification) {
      throw new NotFoundException('Bildirishnoma topilmadi');
    }

    notification.isRead = true;
    notification.readAt = new Date();
    await this.notificationRepository.save(notification);

    return notification;
  }

  async markAllNotificationsAsRead(adminId: string) {
    await this.notificationRepository.update(
      { userId: adminId, isRead: false },
      { isRead: true, readAt: new Date() },
    );
    return {
      success: true,
      message: "Barcha bildirishnomalar o'qildi deb belgilandi",
    };
  }

  async deleteNotification(notificationId: string, adminId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { id: notificationId, userId: adminId },
    });

    if (!notification) {
      throw new NotFoundException('Bildirishnoma topilmadi');
    }

    await this.notificationRepository.remove(notification);
    return { success: true, message: "Bildirishnoma o'chirildi" };
  }

  async deleteAllNotifications(adminId: string) {
    await this.notificationRepository.delete({ userId: adminId });
    return { success: true, message: "Barcha bildirishnomalar o'chirildi" };
  }

  //  USER PANEL UPDATE/DELETE

  async resetUserPanelPassword(adminId: string, userPanelId: string) {
    const panel = await this.userPanelRepository.findOne({
      where: { id: userPanelId, assignedAdminId: adminId },
    });

    if (!panel) {
      throw new NotFoundException('User Panel topilmadi');
    }

    const password = generateUserPanelPassword();
    panel.passwordHash = await bcrypt.hash(password, 12);
    await this.userPanelRepository.save(panel);

    return {
      success: true,
      message: 'User Panel paroli yangilandi',
      userPanel: {
        id: panel.id,
        login: panel.login,
        password,
      },
    };
  }

  async updateUserPanel(adminId: string, userPanelId: string, dto: UpdateUserPanelDto) {
    const panel = await this.userPanelRepository.findOne({
      where: { id: userPanelId, assignedAdminId: adminId },
    });

    if (!panel) {
      throw new NotFoundException('User Panel topilmadi');
    }

    Object.assign(panel, dto);
    await this.userPanelRepository.save(panel);

    return panel;
  }

  async deleteUserPanel(adminId: string, userPanelId: string) {
    const panel = await this.userPanelRepository.findOne({
      where: { id: userPanelId, assignedAdminId: adminId },
    });

    if (!panel) {
      throw new NotFoundException('User Panel topilmadi');
    }

    await this.userPanelRepository.softDelete(userPanelId);
    return { success: true, message: "User Panel o'chirildi" };
  }

  //  ANALYTICS

  async getAnalytics(adminId: string, query: AnalyticsQueryDto) {
    const now = new Date();
    const dateFrom = query.dateFrom
      ? new Date(query.dateFrom)
      : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const dateTo = query.dateTo ? new Date(query.dateTo) : now;

    // Kunlik statistika
    const dailyStats: Array<{
      date: string;
      leads: number;
      success: number;
      reject: number;
    }> = [];

    const currentDate = new Date(dateFrom);
    while (currentDate <= dateTo) {
      const dayStart = new Date(currentDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(currentDate);
      dayEnd.setHours(23, 59, 59, 999);

      const dayLeads = await this.historyRepository.count({
        where: {
          changedById: adminId,
          createdAt: Between(dayStart, dayEnd),
        },
      });

      const daySuccess = await this.historyRepository.count({
        where: {
          changedById: adminId,
          toStatus: LeadStatus.SUCCESSFULLY,
          createdAt: Between(dayStart, dayEnd),
        },
      });

      const dayReject = await this.historyRepository.count({
        where: {
          changedById: adminId,
          toStatus: LeadStatus.REJECT_BY_ADMIN,
          createdAt: Between(dayStart, dayEnd),
        },
      });

      const dayNames = ['Yak', 'Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan'];
      dailyStats.push({
        date: dayNames[currentDate.getDay()],
        leads: dayLeads,
        success: daySuccess,
        reject: dayReject,
      });

      currentDate.setDate(currentDate.getDate() + 1);
    }

    const totalProcessed = await this.historyRepository.count({
      where: {
        changedById: adminId,
        createdAt: Between(dateFrom, dateTo),
      },
    });

    return {
      dailyStats,
      summary: {
        totalProcessed,
        dateFrom: dateFrom.toISOString(),
        dateTo: dateTo.toISOString(),
      },
    };
  }

  // ========== LEAD DOCUMENTS (admin hujjat yuklash) ==========

  async getLeadDocuments(adminId: string, leadId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });
    if (!lead) throw new NotFoundException('Lead topilmadi');

    return this.documentRepository.find({
      where: { leadId, stage: 'admin' },
      order: { createdAt: 'DESC' },
      relations: ['uploadedBy'],
    });
  }

  async uploadLeadDocument(
    leadId: string,
    file: Express.Multer.File,
    name: string,
    adminId: string,
  ) {
    const lead = await this.leadRepository.findOne({ where: { id: leadId } });
    if (!lead) throw new NotFoundException('Lead topilmadi');

    const doc = this.documentRepository.create({
      leadId,
      name: name || file.originalname,
      documentType: 'admin_upload',
      filePath: `uploads/documents/${file.filename}`,
      fileName: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
      uploadedById: adminId,
      stage: 'admin',
      status: 'approved',
    });

    return this.documentRepository.save(doc);
  }

  async deleteLeadDocument(leadId: string, docId: string, adminId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });
    if (!lead) throw new NotFoundException('Lead topilmadi');

    const doc = await this.documentRepository.findOne({
      where: { id: docId, leadId, stage: 'admin' },
    });
    if (!doc) throw new NotFoundException('Hujjat topilmadi');

    // Delete file from disk
    const fs = await import('fs');
    if (fs.existsSync(doc.filePath)) {
      fs.unlinkSync(doc.filePath);
    }

    await this.documentRepository.remove(doc);
    return { success: true };
  }

  //  DOCUMENT TEMPLATES

  async getLeadTemplates(adminId: string, leadId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });
    if (!lead) throw new NotFoundException('Lead topilmadi');

    if (!lead.userPanelId) return [];

    return this.userDocumentRepository.find({
      where: { userPanelId: lead.userPanelId, isTemplate: true },
      order: { createdAt: 'DESC' },
    });
  }

  async uploadLeadTemplate(
    leadId: string,
    file: Express.Multer.File,
    body: { title: string; documentType: string; description?: string },
    adminId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId },
    });
    if (!lead) throw new NotFoundException('Lead topilmadi');

    if (!lead.userPanelId)
      throw new BadRequestException('User Panel mavjud emas');

    const template = this.userDocumentRepository.create({
      userPanelId: lead.userPanelId,
      title: body.title,
      documentType: body.documentType,
      fileName: file.originalname,
      fileUrl: `uploads/documents/${file.filename}`,
      uploadedBy: 'admin',
      isTemplate: true,
      status: 'approved',
    });

    return this.userDocumentRepository.save(template);
  }

  async deleteLeadTemplate(adminId: string, leadId: string, templateId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });
    if (!lead) throw new NotFoundException('Lead topilmadi');

    const template = await this.userDocumentRepository.findOne({
      where: { id: templateId, isTemplate: true, userPanelId: lead.userPanelId },
    });
    if (!template) throw new NotFoundException('Template topilmadi');
    await this.userDocumentRepository.remove(template);
    return { success: true };
  }

  // User Document Status Management
  async updateUserDocumentStatus(
    adminId: string,
    docId: string,
    dto: { status: string; rejectionReason?: string },
  ) {
    const doc = await this.userDocumentRepository.findOne({
      where: { id: docId, isTemplate: false },
      relations: ['userPanel'],
    });
    if (!doc) throw new NotFoundException('Hujjat topilmadi');

    // SEC-20: Check if document's userPanel belongs to this admin
    if (doc.userPanel?.assignedAdminId !== adminId) {
      throw new NotFoundException('Hujjat topilmadi');
    }

    const allowedStatuses = ['pending', 'approved', 'rejected'];
    if (!allowedStatuses.includes(dto.status)) {
      throw new BadRequestException("Noto'g'ri status: " + dto.status);
    }

    doc.status = dto.status;
    if (dto.status === 'rejected' && dto.rejectionReason) {
      doc.rejectionReason = dto.rejectionReason;
    } else if (dto.status !== 'rejected') {
      doc.rejectionReason = '' as any;
    }

    return this.userDocumentRepository.save(doc);
  }

  //  TASKS

  async createTask(
    dto: {
      ropId: string;
      title: string;
      message: string;
      vacancyId?: string;
      requiredCount?: number;
      countryName?: string;
      countryCode?: string;
      jobType?: string;
      workerCount?: number;
      salary?: string;
    },
    adminId: string,
  ) {
    const rop = await this.userRepository.findOne({
      where: { id: dto.ropId, role: Role.ROP },
    });
    if (!rop) throw new NotFoundException('ROP topilmadi');

    const metadata: Record<string, any> = {};
    if (dto.countryName) metadata.countryName = dto.countryName;
    if (dto.countryCode) metadata.countryCode = dto.countryCode;
    if (dto.jobType) metadata.jobType = dto.jobType;
    if (dto.workerCount) metadata.workerCount = dto.workerCount;
    if (dto.salary) metadata.salary = dto.salary;
    if (dto.requiredCount) metadata.requiredCount = dto.requiredCount;

    const notification = this.notificationRepository.create({
      userId: dto.ropId,
      title: dto.title,
      message: dto.message,
      type: 'task',
      category: 'task',
      entityId: dto.vacancyId || undefined,
      isRead: false,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    });

    const savedTask = await this.notificationRepository.save(notification);

    // Send real-time WebSocket notification to ROP
    this.notificationGateway.sendTaskToUser(dto.ropId, savedTask);

    return savedTask;
  }

  async getTasks(adminId: string) {
    return this.notificationRepository.find({
      where: { type: 'task' },
      relations: ['user'],
      order: { createdAt: 'DESC' },
    });
  }

  //  KANBAN STAGES

  async getKanbanStages() {
    return this.kanbanStageRepository.find({
      where: { isActive: true },
      order: { parentStatus: 'ASC', position: 'ASC' },
    });
  }

  async createKanbanStage(dto: CreateKanbanStageDto, adminId: string) {
    // Slug yaratish
    const slug = dto.name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();

    if (!slug) {
      throw new BadRequestException("Nom yaroqsiz — slug yaratib bo'lmadi");
    }

    // Slug unikal bo'lishi kerak
    const existing = await this.kanbanStageRepository.findOne({
      where: { slug },
    });
    if (existing) {
      throw new ConflictException(
        `"${dto.name}" nomli ustun allaqachon mavjud`,
      );
    }

    // Position ni avtomatik belgilash (oxiriga qo'shish)
    let position = dto.position;
    if (position === undefined || position === null) {
      const maxPos = await this.kanbanStageRepository
        .createQueryBuilder('stage')
        .where('stage.parentStatus = :parentStatus', {
          parentStatus: dto.parentStatus,
        })
        .select('MAX(stage.position)', 'max')
        .getRawOne();
      position = (maxPos?.max ?? -1) + 1;
    }

    const stage = this.kanbanStageRepository.create({
      name: dto.name,
      slug,
      color: dto.color,
      icon: dto.icon || 'CircleDot',
      parentStatus: dto.parentStatus,
      position,
      createdById: adminId,
    });

    return this.kanbanStageRepository.save(stage);
  }

  /**
   * Every Kanban column belongs to the admin who created it. Legacy rows without
   * an owner (backfilled on startup) stay editable by any admin.
   */
  private async findKanbanStageForAdmin(
    stageId: string,
    adminId: string,
  ): Promise<AdminKanbanStage> {
    const stage = await this.kanbanStageRepository.findOne({
      where: { id: stageId },
    });
    if (!stage) throw new NotFoundException('Stage topilmadi');
    if (stage.createdById && stage.createdById !== adminId) {
      throw new ForbiddenException(
        "Bu bosqich boshqa admin tomonidan yaratilgan",
      );
    }
    return stage;
  }

  async updateKanbanStage(
    stageId: string,
    dto: UpdateKanbanStageDto,
    adminId: string,
  ) {
    const stage = await this.findKanbanStageForAdmin(stageId, adminId);

    if (dto.name !== undefined) {
      stage.name = dto.name;
      // Slug yangilanmaydi — lead'lardagi adminStage buzilmasligi uchun
    }
    if (dto.color !== undefined) stage.color = dto.color;
    if (dto.icon !== undefined) stage.icon = dto.icon;
    if (dto.position !== undefined) stage.position = dto.position;
    if (dto.isActive !== undefined) stage.isActive = dto.isActive;

    return this.kanbanStageRepository.save(stage);
  }

  async deleteKanbanStage(stageId: string, adminId: string) {
    const stage = await this.findKanbanStageForAdmin(stageId, adminId);

    // Bu stage'dagi FAQAT o'z leadlarimizni asosiy ustunga qaytaramiz:
    // boshqa adminning leadlari o'z joyida qoladi (B2).
    await this.leadRepository
      .createQueryBuilder()
      .update()
      .set({ adminStage: null })
      .where('admin_stage = :slug', { slug: stage.slug })
      .andWhere('admin_id = :adminId', { adminId })
      .execute();

    await this.kanbanStageRepository.remove(stage);
    return { success: true, message: `"${stage.name}" ustuni o'chirildi` };
  }

  async updateLeadStage(
    leadId: string,
    dto: UpdateLeadStageDto,
    adminId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId },
    });
    if (!lead) throw new NotFoundException('Lead topilmadi');

    // Agar stageSlug = null → asosiy ustunga qaytarish
    if (!dto.stageSlug) {
      const oldStage = lead.adminStage;
      lead.adminStage = null;

      await this.historyRepository.save({
        leadId: lead.id,
        fromStatus: lead.status,
        toStatus: lead.status,
        changedById: adminId,
        comment: `Sub-stage o'chirildi`,
        metadata: { fromStage: oldStage, toStage: null },
      });

      await this.leadRepository.save(lead);
      return { success: true, lead };
    }

    // Stage'ni topish
    const stage = await this.kanbanStageRepository.findOne({
      where: { slug: dto.stageSlug, isActive: true },
    });
    if (!stage) throw new NotFoundException('Stage topilmadi');

    const oldStage = lead.adminStage;
    const oldStatus = lead.status;

    // BUG-05: Validate status transition according to STATUS_FLOW
    if (lead.status !== stage.parentStatus) {
      const allowedStatuses = ROLE_ALLOWED_STATUSES.admin;
      if (!allowedStatuses.includes(stage.parentStatus)) {
        throw new BadRequestException(
          `Bu stage'ning asosiy statusi (${stage.parentStatus}) admin uchun ruxsat etilmagan`,
        );
      }
      // Validate the transition
      this.validateStatusTransition(lead.status, stage.parentStatus, 'admin');
      lead.status = stage.parentStatus;
    }

    lead.adminStage = stage.slug;

    await this.historyRepository.save({
      leadId: lead.id,
      fromStatus: oldStatus,
      toStatus: lead.status,
      changedById: adminId,
      comment: `Stage: ${stage.name}`,
      metadata: {
        fromStage: oldStage,
        toStage: stage.slug,
        stageName: stage.name,
      },
    });

    await this.leadRepository.save(lead);
    return { success: true, lead };
  }

  async reorderKanbanStages(
    stages: { id: string; position: number }[],
    adminId: string,
  ) {
    if (!stages?.length) return { success: true };
    const ids = [...new Set(stages.map((s) => s.id))];
    const existing = await this.kanbanStageRepository.find({
      where: { id: In(ids) },
    });
    const ownedIds = new Set<string>();
    for (const stage of existing) {
      if (stage.createdById && stage.createdById !== adminId) {
        throw new ForbiddenException(
          "Boshqa admin bosqichlarining tartibini o'zgartirib bo'lmaydi",
        );
      }
      ownedIds.add(stage.id);
    }
    for (const s of stages) {
      if (ownedIds.has(s.id)) {
        await this.kanbanStageRepository.update(s.id, { position: s.position });
      }
    }
    return { success: true };
  }

  /**
   * Validate status transition according to STATUS_FLOW
   * BUG-05: Centralized validation for Kanban and lead status changes
   */
  private validateStatusTransition(
    currentStatus: LeadStatus,
    newStatus: LeadStatus,
    role: 'operator' | 'rop' | 'admin',
  ): void {
    const allowedStatuses = ROLE_ALLOWED_STATUSES[role] || [];
    const statusFlow = STATUS_FLOW[currentStatus] || [];

    // Check if the new status is allowed for this role
    if (!allowedStatuses.includes(newStatus)) {
      throw new BadRequestException(
        `Status '${newStatus}' is not allowed for role '${role}'`,
      );
    }

    // Check if the transition is valid according to STATUS_FLOW
    if (!statusFlow.includes(newStatus)) {
      throw new BadRequestException(
        `Invalid status transition: ${currentStatus} → ${newStatus}`,
      );
    }
  }

  //  ADMIN MANUAL LEAD

  async createManualLead(dto: CreateAdminLeadDto, adminId: string) {
    // Telefon raqamni tekshirish (duplikat)
    const existingLead = await this.leadRepository.findOne({
      where: { phone: dto.phone, isAdminCreated: true, adminId },
    });
    if (existingLead) {
      throw new ConflictException(
        'Bu telefon raqam bilan sizda allaqachon lead mavjud',
      );
    }

    // Country va Job nomlarini olish (targetCountry/targetJob uchun)
    let targetCountry: string | undefined;
    let targetJob: string | undefined;
    if (dto.countryId) {
      const country = await this.countryRepository.findOne({
        where: { id: dto.countryId },
      });
      if (country) targetCountry = country.name;
    }
    if (dto.jobId) {
      const job = await this.jobRepository.findOne({
        where: { id: dto.jobId },
      });
      if (job) targetJob = job.title;
    }

    // Yoshni tug'ilgan sanadan avtomatik hisoblash
    let calculatedAge: number | undefined;
    if (dto.birthDate) {
      const birth = new Date(dto.birthDate);
      const today = new Date();
      calculatedAge = today.getFullYear() - birth.getFullYear();
      const monthDiff = today.getMonth() - birth.getMonth();
      if (
        monthDiff < 0 ||
        (monthDiff === 0 && today.getDate() < birth.getDate())
      ) {
        calculatedAge--;
      }
    }

    const leadData: Partial<Lead> = {
      firstName: dto.firstName,
      lastName: dto.lastName,
      phone: dto.phone,
      email: dto.email || undefined,
      age: calculatedAge,
      countryId: dto.countryId || undefined,
      jobId: dto.jobId || undefined,
      targetCountry,
      targetJob,
      description: dto.description || undefined,
      adminId,
      isAdminCreated: true,
      sourceType: 'manual',
      source: 'admin_manual',
      status: LeadStatus.ASSIGNED_TO_ADMIN,
      currentRole: 'admin',
      assignedToAdminAt: new Date(),
    };
    if (dto.birthDate) {
      leadData.birthDate = new Date(dto.birthDate);
    }

    const lead = this.leadRepository.create(leadData);
    const saved = await this.leadRepository.save(lead);

    // Tarixga yozish
    await this.historyRepository.save({
      leadId: saved.id,
      toStatus: LeadStatus.ASSIGNED_TO_ADMIN,
      changedById: adminId,
      comment: "Admin tomonidan qo'lda yaratildi",
      metadata: { isAdminCreated: true },
    });

    // Notification
    await this.notificationRepository.save({
      userId: adminId,
      title: 'Yangi lead yaratildi',
      message: `${dto.firstName} ${dto.lastName} lead muvaffaqiyatli yaratildi`,
      type: 'success',
      category: 'lead',
      entityId: saved.id,
    });

    return {
      success: true,
      message: 'Lead muvaffaqiyatli yaratildi',
      lead: saved,
    };
  }

  async updateManualLead(
    leadId: string,
    dto: UpdateAdminLeadDto,
    adminId: string,
  ) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId, isAdminCreated: true },
    });
    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    const oldStatus = lead.status;

    // Ma'lumotlarni yangilash
    if (dto.firstName !== undefined) lead.firstName = dto.firstName;
    if (dto.lastName !== undefined) lead.lastName = dto.lastName;
    if (dto.phone !== undefined) lead.phone = dto.phone;
    if (dto.email !== undefined) lead.email = dto.email;
    if (dto.birthDate !== undefined) {
      (lead as any).birthDate = dto.birthDate ? new Date(dto.birthDate) : null;
      // Yoshni avtomatik hisoblash
      if (dto.birthDate) {
        const birth = new Date(dto.birthDate);
        const today = new Date();
        let age = today.getFullYear() - birth.getFullYear();
        const monthDiff = today.getMonth() - birth.getMonth();
        if (
          monthDiff < 0 ||
          (monthDiff === 0 && today.getDate() < birth.getDate())
        ) {
          age--;
        }
        lead.age = age;
      } else {
        (lead as any).age = null;
      }
    }
    if (dto.countryId !== undefined) {
      lead.countryId = dto.countryId;
      // targetCountry ni yangilash
      if (dto.countryId) {
        const country = await this.countryRepository.findOne({
          where: { id: dto.countryId },
        });
        if (country) lead.targetCountry = country.name;
      } else {
        (lead as any).targetCountry = null;
      }
    }
    if (dto.jobId !== undefined) {
      lead.jobId = dto.jobId;
      // targetJob ni yangilash
      if (dto.jobId) {
        const job = await this.jobRepository.findOne({
          where: { id: dto.jobId },
        });
        if (job) lead.targetJob = job.title;
      } else {
        (lead as any).targetJob = null;
      }
    }
    if (dto.description !== undefined) lead.description = dto.description;

    // Status o'zgarishi
    if (dto.status && dto.status !== oldStatus) {
      const allowedStatuses = [
        LeadStatus.IN_PROGRESS,
        LeadStatus.WAITING_DOCUMENTS,
        LeadStatus.SUCCESSFULLY,
        LeadStatus.REJECT_BY_ADMIN,
        LeadStatus.PAYMENT_RETURNED,
        LeadStatus.ASSIGNED_TO_ADMIN,
      ];
      if (!allowedStatuses.includes(dto.status)) {
        throw new BadRequestException(`Ruxsat etilmagan status: ${dto.status}`);
      }

      lead.status = dto.status;

      if (dto.status === LeadStatus.SUCCESSFULLY) {
        lead.completedAt = new Date();
        lead.currentRole = 'none';
      }
      if (dto.status === LeadStatus.REJECT_BY_ADMIN) {
        lead.currentRole = 'none';
      }
      if (dto.status === LeadStatus.PAYMENT_RETURNED) {
        lead.currentRole = 'admin';
      }

      // Tarixga yozish
      await this.historyRepository.save({
        leadId: lead.id,
        fromStatus: oldStatus,
        toStatus: dto.status,
        changedById: adminId,
        comment: dto.description || `Status ${oldStatus} → ${dto.status}`,
        metadata: { isAdminCreated: true },
      });
    }

    await this.leadRepository.save(lead);

    // Yangilangan leadni to'liq qaytarish
    const updatedLead = await this.leadRepository.findOne({
      where: { id: leadId },
      relations: [
        'country',
        'job',
        'notes',
        'notes.user',
        'history',
        'documents',
      ],
    });

    return {
      success: true,
      message: 'Lead muvaffaqiyatli yangilandi',
      lead: updatedLead,
    };
  }

  async deleteManualLead(leadId: string, adminId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId, isAdminCreated: true },
    });
    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }

    await this.leadRepository.softDelete(leadId);

    return {
      success: true,
      message: "Lead o'chirildi",
    };
  }

  async getManualLeadDetails(leadId: string, adminId: string) {
    const lead = await this.leadRepository.findOne({
      where: { id: leadId, adminId, isAdminCreated: true },
      relations: [
        'country',
        'job',
        'notes',
        'notes.user',
        'history',
        'documents',
      ],
    });
    if (!lead) {
      throw new NotFoundException('Lead topilmadi yoki sizga tegishli emas');
    }
    return lead;
  }

  //  REQUIRED DOCUMENT TYPES

  async getRequiredDocumentTypes() {
    return this.requiredDocTypeRepository.find({
      order: { position: 'ASC', createdAt: 'ASC' },
    });
  }

  async getActiveRequiredDocumentTypes() {
    return this.requiredDocTypeRepository.find({
      where: { isActive: true },
      order: { position: 'ASC', createdAt: 'ASC' },
    });
  }

  async createRequiredDocumentType(
    dto: {
      name: string;
      description?: string;
      isRequired?: boolean;
      position?: number;
    },
    adminId: string,
    file?: Express.Multer.File,
  ) {
    const maxPosition = await this.requiredDocTypeRepository
      .createQueryBuilder('rdt')
      .select('MAX(rdt.position)', 'max')
      .getRawOne();

    const docType = this.requiredDocTypeRepository.create({
      name: dto.name,
      description: dto.description || undefined,
      isRequired: dto.isRequired !== undefined ? dto.isRequired : true,
      position:
        dto.position !== undefined ? dto.position : (maxPosition?.max || 0) + 1,
      createdById: adminId,
    } as Partial<RequiredDocumentType>);

    if (file) {
      (docType as RequiredDocumentType).templateFileUrl =
        `uploads/documents/${file.filename}`;
      (docType as RequiredDocumentType).templateFileName = file.originalname;
      (docType as RequiredDocumentType).templateFileSize = file.size;
    }

    return this.requiredDocTypeRepository.save(docType as RequiredDocumentType);
  }

  async updateRequiredDocumentType(
    id: string,
    dto: {
      name?: string;
      description?: string;
      isRequired?: boolean;
      isActive?: boolean;
      position?: number;
    },
    file?: Express.Multer.File,
  ) {
    const docType = await this.requiredDocTypeRepository.findOne({
      where: { id },
    });
    if (!docType) throw new NotFoundException('Hujjat turi topilmadi');

    if (dto.name !== undefined) docType.name = dto.name;
    if (dto.description !== undefined) docType.description = dto.description;
    if (dto.isRequired !== undefined) docType.isRequired = dto.isRequired;
    if (dto.isActive !== undefined) docType.isActive = dto.isActive;
    if (dto.position !== undefined) docType.position = dto.position;

    if (file) {
      docType.templateFileUrl = `uploads/documents/${file.filename}`;
      docType.templateFileName = file.originalname;
      docType.templateFileSize = file.size;
    }

    return this.requiredDocTypeRepository.save(docType);
  }

  async deleteRequiredDocumentType(id: string) {
    const docType = await this.requiredDocTypeRepository.findOne({
      where: { id },
    });
    if (!docType) throw new NotFoundException('Hujjat turi topilmadi');

    await this.requiredDocTypeRepository.remove(docType);
    return { success: true, message: "Hujjat turi o'chirildi" };
  }

  async uploadDocumentTypeTemplate(id: string, file: Express.Multer.File) {
    const docType = await this.requiredDocTypeRepository.findOne({
      where: { id },
    });
    if (!docType) throw new NotFoundException('Hujjat turi topilmadi');

    docType.templateFileUrl = `uploads/documents/${file.filename}`;
    docType.templateFileName = file.originalname;
    docType.templateFileSize = file.size;

    return this.requiredDocTypeRepository.save(docType);
  }

  async removeDocumentTypeTemplate(id: string) {
    const docType = await this.requiredDocTypeRepository.findOne({
      where: { id },
    });
    if (!docType) throw new NotFoundException('Hujjat turi topilmadi');

    await this.requiredDocTypeRepository.update(id, {
      templateFileUrl: null as any,
      templateFileName: null as any,
      templateFileSize: null as any,
    });

    return this.requiredDocTypeRepository.findOne({ where: { id } });
  }

  //  MESSAGING — Admin ↔ User Panel

  async getConversations(adminId: string) {
    // Admin barcha xabari bor panellarni + o'ziga biriktirilganlarni ko'radi
    const userPanels = await this.userPanelRepository
      .createQueryBuilder('panel')
      .leftJoinAndSelect('panel.lead', 'lead')
      .where('panel.assignedAdminId = :adminId', { adminId })
      .orWhere(
        'EXISTS (SELECT 1 FROM user_messages um WHERE um.user_panel_id = panel.id)',
      )
      .orderBy('panel.updatedAt', 'DESC')
      .getMany();

    if (userPanels.length === 0) return [];

    const panelIds = userPanels.map((p) => p.id);

    // Batch: last messages per panel
    const lastMessages =
      panelIds.length > 0
        ? await this.userMessageRepository.query(
            `SELECT m.* FROM user_messages m
           INNER JOIN (
             SELECT DISTINCT ON (user_panel_id) id
             FROM user_messages
             WHERE user_panel_id = ANY($1)
             ORDER BY user_panel_id, created_at DESC
           ) sub ON m.id = sub.id`,
            [panelIds],
          )
        : [];

    const lastMsgMap = new Map(
      lastMessages.map((m: Record<string, unknown>) => [m.user_panel_id, m]),
    );

    // Batch: unread counts
    const unreadCounts = await this.userMessageRepository
      .createQueryBuilder('m')
      .select('m.user_panel_id', 'userPanelId')
      .addSelect('COUNT(*)', 'count')
      .where('m.user_panel_id IN (:...ids)', { ids: panelIds })
      .andWhere('m.sender_type = :type', { type: 'user' })
      .andWhere('m.is_read = false')
      .groupBy('m.user_panel_id')
      .getRawMany();

    const unreadMap = new Map(
      unreadCounts.map((u: { userPanelId: string; count: string }) => [
        u.userPanelId,
        parseInt(u.count),
      ]),
    );

    const conversations = userPanels.map((panel) => {
      const lastMessage = (lastMsgMap.get(panel.id) || null) as Record<
        string,
        unknown
      > | null;
      const unreadCount = unreadMap.get(panel.id) || 0;

      return {
        userPanelId: panel.id,
        fullName: panel.lead
          ? `${panel.lead.firstName || ''} ${panel.lead.lastName || ''}`.trim()
          : panel.login,
        username: panel.login,
        phone: panel.lead?.phone || panel.phone,
        country: panel.lead?.targetCountry,
        jobType: panel.lead?.targetJob,
        status: panel.lead?.status,
        lastMessage: lastMessage
          ? {
              id: lastMessage.id,
              message: lastMessage.message,
              senderType: lastMessage.sender_type || lastMessage.senderType,
              createdAt: lastMessage.created_at || lastMessage.createdAt,
              isRead: lastMessage.is_read ?? lastMessage.isRead,
            }
          : null,
        unreadCount,
        updatedAt:
          lastMessage?.created_at || lastMessage?.createdAt || panel.updatedAt,
      };
    });

    // Oxirgi xabar vaqtiga qarab tartiblash
    return conversations.sort((a, b) => {
      const dateA = new Date(a.updatedAt as string | number | Date).getTime();
      const dateB = new Date(b.updatedAt as string | number | Date).getTime();
      return dateB - dateA;
    });
  }

  async getUserPanelMessages(adminId: string, userPanelId: string) {
    // Tekshirish: bu admin ga biriktirilganmi
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
      relations: ['lead'],
    });
    if (!userPanel) throw new NotFoundException('User panel topilmadi');

    const messages = await this.userMessageRepository.find({
      where: { userPanelId },
      order: { createdAt: 'ASC' },
    });

    // Admin tomonidan o'qilmagan xabarlarni avtomatik o'qilgan qilish
    const unreadFromUser = messages.filter(
      (m) => m.senderType === 'user' && !m.isRead,
    );
    if (unreadFromUser.length > 0) {
      await this.userMessageRepository.update(
        unreadFromUser.map((m) => m.id),
        { isRead: true, readAt: new Date() },
      );
      // Xabarlarni lokal ham yangilash
      unreadFromUser.forEach((m) => {
        m.isRead = true;
        m.readAt = new Date();
      });
    }

    return {
      userPanel: {
        id: userPanel.id,
        fullName: userPanel.lead
          ? `${userPanel.lead.firstName || ''} ${userPanel.lead.lastName || ''}`.trim()
          : userPanel.login,
        username: userPanel.login,
        phone: userPanel.lead?.phone || userPanel.phone,
        country: userPanel.lead?.targetCountry,
        jobType: userPanel.lead?.targetJob,
        status: userPanel.lead?.status,
      },
      messages,
    };
  }

  async markMessageRead(adminId: string, messageId: string) {
    const message = await this.userMessageRepository.findOne({
      where: { id: messageId },
    });
    if (!message) throw new NotFoundException('Xabar topilmadi');

    if (!message.isRead) {
      await this.userMessageRepository.update(messageId, {
        isRead: true,
        readAt: new Date(),
      });
    }
    return { message: "O'qildi deb belgilandi" };
  }

  async sendMessageToUserPanel(
    adminId: string,
    userPanelId: string,
    dto: { message: string; attachmentUrl?: string },
  ) {
    const userPanel = await this.userPanelRepository.findOne({
      where: { id: userPanelId },
    });
    if (!userPanel) throw new NotFoundException('User panel topilmadi');

    // Agar admin biriktirilmagan bo'lsa, hozirgi adminni biriktirish
    if (!userPanel.assignedAdminId) {
      userPanel.assignedAdminId = adminId;
      await this.userPanelRepository.save(userPanel);
    }

    const message = await this.userMessageRepository.save({
      userPanelId,
      senderType: 'admin',
      senderId: adminId,
      message: dto.message,
      attachmentUrl: dto.attachmentUrl || undefined,
    });

    // User ga notification
    try {
      const notification = await this.notificationRepository.save({
        userId: userPanelId,
        title: 'Yangi xabar',
        message: 'Admindan yangi xabar keldi',
        type: 'message',
        category: 'message',
        entityId: message.id,
      });

      // WebSocket orqali real-time notification
      this.notificationGateway.sendNotificationToUser(
        userPanelId,
        notification,
      );
    } catch (err) {
      // Notification saqlanmasa ham xabar yuboriladi
    }

    // WebSocket orqali real-time xabar yuborish
    this.notificationGateway.sendMessageToUser(userPanelId, {
      id: message.id,
      userPanelId,
      senderType: 'admin',
      senderId: adminId,
      message: dto.message,
      attachmentUrl: dto.attachmentUrl,
      isRead: false,
      createdAt: message.createdAt,
    });

    return message;
  }

  async deleteConversation(adminId: string, userPanelId: string) {
    // Panelni tekshiramiz - SEC-20: check assignedAdminId
    const panel = await this.userPanelRepository.findOne({
      where: { id: userPanelId, assignedAdminId: adminId },
    });
    if (!panel) {
      throw new NotFoundException('Panel topilmadi');
    }

    // Attachment fayllarni o'chiramiz
    const messagesWithAttachments = await this.userMessageRepository.find({
      where: { userPanelId, attachmentUrl: Not(IsNull()) },
      select: ['id', 'attachmentUrl'],
    });

    for (const msg of messagesWithAttachments) {
      if (msg.attachmentUrl) {
        const filePath = join(process.cwd(), msg.attachmentUrl);
        try {
          const fs = await import('fs');
          if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
          }
        } catch {
          // Fayl o'chirishda xatolik bo'lsa davom etamiz
        }
      }
    }

    // Barcha xabarlarni o'chiramiz
    await this.userMessageRepository.delete({ userPanelId });

    return { success: true, message: "Suhbat muvaffaqiyatli o'chirildi" };
  }

  async getTotalUnreadCount(adminId: string) {
    const result = await this.userMessageRepository
      .createQueryBuilder('m')
      .select('COUNT(*)', 'count')
      .where('m.sender_type = :type', { type: 'user' })
      .andWhere('m.is_read = :isRead', { isRead: false })
      .getRawOne();

    return { unreadCount: parseInt(result?.count || '0', 10) };
  }
}
