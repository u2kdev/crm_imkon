import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Optional,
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
import { PayrollService } from '../payroll/payroll.service';
import { Role, ROLE_HIERARCHY } from '../../common/constants/roles.constant';
import { 
  LeadStatus, 
  OPERATOR_SUCCESS_STATUSES 
} from '../../common/constants/lead-status.constant';
import * as bcrypt from 'bcrypt';
import * as ExcelJS from 'exceljs';
import { formatLocalDate } from '../../common/utils/date.util';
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
    @Optional() private payrollService?: PayrollService,
  ) {}

  /**
   * BUG-13: endDate (YYYY-MM-DD) is inclusive — queries must use `< nextDay 00:00`.
   * Also avoids UTC shift from `toISOString()` for date-only strings.
   */
  private endExclusive(endDate?: string): Date {
    if (!endDate) return new Date(Date.now() + 1);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endDate.trim());
    if (m) {
      return new Date(
        Number(m[1]),
        Number(m[2]) - 1,
        Number(m[3]) + 1,
        0,
        0,
        0,
        0,
      );
    }
    const d = new Date(endDate);
    if (isNaN(d.getTime())) return new Date();
    return new Date(d.getTime() + 1);
  }

  /** BUG-13: apply date range filter with exclusive upper bound. */
  private applyDateRange(
    query: any,
    column: string,
    startDate?: string,
    endDate?: string,
  ): void {
    if (startDate) {
      query.andWhere(`${column} >= :rangeStart`, {
        rangeStart: new Date(startDate),
      });
    }
    if (endDate) {
      query.andWhere(`${column} < :rangeEnd`, {
        rangeEnd: this.endExclusive(endDate),
      });
    }
  }

  /**
   * BUG-13: SUM(amount) grouped by currency. `primary` is UZS total so legacy
   * scalar fields never mix UZS and USD.
   */
  private async sumByCurrencyRange(
    repo: Repository<Income> | Repository<Expense>,
    alias: string,
    dateField: string,
    start: Date,
    endExclusive: Date,
  ): Promise<{ byCurrency: Record<string, number>; primary: number }> {
    const rows = await repo
      .createQueryBuilder(alias)
      .select(`${alias}.currency`, 'currency')
      .addSelect(`COALESCE(SUM(${alias}.amount), 0)`, 'total')
      .where(
        `${alias}.${dateField} >= :start AND ${alias}.${dateField} < :endExclusive`,
        { start, endExclusive },
      )
      .groupBy(`${alias}.currency`)
      .getRawMany();
    const byCurrency: Record<string, number> = {};
    for (const row of rows) {
      byCurrency[row.currency || 'UZS'] = parseFloat(row.total) || 0;
    }
    return { byCurrency, primary: byCurrency['UZS'] || 0 };
  }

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

    // BUG-13: group by currency instead of mixing UZS/USD in SUM(amount)
    const sumByCurrency = async (
      repo: Repository<Income> | Repository<Expense>,
      column: string,
      start: Date,
    ): Promise<Record<string, number>> => {
      const rows = await repo
        .createQueryBuilder('f')
        .select('f.currency', 'currency')
        .addSelect('COALESCE(SUM(f.amount), 0)', 'total')
        .where(`${column} >= :startDate`, { startDate: start })
        .groupBy('f.currency')
        .getRawMany();
      const result: Record<string, number> = {};
      for (const row of rows) {
        result[row.currency || 'UZS'] = parseFloat(row.total) || 0;
      }
      return result;
    };

    const [yearlyIncomeByCurrency, yearlyExpenseByCurrency] = await Promise.all([
      sumByCurrency(this.incomeRepository, 'f.incomeDate', startOfYear),
      sumByCurrency(this.expenseRepository, 'f.expenseDate', startOfYear),
    ]);
    const [monthlyIncomeByCurrency, monthlyExpenseByCurrency] =
      await Promise.all([
        sumByCurrency(this.incomeRepository, 'f.incomeDate', startOfMonth),
        sumByCurrency(this.expenseRepository, 'f.expenseDate', startOfMonth),
      ]);
    const sumCurrencyMap = (map: Record<string, number>, currency: string) =>
      map[currency] || 0;
    // Legacy scalar fields keep only the primary currency (UZS) to avoid mixing
    const totalIncome = sumCurrencyMap(yearlyIncomeByCurrency, 'UZS');
    const totalExpense = sumCurrencyMap(yearlyExpenseByCurrency, 'UZS');
    const monthlyIncome = sumCurrencyMap(monthlyIncomeByCurrency, 'UZS');
    const monthlyExpense = sumCurrencyMap(monthlyExpenseByCurrency, 'UZS');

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
        yearlyIncome: totalIncome,
        yearlyExpense: totalExpense,
        yearlyProfit: totalIncome - totalExpense,
        monthlyIncome,
        monthlyExpense,
        monthlyProfit: monthlyIncome - monthlyExpense,
        // BUG-13: per-currency breakdown
        byCurrency: {
          yearly: {
            income: yearlyIncomeByCurrency,
            expense: yearlyExpenseByCurrency,
          },
          monthly: {
            income: monthlyIncomeByCurrency,
            expense: monthlyExpenseByCurrency,
          },
        },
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

    const data = employees.map((employee) => {
      (employee as User & { telegramLinked?: boolean }).telegramLinked =
        Boolean(employee.telegramId);
      return employee;
    });

    return {
      data,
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

    // BUG-03: capture rate before changes for immutable history
    const beforeRate = this.payrollService
      ? await this.payrollService.resolveRateForUser(id)
      : null;
    const oldSalary = Number(employee.salary) || 0;
    const oldOwnBonus = Number(employee.kpiSettings?.bonusPerLead) || 0;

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

    // BUG-03: record rate change if salary or bonusPerLead changed
    if (this.payrollService) {
      const afterRate = await this.payrollService.resolveRateForUser(id);
      const newSalary = Number(employee.salary) || 0;
      const newOwnBonus = Number(employee.kpiSettings?.bonusPerLead) || 0;
      if (
        oldSalary !== newSalary ||
        oldOwnBonus !== newOwnBonus ||
        (beforeRate?.bonusPerLead ?? 0) !== (afterRate?.bonusPerLead ?? 0)
      ) {
        await this.payrollService.recordRateChange({
          userId: id,
          changedById: ceoId,
          oldSalary,
          oldBonusPerLead: beforeRate?.bonusPerLead ?? oldOwnBonus,
          newSalary,
          newBonusPerLead:
            afterRate?.bonusPerLead ?? beforeRate?.bonusPerLead ?? newOwnBonus,
        });
      }
    }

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

    const beforeRate = this.payrollService
      ? await this.payrollService.resolveRateForUser(id)
      : null;
    const oldSalary = Number(employee.salary) || 0;
    employee.salary = dto.salary;
    await this.userRepository.save(employee);

    // BUG-03: immutable rate history — old months keep the old salary
    if (this.payrollService) {
      const afterRate = await this.payrollService.resolveRateForUser(id);
      await this.payrollService.recordRateChange({
        userId: id,
        changedById: ceoId,
        oldSalary,
        oldBonusPerLead: beforeRate?.bonusPerLead ?? 0,
        newSalary: Number(dto.salary) || 0,
        newBonusPerLead:
          afterRate?.bonusPerLead ?? beforeRate?.bonusPerLead ?? 0,
      });
    }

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

    this.applyDateRange(
      query,
      'expense.expenseDate',
      filters.startDate,
      filters.endDate,
    );

    if (filters.category) {
      query.andWhere('expense.category = :category', {
        category: filters.category,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 10;

    const total = await query.getCount();
    // BUG-13: group sums by currency instead of mixing UZS/USD
    const sumsByCurrency = await query
      .clone()
      .select('expense.currency', 'currency')
      .addSelect('SUM(expense.amount)', 'total')
      .groupBy('expense.currency')
      .getRawMany();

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
        byCurrency: sumsByCurrency.map((s) => ({
          currency: s.currency,
          total: parseFloat(s.total) || 0,
        })),
        totalAmount: sumsByCurrency.reduce(
          (sum, s) => sum + (parseFloat(s.total) || 0),
          0,
        ),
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

    this.applyDateRange(
      query,
      'income.incomeDate',
      filters.startDate,
      filters.endDate,
    );

    if (filters.category) {
      query.andWhere('income.category = :category', {
        category: filters.category,
      });
    }

    const page = filters.page || 1;
    const limit = filters.limit || 10;

    const total = await query.getCount();
    // BUG-13: group sums by currency instead of mixing UZS/USD
    const sumsByCurrency = await query
      .clone()
      .select('income.currency', 'currency')
      .addSelect('SUM(income.amount)', 'total')
      .groupBy('income.currency')
      .getRawMany();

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
        byCurrency: sumsByCurrency.map((s) => ({
          currency: s.currency,
          total: parseFloat(s.total) || 0,
        })),
        totalAmount: sumsByCurrency.reduce(
          (sum, s) => sum + (parseFloat(s.total) || 0),
          0,
        ),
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
    const startDate = filters.startDate
      ? new Date(filters.startDate)
      : new Date(new Date().getFullYear(), 0, 1);
    const endExclusive = this.endExclusive(filters.endDate);
    const endDate = filters.endDate || new Date().toISOString();

    // BUG-13: Group by currency to avoid mixing UZS/USD
    const monthlyStats = await this.incomeRepository
      .createQueryBuilder('income')
      .select("TO_CHAR(income.incomeDate, 'YYYY-MM')", 'month')
      .addSelect('income.currency', 'currency')
      .addSelect('SUM(income.amount)', 'income')
      .where(
        'income.incomeDate >= :startDate AND income.incomeDate < :endExclusive',
        { startDate, endExclusive },
      )
      .groupBy("TO_CHAR(income.incomeDate, 'YYYY-MM')")
      .addGroupBy('income.currency')
      .orderBy('month', 'ASC')
      .getRawMany();

    const monthlyExpenses = await this.expenseRepository
      .createQueryBuilder('expense')
      .select("TO_CHAR(expense.expenseDate, 'YYYY-MM')", 'month')
      .addSelect('expense.currency', 'currency')
      .addSelect('SUM(expense.amount)', 'expense')
      .where(
        'expense.expenseDate >= :startDate AND expense.expenseDate < :endExclusive',
        { startDate, endExclusive },
      )
      .groupBy("TO_CHAR(expense.expenseDate, 'YYYY-MM')")
      .addGroupBy('expense.currency')
      .orderBy('month', 'ASC')
      .getRawMany();

    // Group income by category and currency
    const incomeByCategory = await this.incomeRepository
      .createQueryBuilder('income')
      .select('income.category', 'category')
      .addSelect('income.currency', 'currency')
      .addSelect('SUM(income.amount)', 'total')
      .where(
        'income.incomeDate >= :startDate AND income.incomeDate < :endExclusive',
        { startDate, endExclusive },
      )
      .groupBy('income.category')
      .addGroupBy('income.currency')
      .getRawMany();

    // Group expense by category and currency
    const expenseByCategory = await this.expenseRepository
      .createQueryBuilder('expense')
      .select('expense.category', 'category')
      .addSelect('expense.currency', 'currency')
      .addSelect('SUM(expense.amount)', 'total')
      .where(
        'expense.expenseDate >= :startDate AND expense.expenseDate < :endExclusive',
        { startDate, endExclusive },
      )
      .groupBy('expense.category')
      .addGroupBy('expense.currency')
      .getRawMany();

    return {
      period: { startDate, endDate },
      monthly: {
        income: monthlyStats.map((m) => ({
          month: m.month,
          currency: m.currency || 'UZS',
          income: parseFloat(m.income) || 0,
        })),
        expense: monthlyExpenses.map((m) => ({
          month: m.month,
          currency: m.currency || 'UZS',
          expense: parseFloat(m.expense) || 0,
        })),
      },
      byCategory: {
        income: incomeByCategory.map((c) => ({
          category: c.category,
          currency: c.currency || 'UZS',
          total: parseFloat(c.total) || 0,
        })),
        expense: expenseByCategory.map((c) => ({
          category: c.category,
          currency: c.currency || 'UZS',
          total: parseFloat(c.total) || 0,
        })),
      },
    };
  }

  async getLeadAnalytics(filters: AnalyticsFilterDto) {
    const startDate = filters.startDate
      ? new Date(filters.startDate)
      : new Date(new Date().getFullYear(), 0, 1);
    const endExclusive = this.endExclusive(filters.endDate);
    const endDate = filters.endDate || new Date().toISOString();
    const endInclusive = new Date(endExclusive.getTime() - 1);

    const byStatus = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where(
        'lead.createdAt >= :startDate AND lead.createdAt < :endExclusive',
        { startDate, endExclusive },
      )
      .groupBy('lead.status')
      .getRawMany();

    const dailyLeads = await this.leadRepository
      .createQueryBuilder('lead')
      .select("TO_CHAR(lead.createdAt, 'YYYY-MM-DD')", 'date')
      .addSelect('COUNT(*)', 'count')
      .where(
        'lead.createdAt >= :startDate AND lead.createdAt < :endExclusive',
        { startDate, endExclusive },
      )
      .groupBy("TO_CHAR(lead.createdAt, 'YYYY-MM-DD')")
      .orderBy('date', 'ASC')
      .getRawMany();

    const byCountry = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.targetCountry', 'country')
      .addSelect('COUNT(*)', 'count')
      .where(
        'lead.createdAt >= :startDate AND lead.createdAt < :endExclusive',
        { startDate, endExclusive },
      )
      .groupBy('lead.targetCountry')
      .orderBy('count', 'DESC')
      .limit(10)
      .getRawMany();

    const totalLeads = await this.leadRepository.count({
      where: { createdAt: Between(startDate, endInclusive) },
    });
    const operatorProcessed = await this.leadRepository.count({
      where: {
        createdAt: Between(startDate, endInclusive),
        status: In([...OPERATOR_SUCCESS_STATUSES]),
      },
    });
    const successful = await this.leadRepository.count({
      where: {
        createdAt: Between(startDate, endInclusive),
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
    const startDate = filters.startDate
      ? new Date(filters.startDate)
      : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const endExclusive = this.endExclusive(filters.endDate);
    const endDate = filters.endDate || new Date().toISOString();

    const operatorStats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.operatorId', 'employeeId')
      .addSelect('COUNT(*)', 'totalProcessed')
      .addSelect(
        `SUM(CASE WHEN lead.status IN ('success_by_operator', 'assigned_to_admin', 'in_progress', 'waiting_documents', 'successfully') THEN 1 ELSE 0 END)`,
        'successful',
      )
      .where(
        'lead.assignedToOperatorAt >= :startDate AND lead.assignedToOperatorAt < :endExclusive',
        { startDate, endExclusive },
      )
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
      .where(
        'lead.assignedToAdminAt >= :startDate AND lead.assignedToAdminAt < :endExclusive',
        { startDate, endExclusive },
      )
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
      query.andWhere('lead.createdAt < :endExclusive', {
        endExclusive: this.endExclusive(filters.endDate),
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
  async updateRopKpiSettings(ropId: string, data: any, ceoId?: string) {
    const rop = await this.userRepository.findOne({
      where: { id: ropId, role: Role.ROP },
    });
    if (!rop) throw new NotFoundException('ROP topilmadi');

    const oldSettings = rop.kpiSettings || {};
    rop.kpiSettings = { ...oldSettings, ...data };
    await this.userRepository.save(rop);

    // BUG-03: snapshot affected operators' rates so past months stay intact
    if (this.payrollService) {
      await this.payrollService.recordRopRuleChanges({
        ropId,
        changedById: ceoId ?? null,
        oldSettings,
        newSettings: rop.kpiSettings,
      });
    }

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
    const monthEndExclusive = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    // Success = operator muvaffaqiyatli deb belgilagan va undan keyingi barcha bosqichlar
    const successIn = `'${LeadStatus.SUCCESS_BY_OPERATOR}','${LeadStatus.ASSIGNED_TO_ADMIN}','${LeadStatus.IN_PROGRESS}','${LeadStatus.WAITING_DOCUMENTS}','${LeadStatus.SUCCESSFULLY}','${LeadStatus.CONTRACT_GIVEN}','${LeadStatus.DEPOSIT_PAID}','${LeadStatus.SUBMITTED_MIGRATION}','${LeadStatus.PERMIT_RECEIVED}','${LeadStatus.VISA_SUBMITTED}','${LeadStatus.VISA_READY}','${LeadStatus.DEPARTED}'`;

    // BUG-13: wire filters into KPI queries
    const statsQuery = this.leadRepository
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
      .setParameter('blockedStatus', LeadStatus.BLOCKED);
    this.applyDateRange(
      statsQuery,
      'lead.createdAt',
      filters.startDate,
      filters.endDate,
    );
    const stats = await statsQuery
      .groupBy('lead.operatorId')
      .getRawMany();

    // Period stats for earned amount (filters range or current month)
    // BUG-03: only leads verified by ROP (counted_for_kpi) count toward bonus
    const rangeStart = filters.startDate ? new Date(filters.startDate) : monthStart;
    const rangeEndExclusive = filters.endDate
      ? this.endExclusive(filters.endDate)
      : monthEndExclusive;
    const countedByOperator = this.payrollService
      ? await this.payrollService.getCountedSuccessByOperator(
          operatorIds,
          rangeStart,
          rangeEndExclusive,
        )
      : new Map<string, number>();
    const monthStatsMap = new Map<string, { monthSuccess: number }>();
    for (const [opId, count] of countedByOperator.entries()) {
      monthStatsMap.set(opId, { monthSuccess: count });
    }
    const statsMap = new Map(stats.map((s) => [s.operatorId, s]));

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

      // BUG-03: unified rate resolution (operator own rate > ROP salary rules)
      const supervisor = operator.supervisorId
        ? supervisorMap.get(operator.supervisorId)
        : null;
      const rate = this.payrollService
        ? this.payrollService.resolveOperatorRate(operator, supervisor)
        : {
            salary: operator.salary ? Number(operator.salary) : 0,
            bonusPerLead: operator.kpiSettings?.bonusPerLead
              ? Number(operator.kpiSettings.bonusPerLead)
              : 0,
            salaryRules: [] as { months: number; amount: number }[],
            workMonths: 1,
          };
      const salaryRules = rate.salaryRules;
      const workMonths = rate.workMonths;

      // Days in system (kept for dashboard display)
      const startDate = new Date(operator.createdAt);
      const endDate = operator.lastLoginAt
        ? new Date(operator.lastLoginAt)
        : now;
      const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
      const workDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));

      const bonusPerLead = rate.bonusPerLead;
      const salary = rate.salary;
      const monthSuccess = ms ? ms.monthSuccess : 0;
      const earnedThisMonth = monthSuccess * bonusPerLead;

      return {
        id: operator.id,
        fullName: `${operator.firstName} ${operator.lastName}`,
        avatar: operator.avatar || null,
        salary,
        bonusPerLead,
        salaryRules,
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
      // BUG-08: Use unified OPERATOR_SUCCESS_STATUSES instead of single status
      const statsQuery = this.leadRepository
        .createQueryBuilder('lead')
        .select('lead.operatorId', 'operatorId')
        .addSelect('COUNT(*)', 'totalLeads')
        .addSelect(
          `SUM(CASE WHEN lead.status IN (:...successStatuses) THEN 1 ELSE 0 END)`,
          'successLeads',
        )
        .where('lead.operatorId IN (:...ids)', { ids: allOpIds })
        .setParameter('successStatuses', OPERATOR_SUCCESS_STATUSES);
      // BUG-13: wire filters
      this.applyDateRange(
        statsQuery,
        'lead.createdAt',
        filters.startDate,
        filters.endDate,
      );
      const stats = await statsQuery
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
    const monthEndExclusive = new Date(now.getFullYear(), now.getMonth() + 1, 1);

    // Admin uchun muvaffaqiyatli statuslar
    const adminSuccessIn = `'${LeadStatus.CONTRACT_GIVEN}','${LeadStatus.DEPOSIT_PAID}','${LeadStatus.SUBMITTED_MIGRATION}','${LeadStatus.PERMIT_RECEIVED}','${LeadStatus.VISA_SUBMITTED}','${LeadStatus.VISA_READY}','${LeadStatus.DEPARTED}','${LeadStatus.SUCCESSFULLY}'`;

    const statsQuery = this.leadRepository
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
      .setParameter('blockedStatus', LeadStatus.BLOCKED);
    // BUG-13: wire filters
    this.applyDateRange(
      statsQuery,
      'lead.createdAt',
      filters.startDate,
      filters.endDate,
    );
    const stats = await statsQuery
      .groupBy('lead.adminId')
      .getRawMany();

    const rangeStart = filters.startDate ? new Date(filters.startDate) : monthStart;
    const rangeEndExclusive = filters.endDate
      ? this.endExclusive(filters.endDate)
      : monthEndExclusive;
    const monthStats = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.adminId', 'adminId')
      .addSelect(
        `SUM(CASE WHEN lead.status IN (${adminSuccessIn}) THEN 1 ELSE 0 END)`,
        'monthSuccess',
      )
      .where('lead.adminId IN (:...ids)', { ids: adminIds })
      .andWhere('lead.createdAt >= :monthStart', { monthStart: rangeStart })
      .andWhere('lead.createdAt < :monthEnd', { monthEnd: rangeEndExclusive })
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
    const endExclusive = this.endExclusive(endDate);
    const end = new Date(endExclusive.getTime() - 1);

    const totalLeads = await this.leadRepository.count({
      where: { createdAt: Between(start, end) },
    });

    const successfulLeads = await this.leadRepository.count({
      where: {
        createdAt: Between(start, end),
        status: LeadStatus.SUCCESSFULLY,
      },
    });

    const [incomeSummary, expenseSummary] = await Promise.all([
      this.sumByCurrencyRange(
        this.incomeRepository,
        'income',
        'incomeDate',
        start,
        endExclusive,
      ),
      this.sumByCurrencyRange(
        this.expenseRepository,
        'expense',
        'expenseDate',
        start,
        endExclusive,
      ),
    ]);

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
        income: incomeSummary.primary,
        expense: expenseSummary.primary,
        profit: incomeSummary.primary - expenseSummary.primary,
        byCurrency: {
          income: incomeSummary.byCurrency,
          expense: expenseSummary.byCurrency,
        },
      },
    };
  }

  private async getLeadsReport(startDate?: string, endDate?: string) {
    const today = new Date();
    const start = startDate
      ? new Date(startDate)
      : new Date(today.getFullYear(), today.getMonth(), 1);
    const endExclusive = this.endExclusive(endDate);
    const end = new Date(endExclusive.getTime() - 1);

    const leadsByStatus = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt >= :start AND lead.createdAt < :endExclusive', {
        start,
        endExclusive,
      })
      .groupBy('lead.status')
      .getRawMany();

    const leadsByCountry = await this.leadRepository
      .createQueryBuilder('lead')
      .leftJoin('lead.country', 'country')
      .select('country.name', 'country')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt >= :start AND lead.createdAt < :endExclusive', {
        start,
        endExclusive,
      })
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
    const endExclusive = filters.endDate
      ? this.endExclusive(filters.endDate)
      : new Date(today.getTime() + 1);
    const end = new Date(endExclusive.getTime() - 1);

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
      .where('lead.createdAt >= :start AND lead.createdAt < :endExclusive', { start, endExclusive })
      .groupBy("TO_CHAR(lead.createdAt, 'YYYY-MM-DD')")
      .orderBy('date', 'ASC')
      .getRawMany();

    // --- By status ---
    const byStatus = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt >= :start AND lead.createdAt < :endExclusive', { start, endExclusive })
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
      .where('lead.createdAt >= :start AND lead.createdAt < :endExclusive', { start, endExclusive })
      .groupBy('country.name')
      .addGroupBy('country.code')
      .orderBy('count', 'DESC')
      .getRawMany();

    // --- By lead source ---
    const bySource = await this.leadRepository
      .createQueryBuilder('lead')
      .select('lead.source', 'source')
      .addSelect('COUNT(*)', 'count')
      .where('lead.createdAt >= :start AND lead.createdAt < :endExclusive', { start, endExclusive })
      .andWhere('lead.source IS NOT NULL')
      .groupBy('lead.source')
      .orderBy('count', 'DESC')
      .getRawMany();

    // --- Finance summary (BUG-13: grouped by currency) ---
    const prevEndExclusive = new Date(prevEnd.getTime() + 1);
    const [
      incomeSummary,
      expenseSummary,
      prevIncomeSummary,
      prevExpenseSummary,
    ] = await Promise.all([
      this.sumByCurrencyRange(
        this.incomeRepository,
        'i',
        'incomeDate',
        start,
        endExclusive,
      ),
      this.sumByCurrencyRange(
        this.expenseRepository,
        'e',
        'expenseDate',
        start,
        endExclusive,
      ),
      this.sumByCurrencyRange(
        this.incomeRepository,
        'i',
        'incomeDate',
        prevStart,
        prevEndExclusive,
      ),
      this.sumByCurrencyRange(
        this.expenseRepository,
        'e',
        'expenseDate',
        prevStart,
        prevEndExclusive,
      ),
    ]);

    const income = incomeSummary.primary;
    const expense = expenseSummary.primary;
    const prevIncome = prevIncomeSummary.primary;
    const prevExpense = prevExpenseSummary.primary;

    // --- Monthly finance trend (BUG-13: grouped by month + currency) ---
    const [monthlyIncome, monthlyExpense] = await Promise.all([
      this.incomeRepository
        .createQueryBuilder('i')
        .select("TO_CHAR(i.incomeDate, 'YYYY-MM')", 'month')
        .addSelect('i.currency', 'currency')
        .addSelect('SUM(i.amount)', 'total')
        .where('i.incomeDate >= :start AND i.incomeDate < :endExclusive', {
          start,
          endExclusive,
        })
        .groupBy("TO_CHAR(i.incomeDate, 'YYYY-MM')")
        .addGroupBy('i.currency')
        .orderBy('month', 'ASC')
        .getRawMany(),
      this.expenseRepository
        .createQueryBuilder('e')
        .select("TO_CHAR(e.expenseDate, 'YYYY-MM')", 'month')
        .addSelect('e.currency', 'currency')
        .addSelect('SUM(e.amount)', 'total')
        .where('e.expenseDate >= :start AND e.expenseDate < :endExclusive', {
          start,
          endExclusive,
        })
        .groupBy("TO_CHAR(e.expenseDate, 'YYYY-MM')")
        .addGroupBy('e.currency')
        .orderBy('month', 'ASC')
        .getRawMany(),
    ]);

    // Merge monthly
    const allMonths = new Set([
      ...monthlyIncome.map((m) => m.month),
      ...monthlyExpense.map((m) => m.month),
    ]);
    const incomeCurrencyMap = new Map<string, Record<string, number>>();
    for (const m of monthlyIncome) {
      const cur = incomeCurrencyMap.get(m.month) || {};
      cur[m.currency || 'UZS'] = parseFloat(m.total) || 0;
      incomeCurrencyMap.set(m.month, cur);
    }
    const expenseCurrencyMap = new Map<string, Record<string, number>>();
    for (const m of monthlyExpense) {
      const cur = expenseCurrencyMap.get(m.month) || {};
      cur[m.currency || 'UZS'] = parseFloat(m.total) || 0;
      expenseCurrencyMap.set(m.month, cur);
    }
    const monthlyTrend = [...allMonths].sort().map((month) => {
      const incByCurrency = incomeCurrencyMap.get(month) || {};
      const expByCurrency = expenseCurrencyMap.get(month) || {};
      const monthIncome = incByCurrency['UZS'] || 0;
      const monthExpense = expByCurrency['UZS'] || 0;
      return {
        month,
        income: monthIncome,
        expense: monthExpense,
        profit: monthIncome - monthExpense,
        byCurrency: { income: incByCurrency, expense: expByCurrency },
      };
    });

    // --- Finance by category (BUG-13: grouped by category + currency) ---
    const [incomeByCategory, expenseByCategory] = await Promise.all([
      this.incomeRepository
        .createQueryBuilder('i')
        .select('i.category', 'category')
        .addSelect('i.currency', 'currency')
        .addSelect('SUM(i.amount)', 'total')
        .where('i.incomeDate >= :start AND i.incomeDate < :endExclusive', {
          start,
          endExclusive,
        })
        .groupBy('i.category')
        .addGroupBy('i.currency')
        .orderBy('total', 'DESC')
        .getRawMany(),
      this.expenseRepository
        .createQueryBuilder('e')
        .select('e.category', 'category')
        .addSelect('e.currency', 'currency')
        .addSelect('SUM(e.amount)', 'total')
        .where('e.expenseDate >= :start AND e.expenseDate < :endExclusive', {
          start,
          endExclusive,
        })
        .groupBy('e.category')
        .addGroupBy('e.currency')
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
      .where('call.createdAt >= :start AND call.createdAt < :endExclusive', { start, endExclusive })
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
        byCurrency: {
          income: incomeSummary.byCurrency,
          expense: expenseSummary.byCurrency,
          prevIncome: prevIncomeSummary.byCurrency,
          prevExpense: prevExpenseSummary.byCurrency,
        },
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
    const allowedTypes = ['overview', 'leads', 'finance', 'kpi'];
    const reportType = allowedTypes.includes(type) ? type : 'overview';
    const report = await this.getReports({ ...filters, type: reportType });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'GermanLife CRM';
    workbook.created = new Date();

    const addSheet = (name: string, rows: Record<string, any>[]) => {
      const safeName = name.replace(/[\\/*?:[\]]/g, '_').slice(0, 31) || 'Sheet';
      const sheet = workbook.addWorksheet(safeName);
      if (!rows || rows.length === 0) {
        sheet.addRow(['No data']);
        return;
      }
      const headers = Array.from(
        new Set(rows.flatMap((row) => Object.keys(row || {}))),
      );
      sheet.addRow(headers);
      sheet.getRow(1).font = { bold: true };
      for (const row of rows) {
        sheet.addRow(
          headers.map((h) => {
            const v = row?.[h];
            if (v === null || v === undefined) return '';
            if (typeof v === 'object') return JSON.stringify(v);
            return v;
          }),
        );
      }
    };

    const summary: Record<string, any> = {};
    const collect = (prefix: string, value: any) => {
      if (value === null || value === undefined) return;
      if (Array.isArray(value)) {
        if (value.length > 0 && typeof value[0] === 'object') {
          addSheet(prefix, value);
        }
        return;
      }
      if (typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) {
          collect(prefix ? `${prefix}_${k}` : k, v);
        }
        return;
      }
      summary[prefix] = value;
    };

    for (const [key, value] of Object.entries(report as Record<string, any>)) {
      collect(key, value);
    }

    if (Object.keys(summary).length > 0) {
      const sheet = workbook.addWorksheet('Summary');
      sheet.addRow(['Parametr', 'Qiymat']);
      sheet.getRow(1).font = { bold: true };
      for (const [k, v] of Object.entries(summary)) {
        sheet.addRow([k, v]);
      }
    }

    if (workbook.worksheets.length === 0) {
      workbook.addWorksheet('Summary').addRow(['No data']);
    }

    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const dateStr = formatLocalDate(new Date());
    return {
      buffer,
      filename: `ceo-${reportType}-report-${dateStr}.xlsx`,
    };
  }

  async getActivityLogs(filters: DateRangeFilterDto) {
    const query = this.activityLogRepository.createQueryBuilder('log');

    this.applyDateRange(
      query,
      'log.createdAt',
      filters.startDate,
      filters.endDate,
    );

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
      query.andWhere('n.createdAt < :end', {
        end: this.endExclusive(filters.endDate),
      });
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
      query.andWhere('n.createdAt < :end', {
        end: this.endExclusive(filters.endDate),
      });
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
  // BUG-13: Group by currency to avoid mixing UZS/USD
  async getMonthlyFinanceBreakdown(year: number) {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new BadRequestException('Yil noto\'g\'ri kiritilgan');
    }
    // BUG-15: fetch the whole year in 2 grouped queries instead of 24 sequential ones
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year + 1, 0, 1);

    const incomeRows = await this.incomeRepository
      .createQueryBuilder('i')
      .select("TO_CHAR(i.incomeDate, 'MM')", 'month')
      .addSelect('i.currency', 'currency')
      .addSelect('COALESCE(SUM(i.amount), 0)', 'total')
      .where('i.incomeDate >= :yearStart AND i.incomeDate < :yearEnd', {
        yearStart,
        yearEnd,
      })
      .groupBy("TO_CHAR(i.incomeDate, 'MM')")
      .addGroupBy('i.currency')
      .getRawMany();

    const expenseRows = await this.expenseRepository
      .createQueryBuilder('e')
      .select("TO_CHAR(e.expenseDate, 'MM')", 'month')
      .addSelect('e.currency', 'currency')
      .addSelect('COALESCE(SUM(e.amount), 0)', 'total')
      .where('e.expenseDate >= :yearStart AND e.expenseDate < :yearEnd', {
        yearStart,
        yearEnd,
      })
      .groupBy("TO_CHAR(e.expenseDate, 'MM')")
      .addGroupBy('e.currency')
      .getRawMany();

    const incomeByMonth = new Map<string, Array<{ currency: string; total: number }>>();
    for (const r of incomeRows) {
      const key = String(parseInt(r.month, 10));
      if (!incomeByMonth.has(key)) incomeByMonth.set(key, []);
      incomeByMonth.get(key)!.push({
        currency: r.currency,
        total: parseFloat(r.total || '0'),
      });
    }
    const expenseByMonth = new Map<string, Array<{ currency: string; total: number }>>();
    for (const r of expenseRows) {
      const key = String(parseInt(r.month, 10));
      if (!expenseByMonth.has(key)) expenseByMonth.set(key, []);
      expenseByMonth.get(key)!.push({
        currency: r.currency,
        total: parseFloat(r.total || '0'),
      });
    }

    const months: any[] = [];
    for (let month = 1; month <= 12; month++) {
      const key = String(month);
      months.push({
        month,
        income: incomeByMonth.get(key) || [],
        expense: expenseByMonth.get(key) || [],
      });
    }

    // Quarters
    const quarters = [1, 2, 3, 4].map((q) => {
      const qMonths = months.slice((q - 1) * 3, q * 3);
      // Aggregate by currency
      const incomeByCurrency: Record<string, number> = {};
      const expenseByCurrency: Record<string, number> = {};
      
      for (const m of qMonths) {
        for (const inc of m.income) {
          incomeByCurrency[inc.currency] = (incomeByCurrency[inc.currency] || 0) + inc.total;
        }
        for (const exp of m.expense) {
          expenseByCurrency[exp.currency] = (expenseByCurrency[exp.currency] || 0) + exp.total;
        }
      }
      
      return {
        quarter: q,
        income: Object.entries(incomeByCurrency).map(([currency, total]) => ({ currency, total })),
        expense: Object.entries(expenseByCurrency).map(([currency, total]) => ({ currency, total })),
      };
    });

    // Yearly total
    const yearlyIncomeByCurrency: Record<string, number> = {};
    const yearlyExpenseByCurrency: Record<string, number> = {};
    
    for (const m of months) {
      for (const inc of m.income) {
        yearlyIncomeByCurrency[inc.currency] = (yearlyIncomeByCurrency[inc.currency] || 0) + inc.total;
      }
      for (const exp of m.expense) {
        yearlyExpenseByCurrency[exp.currency] = (yearlyExpenseByCurrency[exp.currency] || 0) + exp.total;
      }
    }

    return {
      year,
      months,
      quarters,
      yearly: {
        income: Object.entries(yearlyIncomeByCurrency).map(([currency, total]) => ({ currency, total })),
        expense: Object.entries(yearlyExpenseByCurrency).map(([currency, total]) => ({ currency, total })),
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
