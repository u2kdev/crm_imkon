import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, In, IsNull, Not } from 'typeorm';
import { User } from '../core/users/entities';
import {
  assertSipLineAvailable,
  normalizeSipExtension,
} from '../core/users/sip-extension';
import { Lead, LeadHistory } from '../core/leads/entities';
import { Expense, Income, EmployeePerformance } from './entities';
import { Notification, ActivityLog, Reminder } from '../core/shared/entities';
import { Country } from '../core/lead-form/entities/lead-form.entity';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { NotificationGateway } from '../core/gateway/notification.gateway';
import { Role, ROLE_HIERARCHY } from '../../common/constants/roles.constant';
import { LeadStatus } from '../../common/constants/lead-status.constant';
import * as bcrypt from 'bcrypt';
import {
  DateRangeFilterDto,
  EmployeeFilterDto,
  FinanceFilterDto,
  CreateEmployeeDto,
  UpdateEmployeeDto,
  SetSalaryDto,
  CreateExpenseDto,
  CreateIncomeDto,
  AnalyticsFilterDto,
  BroadcastNotificationDto,
  CreateCeoReminderDto,
  CeoLeadFilterDto,
  CeoReportFilterDto,
} from './dto';

@Injectable()
export class CeoService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Lead)
    private leadRepository: Repository<Lead>,
    @InjectRepository(LeadHistory)
    private historyRepository: Repository<LeadHistory>,
    @InjectRepository(Expense)
    private expenseRepository: Repository<Expense>,
    @InjectRepository(Income)
    private incomeRepository: Repository<Income>,
    @InjectRepository(EmployeePerformance)
    private performanceRepository: Repository<EmployeePerformance>,
    @InjectRepository(Notification)
    private notificationRepository: Repository<Notification>,
    @InjectRepository(ActivityLog)
    private activityLogRepository: Repository<ActivityLog>,
    @InjectRepository(Reminder)
    private reminderRepository: Repository<Reminder>,
    @InjectRepository(Country)
    private countryRepository: Repository<Country>,
    @InjectRepository(CallRecord)
    private callRecordRepository: Repository<CallRecord>,
    private notificationGateway: NotificationGateway,
  ) {}

  async getDashboard() {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const startOfYear = new Date(today.getFullYear(), 0, 1);

    const totalEmployees = await this.userRepository.count({
      where: { role: Not(Role.USER), isActive: true },
    });

    const employeesByRole = await this.userRepository
      .createQueryBuilder('user')
      .select('user.role', 'role')
      .addSelect('COUNT(*)', 'count')
      .where('user.role != :userRole', { userRole: Role.USER })
      .andWhere('user.isActive = true')
      .groupBy('user.role')
      .getRawMany();

    const totalLeads = await this.leadRepository.count();
    const newLeadsThisMonth = await this.leadRepository.count({
      where: { createdAt: Between(startOfMonth, today) },
    });

    const successfulLeads = await this.leadRepository.count({
      where: { status: LeadStatus.SUCCESSFULLY },
    });

    const leadsByStatus = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('lead.status')
      .getRawMany();

    const totalIncome = await this.incomeRepository
      .createQueryBuilder('income')
      .select('SUM(income.amount)', 'total')
      .where('income.incomeDate >= :startDate', { startDate: startOfYear })
      .getRawOne();

    const totalExpense = await this.expenseRepository
      .createQueryBuilder('expense')
      .select('SUM(expense.amount)', 'total')
      .where('expense.expenseDate >= :startDate', { startDate: startOfYear })
      .getRawOne();

    const monthlyIncome = await this.incomeRepository
      .createQueryBuilder('income')
      .select('SUM(income.amount)', 'total')
      .where('income.incomeDate >= :startDate', { startDate: startOfMonth })
      .getRawOne();

    const monthlyExpense = await this.expenseRepository
      .createQueryBuilder('expense')
      .select('SUM(expense.amount)', 'total')
      .where('expense.expenseDate >= :startDate', { startDate: startOfMonth })
      .getRawOne();

    const recentLeads = await this.leadRepository.find({
      order: { createdAt: 'DESC' },
      take: 5,
    });

    const ropLeads = await this.leadRepository.find({
      where: { currentRole: 'rop' },
      order: { createdAt: 'DESC' },
      take: 10,
    });

    const adminLeads = await this.leadRepository.find({
      where: { currentRole: 'admin' },
      order: { createdAt: 'DESC' },
      take: 10,
    });

    const inProgressCount = leadsByStatus
      .filter(
        (s: { status: string }) =>
          !['successfully', 'reject_by_admin', 'payment_returned', 'blocked'].includes(s.status),
      )
      .reduce(
        (sum: number, s: { count: string }) => sum + parseInt(s.count),
        0,
      );

    const rejectedCount = leadsByStatus
      .filter((s: { status: string }) =>
        ['reject_by_admin', 'payment_returned', 'blocked'].includes(s.status),
      )
      .reduce(
        (sum: number, s: { count: string }) => sum + parseInt(s.count),
        0,
      );

    return {
      stats: {
        totalLeads,
        newLeads: newLeadsThisMonth,
        inProgress: inProgressCount,
        completed: successfulLeads,
        rejected: rejectedCount,
        totalEmployees,
        successRate:
          totalLeads > 0
            ? ((successfulLeads / totalLeads) * 100).toFixed(2)
            : 0,
      },
      recentLeads: recentLeads.map((lead) => ({
        id: lead.id,
        fullName: `${lead.firstName} ${lead.lastName}`,
        phone: lead.phone,
        status: lead.status,
        createdAt: lead.createdAt,
      })),
      ropLeads: ropLeads.map((lead) => ({
        id: lead.id,
        fullName: `${lead.firstName} ${lead.lastName}`,
        phone: lead.phone,
        status: lead.status,
        createdAt: lead.createdAt,
      })),
      adminLeads: adminLeads.map((lead) => ({
        id: lead.id,
        fullName: `${lead.firstName} ${lead.lastName}`,
        phone: lead.phone,
        status: lead.status,
        createdAt: lead.createdAt,
      })),
      employees: {
        total: totalEmployees,
        byRole: employeesByRole,
      },
      leads: {
        total: totalLeads,
        newThisMonth: newLeadsThisMonth,
        successful: successfulLeads,
        byStatus: leadsByStatus,
        successRate:
          totalLeads > 0
            ? ((successfulLeads / totalLeads) * 100).toFixed(2)
            : 0,
      },
      finance: {
        yearlyIncome: parseFloat(totalIncome?.total) || 0,
        yearlyExpense: parseFloat(totalExpense?.total) || 0,
        yearlyProfit:
          (parseFloat(totalIncome?.total) || 0) -
          (parseFloat(totalExpense?.total) || 0),
        monthlyIncome: parseFloat(monthlyIncome?.total) || 0,
        monthlyExpense: parseFloat(monthlyExpense?.total) || 0,
        monthlyProfit:
          (parseFloat(monthlyIncome?.total) || 0) -
          (parseFloat(monthlyExpense?.total) || 0),
      },
    };
  }

  async getAllEmployees(filters: EmployeeFilterDto) {
    const query = this.userRepository
      .createQueryBuilder('user')
      .where('user.role != :userRole', { userRole: Role.USER });

    if (filters.role) {
      query.andWhere('user.role = :role', { role: filters.role });
    }

    if (filters.search) {
      query.andWhere(
        '(user.firstName ILIKE :search OR user.lastName ILIKE :search OR user.email ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    if (filters.supervisorId) {
      query.andWhere('user.supervisorId = :supervisorId', {
        supervisorId: filters.supervisorId,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 10;

    const total = await query.getCount();
    const employees = await query
      .leftJoinAndSelect('user.supervisor', 'supervisor')
      .orderBy('user.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: employees,
      meta: { total, page, limit },
    };
  }

  async getEmployee(id: string) {
    const employee = await this.userRepository.findOne({
      where: { id },
      relations: ['supervisor'],
    });

    if (!employee) throw new NotFoundException('Xodim topilmadi');

    let subordinates: User[] = [];
    if (employee.role === Role.ROP) {
      subordinates = await this.userRepository.find({
        where: { supervisorId: employee.id },
      });
    }

    return { ...employee, subordinates };
  }

  async getEmployeeStats(id: string) {
    try {
      const employee = await this.userRepository.findOne({
        where: { id },
        relations: ['supervisor'],
      });

      if (!employee) throw new NotFoundException('Xodim topilmadi');

      const today = new Date();
      const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      const startOfYear = new Date(today.getFullYear(), 0, 1);

      const roleFieldMap: Record<string, string> = {
        operator: 'operatorId',
        admin: 'adminId',
        rop: 'operatorId', // ROP manages operators, count their team's leads
      };
      const leadField = roleFieldMap[employee.role] || null;

      let totalLeads = 0;
      let monthlyLeads = 0;
      let successfulLeads = 0;
      let rejectedLeads = 0;
      let inProgressLeads = 0;
      let leadsByStatus: { status: string; count: string }[] = [];
      let monthlyChart: { month: string; total: string; successful: string }[] =
        [];
      let recentLeads: Lead[] = [];
      let subordinates: User[] = [];

      if (employee.role === Role.ROP) {
        subordinates = await this.userRepository.find({
          where: { supervisorId: employee.id, isActive: true },
        });
        const subIds = subordinates.map((s) => s.id);

        if (subIds.length > 0) {
          totalLeads = await this.leadRepository.count({
            where: { operatorId: In(subIds) },
          });
          monthlyLeads = await this.leadRepository.count({
            where: {
              operatorId: In(subIds),
              createdAt: Between(startOfMonth, today),
            },
          });
          successfulLeads = await this.leadRepository.count({
            where: { operatorId: In(subIds), status: LeadStatus.SUCCESSFULLY },
          });
          rejectedLeads = await this.leadRepository.count({
            where: [
              { operatorId: In(subIds), status: LeadStatus.REJECT_BY_ADMIN },
              { operatorId: In(subIds), status: LeadStatus.BLOCKED },
            ],
          });

          leadsByStatus = await this.leadRepository
            .createQueryBuilder('lead')
            .select('lead.status', 'status')
            .addSelect('COUNT(*)', 'count')
            .where('lead.operatorId IN (:...ids)', { ids: subIds })
            .groupBy('lead.status')
            .getRawMany();

          monthlyChart = await this.leadRepository
            .createQueryBuilder('lead')
            .select("TO_CHAR(lead.createdAt, 'YYYY-MM')", 'month')
            .addSelect('COUNT(*)', 'total')
            .addSelect(
              `SUM(CASE WHEN lead.status = 'successfully' THEN 1 ELSE 0 END)`,
              'successful',
            )
            .where('lead.operatorId IN (:...ids)', { ids: subIds })
            .andWhere('lead.createdAt >= :start', {
              start: new Date(today.getFullYear(), today.getMonth() - 5, 1),
            })
            .groupBy("TO_CHAR(lead.createdAt, 'YYYY-MM')")
            .orderBy('month', 'ASC')
            .getRawMany();

          recentLeads = await this.leadRepository.find({
            where: { operatorId: In(subIds) },
            order: { createdAt: 'DESC' },
            take: 5,
            relations: ['operator'],
          });
        }
      } else if (leadField) {
        totalLeads = await this.leadRepository.count({
          where: { [leadField]: id },
        });
        monthlyLeads = await this.leadRepository.count({
          where: { [leadField]: id, createdAt: Between(startOfMonth, today) },
        });
        successfulLeads = await this.leadRepository.count({
          where: { [leadField]: id, status: LeadStatus.SUCCESSFULLY },
        });
        rejectedLeads = await this.leadRepository.count({
          where: [
            { [leadField]: id, status: LeadStatus.REJECT_BY_ADMIN },
            { [leadField]: id, status: LeadStatus.BLOCKED },
          ],
        });

        leadsByStatus = await this.leadRepository
          .createQueryBuilder('lead')
          .select('lead.status', 'status')
          .addSelect('COUNT(*)', 'count')
          .where(`lead.${leadField} = :id`, { id })
          .groupBy('lead.status')
          .getRawMany();

        monthlyChart = await this.leadRepository
          .createQueryBuilder('lead')
          .select("TO_CHAR(lead.createdAt, 'YYYY-MM')", 'month')
          .addSelect('COUNT(*)', 'total')
          .addSelect(
            `SUM(CASE WHEN lead.status = 'successfully' THEN 1 ELSE 0 END)`,
            'successful',
          )
          .where(`lead.${leadField} = :id`, { id })
          .andWhere('lead.createdAt >= :start', {
            start: new Date(today.getFullYear(), today.getMonth() - 5, 1),
          })
          .groupBy("TO_CHAR(lead.createdAt, 'YYYY-MM')")
          .orderBy('month', 'ASC')
          .getRawMany();

        recentLeads = await this.leadRepository.find({
          where: { [leadField]: id },
          order: { createdAt: 'DESC' },
          take: 5,
        });
      }

      inProgressLeads = totalLeads - successfulLeads - rejectedLeads;
      if (inProgressLeads < 0) inProgressLeads = 0;

      const conversionRate =
        totalLeads > 0
          ? parseFloat(((successfulLeads / totalLeads) * 100).toFixed(1))
          : 0;

      const recentActivity = await this.activityLogRepository.find({
        where: { userId: id },
        order: { createdAt: 'DESC' },
        take: 10,
      });

      // to object
      const leadsByStatusObj: Record<string, number> = {};
      for (const row of leadsByStatus) {
        leadsByStatusObj[row.status] = parseInt(row.count, 10) || 0;
      }

      // bigint to number
      const monthlyChartParsed = monthlyChart.map((m) => ({
        month: m.month,
        total: parseInt(m.total, 10) || 0,
        successful: parseInt(m.successful, 10) || 0,
      }));

      return {
        employee: {
          id: employee.id,
          firstName: employee.firstName || '',
          lastName: employee.lastName || '',
          fullName:
            `${employee.firstName || ''} ${employee.lastName || ''}`.trim(),
          email: employee.email || '',
          phone: employee.phone || '',
          role: employee.role,
          salary: employee.salary ? parseFloat(String(employee.salary)) : 0,
          isActive: employee.isActive,
          avatar: employee.avatar || null,
          createdAt: employee.createdAt,
          supervisor: employee.supervisor
            ? {
                id: employee.supervisor.id,
                firstName: employee.supervisor.firstName || '',
                lastName: employee.supervisor.lastName || '',
              }
            : null,
          subordinates: subordinates.map((s) => ({
            id: s.id,
            firstName: s.firstName || '',
            lastName: s.lastName || '',
            role: s.role,
          })),
        },
        stats: {
          totalLeads,
          monthlyLeads,
          successfulLeads,
          rejectedLeads,
          inProgressLeads,
          conversionRate,
        },
        leadsByStatus: leadsByStatusObj,
        monthlyChart: monthlyChartParsed,
        recentLeads: recentLeads.map((l) => ({
          id: l.id,
          fullName: `${l.firstName || ''} ${l.lastName || ''}`.trim(),
          phone: l.phone || '',
          status: l.status,
          createdAt: l.createdAt,
        })),
        recentActivity: recentActivity.map((a) => ({
          id: a.id,
          action: a.action || '',
          details: a.details || null,
          createdAt: a.createdAt,
        })),
      };
    } catch (error) {
      console.error('=== getEmployeeStats ERROR ===');
      console.error('Employee ID:', id);
      console.error('Error message:', error?.message);
      console.error('Error stack:', error?.stack);
      throw error;
    }
  }

  async sendMessageToEmployee(
    employeeId: string,
    dto: { title: string; message: string },
    ceoId: string,
  ) {
    const employee = await this.userRepository.findOne({
      where: { id: employeeId },
    });
    if (!employee) throw new NotFoundException('Xodim topilmadi');

    const notification = await this.notificationRepository.save({
      userId: employeeId,
      title: dto.title,
      message: dto.message,
      type: 'ceo_message',
      category: 'message',
      isRead: false,
      metadata: { senderId: ceoId, senderRole: 'ceo' },
    });

    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'send_message',
      entityType: 'notification',
      entityId: notification.id,
      details: {
        message: `Xodimga xabar yuborildi: ${employee.firstName} ${employee.lastName}`,
      },
    });

    return notification;
  }

  async createEmployee(dto: CreateEmployeeDto, ceoId: string) {
    const existing = await this.userRepository.findOne({
      where: { email: dto.email },
    });
    if (existing) throw new BadRequestException('Bu email allaqachon mavjud');

    // only subordinate roles
    const allowedRoles = [Role.ADMIN, Role.ROP, Role.OPERATOR];
    if (dto.role && !allowedRoles.includes(dto.role as Role)) {
      throw new BadRequestException(
        `Role faqat quyidagilardan biri bo'lishi kerak: ${allowedRoles.join(', ')}`,
      );
    }

    const sipExtension = normalizeSipExtension(dto.sipExtension);
    if (sipExtension) {
      await assertSipLineAvailable(this.userRepository, sipExtension);
    }

    const hashedPassword = await bcrypt.hash(dto.password, 12);
    const employee = await this.userRepository.save({
      ...dto,
      sipExtension: sipExtension as string,
      password: hashedPassword,
      createdById: ceoId,
    });

    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'CREATE_EMPLOYEE',
      entityType: 'user',
      entityId: employee.id,
      details: { role: dto.role, email: dto.email },
    });

    return employee;
  }

  async updateEmployee(id: string, dto: UpdateEmployeeDto, ceoId: string) {
    const employee = await this.userRepository.findOne({ where: { id } });
    if (!employee) throw new NotFoundException('Xodim topilmadi');

    // Extract bonusPerLead separately — store in kpiSettings jsonb
    const { bonusPerLead, ...rest } = dto as any;

    // safe fields only, hash pw
    const {
      password,
      id: _id,
      createdById,
      role,
      ...safeFields
    } = rest as Record<string, unknown>;
    const previousLine = this.safeSipLine(employee.sipExtension);
    const wasActive = employee.isActive;
    Object.assign(employee, safeFields);
    if ('sipExtension' in safeFields) {
      employee.sipExtension = normalizeSipExtension(
        safeFields.sipExtension,
      ) as string;
    }
    // Check only when the line changes or the employee comes back, so editing
    // e.g. a salary never fails because of someone else's line
    const line = this.safeSipLine(employee.sipExtension);
    if (
      line &&
      employee.isActive &&
      (line !== previousLine || !wasActive)
    ) {
      await assertSipLineAvailable(this.userRepository, line, employee.id);
    }
    if (password) {
      employee.password = await bcrypt.hash(password as string, 12);
    }
    if (role) {
      const allowedRoles = [Role.ADMIN, Role.ROP, Role.OPERATOR];
      if (allowedRoles.includes(role as Role)) {
        employee.role = role as Role;
      }
    }
    // Update bonusPerLead in kpiSettings
    if (bonusPerLead !== undefined) {
      const oldSettings = employee.kpiSettings || {};
      const oldBonus = oldSettings.bonusPerLead;
      const newBonus = Number(bonusPerLead) || 0;

      // Track history when bonusPerLead changes
      const history: any[] = oldSettings.history || [];
      if (oldBonus !== undefined && oldBonus !== newBonus) {
        history.push({
          bonusPerLead: oldBonus,
          changedAt: new Date().toISOString(),
        });
      }

      employee.kpiSettings = {
        ...oldSettings,
        bonusPerLead: newBonus,
        history,
      };
    }
    await this.userRepository.save(employee);

    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'UPDATE_EMPLOYEE',
      entityType: 'user',
      entityId: id,
      // Never store the plain-text password in the audit log
      details: { ...dto, ...(password ? { password: '[changed]' } : {}) },
    });

    return employee;
  }

  /** Stored line as "N", tolerating legacy values that no longer validate. */
  private safeSipLine(value: unknown): string | null {
    try {
      return normalizeSipExtension(value);
    } catch {
      return null;
    }
  }

  async deleteEmployee(id: string, ceoId: string) {
    const employee = await this.userRepository.findOne({ where: { id } });
    if (!employee) throw new NotFoundException('Xodim topilmadi');

    employee.isActive = false;
    employee.deletedAt = new Date();
    await this.userRepository.save(employee);

    // revoke tokens
    try {
      await this.userRepository.manager
        .createQueryBuilder()
        .update('refresh_tokens')
        .set({ isRevoked: true })
        .where('userId = :userId AND isRevoked = false', { userId: id })
        .execute();
    } catch {
      /* RefreshToken table might not exist */
    }

    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'DELETE_EMPLOYEE',
      entityType: 'user',
      entityId: id,
      details: { email: employee.email },
    });

    return { message: "Xodim o'chirildi" };
  }

  async setSalary(id: string, dto: SetSalaryDto, ceoId: string) {
    const employee = await this.userRepository.findOne({ where: { id } });
    if (!employee) throw new NotFoundException('Xodim topilmadi');

    const oldSalary = employee.salary;
    employee.salary = dto.salary;
    await this.userRepository.save(employee);

    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'SET_SALARY',
      entityType: 'user',
      entityId: id,
      details: { oldSalary, newSalary: dto.salary },
    });

    return employee;
  }

  async getExpenses(filters: FinanceFilterDto) {
    const query = this.expenseRepository.createQueryBuilder('expense');

    if (filters.startDate && filters.endDate) {
      query.where('expense.expenseDate BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    }

    if (filters.category) {
      query.andWhere('expense.category = :category', {
        category: filters.category,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 10;

    const total = await query.getCount();
    const sum = await query
      .clone()
      .select('SUM(expense.amount)', 'total')
      .getRawOne();

    const expenses = await query
      .leftJoinAndSelect('expense.relatedUser', 'relatedUser')
      .leftJoinAndSelect('expense.createdBy', 'createdBy')
      .orderBy('expense.expenseDate', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: expenses,
      meta: {
        total,
        page,
        limit,
        totalAmount: sum?.total || 0,
      },
    };
  }

  async createExpense(dto: CreateExpenseDto, ceoId: string) {
    const { employeeId, ...rest } = dto;
    const expense = await this.expenseRepository.save({
      ...rest,
      relatedUserId: employeeId || undefined,
      createdById: ceoId,
      expenseDate: dto.expenseDate ? new Date(dto.expenseDate) : new Date(),
    });

    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'CREATE_EXPENSE',
      entityType: 'expense',
      entityId: expense.id,
      details: dto,
    });

    return expense;
  }

  async getIncomes(filters: FinanceFilterDto) {
    const query = this.incomeRepository.createQueryBuilder('income');

    if (filters.startDate && filters.endDate) {
      query.where('income.incomeDate BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    }

    if (filters.category) {
      query.andWhere('income.category = :category', {
        category: filters.category,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 10;

    const total = await query.getCount();
    const sum = await query
      .clone()
      .select('SUM(income.amount)', 'total')
      .getRawOne();

    const incomes = await query
      .leftJoinAndSelect('income.lead', 'lead')
      .orderBy('income.incomeDate', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: incomes,
      meta: {
        total,
        page,
        limit,
        totalAmount: sum?.total || 0,
      },
    };
  }

  async createIncome(dto: CreateIncomeDto, ceoId: string) {
    const income = await this.incomeRepository.save({
      ...dto,
      createdById: ceoId,
      incomeDate: dto.incomeDate ? new Date(dto.incomeDate) : new Date(),
    });

    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'CREATE_INCOME',
      entityType: 'income',
      entityId: income.id,
      details: dto,
    });

    return income;
  }

  async updateExpense(id: string, dto: Partial<CreateExpenseDto>, ceoId: string) {
    const expense = await this.expenseRepository.findOne({ where: { id } });
    if (!expense) throw new Error('Xarajat topilmadi');
    const updateData: any = { ...dto };
    if (dto.expenseDate) updateData.expenseDate = new Date(dto.expenseDate);
    if ((dto as any).employeeId) {
      updateData.relatedUserId = (dto as any).employeeId;
      delete updateData.employeeId;
    }
    await this.expenseRepository.update(id, updateData);
    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'UPDATE_EXPENSE',
      entityType: 'expense',
      entityId: id,
      details: dto,
    });
    return this.expenseRepository.findOne({ where: { id } });
  }

  async deleteExpense(id: string, ceoId: string) {
    const expense = await this.expenseRepository.findOne({ where: { id } });
    if (!expense) throw new Error('Xarajat topilmadi');
    await this.expenseRepository.delete(id);
    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'DELETE_EXPENSE',
      entityType: 'expense',
      entityId: id,
      details: { title: expense.title, amount: expense.amount },
    });
    return { success: true };
  }

  async updateIncome(id: string, dto: Partial<CreateIncomeDto>, ceoId: string) {
    const income = await this.incomeRepository.findOne({ where: { id } });
    if (!income) throw new Error('Daromad topilmadi');
    const updateData: any = { ...dto };
    if (dto.incomeDate) updateData.incomeDate = new Date(dto.incomeDate);
    await this.incomeRepository.update(id, updateData);
    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'UPDATE_INCOME',
      entityType: 'income',
      entityId: id,
      details: dto,
    });
    return this.incomeRepository.findOne({ where: { id } });
  }

  async deleteIncome(id: string, ceoId: string) {
    const income = await this.incomeRepository.findOne({ where: { id } });
    if (!income) throw new Error('Daromad topilmadi');
    await this.incomeRepository.delete(id);
    await this.activityLogRepository.save({
      userId: ceoId,
      action: 'DELETE_INCOME',
      entityType: 'income',
      entityId: id,
      details: { title: income.title, amount: income.amount },
    });
    return { success: true };
  }

  async getFinanceReport(filters: DateRangeFilterDto) {
    const startDate =
      filters.startDate ||
      new Date(new Date().getFullYear(), 0, 1).toISOString();
    const endDate = filters.endDate || new Date().toISOString();

    const monthlyStats = await this.incomeRepository
      .createQueryBuilder('income')
      .select("TO_CHAR(income.incomeDate, 'YYYY-MM')", 'month')
      .addSelect('SUM(income.amount)', 'income')
      .where('income.incomeDate BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .groupBy("TO_CHAR(income.incomeDate, 'YYYY-MM')")
      .orderBy('month', 'ASC')
      .getRawMany();

    const monthlyExpenses = await this.expenseRepository
      .createQueryBuilder('expense')
      .select("TO_CHAR(expense.expenseDate, 'YYYY-MM')", 'month')
      .addSelect('SUM(expense.amount)', 'expense')
      .where('expense.expenseDate BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .groupBy("TO_CHAR(expense.expenseDate, 'YYYY-MM')")
      .orderBy('month', 'ASC')
      .getRawMany();

    const incomeByCategory = await this.incomeRepository
      .createQueryBuilder('income')
      .select('income.category', 'category')
      .addSelect('SUM(income.amount)', 'total')
      .where('income.incomeDate BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .groupBy('income.category')
      .getRawMany();

    const expenseByCategory = await this.expenseRepository
      .createQueryBuilder('expense')
      .select('expense.category', 'category')
      .addSelect('SUM(expense.amount)', 'total')
      .where('expense.expenseDate BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .groupBy('expense.category')
      .getRawMany();

    return {
      period: { startDate, endDate },
      monthly: { income: monthlyStats, expense: monthlyExpenses },
      byCategory: { income: incomeByCategory, expense: expenseByCategory },
    };
  }

  async getLeadAnalytics(filters: AnalyticsFilterDto) {
    const startDate =
      filters.startDate ||
      new Date(new Date().getFullYear(), 0, 1).toISOString();
    const endDate = filters.endDate || new Date().toISOString();

    const byStatus = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .groupBy('lead.status')
      .getRawMany();

    const dailyLeads = await this.leadRepository
      .createQueryBuilder('lead')
      .select("TO_CHAR(lead.createdAt, 'YYYY-MM-DD')", 'date')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .groupBy("TO_CHAR(lead.createdAt, 'YYYY-MM-DD')")
      .orderBy('date', 'ASC')
      .getRawMany();

    const byCountry = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.targetCountry', 'country')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .groupBy('lead.targetCountry')
      .orderBy('count', 'DESC')
      .limit(10)
      .getRawMany();

    const totalLeads = await this.leadRepository.count({
      where: { createdAt: Between(new Date(startDate), new Date(endDate)) },
    });
    const operatorProcessed = await this.leadRepository.count({
      where: {
        createdAt: Between(new Date(startDate), new Date(endDate)),
        status: In([
          LeadStatus.SUCCESS_BY_OPERATOR,
          LeadStatus.ASSIGNED_TO_ADMIN,
          LeadStatus.IN_PROGRESS,
          LeadStatus.WAITING_DOCUMENTS,
          LeadStatus.SUCCESSFULLY,
        ]),
      },
    });
    const successful = await this.leadRepository.count({
      where: {
        createdAt: Between(new Date(startDate), new Date(endDate)),
        status: LeadStatus.SUCCESSFULLY,
      },
    });

    return {
      period: { startDate, endDate },
      byStatus,
      dailyLeads,
      byCountry,
      funnel: {
        total: totalLeads,
        operatorProcessed,
        successful,
        conversionRate:
          totalLeads > 0 ? ((successful / totalLeads) * 100).toFixed(2) : 0,
      },
    };
  }

  async getEmployeePerformance(filters: AnalyticsFilterDto) {
    const startDate =
      filters.startDate ||
      new Date(
        new Date().getFullYear(),
        new Date().getMonth(),
        1,
      ).toISOString();
    const endDate = filters.endDate || new Date().toISOString();

    const operatorStats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.operatorId', 'employeeId')
      .addSelect('COUNT(*)', 'totalProcessed')
      .addSelect(
        `SUM(CASE WHEN lead.status IN ('success_by_operator', 'assigned_to_admin', 'in_progress', 'waiting_documents', 'successfully') THEN 1 ELSE 0 END)`,
        'successful',
      )
      .where('lead.assignedToOperatorAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .andWhere('lead.operatorId IS NOT NULL')
      .groupBy('lead.operatorId')
      .getRawMany();

    const adminStats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.adminId', 'employeeId')
      .addSelect('COUNT(*)', 'totalProcessed')
      .addSelect(
        `SUM(CASE WHEN lead.status IN ('in_progress', 'waiting_documents', 'successfully') THEN 1 ELSE 0 END)`,
        'successful',
      )
      .where('lead.assignedToAdminAt BETWEEN :startDate AND :endDate', {
        startDate,
        endDate,
      })
      .andWhere('lead.adminId IS NOT NULL')
      .groupBy('lead.adminId')
      .getRawMany();

    const enrichWithUsers = async (stats: Record<string, unknown>[]) => {
      const userIds = stats.map((s) => s.employeeId).filter(Boolean);
      if (userIds.length === 0) return stats;

      const users = await this.userRepository.findBy({ id: In(userIds) });
      return stats.map((s) => ({
        ...s,
        employee: users.find((u) => u.id === s.employeeId),
      }));
    };

    return {
      period: { startDate, endDate },
      operators: await enrichWithUsers(operatorStats),
      admins: await enrichWithUsers(adminStats),
    };
  }

  async broadcastNotification(dto: BroadcastNotificationDto, ceoId: string) {
    const userQuery = this.userRepository
      .createQueryBuilder('user')
      .where('user.isActive = true');

    if (dto.roles && dto.roles.length > 0) {
      userQuery.andWhere('user.role IN (:...roles)', { roles: dto.roles });
    }

    const users = await userQuery.getMany();

    const notifications = users.map((user) => ({
      userId: user.id,
      title: dto.title,
      message: dto.message,
      type: 'broadcast',
      createdById: ceoId,
    }));

    await this.notificationRepository.save(notifications);

    return { message: `${users.length} ta xodimga xabar yuborildi` };
  }

  async getAllLeads(filters: CeoLeadFilterDto) {
    const query = this.leadRepository
      .createQueryBuilder('lead')
      .leftJoinAndSelect('lead.operator', 'operator')
      .leftJoinAndSelect('lead.admin', 'admin')
      .leftJoinAndSelect('lead.vacancy', 'vacancy')
      .leftJoinAndSelect('vacancy.country', 'country')
      .leftJoinAndSelect('lead.country', 'leadCountry')
      .select([
        'lead',
        'operator.id',
        'operator.firstName',
        'operator.lastName',
        'operator.avatar',
        'operator.role',
        'admin.id',
        'admin.firstName',
        'admin.lastName',
        'admin.avatar',
        'admin.role',
        'vacancy.id',
        'vacancy.title',
        'country.id',
        'country.name',
        'country.code',
        'leadCountry.id',
        'leadCountry.name',
        'leadCountry.code',
      ]);

    if (filters.status) {
      query.andWhere('lead.status = :status', { status: filters.status });
    }

    if (filters.search) {
      query.andWhere(
        '(lead.firstName ILIKE :search OR lead.lastName ILIKE :search OR lead.phone ILIKE :search OR lead.email ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    if (filters.operatorId) {
      query.andWhere('lead.operatorId = :operatorId', {
        operatorId: filters.operatorId,
      });
    }

    if (filters.adminId) {
      query.andWhere('lead.adminId = :adminId', {
        adminId: filters.adminId,
      });
    }

    if (filters.countryId) {
      query.andWhere(
        '(country.id = :countryId OR leadCountry.id = :countryId)',
        { countryId: filters.countryId },
      );
    }

    if (filters.startDate) {
      query.andWhere('lead.createdAt >= :startDate', {
        startDate: filters.startDate,
      });
    }

    if (filters.endDate) {
      query.andWhere('lead.createdAt <= :endDate', {
        endDate: filters.endDate,
      });
    }

    // export: max 10k
    if (filters.export === 'true') {
      const [leads, total] = await query
        .orderBy('lead.createdAt', 'DESC')
        .take(10000)
        .getManyAndCount();

      return {
        data: leads,
        total,
        page: 1,
        totalPages: 1,
      };
    }

    const page = Number(filters.page) || 1;
    const limit = Number(filters.limit) || 20;

    const [leads, total] = await query
      .orderBy('lead.createdAt', 'DESC')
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

  async getLeadDetails(id: string) {
    const lead = await this.leadRepository.findOne({
      where: { id },
      relations: [
        'operator',
        'admin',
        'country',
        'job',
        'notes',
        'notes.user',
        'vacancy',
        'vacancy.country',
        'vacancyLink',
        'vacancyLink.vacancy',
        'vacancyLink.vacancy.country',
        'vacancyLink.vacancy.job',
        'vacancyLink.createdBy',
        'documents',
      ],
    });

    if (!lead) {
      throw new NotFoundException('Lead topilmadi');
    }

    const history = await this.historyRepository.find({
      where: { leadId: id },
      relations: ['changedBy'],
      order: { createdAt: 'DESC' },
      take: 20,
    });

    return { ...lead, history };
  }

  async getKpiOverview(filters: DateRangeFilterDto) {
    const operators = await this.getOperatorKpi(filters);
    const rops = await this.getRopKpi(filters);

    return {
      operators: operators.data,
      rops: rops.data,
      summary: {
        totalOperators: operators.data.length,
        totalRops: rops.data.length,
        avgConversionRate:
          operators.data.length > 0
            ? operators.data.reduce(
                (sum: number, op: { conversionRate: number }) =>
                  sum + op.conversionRate,
                0,
              ) / operators.data.length
            : 0,
      },
    };
  }

  /** CEO – get all ROPs with their kpiSettings */
  async getRopKpiSettings() {
    const rops = await this.userRepository.find({
      where: { role: Role.ROP, isActive: true },
      select: ['id', 'firstName', 'lastName', 'kpiSettings'],
    });
    return {
      data: rops.map((r) => ({
        id: r.id,
        fullName: `${r.firstName} ${r.lastName}`,
        kpiSettings: r.kpiSettings || {},
      })),
    };
  }

  /** CEO – update a ROP's kpiSettings (same structure as ROP saves) */
  async updateRopKpiSettings(ropId: string, data: any) {
    const rop = await this.userRepository.findOne({
      where: { id: ropId, role: Role.ROP },
    });
    if (!rop) throw new NotFoundException('ROP topilmadi');

    rop.kpiSettings = { ...rop.kpiSettings, ...data };
    await this.userRepository.save(rop);

    return {
      success: true,
      message: 'KPI sozlamalari saqlandi',
      data: rop.kpiSettings,
    };
  }

  async getOperatorKpi(filters: DateRangeFilterDto) {
    const operators = await this.userRepository.find({
      where: { role: Role.OPERATOR, isActive: true },
    });

    if (operators.length === 0) return { data: [] };

    const operatorIds = operators.map((op) => op.id);

    // Current month boundaries
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Success = operator muvaffaqiyatli deb belgilagan va undan keyingi barcha bosqichlar
    const successIn = `'${LeadStatus.SUCCESS_BY_OPERATOR}','${LeadStatus.ASSIGNED_TO_ADMIN}','${LeadStatus.IN_PROGRESS}','${LeadStatus.WAITING_DOCUMENTS}','${LeadStatus.SUCCESSFULLY}','${LeadStatus.CONTRACT_GIVEN}','${LeadStatus.DEPOSIT_PAID}','${LeadStatus.SUBMITTED_MIGRATION}','${LeadStatus.PERMIT_RECEIVED}','${LeadStatus.VISA_SUBMITTED}','${LeadStatus.VISA_READY}','${LeadStatus.DEPARTED}'`;

    // 1 query vs 3N
    const stats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.operatorId', 'operatorId')
      .addSelect('COUNT(*)', 'totalLeads')
      .addSelect(
        `SUM(CASE WHEN lead.status IN (${successIn}) THEN 1 ELSE 0 END)`,
        'successLeads',
      )
      .addSelect(
        `SUM(CASE WHEN lead.status = :blockedStatus THEN 1 ELSE 0 END)`,
        'blockedLeads',
      )
      .where('lead.operatorId IN (:...ids)', { ids: operatorIds })
      .setParameter('blockedStatus', LeadStatus.BLOCKED)
      .groupBy('lead.operatorId')
      .getRawMany();

    // This month stats for earned amount
    const monthStats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.operatorId', 'operatorId')
      .addSelect(
        `SUM(CASE WHEN lead.status IN (${successIn}) THEN 1 ELSE 0 END)`,
        'monthSuccess',
      )
      .where('lead.operatorId IN (:...ids)', { ids: operatorIds })
      .andWhere('lead.created_at >= :monthStart', { monthStart })
      .andWhere('lead.created_at <= :monthEnd', { monthEnd })
      .groupBy('lead.operatorId')
      .getRawMany();

    const statsMap = new Map(stats.map((s) => [s.operatorId, s]));
    const monthStatsMap = new Map(monthStats.map((s) => [s.operatorId, s]));

    // Load supervisors (ROPs) to get salary rules
    const supervisorIds = [
      ...new Set(operators.map((op) => op.supervisorId).filter(Boolean)),
    ];
    const supervisors =
      supervisorIds.length > 0
        ? await this.userRepository.find({
            where: { id: In(supervisorIds) },
            select: ['id', 'kpiSettings'],
          })
        : [];
    const supervisorMap = new Map(supervisors.map((s) => [s.id, s]));

    const kpiData = operators.map((operator) => {
      const s = statsMap.get(operator.id);
      const ms = monthStatsMap.get(operator.id);
      const totalLeads = s ? parseInt(s.totalLeads) : 0;
      const successLeads = s ? parseInt(s.successLeads) : 0;
      const blockedLeads = s ? parseInt(s.blockedLeads) : 0;

      const conversionRate =
        totalLeads > 0
          ? Number(((successLeads / totalLeads) * 100).toFixed(1))
          : 0;

      const kpiScore = Math.min(100, Math.round(conversionRate * 2));

      // Get salary rules from supervisor's kpiSettings
      const supervisor = operator.supervisorId
        ? supervisorMap.get(operator.supervisorId)
        : null;
      const ropKpiSettings = supervisor?.kpiSettings || {};
      const operatorSalaries = ropKpiSettings.operatorSalaries || {};
      const globalRules = ropKpiSettings.globalRules || [];
      const salaryRules: { months: number; amount: number }[] =
        operatorSalaries[operator.id] || globalRules;

      // Calculate which month the operator is in (based on createdAt)
      const startDate = new Date(operator.createdAt);
      const endDate = operator.lastLoginAt
        ? new Date(operator.lastLoginAt)
        : now;
      const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
      const workDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      const workMonths = Math.max(
        1,
        Math.ceil(
          (now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30),
        ),
      );

      // Find current month's salary rule
      const sortedRules = [...salaryRules].sort(
        (a, b) => a.months - b.months,
      );
      let currentRule = sortedRules[sortedRules.length - 1]; // default: last rule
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
      const bonusPerLead = operatorOwnBonus || currentRule?.amount || 0;

      const salary = operator.salary ? Number(operator.salary) : 0;
      const monthSuccess = ms ? parseInt(ms.monthSuccess) : 0;
      const earnedThisMonth = monthSuccess * bonusPerLead;

      return {
        id: operator.id,
        fullName: `${operator.firstName} ${operator.lastName}`,
        avatar: operator.avatar || null,
        salary,
        bonusPerLead,
        salaryRules: sortedRules,
        workMonths,
        totalLeads,
        successLeads,
        blockedLeads,
        conversionRate,
        kpiScore,
        monthSuccess,
        earnedThisMonth,
        workDays,
      };
    });

    kpiData.sort((a, b) => b.kpiScore - a.kpiScore);

    const rankedData = kpiData.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

    return { data: rankedData };
  }

  async getRopKpi(filters: DateRangeFilterDto) {
    const rops = await this.userRepository.find({
      where: { role: Role.ROP, isActive: true },
    });

    if (rops.length === 0) return { data: [] };

    const ropIds = rops.map((r) => r.id);

    // batch load operators
    const allOperators = await this.userRepository.find({
      where: { supervisorId: In(ropIds), role: Role.OPERATOR },
      select: ['id', 'supervisorId'],
    });

    const ropOperatorsMap = new Map<string, string[]>();
    const allOpIds: string[] = [];
    for (const op of allOperators) {
      if (!ropOperatorsMap.has(op.supervisorId)) {
        ropOperatorsMap.set(op.supervisorId, []);
      }
      ropOperatorsMap.get(op.supervisorId)!.push(op.id);
      allOpIds.push(op.id);
    }

    // 1 query vs 3N
    let statsMap = new Map<
      string,
      { totalLeads: number; successLeads: number }
    >();
    if (allOpIds.length > 0) {
      const stats = await this.leadRepository
        .createQueryBuilder('lead')
        .select('lead.operatorId', 'operatorId')
        .addSelect('COUNT(*)', 'totalLeads')
        .addSelect(
          `SUM(CASE WHEN lead.status = :successStatus THEN 1 ELSE 0 END)`,
          'successLeads',
        )
        .where('lead.operatorId IN (:...ids)', { ids: allOpIds })
        .setParameter('successStatus', LeadStatus.SUCCESS_BY_OPERATOR)
        .groupBy('lead.operatorId')
        .getRawMany();

      statsMap = new Map(
        stats.map((s) => [
          s.operatorId,
          {
            totalLeads: parseInt(s.totalLeads),
            successLeads: parseInt(s.successLeads),
          },
        ]),
      );
    }

    const kpiData = rops.map((rop) => {
      const operatorIds = ropOperatorsMap.get(rop.id) || [];
      let totalLeads = 0;
      let successLeads = 0;

      for (const opId of operatorIds) {
        const s = statsMap.get(opId);
        if (s) {
          totalLeads += s.totalLeads;
          successLeads += s.successLeads;
        }
      }

      const conversionRate =
        totalLeads > 0
          ? Number(((successLeads / totalLeads) * 100).toFixed(1))
          : 0;

      const kpiScore = Math.min(100, Math.round(conversionRate * 2));

      // Extract salary rules from ROP's own kpiSettings
      const ropSettings = rop.kpiSettings || {};
      const globalRules = ropSettings.globalRules || [];
      const salary = rop.salary ? Number(rop.salary) : 0;

      return {
        id: rop.id,
        fullName: `${rop.firstName} ${rop.lastName}`,
        avatar: rop.avatar || null,
        operatorsCount: operatorIds.length,
        totalLeads,
        successLeads,
        conversionRate,
        kpiScore,
        salary,
        globalRules,
      };
    });

    kpiData.sort((a, b) => b.kpiScore - a.kpiScore);

    const rankedData = kpiData.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

    return { data: rankedData };
  }

  async getAdminKpi(filters: DateRangeFilterDto) {
    const admins = await this.userRepository.find({
      where: { role: Role.ADMIN, isActive: true },
    });

    if (admins.length === 0) return { data: [] };

    const adminIds = admins.map((a) => a.id);
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    // Admin uchun muvaffaqiyatli statuslar
    const adminSuccessIn = `'${LeadStatus.CONTRACT_GIVEN}','${LeadStatus.DEPOSIT_PAID}','${LeadStatus.SUBMITTED_MIGRATION}','${LeadStatus.PERMIT_RECEIVED}','${LeadStatus.VISA_SUBMITTED}','${LeadStatus.VISA_READY}','${LeadStatus.DEPARTED}','${LeadStatus.SUCCESSFULLY}'`;

    const stats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.adminId', 'adminId')
      .addSelect('COUNT(*)', 'totalLeads')
      .addSelect(
        `SUM(CASE WHEN lead.status IN (${adminSuccessIn}) THEN 1 ELSE 0 END)`,
        'successLeads',
      )
      .addSelect(
        `SUM(CASE WHEN lead.status = :blockedStatus THEN 1 ELSE 0 END)`,
        'blockedLeads',
      )
      .where('lead.adminId IN (:...ids)', { ids: adminIds })
      .setParameter('blockedStatus', LeadStatus.BLOCKED)
      .groupBy('lead.adminId')
      .getRawMany();

    const monthStats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.adminId', 'adminId')
      .addSelect(
        `SUM(CASE WHEN lead.status IN (${adminSuccessIn}) THEN 1 ELSE 0 END)`,
        'monthSuccess',
      )
      .where('lead.adminId IN (:...ids)', { ids: adminIds })
      .andWhere('lead.created_at >= :monthStart', { monthStart })
      .andWhere('lead.created_at <= :monthEnd', { monthEnd })
      .groupBy('lead.adminId')
      .getRawMany();

    const statsMap = new Map(stats.map((s) => [s.adminId, s]));
    const monthStatsMap = new Map(monthStats.map((s) => [s.adminId, s]));

    const kpiData = admins.map((admin) => {
      const s = statsMap.get(admin.id);
      const ms = monthStatsMap.get(admin.id);
      const totalLeads = s ? parseInt(s.totalLeads) : 0;
      const successLeads = s ? parseInt(s.successLeads) : 0;
      const blockedLeads = s ? parseInt(s.blockedLeads) : 0;

      const conversionRate =
        totalLeads > 0
          ? Number(((successLeads / totalLeads) * 100).toFixed(1))
          : 0;

      const kpiScore = Math.min(100, Math.round(conversionRate * 2));

      const startDate = new Date(admin.createdAt);
      const endDate = admin.lastLoginAt ? new Date(admin.lastLoginAt) : now;
      const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
      const workDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      const workMonths = Math.max(
        1,
        Math.ceil(
          (now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30),
        ),
      );

      const salary = admin.salary ? Number(admin.salary) : 0;
      const adminBonus = admin.kpiSettings?.bonusPerLead
        ? Number(admin.kpiSettings.bonusPerLead)
        : 0;
      const monthSuccess = ms ? parseInt(ms.monthSuccess) : 0;

      return {
        id: admin.id,
        fullName: `${admin.firstName} ${admin.lastName}`,
        avatar: admin.avatar || null,
        salary,
        bonusPerLead: adminBonus,
        salaryRules: [] as { months: number; amount: number }[],
        workMonths,
        totalLeads,
        successLeads,
        blockedLeads,
        conversionRate,
        kpiScore,
        monthSuccess,
        earnedThisMonth: monthSuccess * adminBonus,
        workDays,
      };
    });

    kpiData.sort((a, b) => b.kpiScore - a.kpiScore);
    const rankedData = kpiData.map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

    return { data: rankedData };
  }

  async getReports(filters: CeoReportFilterDto) {
    const type = (filters.type as string) || 'overview';
    const startDate = filters.startDate as string | undefined;
    const endDate = filters.endDate as string | undefined;

    switch (type) {
      case 'leads':
        return this.getLeadsReport(startDate, endDate);
      case 'finance':
        return this.getFinanceReport({ startDate, endDate });
      case 'kpi':
        return this.getKpiOverview({ startDate, endDate });
      default:
        return this.getOverviewReport(startDate, endDate);
    }
  }

  private async getOverviewReport(startDate?: string, endDate?: string) {
    const today = new Date();
    const start = startDate
      ? new Date(startDate)
      : new Date(today.getFullYear(), today.getMonth(), 1);
    const end = endDate ? new Date(endDate) : today;

    const totalLeads = await this.leadRepository.count({
      where: { createdAt: Between(start, end) },
    });

    const successfulLeads = await this.leadRepository.count({
      where: {
        createdAt: Between(start, end),
        status: LeadStatus.SUCCESSFULLY,
      },
    });

    const totalIncome = await this.incomeRepository
      .createQueryBuilder('income')
      .select('SUM(income.amount)', 'total')
      .where('income.incomeDate BETWEEN :start AND :end', { start, end })
      .getRawOne();

    const totalExpense = await this.expenseRepository
      .createQueryBuilder('expense')
      .select('SUM(expense.amount)', 'total')
      .where('expense.expenseDate BETWEEN :start AND :end', { start, end })
      .getRawOne();

    return {
      period: { start, end },
      leads: {
        total: totalLeads,
        successful: successfulLeads,
        conversionRate:
          totalLeads > 0
            ? ((successfulLeads / totalLeads) * 100).toFixed(1)
            : 0,
      },
      finance: {
        income: parseFloat(totalIncome?.total) || 0,
        expense: parseFloat(totalExpense?.total) || 0,
        profit:
          (parseFloat(totalIncome?.total) || 0) -
          (parseFloat(totalExpense?.total) || 0),
      },
    };
  }

  private async getLeadsReport(startDate?: string, endDate?: string) {
    const today = new Date();
    const start = startDate
      ? new Date(startDate)
      : new Date(today.getFullYear(), today.getMonth(), 1);
    const end = endDate ? new Date(endDate) : today;

    const leadsByStatus = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt BETWEEN :start AND :end', { start, end })
      .groupBy('lead.status')
      .getRawMany();

    const leadsByCountry = await this.leadRepository
      .createQueryBuilder('lead')
      .leftJoin('lead.country', 'country')
      .select('country.name', 'country')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt BETWEEN :start AND :end', { start, end })
      .groupBy('country.name')
      .getRawMany();

    return {
      period: { start, end },
      byStatus: leadsByStatus,
      byCountry: leadsByCountry,
    };
  }

  async getReportsEnhanced(filters: DateRangeFilterDto) {
    const today = new Date();
    const start = filters.startDate
      ? new Date(filters.startDate)
      : new Date(today.getFullYear(), today.getMonth(), 1);
    const end = filters.endDate ? new Date(filters.endDate) : today;

    // --- Previous period for comparison ---
    const diffMs = end.getTime() - start.getTime();
    const prevEnd = new Date(start.getTime() - 1);
    const prevStart = new Date(prevEnd.getTime() - diffMs);

    // --- Leads summary ---
    const [totalLeads, prevTotalLeads] = await Promise.all([
      this.leadRepository.count({ where: { createdAt: Between(start, end) } }),
      this.leadRepository.count({
        where: { createdAt: Between(prevStart, prevEnd) },
      }),
    ]);

    const [successLeads, prevSuccessLeads] = await Promise.all([
      this.leadRepository.count({
        where: {
          createdAt: Between(start, end),
          status: LeadStatus.SUCCESSFULLY,
        },
      }),
      this.leadRepository.count({
        where: {
          createdAt: Between(prevStart, prevEnd),
          status: LeadStatus.SUCCESSFULLY,
        },
      }),
    ]);

    const inProgressLeads = await this.leadRepository.count({
      where: {
        createdAt: Between(start, end),
        status: In([
          LeadStatus.IN_PROGRESS,
          LeadStatus.WAITING_DOCUMENTS,
          LeadStatus.ASSIGNED_TO_ADMIN,
        ]),
      },
    });

    const rejectedLeads = await this.leadRepository.count({
      where: {
        createdAt: Between(start, end),
        status: In([LeadStatus.BLOCKED, LeadStatus.REJECT_BY_ADMIN]),
      },
    });

    // --- Daily leads trend ---
    const dailyLeads = await this.leadRepository
      .createQueryBuilder('lead')
      .select("TO_CHAR(lead.createdAt, 'YYYY-MM-DD')", 'date')
      .addSelect('COUNT(*)', 'total')
      .addSelect(
        `SUM(CASE WHEN lead.status = '${LeadStatus.SUCCESSFULLY}' THEN 1 ELSE 0 END)`,
        'success',
      )
      .where('lead.createdAt BETWEEN :start AND :end', { start, end })
      .groupBy("TO_CHAR(lead.createdAt, 'YYYY-MM-DD')")
      .orderBy('date', 'ASC')
      .getRawMany();

    // --- By status ---
    const byStatus = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt BETWEEN :start AND :end', { start, end })
      .groupBy('lead.status')
      .orderBy('count', 'DESC')
      .getRawMany();

    // --- By country ---
    const byCountry = await this.leadRepository
      .createQueryBuilder('lead')
      .leftJoin('lead.country', 'country')
      .select('country.name', 'country')
      .addSelect('country.code', 'code')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt BETWEEN :start AND :end', { start, end })
      .groupBy('country.name')
      .addGroupBy('country.code')
      .orderBy('count', 'DESC')
      .getRawMany();

    // --- By lead source ---
    const bySource = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.source', 'source')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt BETWEEN :start AND :end', { start, end })
      .andWhere('lead.source IS NOT NULL')
      .groupBy('lead.source')
      .orderBy('count', 'DESC')
      .getRawMany();

    // --- Finance summary ---
    const [incomeTotal, expenseTotal, prevIncomeTotal, prevExpenseTotal] =
      await Promise.all([
        this.incomeRepository
          .createQueryBuilder('i')
          .select('SUM(i.amount)', 'total')
          .where('i.incomeDate BETWEEN :start AND :end', { start, end })
          .getRawOne(),
        this.expenseRepository
          .createQueryBuilder('e')
          .select('SUM(e.amount)', 'total')
          .where('e.expenseDate BETWEEN :start AND :end', { start, end })
          .getRawOne(),
        this.incomeRepository
          .createQueryBuilder('i')
          .select('SUM(i.amount)', 'total')
          .where('i.incomeDate BETWEEN :start AND :end', {
            start: prevStart,
            end: prevEnd,
          })
          .getRawOne(),
        this.expenseRepository
          .createQueryBuilder('e')
          .select('SUM(e.amount)', 'total')
          .where('e.expenseDate BETWEEN :start AND :end', {
            start: prevStart,
            end: prevEnd,
          })
          .getRawOne(),
      ]);

    const income = parseFloat(incomeTotal?.total) || 0;
    const expense = parseFloat(expenseTotal?.total) || 0;
    const prevIncome = parseFloat(prevIncomeTotal?.total) || 0;
    const prevExpense = parseFloat(prevExpenseTotal?.total) || 0;

    // --- Monthly finance trend ---
    const [monthlyIncome, monthlyExpense] = await Promise.all([
      this.incomeRepository
        .createQueryBuilder('i')
        .select("TO_CHAR(i.incomeDate, 'YYYY-MM')", 'month')
        .addSelect('SUM(i.amount)', 'total')
        .where('i.incomeDate BETWEEN :start AND :end', { start, end })
        .groupBy("TO_CHAR(i.incomeDate, 'YYYY-MM')")
        .orderBy('month', 'ASC')
        .getRawMany(),
      this.expenseRepository
        .createQueryBuilder('e')
        .select("TO_CHAR(e.expenseDate, 'YYYY-MM')", 'month')
        .addSelect('SUM(e.amount)', 'total')
        .where('e.expenseDate BETWEEN :start AND :end', { start, end })
        .groupBy("TO_CHAR(e.expenseDate, 'YYYY-MM')")
        .orderBy('month', 'ASC')
        .getRawMany(),
    ]);

    // Merge monthly
    const allMonths = new Set([
      ...monthlyIncome.map((m) => m.month),
      ...monthlyExpense.map((m) => m.month),
    ]);
    const incomeMap = new Map(
      monthlyIncome.map((m) => [m.month, parseFloat(m.total) || 0]),
    );
    const expenseMap = new Map(
      monthlyExpense.map((m) => [m.month, parseFloat(m.total) || 0]),
    );
    const monthlyTrend = [...allMonths].sort().map((month) => ({
      month,
      income: incomeMap.get(month) || 0,
      expense: expenseMap.get(month) || 0,
      profit: (incomeMap.get(month) || 0) - (expenseMap.get(month) || 0),
    }));

    // --- Finance by category ---
    const [incomeByCategory, expenseByCategory] = await Promise.all([
      this.incomeRepository
        .createQueryBuilder('i')
        .select('i.category', 'category')
        .addSelect('SUM(i.amount)', 'total')
        .where('i.incomeDate BETWEEN :start AND :end', { start, end })
        .groupBy('i.category')
        .orderBy('total', 'DESC')
        .getRawMany(),
      this.expenseRepository
        .createQueryBuilder('e')
        .select('e.category', 'category')
        .addSelect('SUM(e.amount)', 'total')
        .where('e.expenseDate BETWEEN :start AND :end', { start, end })
        .groupBy('e.category')
        .orderBy('total', 'DESC')
        .getRawMany(),
    ]);

    // --- Call stats ---
    const callStats = await this.callRecordRepository
      .createQueryBuilder('call')
      .select('COUNT(*)', 'totalCalls')
      .addSelect(
        `SUM(CASE WHEN call.status = 'answered' THEN 1 ELSE 0 END)`,
        'answeredCalls',
      )
      .addSelect('SUM(call.duration)', 'totalDuration')
      .where('call.createdAt BETWEEN :start AND :end', { start, end })
      .getRawOne();

    // --- Top operators by KPI ---
    const operatorsKpi = await this.getOperatorKpi({
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    });

    // --- Top ROPs ---
    const ropsKpi = await this.getRopKpi({
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    });

    // --- Active users count ---
    const activeStaff = await this.userRepository.count({
      where: { isActive: true, role: Not(Role.USER) },
    });

    // --- Funnel ---
    const operatorProcessed = await this.leadRepository.count({
      where: {
        createdAt: Between(start, end),
        status: In([
          LeadStatus.SUCCESS_BY_OPERATOR,
          LeadStatus.ASSIGNED_TO_ADMIN,
          LeadStatus.IN_PROGRESS,
          LeadStatus.WAITING_DOCUMENTS,
          LeadStatus.SUCCESSFULLY,
        ]),
      },
    });

    return {
      period: { start, end },
      leads: {
        total: totalLeads,
        successful: successLeads,
        inProgress: inProgressLeads,
        rejected: rejectedLeads,
        conversionRate:
          totalLeads > 0
            ? Number(((successLeads / totalLeads) * 100).toFixed(1))
            : 0,
        prevTotal: prevTotalLeads,
        prevSuccessful: prevSuccessLeads,
        change:
          prevTotalLeads > 0
            ? Number(
                (
                  ((totalLeads - prevTotalLeads) / prevTotalLeads) *
                  100
                ).toFixed(1),
              )
            : 0,
      },
      finance: {
        income,
        expense,
        profit: income - expense,
        prevIncome,
        prevExpense,
        prevProfit: prevIncome - prevExpense,
        incomeChange:
          prevIncome > 0
            ? Number((((income - prevIncome) / prevIncome) * 100).toFixed(1))
            : 0,
      },
      dailyLeads,
      byStatus,
      byCountry,
      bySource,
      funnel: {
        total: totalLeads,
        operatorProcessed,
        successful: successLeads,
        conversionRate:
          totalLeads > 0
            ? Number(((successLeads / totalLeads) * 100).toFixed(1))
            : 0,
      },
      monthlyTrend,
      financeByCategory: {
        income: incomeByCategory,
        expense: expenseByCategory,
      },
      callStats: {
        totalCalls: parseInt(callStats?.totalCalls) || 0,
        answeredCalls: parseInt(callStats?.answeredCalls) || 0,
        totalDuration: parseInt(callStats?.totalDuration) || 0,
        answerRate:
          parseInt(callStats?.totalCalls) > 0
            ? Number(
                (
                  (parseInt(callStats?.answeredCalls) /
                    parseInt(callStats?.totalCalls)) *
                  100
                ).toFixed(1),
              )
            : 0,
      },
      kpi: {
        operators: operatorsKpi.data?.slice(0, 10) || [],
        rops: ropsKpi.data?.slice(0, 10) || [],
      },
      activeStaff,
    };
  }

  async exportReport(type: string, filters: CeoReportFilterDto) {
    return {
      message: 'Export funksiyasi ishlab chiqilmoqda',
      type,
      filters,
    };
  }

  async getActivityLogs(filters: DateRangeFilterDto) {
    const query = this.activityLogRepository.createQueryBuilder('log');

    if (filters.startDate && filters.endDate) {
      query.where('log.createdAt BETWEEN :startDate AND :endDate', {
        startDate: filters.startDate,
        endDate: filters.endDate,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 10;

    const total = await query.getCount();
    const logs = await query
      .leftJoinAndSelect('log.user', 'user')
      .orderBy('log.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();

    return {
      data: logs,
      meta: { total, page, limit },
    };
  }

  async getOrganizationTree() {
    const allUsers = await this.userRepository.find({
      where: { role: Not(Role.USER), isActive: true },
      relations: ['supervisor'],
    });

    const buildTree = (
      supervisorId: string | null,
    ): Record<string, unknown>[] => {
      return allUsers
        .filter((u) =>
          supervisorId ? u.supervisorId === supervisorId : !u.supervisorId,
        )
        .map((user) => ({
          id: user.id,
          name: `${user.firstName} ${user.lastName}`,
          role: user.role,
          email: user.email,
          subordinates: buildTree(user.id),
        }));
    };

    return buildTree(null);
  }

  async getMyReminders(ceoId: string) {
    const reminders = await this.reminderRepository.find({
      where: { userId: ceoId },
      order: { reminderDate: 'ASC' },
    });

    // batch load employees
    const employeeIds = [
      ...new Set(reminders.map((r) => r.employeeId).filter(Boolean)),
    ];
    const employees =
      employeeIds.length > 0
        ? await this.userRepository.find({
            where: { id: In(employeeIds) },
            select: ['id', 'firstName', 'lastName', 'role', 'avatar'],
          })
        : [];
    const empMap = new Map(employees.map((e) => [e.id, e]));

    const enriched = reminders.map((r) => {
      const emp = r.employeeId ? empMap.get(r.employeeId) : null;
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        reminderDate: r.reminderDate,
        isCompleted: r.isCompleted,
        completedAt: r.completedAt,
        employeeId: r.employeeId,
        employee: emp
          ? {
              id: emp.id,
              firstName: emp.firstName,
              lastName: emp.lastName,
              role: emp.role,
              avatar: emp.avatar,
            }
          : null,
        createdAt: r.createdAt,
      };
    });

    return enriched;
  }

  async createReminder(dto: CreateCeoReminderDto, ceoId: string) {
    if (dto.employeeId) {
      const employee = await this.userRepository.findOne({
        where: { id: dto.employeeId },
      });
      if (!employee) throw new NotFoundException('Xodim topilmadi');
    }

    const newReminder = new Reminder();
    newReminder.userId = ceoId;
    newReminder.title = dto.title;
    newReminder.description = dto.description || (null as any);
    newReminder.reminderDate = new Date(dto.reminderDate);
    newReminder.leadId = null as any;
    newReminder.employeeId = dto.employeeId || (null as any);
    newReminder.isCompleted = false;

    const reminder = await this.reminderRepository.save(newReminder);

    return reminder;
  }

  async completeReminder(reminderId: string, ceoId: string) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: ceoId },
    });
    if (!reminder) throw new NotFoundException('Eslatma topilmadi');

    reminder.isCompleted = true;
    reminder.completedAt = new Date();
    return this.reminderRepository.save(reminder);
  }

  async deleteReminder(reminderId: string, ceoId: string) {
    const reminder = await this.reminderRepository.findOne({
      where: { id: reminderId, userId: ceoId },
    });
    if (!reminder) throw new NotFoundException('Eslatma topilmadi');

    await this.reminderRepository.remove(reminder);
    return { success: true };
  }

  // ─── CEO Operators ───

  async getOperators(filters: EmployeeFilterDto) {
    const query = this.userRepository
      .createQueryBuilder('user')
      .where('user.role = :role', { role: Role.OPERATOR })
      .andWhere('user.isActive = true');

    if (filters.search) {
      query.andWhere(
        '(user.firstName ILIKE :search OR user.lastName ILIKE :search OR user.email ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    if (filters.supervisorId) {
      query.andWhere('user.supervisorId = :supervisorId', {
        supervisorId: filters.supervisorId,
      });
    }

    query.leftJoinAndSelect('user.supervisor', 'supervisor');
    query.orderBy('user.createdAt', 'DESC');

    const page = filters.page || 1;
    const limit = filters.limit || 100;
    query.skip((page - 1) * limit).take(limit);

    const [operators, total] = await query.getManyAndCount();

    // Get lead stats for each operator
    const operatorIds = operators.map((o) => o.id);
    let leadStats: any[] = [];
    if (operatorIds.length > 0) {
      leadStats = await this.leadRepository
        .createQueryBuilder('lead')
        .select('lead.operatorId', 'operatorId')
        .addSelect('COUNT(*)', 'total')
        .addSelect(
          `SUM(CASE WHEN lead.status = '${LeadStatus.SUCCESSFULLY}' THEN 1 ELSE 0 END)`,
          'success',
        )
        .where('lead.operatorId IN (:...ids)', { ids: operatorIds })
        .groupBy('lead.operatorId')
        .getRawMany();
    }

    const statsMap = new Map(leadStats.map((s) => [s.operatorId, s]));

    return {
      data: operators.map((op) => {
        const s = statsMap.get(op.id);
        const total = parseInt(s?.total || '0');
        const success = parseInt(s?.success || '0');
        return {
          id: op.id,
          fullName:
            `${op.firstName || ''} ${op.lastName || ''}`.trim() || op.email,
          firstName: op.firstName,
          lastName: op.lastName,
          email: op.email,
          phone: op.phone,
          isActive: op.isActive,
          sipExtension: (op as any).sipExtension,
          supervisor: op.supervisor
            ? {
                id: op.supervisor.id,
                fullName:
                  `${op.supervisor.firstName || ''} ${op.supervisor.lastName || ''}`.trim(),
              }
            : null,
          total,
          success,
          kpi: total > 0 ? Math.round((success / total) * 100) : 0,
          createdAt: op.createdAt,
        };
      }),
      total,
    };
  }

  async getOperatorDetail(operatorId: string) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR },
      relations: ['supervisor'],
    });
    if (!operator) throw new NotFoundException('Operator topilmadi');

    const totalLeads = await this.leadRepository.count({
      where: { operatorId },
    });
    const successLeads = await this.leadRepository.count({
      where: {
        operatorId,
        status: In([
          LeadStatus.SUCCESS_BY_OPERATOR,
          LeadStatus.ASSIGNED_TO_ADMIN,
          LeadStatus.IN_PROGRESS,
          LeadStatus.WAITING_DOCUMENTS,
          LeadStatus.SUCCESSFULLY,
        ]),
      },
    });
    const recentLeads = await this.leadRepository.find({
      where: { operatorId },
      order: { createdAt: 'DESC' },
      take: 10,
    });

    // Tasks assigned to this operator
    const tasks = await this.notificationRepository.find({
      where: { userId: operatorId, type: 'task' },
      order: { createdAt: 'DESC' },
      take: 20,
    });

    return {
      id: operator.id,
      fullName: `${operator.firstName || ''} ${operator.lastName || ''}`.trim(),
      email: operator.email,
      phone: operator.phone,
      isActive: operator.isActive,
      sipExtension: (operator as any).sipExtension,
      supervisor: operator.supervisor
        ? {
            id: operator.supervisor.id,
            fullName:
              `${operator.supervisor.firstName || ''} ${operator.supervisor.lastName || ''}`.trim(),
          }
        : null,
      stats: {
        totalLeads,
        successLeads,
        kpi: totalLeads > 0 ? Math.round((successLeads / totalLeads) * 100) : 0,
      },
      recentLeads: recentLeads.map((l) => ({
        id: l.id,
        fullName: `${l.firstName} ${l.lastName}`,
        phone: l.phone,
        status: l.status,
        createdAt: l.createdAt,
      })),
      tasks: tasks.map((t) => ({
        id: t.id,
        title: t.title,
        message: t.message,
        priority: t.category?.replace('task_priority_', '') || 'medium',
        status: t.metadata?.taskStatus || 'pending',
        isRead: t.isRead,
        createdAt: t.createdAt,
      })),
      createdAt: operator.createdAt,
    };
  }

  // ─── CEO Tasks ───

  async createTaskForEmployee(
    employeeId: string,
    dto: {
      title: string;
      description?: string;
      priority?: string;
      dueDate?: string;
    },
    ceoId: string,
  ) {
    const employee = await this.userRepository.findOne({
      where: { id: employeeId },
    });
    if (!employee) throw new NotFoundException('Xodim topilmadi');

    const taskData: any = {
      userId: employeeId,
      title: dto.title,
      message: dto.description || '',
      type: 'task',
      category: `task_priority_${dto.priority || 'medium'}`,
      isRead: false,
      createdById: ceoId,
      metadata: {
        taskStatus: 'pending',
        dueDate: dto.dueDate || null,
        assignedBy: 'ceo',
      },
    };

    if (dto.dueDate) {
      taskData.message = dto.description
        ? `${dto.description}\n[Deadline: ${dto.dueDate}]`
        : `[Deadline: ${dto.dueDate}]`;
    }

    const task = await this.notificationRepository.save(taskData);
    return {
      success: true,
      message: `"${employee.firstName} ${employee.lastName}" ga task tayinlandi`,
      data: task,
    };
  }

  async sendNotificationToEmployee(
    employeeId: string,
    dto: { title: string; message?: string; type?: string },
    ceoId: string,
  ) {
    const employee = await this.userRepository.findOne({
      where: { id: employeeId },
    });
    if (!employee) throw new NotFoundException('Xodim topilmadi');

    const notification = await this.notificationRepository.save({
      userId: employeeId,
      title: dto.title,
      message: dto.message || '',
      type: dto.type || 'notification',
      category: 'ceo_message',
      isRead: false,
      createdById: ceoId,
    });

    return {
      success: true,
      message: `"${employee.firstName} ${employee.lastName}" ga bildirishnoma yuborildi`,
      data: notification,
    };
  }

  async getCeoTasks(filters: DateRangeFilterDto) {
    const query = this.notificationRepository
      .createQueryBuilder('n')
      .where('n.type = :type', { type: 'task' })
      .andWhere("n.metadata->>'assignedBy' = :assignedBy", {
        assignedBy: 'ceo',
      });

    if (filters.startDate) {
      query.andWhere('n.createdAt >= :start', {
        start: new Date(filters.startDate),
      });
    }
    if (filters.endDate) {
      query.andWhere('n.createdAt <= :end', { end: new Date(filters.endDate) });
    }

    query.orderBy('n.createdAt', 'DESC');

    const page = filters.page || 1;
    const limit = filters.limit || 50;
    query.skip((page - 1) * limit).take(limit);

    const [tasks, total] = await query.getManyAndCount();

    // Enrich with user info
    const userIds = [...new Set(tasks.map((t) => t.userId))];
    let users: User[] = [];
    if (userIds.length > 0) {
      users = await this.userRepository.findBy({ id: In(userIds) });
    }
    const userMap = new Map(users.map((u) => [u.id, u]));

    return {
      data: tasks.map((t) => {
        const u = userMap.get(t.userId);
        return {
          id: t.id,
          title: t.title,
          message: t.message,
          priority: t.category?.replace('task_priority_', '') || 'medium',
          status: t.metadata?.taskStatus || 'pending',
          dueDate: t.metadata?.dueDate || null,
          isRead: t.isRead,
          employee: u
            ? {
                id: u.id,
                fullName: `${u.firstName || ''} ${u.lastName || ''}`.trim(),
                role: u.role,
                avatar: u.avatar,
              }
            : null,
          createdAt: t.createdAt,
        };
      }),
      total,
    };
  }

  async getTaskDetail(taskId: string) {
    const task = await this.notificationRepository.findOne({
      where: { id: taskId, type: 'task' },
    });
    if (!task) throw new NotFoundException('Task topilmadi');

    const user = await this.userRepository.findOne({
      where: { id: task.userId },
    });

    return {
      id: task.id,
      title: task.title,
      message: task.message,
      priority: task.category?.replace('task_priority_', '') || 'medium',
      status: task.metadata?.taskStatus || 'pending',
      dueDate: task.metadata?.dueDate || null,
      isRead: task.isRead,
      employee: user
        ? {
            id: user.id,
            fullName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
            role: user.role,
            avatar: user.avatar,
          }
        : null,
      createdAt: task.createdAt,
    };
  }

  async updateTaskStatus(taskId: string, status: string) {
    const task = await this.notificationRepository.findOne({
      where: { id: taskId, type: 'task' },
    });
    if (!task) throw new NotFoundException('Task topilmadi');

    task.metadata = { ...(task.metadata || {}), taskStatus: status };
    if (status === 'task_done') {
      task.isRead = true;
      task.readAt = new Date();
    }
    await this.notificationRepository.save(task);
    return { success: true, message: 'Task holati yangilandi' };
  }

  // ─── CEO Notifications ───

  async getCeoNotifications(filters: DateRangeFilterDto, ceoId: string) {
    const query = this.notificationRepository
      .createQueryBuilder('n')
      .where('n.userId = :ceoId', { ceoId })
      .andWhere('n.type != :taskType', { taskType: 'task' });

    if (filters.startDate) {
      query.andWhere('n.createdAt >= :start', {
        start: new Date(filters.startDate),
      });
    }
    if (filters.endDate) {
      query.andWhere('n.createdAt <= :end', { end: new Date(filters.endDate) });
    }

    query.orderBy('n.createdAt', 'DESC');

    const page = filters.page || 1;
    const limit = filters.limit || 50;
    query.skip((page - 1) * limit).take(limit);

    const [notifications, total] = await query.getManyAndCount();

    const unreadCount = await this.notificationRepository.count({
      where: { userId: ceoId, isRead: false },
    });

    return {
      data: notifications.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        type: n.type,
        category: n.category,
        isRead: n.isRead,
        readAt: n.readAt,
        createdAt: n.createdAt,
      })),
      total,
      unreadCount,
    };
  }

  async markNotificationRead(notificationId: string) {
    const notification = await this.notificationRepository.findOne({
      where: { id: notificationId },
    });
    if (!notification) throw new NotFoundException('Bildirishnoma topilmadi');

    notification.isRead = true;
    notification.readAt = new Date();
    await this.notificationRepository.save(notification);
    return { success: true };
  }

  async markAllNotificationsRead(ceoId: string) {
    await this.notificationRepository
      .createQueryBuilder()
      .update()
      .set({ isRead: true, readAt: new Date() })
      .where('userId = :ceoId', { ceoId })
      .andWhere('isRead = false')
      .execute();
    return { success: true };
  }

  // ─── Countries ───

  async getCountries() {
    return this.countryRepository.find({
      where: { isActive: true },
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  // ─── Enhanced Operator Detail ───

  async getOperatorDetailFull(
    operatorId: string,
    filters?: {
      leadsPage?: number;
      leadsLimit?: number;
      callsPage?: number;
      callsLimit?: number;
      leadsStatus?: string;
      leadsCountry?: string;
    },
  ) {
    const operator = await this.userRepository.findOne({
      where: { id: operatorId, role: Role.OPERATOR },
      relations: ['supervisor'],
    });
    if (!operator) throw new NotFoundException('Operator topilmadi');

    const isOnline =
      this.notificationGateway?.isUserOnline?.(operatorId) || false;

    const totalLeads = await this.leadRepository.count({
      where: { operatorId },
    });
    const successLeads = await this.leadRepository.count({
      where: {
        operatorId,
        status: In([
          LeadStatus.SUCCESS_BY_OPERATOR,
          LeadStatus.ASSIGNED_TO_ADMIN,
          LeadStatus.IN_PROGRESS,
          LeadStatus.WAITING_DOCUMENTS,
          LeadStatus.SUCCESSFULLY,
        ]),
      },
    });
    const blockedLeads = await this.leadRepository.count({
      where: { operatorId, status: LeadStatus.BLOCKED },
    });
    const inProgressLeads = await this.leadRepository.count({
      where: { operatorId, status: LeadStatus.IN_PROGRESS },
    });
    const noAnswerLeads = await this.leadRepository.count({
      where: { operatorId, status: LeadStatus.NO_ANSWER },
    });

    // All leads (paginated with filters)
    const leadsPage = filters?.leadsPage || 1;
    const leadsLimit = filters?.leadsLimit || 50;
    const leadsWhere: any = { operatorId };
    if (filters?.leadsStatus) {
      leadsWhere.status = filters.leadsStatus;
    }
    const leadsQuery = this.leadRepository
      .createQueryBuilder('lead')
      .leftJoinAndSelect('lead.vacancy', 'vacancy')
      .leftJoinAndSelect('vacancy.country', 'vcountry')
      .leftJoinAndSelect('lead.country', 'leadCountry')
      .leftJoinAndSelect('lead.job', 'leadJob')
      .where('lead.operatorId = :operatorId', { operatorId })
      .orderBy('lead.createdAt', 'DESC')
      .skip((leadsPage - 1) * leadsLimit)
      .take(leadsLimit);
    if (filters?.leadsStatus) {
      leadsQuery.andWhere('lead.status = :leadsStatus', {
        leadsStatus: filters.leadsStatus,
      });
    }
    if (filters?.leadsCountry) {
      leadsQuery.andWhere(
        '(vcountry.name ILIKE :leadsCountry OR leadCountry.name ILIKE :leadsCountry OR lead.targetCountry ILIKE :leadsCountry)',
        { leadsCountry: `%${filters.leadsCountry}%` },
      );
    }
    const [allLeads, allLeadsTotal] = await leadsQuery.getManyAndCount();

    // Call history with audio (paginated)
    const callsPage = filters?.callsPage || 1;
    const callsLimit = filters?.callsLimit || 50;
    const [calls, callsTotal] = await this.callRecordRepository.findAndCount({
      where: { operatorId },
      order: { createdAt: 'DESC' },
      skip: (callsPage - 1) * callsLimit,
      take: callsLimit,
    });

    // Call stats
    const callStats = await this.callRecordRepository
      .createQueryBuilder('call')
      .select('COUNT(*)', 'total')
      .addSelect(
        `SUM(CASE WHEN call.status = 'answered' THEN 1 ELSE 0 END)`,
        'answered',
      )
      .addSelect(
        `SUM(CASE WHEN call.status = 'missed' THEN 1 ELSE 0 END)`,
        'missed',
      )
      .addSelect('COALESCE(SUM(call.duration), 0)', 'totalDuration')
      .where('call.operatorId = :operatorId', { operatorId })
      .getRawOne();

    // Today's call stats
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayCallStats = await this.callRecordRepository
      .createQueryBuilder('call')
      .select('COUNT(*)', 'total')
      .addSelect(
        `SUM(CASE WHEN call.status = 'answered' THEN 1 ELSE 0 END)`,
        'answered',
      )
      .addSelect('COALESCE(SUM(call.duration), 0)', 'totalDuration')
      .where('call.operatorId = :operatorId', { operatorId })
      .andWhere('call.createdAt >= :todayStart', { todayStart })
      .getRawOne();

    // Tasks assigned to this operator
    const tasks = await this.notificationRepository.find({
      where: { userId: operatorId, type: 'task' },
      order: { createdAt: 'DESC' },
      take: 20,
    });

    // Hours worked today — approximate from call activity + login
    const hoursWorkedToday =
      Math.round((parseInt(todayCallStats?.totalDuration || '0') / 3600) * 10) /
      10;

    return {
      id: operator.id,
      fullName: `${operator.firstName || ''} ${operator.lastName || ''}`.trim(),
      firstName: operator.firstName,
      lastName: operator.lastName,
      email: operator.email,
      phone: operator.phone,
      avatar: operator.avatar,
      isActive: operator.isActive,
      isOnline,
      sipExtension: (operator as any).sipExtension,
      lastLoginAt: operator.lastLoginAt,
      createdAt: operator.createdAt,
      supervisor: operator.supervisor
        ? {
            id: operator.supervisor.id,
            fullName:
              `${operator.supervisor.firstName || ''} ${operator.supervisor.lastName || ''}`.trim(),
          }
        : null,
      // Flattened stats for frontend compatibility
      total: totalLeads,
      success: successLeads,
      blocked: blockedLeads,
      inProgress: inProgressLeads,
      noAnswer: noAnswerLeads,
      assigned: inProgressLeads + noAnswerLeads,
      reprocess: 0,
      kpi: totalLeads > 0 ? Math.round((successLeads / totalLeads) * 100) : 0,
      stats: {
        totalLeads,
        successLeads,
        blockedLeads,
        inProgressLeads,
        noAnswerLeads,
        kpi: totalLeads > 0 ? Math.round((successLeads / totalLeads) * 100) : 0,
      },
      callStats: {
        totalCalls: parseInt(callStats?.total || '0'),
        answeredCalls: parseInt(callStats?.answered || '0'),
        missedCalls: parseInt(callStats?.missed || '0'),
        totalDuration: parseInt(callStats?.totalDuration || '0'),
      },
      todayStats: {
        todayCalls: parseInt(todayCallStats?.total || '0'),
        todayAnswered: parseInt(todayCallStats?.answered || '0'),
        todayCallDuration: parseInt(todayCallStats?.totalDuration || '0'),
        hoursWorked: hoursWorkedToday,
      },
      leads: {
        data: allLeads.map((l) => {
          const countryObj = l.vacancy?.country || (l as any).country || null;
          const jobObj = (l as any).job || null;
          return {
            id: l.id,
            firstName: l.firstName || '',
            lastName: l.lastName || '',
            fullName: `${l.firstName || ''} ${l.lastName || ''}`.trim(),
            phone: l.phone,
            status: l.status,
            country: countryObj?.name || l.targetCountry || null,
            countryCode: countryObj?.code || null,
            countryFlagUrl: countryObj?.flagUrl || null,
            targetCountry: l.targetCountry || countryObj?.name || null,
            jobName: jobObj?.name || l.targetJob || null,
            vacancyTitle: l.vacancy?.title || null,
            createdAt: l.createdAt,
          };
        }),
        total: allLeadsTotal,
        page: leadsPage,
        totalPages: Math.ceil(allLeadsTotal / leadsLimit),
      },
      calls: {
        data: calls.map((c) => ({
          id: c.id,
          type: c.type,
          status: c.status,
          duration: c.duration,
          recordingPath: c.recordingPath,
          leadName: c.leadName,
          leadPhone: c.leadPhone,
          createdAt: c.createdAt,
          answeredAt: c.answeredAt,
          endedAt: c.endedAt,
        })),
        total: callsTotal,
        page: callsPage,
        totalPages: Math.ceil(callsTotal / callsLimit),
      },
      tasks: tasks.map((t) => ({
        id: t.id,
        title: t.title,
        message: t.message,
        priority: t.category?.replace('task_priority_', '') || 'medium',
        status: t.metadata?.taskStatus || 'pending',
        isRead: t.isRead,
        createdAt: t.createdAt,
      })),
    };
  }

  // ─── Enhanced Operators List (with online/lastLogin) ───

  async getOperatorsEnhanced(filters: EmployeeFilterDto) {
    const query = this.userRepository
      .createQueryBuilder('user')
      .where('user.role = :role', { role: Role.OPERATOR })
      .andWhere('user.isActive = true');

    if (filters.search) {
      query.andWhere(
        '(user.firstName ILIKE :search OR user.lastName ILIKE :search OR user.email ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    if (filters.supervisorId) {
      query.andWhere('user.supervisorId = :supervisorId', {
        supervisorId: filters.supervisorId,
      });
    }

    query.leftJoinAndSelect('user.supervisor', 'supervisor');
    query.orderBy('user.createdAt', 'DESC');

    const page = filters.page || 1;
    const limit = filters.limit || 100;
    query.skip((page - 1) * limit).take(limit);

    const [operators, total] = await query.getManyAndCount();

    // Get lead stats for each operator
    const operatorIds = operators.map((o) => o.id);
    let leadStats: any[] = [];
    if (operatorIds.length > 0) {
      leadStats = await this.leadRepository
        .createQueryBuilder('lead')
        .select('lead.operatorId', 'operatorId')
        .addSelect('COUNT(*)', 'total')
        .addSelect(
          `SUM(CASE WHEN lead.status = '${LeadStatus.SUCCESSFULLY}' THEN 1 ELSE 0 END)`,
          'success',
        )
        .where('lead.operatorId IN (:...ids)', { ids: operatorIds })
        .groupBy('lead.operatorId')
        .getRawMany();
    }

    // Get today's call stats for each operator
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    let todayCallStats: any[] = [];
    if (operatorIds.length > 0) {
      todayCallStats = await this.callRecordRepository
        .createQueryBuilder('call')
        .select('call.operatorId', 'operatorId')
        .addSelect('COUNT(*)', 'totalCalls')
        .addSelect('COALESCE(SUM(call.duration), 0)', 'totalDuration')
        .where('call.operatorId IN (:...ids)', { ids: operatorIds })
        .andWhere('call.createdAt >= :todayStart', { todayStart })
        .groupBy('call.operatorId')
        .getRawMany();
    }

    const statsMap = new Map(leadStats.map((s) => [s.operatorId, s]));
    const callsMap = new Map(todayCallStats.map((s) => [s.operatorId, s]));

    return {
      data: operators.map((op) => {
        const s = statsMap.get(op.id);
        const c = callsMap.get(op.id);
        const total = parseInt(s?.total || '0');
        const success = parseInt(s?.success || '0');
        const isOnline = this.notificationGateway.isUserOnline(op.id);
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
          lastLoginAt: op.lastLoginAt,
          sipExtension: (op as any).sipExtension,
          supervisor: op.supervisor
            ? {
                id: op.supervisor.id,
                fullName:
                  `${op.supervisor.firstName || ''} ${op.supervisor.lastName || ''}`.trim(),
              }
            : null,
          total,
          success,
          kpi: total > 0 ? Math.round((success / total) * 100) : 0,
          todayCalls: parseInt(c?.totalCalls || '0'),
          todayCallDuration: parseInt(c?.totalDuration || '0'),
          createdAt: op.createdAt,
        };
      }),
      total,
    };
  }

  // ─── All Employees Enhanced (with online status) ───

  async getAllEmployeesEnhanced(filters: EmployeeFilterDto) {
    const query = this.userRepository
      .createQueryBuilder('user')
      .where('user.role != :userRole', { userRole: Role.USER })
      .andWhere('user.role != :ceoRole', { ceoRole: Role.CEO });

    if (filters.role) {
      query.andWhere('user.role = :role', { role: filters.role });
    }

    if (filters.search) {
      query.andWhere(
        '(user.firstName ILIKE :search OR user.lastName ILIKE :search OR user.email ILIKE :search)',
        { search: `%${filters.search}%` },
      );
    }

    query.leftJoinAndSelect('user.supervisor', 'supervisor');
    query.orderBy('user.createdAt', 'DESC');

    const page = filters.page || 1;
    const limit = filters.limit || 100;
    query.skip((page - 1) * limit).take(limit);

    const [employees, total] = await query.getManyAndCount();

    // Get lead stats for employees
    const empIds = employees.map((e) => e.id);
    let leadStats: any[] = [];
    if (empIds.length > 0) {
      const operatorStats = await this.leadRepository
        .createQueryBuilder('lead')
        .select('lead.operatorId', 'employeeId')
        .addSelect('COUNT(*)', 'total')
        .addSelect(
          `SUM(CASE WHEN lead.status = '${LeadStatus.SUCCESSFULLY}' THEN 1 ELSE 0 END)`,
          'success',
        )
        .where('lead.operatorId IN (:...ids)', { ids: empIds })
        .groupBy('lead.operatorId')
        .getRawMany();

      const adminStats = await this.leadRepository
        .createQueryBuilder('lead')
        .select('lead.adminId', 'employeeId')
        .addSelect('COUNT(*)', 'total')
        .addSelect(
          `SUM(CASE WHEN lead.status = '${LeadStatus.SUCCESSFULLY}' THEN 1 ELSE 0 END)`,
          'success',
        )
        .where('lead.adminId IN (:...ids)', { ids: empIds })
        .groupBy('lead.adminId')
        .getRawMany();

      leadStats = [...operatorStats, ...adminStats];
    }

    const statsMap = new Map<string, { total: number; success: number }>();
    leadStats.forEach((s) => {
      const existing = statsMap.get(s.employeeId) || { total: 0, success: 0 };
      existing.total += parseInt(s.total || '0');
      existing.success += parseInt(s.success || '0');
      statsMap.set(s.employeeId, existing);
    });

    return {
      data: employees.map((emp) => {
        const s = statsMap.get(emp.id);
        const isOnline = this.notificationGateway.isUserOnline(emp.id);
        // Days in system
        const daysInSystem = Math.floor(
          (Date.now() - new Date(emp.createdAt).getTime()) /
            (1000 * 60 * 60 * 24),
        );
        return {
          id: emp.id,
          fullName:
            `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email,
          firstName: emp.firstName,
          lastName: emp.lastName,
          email: emp.email,
          phone: emp.phone,
          avatar: emp.avatar,
          role: emp.role,
          isActive: emp.isActive,
          isOnline,
          lastLoginAt: emp.lastLoginAt,
          salary: emp.salary,
          sipExtension: (emp as any).sipExtension,
          daysInSystem,
          supervisor: emp.supervisor
            ? {
                id: emp.supervisor.id,
                fullName:
                  `${emp.supervisor.firstName || ''} ${emp.supervisor.lastName || ''}`.trim(),
              }
            : null,
          totalLeads: s?.total || 0,
          successLeads: s?.success || 0,
          kpi: s && s.total > 0 ? Math.round((s.success / s.total) * 100) : 0,
          createdAt: emp.createdAt,
        };
      }),
      total,
    };
  }

  // ─── Employee Staff List (for filters) ───

  async getStaffList() {
    const staff = await this.userRepository.find({
      where: { role: Not(Role.USER), isActive: true },
      select: ['id', 'firstName', 'lastName', 'role', 'email'],
      order: { role: 'ASC', firstName: 'ASC' },
    });
    return staff.map((s) => ({
      id: s.id,
      fullName: `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.email,
      role: s.role,
    }));
  }

  // ─── Monthly Finance Breakdown ───

  async getMonthlyFinanceBreakdown(year: number) {
    const months: any[] = [];

    for (let month = 1; month <= 12; month++) {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);

      const incomeResult = await this.incomeRepository
        .createQueryBuilder('i')
        .select('COALESCE(SUM(i.amount), 0)', 'total')
        .where('i.incomeDate >= :start AND i.incomeDate <= :end', { start: startDate, end: endDate })
        .getRawOne();

      const expenseResult = await this.expenseRepository
        .createQueryBuilder('e')
        .select('COALESCE(SUM(e.amount), 0)', 'total')
        .where('e.expenseDate >= :start AND e.expenseDate <= :end', { start: startDate, end: endDate })
        .getRawOne();

      const income = parseFloat(incomeResult?.total || '0');
      const expense = parseFloat(expenseResult?.total || '0');

      months.push({
        month,
        income,
        expense,
        profit: income - expense,
      });
    }

    // Quarters
    const quarters = [1, 2, 3, 4].map((q) => {
      const qMonths = months.slice((q - 1) * 3, q * 3);
      return {
        quarter: q,
        income: qMonths.reduce((s, m) => s + m.income, 0),
        expense: qMonths.reduce((s, m) => s + m.expense, 0),
        profit: qMonths.reduce((s, m) => s + m.profit, 0),
      };
    });

    // Yearly total
    const yearlyIncome = months.reduce((s, m) => s + m.income, 0);
    const yearlyExpense = months.reduce((s, m) => s + m.expense, 0);

    return {
      year,
      months,
      quarters,
      yearly: {
        income: yearlyIncome,
        expense: yearlyExpense,
        profit: yearlyIncome - yearlyExpense,
      },
    };
  }

  // ─── Operator Performance (calls answered + leads transferred to admin) ───

  async getOperatorPerformance(period: string = 'monthly') {
    const now = new Date();
    let startDate: Date;

    switch (period) {
      case 'weekly':
        startDate = new Date(now);
        startDate.setDate(now.getDate() - now.getDay()); // start of week (Sunday)
        startDate.setHours(0, 0, 0, 0);
        break;
      case 'monthly':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
        break;
      case 'quarterly':
        const quarter = Math.floor(now.getMonth() / 3);
        startDate = new Date(now.getFullYear(), quarter * 3, 1);
        break;
      case 'yearly':
        startDate = new Date(now.getFullYear(), 0, 1);
        break;
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    // Get all operators
    const operators = await this.userRepository.find({
      where: { role: Role.OPERATOR, isActive: true },
      select: ['id', 'firstName', 'lastName'],
    });

    const results: Array<{
      id: string;
      name: string;
      answeredCalls: number;
      totalCalls: number;
      missedCalls: number;
      transferredToAdmin: number;
      successfulLeads: number;
    }> = [];

    for (const op of operators) {
      // Answered calls in period
      const answeredCalls = await this.callRecordRepository.count({
        where: {
          operatorId: op.id,
          status: 'answered' as any,
          createdAt: Between(startDate, now),
        },
      });

      // Total calls in period
      const totalCalls = await this.callRecordRepository.count({
        where: {
          operatorId: op.id,
          createdAt: Between(startDate, now),
        },
      });

      // Leads transferred to admin (operator worked on it, then admin got it)
      const transferredToAdmin = await this.leadRepository.count({
        where: {
          operatorId: op.id,
          adminId: Not(IsNull()),
          createdAt: Between(startDate, now),
        },
      });

      // Successfully completed leads
      const successfulLeads = await this.leadRepository.count({
        where: {
          operatorId: op.id,
          status: LeadStatus.SUCCESSFULLY,
          createdAt: Between(startDate, now),
        },
      });

      results.push({
        id: op.id,
        name: `${op.lastName} ${op.firstName}`,
        answeredCalls,
        totalCalls,
        missedCalls: totalCalls - answeredCalls,
        transferredToAdmin,
        successfulLeads,
      });
    }

    // Sort by answered calls descending
    results.sort((a, b) => b.answeredCalls - a.answeredCalls);

    return {
      period,
      startDate,
      endDate: now,
      operators: results,
    };
  }
}
