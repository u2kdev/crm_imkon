import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { Public } from '../../common/decorators/public.decorator';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiConsumes,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  SAFE_UPLOAD_PROFILES,
  SafeUploadInterceptor,
} from '../../common/interceptors/safe-upload.interceptor';
import { RopService } from './rop.service';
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
  UpdateKpiSettingsDto,
  CallFilterDto,
  CreateRopReminderDto,
  UpdateRopReminderDto,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/constants/roles.constant';

@ApiTags('ROP')
@ApiBearerAuth('JWT-auth')
@Controller('rop')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ROP)
export class RopController {
  constructor(private readonly ropService: RopService) {}

  // ==================== DASHBOARD ====================

  @Get('dashboard')
  @ApiOperation({ summary: 'ROP Dashboard' })
  getDashboard(
    @CurrentUser('id') ropId: string,
    @Query('period') period?: string,
    @Query('customDate') customDate?: string,
  ) {
    return this.ropService.getDashboard(ropId, period, customDate);
  }

  // ==================== COUNTRIES & JOBS (read-only) ====================

  @Get('countries')
  @Roles(Role.ROP, Role.ADMIN, Role.OPERATOR, Role.CEO)
  @ApiOperation({ summary: "Davlatlar ro'yxati" })
  getCountries() {
    return this.ropService.getCountries();
  }

  @Get('jobs')
  @ApiOperation({ summary: "Ish turlari ro'yxati" })
  getJobs(@Query('countryId') countryId?: string) {
    return this.ropService.getJobs(countryId);
  }

  @Post('jobs')
  @ApiOperation({ summary: 'Yangi ish turi yaratish (Global link uchun)' })
  createJob(@Body() body: { title: string; countryId: string }) {
    return this.ropService.createJob(body);
  }

  // ==================== LEAD MANAGEMENT ====================

  @Get('leads')
  @ApiOperation({ summary: 'Barcha leadlar' })
  getLeads(@Query() filters: RopLeadFilterDto) {
    return this.ropService.getLeads(filters);
  }

  @Get('leads/success')
  @ApiOperation({ summary: 'SUCCESS_BY_OPERATOR leadlar (tekshirish uchun)' })
  getSuccessLeads() {
    return this.ropService.getSuccessLeads();
  }

  @Get('leads/:leadId')
  @ApiOperation({ summary: 'Lead details' })
  getLeadDetails(@Param('leadId') leadId: string) {
    return this.ropService.getLeadDetails(leadId);
  }

  @Delete('leads/rejected')
  @ApiOperation({
    summary:
      "Rad etilgan ustundagi leadlarni butunlay o'chirish (hammasi yoki donalab)",
    description:
      "Cancelled / blocked / reject_by_admin statusidagi leadlarni va ularning barcha ma'lumotlarini (ovozli xabarlari, hujjatlari, qo'ng'iroqlari) butunlay o'chiradi. leadIds berilmasa — barchasi o'chiriladi.",
  })
  deleteRejectedLeads(
    @Body() dto: DeleteRejectedLeadsDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.deleteRejectedLeads(dto, ropId);
  }

  @Post('leads/auto-distribute')
  @ApiOperation({
    summary: "Yangi (NEW) leadlarni operatorlarga avtomatik taqsimlash",
  })
  autoDistributeLeads(@CurrentUser('id') ropId: string) {
    return this.ropService.autoDistributePendingLeads(ropId);
  }

  @Put('leads/:leadId/assign-operator')
  @ApiOperation({ summary: 'Leadni operatorga tayinlash' })
  assignToOperator(
    @Param('leadId') leadId: string,
    @Body() dto: AssignToOperatorDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.assignToOperator(leadId, dto, ropId);
  }

  @Put('leads/:leadId/assign-admin')
  @ApiOperation({ summary: 'SUCCESS leadni adminga tayinlash' })
  assignToAdmin(
    @Param('leadId') leadId: string,
    @Body() dto: AssignToAdminDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.assignToAdmin(leadId, dto, ropId);
  }

  @Put('leads/:leadId/update-status')
  @ApiOperation({ summary: "Lead statusini o'zgartirish (drag-and-drop)" })
  updateLeadStatus(
    @Param('leadId') leadId: string,
    @Body() dto: UpdateLeadStatusDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.updateLeadStatus(leadId, dto, ropId);
  }

  @Post('leads/:leadId/check-image')
  @ApiOperation({ summary: 'Chek rasmi yuklash (muvaffaqiyatli status uchun)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
    new SafeUploadInterceptor({
      destination: './uploads/checks',
      allowedTypes: SAFE_UPLOAD_PROFILES.checks,
      maxSize: 10 * 1024 * 1024,
      required: true,
      prefix: 'check',
    }),
  )
  async uploadCheckImage(
    @Param('leadId') leadId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('note') note: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.saveCheckImage(leadId, file, note, ropId);
  }

  // ==================== OPERATOR MANAGEMENT ====================

  @Get('operators')
  @ApiOperation({ summary: 'Mening operatorlarim' })
  getMyOperators(
    @CurrentUser('id') ropId: string,
    @Query('date') date?: string,
  ) {
    return this.ropService.getMyOperators(ropId, date);
  }

  @Get('operators/:operatorId/kpi')
  @ApiOperation({ summary: 'Operator KPI statistikasi' })
  getOperatorKpi(
    @Param('operatorId') operatorId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.getOperatorKpi(operatorId, ropId);
  }

  @Get('operators/:operatorId/salary-history')
  @ApiOperation({ summary: 'Operator oylik maosh tarixi' })
  getOperatorSalaryHistory(
    @Param('operatorId') operatorId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.getOperatorSalaryHistory(operatorId, ropId);
  }

  @Get('operators/:operatorId/detail')
  @ApiOperation({ summary: "Operator batafsil ma'lumotlari" })
  getOperatorDetail(
    @Param('operatorId') operatorId: string,
    @CurrentUser('id') ropId: string,
    @Query('period') period?: string,
    @Query('customDate') customDate?: string,
  ) {
    return this.ropService.getOperatorDetail(operatorId, ropId, period, customDate);
  }

  @Get('operators/:operatorId/leads')
  @ApiOperation({ summary: 'Operatorga tayinlangan leadlar' })
  getOperatorLeads(
    @Param('operatorId') operatorId: string,
    @CurrentUser('id') ropId: string,
    @Query('period') period?: string,
    @Query('customDate') customDate?: string,
  ) {
    return this.ropService.getOperatorLeads(operatorId, ropId, period, customDate);
  }

  @Get('sip-lines')
  @ApiOperation({ summary: "SIP liniyalar ro'yxati (bo'sh/band)" })
  getSipLines() {
    return this.ropService.getSipLines();
  }

  @Post('operators')
  @ApiOperation({ summary: 'Operator yaratish' })
  createOperator(
    @Body() dto: CreateOperatorDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.createOperator(dto, ropId);
  }

  @Put('operators/:operatorId')
  @ApiOperation({ summary: 'Operator yangilash' })
  updateOperator(
    @Param('operatorId') operatorId: string,
    @Body() dto: UpdateOperatorDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.updateOperator(operatorId, dto, ropId);
  }

  @Delete('operators/:operatorId')
  @ApiOperation({ summary: "Operator o'chirish" })
  deleteOperator(
    @Param('operatorId') operatorId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.deleteOperator(operatorId, ropId);
  }

  @Post('operators/:operatorId/tasks')
  @ApiOperation({ summary: 'Operatorga task berish' })
  createTaskForOperator(
    @Param('operatorId') operatorId: string,
    @Body() dto: CreateTaskForOperatorDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.createTaskForOperator(operatorId, dto, ropId);
  }

  @Get('operators/:operatorId/tasks')
  @ApiOperation({ summary: "Operator tasklari ro'yxati" })
  getTasksForOperator(
    @Param('operatorId') operatorId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.getTasksForOperator(operatorId, ropId);
  }

  @Post('operators/:operatorId/notifications')
  @ApiOperation({ summary: 'Operatorga bildirishnoma yuborish' })
  sendNotificationToOperator(
    @Param('operatorId') operatorId: string,
    @Body() dto: SendNotificationToOperatorDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.sendNotificationToOperator(operatorId, dto, ropId);
  }

  // ==================== ADMIN LIST ====================

  @Get('admins')
  @ApiOperation({ summary: 'Adminlar (lead tayinlash uchun)' })
  getAdmins() {
    return this.ropService.getAdmins();
  }

  // ==================== VACANCY MANAGEMENT ====================

  @Get('vacancies')
  @ApiOperation({ summary: 'Mening vakansiyalarim' })
  getVacancies(@CurrentUser('id') ropId: string) {
    return this.ropService.getVacancies(ropId);
  }

  @Post('vacancies')
  @ApiOperation({ summary: 'Vakansiya yaratish' })
  createVacancy(
    @Body() dto: CreateVacancyDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.createVacancy(dto, ropId);
  }

  @Put('vacancies/:vacancyId')
  @ApiOperation({ summary: 'Vakansiya yangilash' })
  updateVacancy(
    @Param('vacancyId') vacancyId: string,
    @Body() dto: UpdateVacancyDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.updateVacancy(vacancyId, dto, ropId);
  }

  @Delete('vacancies/:vacancyId')
  @ApiOperation({ summary: "Vakansiya o'chirish" })
  deleteVacancy(
    @Param('vacancyId') vacancyId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.deleteVacancy(vacancyId, ropId);
  }

  // ==================== VACANCY LINK MANAGEMENT ====================

  @Get('vacancy-links')
  @ApiOperation({ summary: 'Mening linklarim' })
  getMyLinks(@CurrentUser('id') ropId: string) {
    return this.ropService.getMyLinks(ropId);
  }

  @Post('vacancy-links')
  @ApiOperation({ summary: 'Vakansiya uchun link yaratish' })
  createVacancyLink(
    @Body() dto: CreateVacancyLinkDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.createVacancyLink(dto, ropId);
  }

  @Get('vacancy-links/:linkId/stats')
  @ApiOperation({ summary: 'Link statistikasi' })
  getLinkStats(
    @Param('linkId') linkId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.getLinkStats(linkId, ropId);
  }

  @Put('vacancy-links/:linkId/toggle')
  @ApiOperation({ summary: "Link faollashtirish/o'chirish" })
  toggleLinkStatus(
    @Param('linkId') linkId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.toggleLinkStatus(linkId, ropId);
  }

  @Delete('vacancy-links/:linkId')
  @ApiOperation({ summary: "Linkni o'chirish" })
  deleteVacancyLink(
    @Param('linkId') linkId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.deleteVacancyLink(linkId, ropId);
  }

  // ==================== VACANCY QUESTIONS ====================

  @Get('vacancies/:vacancyId/questions')
  @ApiOperation({ summary: 'Vakansiya savollari' })
  getVacancyQuestions(@Param('vacancyId') vacancyId: string) {
    return this.ropService.getVacancyQuestions(vacancyId);
  }

  @Post('vacancies/questions')
  @ApiOperation({ summary: "Vakansiyaga savol qo'shish" })
  addVacancyQuestion(
    @Body() dto: CreateVacancyQuestionDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.addVacancyQuestion(dto, ropId);
  }

  // ==================== KPI SETTINGS ====================

  @Get('kpi-settings')
  @ApiOperation({ summary: 'KPI sozlamalarini olish' })
  getKpiSettings(@CurrentUser('id') ropId: string) {
    return this.ropService.getKpiSettings(ropId);
  }

  @Put('kpi-settings')
  @ApiOperation({ summary: 'KPI sozlamalarini saqlash' })
  updateKpiSettings(
    @CurrentUser('id') ropId: string,
    @Body() data: UpdateKpiSettingsDto,
  ) {
    return this.ropService.updateKpiSettings(ropId, data);
  }

  // ==================== CALLS ====================

  @Get('calls')
  @ApiOperation({ summary: "Qo'ng'iroqlar ro'yxati" })
  getCalls(@CurrentUser('id') ropId: string, @Query() params: CallFilterDto) {
    return this.ropService.getCalls(ropId, params);
  }

  @Get('calls/stats')
  @ApiOperation({ summary: "Qo'ng'iroqlar statistikasi" })
  getCallStats(@CurrentUser('id') ropId: string) {
    return this.ropService.getCallStats(ropId);
  }

  @Get('calls/:callId')
  @ApiOperation({ summary: "Qo'ng'iroq detallari" })
  getCallDetails(
    @Param('callId') callId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.getCallDetails(callId, ropId);
  }

  // ==================== NOTIFICATIONS ====================

  @Get('notifications')
  @ApiOperation({ summary: 'Bildirishnomalar' })
  getNotifications(@CurrentUser('id') ropId: string) {
    return this.ropService.getNotifications(ropId);
  }

  @Put('notifications/:notificationId/read')
  @ApiOperation({ summary: "Bildirishnomani o'qildi deb belgilash" })
  markNotificationAsRead(
    @Param('notificationId') notificationId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.markNotificationAsRead(notificationId, ropId);
  }

  @Post('notifications')
  @ApiOperation({ summary: 'Bildirishnoma yuborish' })
  sendNotification(
    @Body() dto: SendNotificationDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.sendNotification(dto, ropId);
  }

  // ==================== REMINDERS ====================

  @Get('reminders')
  @ApiOperation({ summary: 'Mening eslatmalarim' })
  getMyReminders(@CurrentUser('id') ropId: string) {
    return this.ropService.getMyReminders(ropId);
  }

  @Post('reminders')
  @ApiOperation({ summary: 'Eslatma yaratish' })
  createReminder(
    @CurrentUser('id') ropId: string,
    @Body() data: CreateRopReminderDto,
  ) {
    return this.ropService.createReminder(data, ropId);
  }

  @Put('reminders/:reminderId')
  @ApiOperation({ summary: 'Eslatmani tahrirlash' })
  updateReminder(
    @Param('reminderId') reminderId: string,
    @CurrentUser('id') ropId: string,
    @Body() data: UpdateRopReminderDto,
  ) {
    return this.ropService.updateReminder(reminderId, data, ropId);
  }

  @Put('reminders/:reminderId/complete')
  @ApiOperation({ summary: 'Eslatmani bajarildi deb belgilash' })
  completeReminder(
    @Param('reminderId') reminderId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.completeReminder(reminderId, ropId);
  }

  @Delete('reminders/:reminderId')
  @ApiOperation({ summary: "Eslatmani o'chirish" })
  deleteReminder(
    @Param('reminderId') reminderId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.deleteReminder(reminderId, ropId);
  }

  // ==================== TASKS ====================

  @Get('tasks')
  @ApiOperation({ summary: 'Menga tayinlangan tasklar' })
  getTasks(@CurrentUser('id') ropId: string) {
    return this.ropService.getTasks(ropId);
  }

  @Get('tasks/:taskId')
  @ApiOperation({ summary: 'Task tafsilotlari' })
  getTaskDetails(
    @Param('taskId') taskId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.getTaskDetails(taskId, ropId);
  }

  @Put('tasks/:taskId/status')
  @ApiOperation({ summary: 'Task statusini yangilash' })
  updateTaskStatus(
    @Param('taskId') taskId: string,
    @Body() dto: { status: string; comment?: string },
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.updateTaskStatus(taskId, dto, ropId);
  }

  // ==================== CATEGORY MANAGEMENT ====================

  @Get('categories')
  @ApiOperation({ summary: 'Barcha kategoriyalar' })
  getCategories() {
    return this.ropService.getCategories();
  }

  @Post('categories')
  @ApiOperation({ summary: 'Kategoriya yaratish' })
  createCategory(
    @Body() dto: CreateCategoryDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.createCategory(dto, ropId);
  }

  @Put('categories/:categoryId')
  @ApiOperation({ summary: 'Kategoriya yangilash' })
  updateCategory(
    @Param('categoryId') categoryId: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.updateCategory(categoryId, dto, ropId);
  }

  @Delete('categories/:categoryId')
  @ApiOperation({ summary: "Kategoriya o'chirish" })
  deleteCategory(
    @Param('categoryId') categoryId: string,
    @CurrentUser('id') ropId: string,
  ) {
    return this.ropService.deleteCategory(categoryId, ropId);
  }

  @Put('leads/:leadId/category')
  @ApiOperation({ summary: 'Leadga kategoriya tayinlash' })
  assignCategory(
    @Param('leadId') leadId: string,
    @Body() dto: AssignCategoryDto,
  ) {
    return this.ropService.assignCategory(leadId, dto);
  }

  // ==================== USER PANELS ====================

  @Get('user-panels')
  @ApiOperation({ summary: "Barcha user panellar ro'yxati" })
  getUserPanels(
    @Query('search') search?: string,
    @Query('country') country?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ropService.getUserPanels({
      search,
      country,
      page: page ? parseInt(page) : undefined,
      limit: limit ? parseInt(limit) : undefined,
    });
  }

  @Post('user-panels/:id/impersonate')
  @ApiOperation({ summary: 'User panel ga kirish uchun exchange code olish' })
  async getImpersonationCode(@Param('id') id: string) {
    return this.ropService.impersonateUserPanel(id);
  }

  @Post('user-panels/impersonate/exchange')
  @Public()
  @ApiOperation({ summary: 'Exchange code ni tokenlarga almashtirish' })
  async exchangeImpersonationCode(@Body('exchangeCode') exchangeCode: string) {
    return this.ropService.exchangeImpersonationCode(exchangeCode);
  }
}
