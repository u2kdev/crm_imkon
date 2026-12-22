import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CeoService } from './ceo.service';
import { Roles } from '../../common/decorators/roles.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Role } from '../../common/constants/roles.constant';
import {
  DateRangeFilterDto,
  EmployeeFilterDto,
  FinanceFilterDto,
  CreateEmployeeDto,
  UpdateEmployeeDto,
  SetSalaryDto,
  CreateExpenseDto,
  CreateIncomeDto,
  UpdateExpenseDto,
  UpdateIncomeDto,
  UpdateRopKpiSettingsDto,
  AnalyticsFilterDto,
  BroadcastNotificationDto,
  CreateCeoReminderDto,
  CeoLeadFilterDto,
  CeoReportFilterDto,
} from './dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationGateway } from '../core/gateway/notification.gateway';

@ApiTags('CEO')
@ApiBearerAuth('JWT-auth')
@Controller('ceo')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.CEO)
export class CeoController {
  constructor(
    private readonly ceoService: CeoService,
    private readonly notificationGateway: NotificationGateway,
  ) {}

  @Get('dashboard')
  async getDashboard() {
    return this.ceoService.getDashboard();
  }

  @Get('finance/monthly-breakdown')
  async getMonthlyBreakdown(@Query('year') year?: string) {
    return this.ceoService.getMonthlyFinanceBreakdown(year ? parseInt(year) : new Date().getFullYear());
  }

  @Get('operator-performance')
  async getOperatorPerformance(@Query('period') period?: string) {
    return this.ceoService.getOperatorPerformance(period || 'monthly');
  }

  @Get('employees')
  async getAllEmployees(@Query() filters: EmployeeFilterDto) {
    return this.ceoService.getAllEmployees(filters);
  }

  @Get('employees/:id')
  async getEmployee(@Param('id') id: string) {
    return this.ceoService.getEmployee(id);
  }

  @Get('employees/:id/stats')
  async getEmployeeStats(@Param('id') id: string) {
    return this.ceoService.getEmployeeStats(id);
  }

  @Post('employees/:id/message')
  async sendMessageToEmployee(
    @Param('id') id: string,
    @Body() body: { title: string; message: string },
    @Request() req,
  ) {
    const result = await this.ceoService.sendMessageToEmployee(
      id,
      body,
      req.user.id,
    );
    this.notificationGateway.sendNotificationToUser(id, {
      id: result.id,
      title: body.title,
      message: body.message,
      type: 'ceo_message',
      createdAt: new Date(),
    });
    return result;
  }

  @Post('employees')
  async createEmployee(@Body() dto: CreateEmployeeDto, @Request() req) {
    return this.ceoService.createEmployee(dto, req.user.id);
  }

  @Put('employees/:id')
  async updateEmployee(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeDto,
    @Request() req,
  ) {
    return this.ceoService.updateEmployee(id, dto, req.user.id);
  }

  @Delete('employees/:id')
  async deleteEmployee(@Param('id') id: string, @Request() req) {
    return this.ceoService.deleteEmployee(id, req.user.id);
  }

  @Patch('employees/:id/salary')
  async setSalary(
    @Param('id') id: string,
    @Body() dto: SetSalaryDto,
    @Request() req,
  ) {
    return this.ceoService.setSalary(id, dto, req.user.id);
  }

  @Get('expenses')
  async getExpenses(@Query() filters: FinanceFilterDto) {
    return this.ceoService.getExpenses(filters);
  }

  @Post('expenses')
  async createExpense(@Body() dto: CreateExpenseDto, @Request() req) {
    return this.ceoService.createExpense(dto, req.user.id);
  }

  @Put('expenses/:id')
  async updateExpense(@Param('id') id: string, @Body() dto: UpdateExpenseDto, @Request() req) {
    return this.ceoService.updateExpense(id, dto, req.user.id);
  }

  @Delete('expenses/:id')
  async deleteExpense(@Param('id') id: string, @Request() req) {
    return this.ceoService.deleteExpense(id, req.user.id);
  }

  @Get('incomes')
  async getIncomes(@Query() filters: FinanceFilterDto) {
    return this.ceoService.getIncomes(filters);
  }

  @Post('incomes')
  async createIncome(@Body() dto: CreateIncomeDto, @Request() req) {
    return this.ceoService.createIncome(dto, req.user.id);
  }

  @Put('incomes/:id')
  async updateIncome(@Param('id') id: string, @Body() dto: UpdateIncomeDto, @Request() req) {
    return this.ceoService.updateIncome(id, dto, req.user.id);
  }

  @Delete('incomes/:id')
  async deleteIncome(@Param('id') id: string, @Request() req) {
    return this.ceoService.deleteIncome(id, req.user.id);
  }

  @Get('finance/report')
  async getFinanceReport(@Query() filters: DateRangeFilterDto) {
    return this.ceoService.getFinanceReport(filters);
  }

  @Get('analytics/leads')
  async getLeadAnalytics(@Query() filters: AnalyticsFilterDto) {
    return this.ceoService.getLeadAnalytics(filters);
  }

  @Get('analytics/employees')
  async getEmployeePerformance(@Query() filters: AnalyticsFilterDto) {
    return this.ceoService.getEmployeePerformance(filters);
  }

  @Post('notifications/broadcast')
  async broadcastNotification(
    @Body() dto: BroadcastNotificationDto,
    @Request() req,
  ) {
    return this.ceoService.broadcastNotification(dto, req.user.id);
  }

  @Get('activity-logs')
  async getActivityLogs(@Query() filters: DateRangeFilterDto) {
    return this.ceoService.getActivityLogs(filters);
  }

  @Get('leads')
  async getAllLeads(@Query() filters: CeoLeadFilterDto) {
    return this.ceoService.getAllLeads(filters);
  }

  @Get('leads/:id')
  async getLeadDetails(@Param('id') id: string) {
    return this.ceoService.getLeadDetails(id);
  }

  @Get('kpi')
  async getKpiOverview(@Query() filters: DateRangeFilterDto) {
    return this.ceoService.getKpiOverview(filters);
  }

  @Get('kpi/operators')
  async getOperatorKpi(@Query() filters: DateRangeFilterDto) {
    return this.ceoService.getOperatorKpi(filters);
  }

  @Get('kpi/rops')
  async getRopKpi(@Query() filters: DateRangeFilterDto) {
    return this.ceoService.getRopKpi(filters);
  }

  @Get('kpi/admins')
  async getAdminKpi(@Query() filters: DateRangeFilterDto) {
    return this.ceoService.getAdminKpi(filters);
  }

  @Get('kpi/settings')
  async getRopKpiSettings() {
    return this.ceoService.getRopKpiSettings();
  }

  @Put('kpi/settings/:ropId')
  async updateRopKpiSettings(
    @Param('ropId') ropId: string,
    @Body() dto: UpdateRopKpiSettingsDto,
    @Request() req,
  ) {
    return this.ceoService.updateRopKpiSettings(ropId, dto, req.user?.id);
  }

  @Get('reports')
  async getReports(@Query() filters: CeoReportFilterDto) {
    return this.ceoService.getReports(filters);
  }

  @Get('reports/enhanced')
  async getReportsEnhanced(@Query() filters: DateRangeFilterDto) {
    return this.ceoService.getReportsEnhanced(filters);
  }

  @Get('reports/export/:type')
  async exportReport(
    @Param('type') type: string,
    @Query() filters: CeoReportFilterDto,
    @Res() res: Response,
  ) {
    const { buffer, filename } = await this.ceoService.exportReport(type, filters);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buffer);
  }

  @Get('organization/tree')
  async getOrganizationTree() {
    return this.ceoService.getOrganizationTree();
  }

  @Get('reminders')
  async getMyReminders(@Request() req) {
    return this.ceoService.getMyReminders(req.user.id);
  }

  @Post('reminders')
  async createReminder(@Body() dto: CreateCeoReminderDto, @Request() req) {
    return this.ceoService.createReminder(dto, req.user.id);
  }

  @Put('reminders/:id/complete')
  async completeReminder(@Param('id') id: string, @Request() req) {
    return this.ceoService.completeReminder(id, req.user.id);
  }

  @Delete('reminders/:id')
  async deleteReminder(@Param('id') id: string, @Request() req) {
    return this.ceoService.deleteReminder(id, req.user.id);
  }

  // ─── CEO Operators & Tasks & Notifications ───

  @Get('countries')
  @Roles(Role.CEO, Role.ADMIN, Role.ROP, Role.OPERATOR)
  async getCountries() {
    return this.ceoService.getCountries();
  }

  @Get('staff-list')
  async getStaffList() {
    return this.ceoService.getStaffList();
  }

  @Get('employees-enhanced')
  async getAllEmployeesEnhanced(@Query() filters: EmployeeFilterDto) {
    return this.ceoService.getAllEmployeesEnhanced(filters);
  }

  @Get('operators-enhanced')
  async getOperatorsEnhanced(@Query() filters: EmployeeFilterDto) {
    return this.ceoService.getOperatorsEnhanced(filters);
  }

  @Get('operators')
  async getOperators(@Query() filters: EmployeeFilterDto) {
    return this.ceoService.getOperators(filters);
  }

  @Get('operators/:id/full')
  async getOperatorDetailFull(
    @Param('id') id: string,
    @Query()
    filters: {
      leadsPage?: number;
      leadsLimit?: number;
      callsPage?: number;
      callsLimit?: number;
      leadsStatus?: string;
      leadsCountry?: string;
    },
  ) {
    return this.ceoService.getOperatorDetailFull(id, filters);
  }

  @Get('operators/:id')
  async getOperatorDetail(@Param('id') id: string) {
    return this.ceoService.getOperatorDetail(id);
  }

  @Post('operators/:id/tasks')
  async createTaskForOperator(
    @Param('id') operatorId: string,
    @Body()
    body: {
      title: string;
      description?: string;
      priority?: string;
      dueDate?: string;
    },
    @Request() req,
  ) {
    const result = await this.ceoService.createTaskForEmployee(
      operatorId,
      body,
      req.user.id,
    );
    this.notificationGateway.sendNotificationToUser(operatorId, {
      id: result.data?.id,
      title: body.title,
      message: body.description || '',
      type: 'task',
      createdAt: new Date(),
    });
    return result;
  }

  @Post('operators/:id/notifications')
  async sendNotificationToOperator(
    @Param('id') operatorId: string,
    @Body() body: { title: string; message?: string; type?: string },
    @Request() req,
  ) {
    const result = await this.ceoService.sendNotificationToEmployee(
      operatorId,
      body,
      req.user.id,
    );
    this.notificationGateway.sendNotificationToUser(operatorId, {
      id: result.data?.id,
      title: body.title,
      message: body.message || '',
      type: body.type || 'notification',
      createdAt: new Date(),
    });
    return result;
  }

  @Get('tasks')
  async getTasks(@Query() filters: DateRangeFilterDto) {
    return this.ceoService.getCeoTasks(filters);
  }

  @Get('tasks/:id')
  async getTaskDetail(@Param('id') id: string) {
    return this.ceoService.getTaskDetail(id);
  }

  @Put('tasks/:id/status')
  async updateTaskStatus(
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.ceoService.updateTaskStatus(id, body.status);
  }

  @Get('notifications')
  async getNotifications(@Query() filters: DateRangeFilterDto, @Request() req) {
    return this.ceoService.getCeoNotifications(filters, req.user.id);
  }

  @Put('notifications/:id/read')
  async markNotificationRead(@Param('id') id: string) {
    return this.ceoService.markNotificationRead(id);
  }

  @Put('notifications/read-all')
  async markAllNotificationsRead(@Request() req) {
    return this.ceoService.markAllNotificationsRead(req.user.id);
  }
}
