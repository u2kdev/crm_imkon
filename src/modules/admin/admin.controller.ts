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
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiConsumes,
} from '@nestjs/swagger';
import { FileInterceptor, FileFieldsInterceptor } from '@nestjs/platform-express';
import { diskStorage, memoryStorage } from 'multer';
import { extname } from 'path';
import {
  SAFE_UPLOAD_PROFILES,
  SafeUploadInterceptor,
} from '../../common/interceptors/safe-upload.interceptor';
import { AdminService } from './admin.service';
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
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/constants/roles.constant';

const ALLOWED_DOC_EXTENSIONS = /\.(pdf|doc|docx|xls|xlsx|png|jpg|jpeg|webp)$/i;

const documentFileFilter = (
  _req: unknown,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (!file.originalname.match(ALLOWED_DOC_EXTENSIONS)) {
    return cb(
      new BadRequestException(
        'Faqat PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, JPEG, WEBP formatlar qabul qilinadi',
      ),
      false,
    );
  }
  cb(null, true);
};

// Lead hujjatlari uchun arxivlar (ZIP/RAR/7Z) ham ruxsat etiladi
const ALLOWED_LEAD_DOC_EXTENSIONS =
  /\.(pdf|doc|docx|xls|xlsx|png|jpg|jpeg|webp|zip|rar|7z)$/i;

const leadDocumentFileFilter = (
  _req: unknown,
  file: Express.Multer.File,
  cb: (error: Error | null, acceptFile: boolean) => void,
) => {
  if (!file.originalname.match(ALLOWED_LEAD_DOC_EXTENSIONS)) {
    return cb(
      new BadRequestException(
        'Faqat PDF, DOC, DOCX, XLS, XLSX, PNG, JPG, JPEG, WEBP, ZIP, RAR, 7Z formatlar qabul qilinadi',
      ),
      false,
    );
  }
  cb(null, true);
};

@ApiTags('Admin')
@ApiBearerAuth('JWT-auth')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Admin Dashboard' })
  getDashboard(
    @CurrentUser('id') adminId: string,
    @Query() filters: DashboardFilterDto,
  ) {
    return this.adminService.getDashboard(adminId, filters);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Admin Analytics — haftalik trend va statistika' })
  getAnalytics(
    @CurrentUser('id') adminId: string,
    @Query() query: AnalyticsQueryDto,
  ) {
    return this.adminService.getAnalytics(adminId, query);
  }

  // manual CRUD - must be before :leadId

  @Post('leads/manual')
  @ApiOperation({ summary: "Admin o'zi lead yaratish (qo'lda)" })
  createManualLead(
    @Body() dto: CreateAdminLeadDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.createManualLead(dto, adminId);
  }

  @Get('leads/manual/:leadId')
  @ApiOperation({ summary: "Admin o'zi yaratgan lead tafsilotlari" })
  getManualLeadDetails(
    @Param('leadId') leadId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.getManualLeadDetails(leadId, adminId);
  }

  @Put('leads/manual/:leadId')
  @ApiOperation({ summary: "Admin o'zi yaratgan leadni yangilash" })
  updateManualLead(
    @Param('leadId') leadId: string,
    @Body() dto: UpdateAdminLeadDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.updateManualLead(leadId, dto, adminId);
  }

  @Delete('leads/manual/:leadId')
  @ApiOperation({ summary: "Admin o'zi yaratgan leadni o'chirish" })
  deleteManualLead(
    @Param('leadId') leadId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.deleteManualLead(leadId, adminId);
  }

  @Get('leads')
  @ApiOperation({ summary: 'Menga tayinlangan leadlar' })
  getMyLeads(
    @CurrentUser('id') adminId: string,
    @Query() filters: AdminLeadFilterDto,
  ) {
    return this.adminService.getMyLeads(adminId, filters);
  }

  @Get('leads/:leadId')
  @ApiOperation({ summary: 'Lead details' })
  getLeadDetails(
    @Param('leadId') leadId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.getLeadDetails(leadId, adminId);
  }

  @Put('leads/:leadId/edit')
  @ApiOperation({ summary: 'Leadni tahrirlash (barcha leadlar uchun)' })
  updateLead(
    @Param('leadId') leadId: string,
    @Body() dto: UpdateAdminLeadDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.updateLead(leadId, dto, adminId);
  }

  @Put('leads/:leadId/status')
  @ApiOperation({ summary: 'Lead statusini yangilash' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'rejectScreenshot', maxCount: 1 },
        { name: 'paymentReturnReceipt', maxCount: 1 },
      ],
      {
        storage: memoryStorage(),
        limits: { fileSize: 10 * 1024 * 1024, files: 2 },
      },
    ),
    new SafeUploadInterceptor({
      destination: './uploads/status-images',
      allowedTypes: SAFE_UPLOAD_PROFILES.images,
      maxSize: 10 * 1024 * 1024,
      prefix: 'status',
    }),
  )
  updateLeadStatus(
    @Param('leadId') leadId: string,
    @Body() dto: AdminUpdateStatusDto,
    @CurrentUser('id') adminId: string,
    @UploadedFiles()
    files: {
      rejectScreenshot?: Express.Multer.File[];
      paymentReturnReceipt?: Express.Multer.File[];
    },
  ) {
    return this.adminService.updateLeadStatus(leadId, dto, adminId, files);
  }

  @Put('leads/:leadId/payment-percent')
  @ApiOperation({ summary: "To'lov foizini yangilash" })
  updatePaymentPercent(
    @Param('leadId') leadId: string,
    @Body() dto: { paymentPercent: number; depositAmount?: number; paymentDate?: string },
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.updatePaymentPercent(leadId, dto, adminId);
  }

  @Post('leads/:leadId/notes')
  @ApiOperation({ summary: "Izoh qo'shish" })
  addNote(
    @Param('leadId') leadId: string,
    @Body() dto: AddNoteDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.addNote(leadId, dto, adminId);
  }

  @Post('user-panels')
  @ApiOperation({ summary: 'User Panel yaratish' })
  createUserPanel(
    @Body() dto: CreateUserPanelDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.createUserPanel(dto, adminId);
  }

  @Get('user-panels')
  @ApiOperation({ summary: "User Panellar ro'yxati" })
  getUserPanels(@CurrentUser('id') adminId: string) {
    return this.adminService.getUserPanels(adminId);
  }

  @Get('user-panels/:userPanelId')
  @ApiOperation({ summary: 'User Panel details' })
  getUserPanelDetails(
    @CurrentUser('id') adminId: string,
    @Param('userPanelId') userPanelId: string,
  ) {
    return this.adminService.getUserPanelDetails(adminId, userPanelId);
  }

  @Put('user-panels/:userPanelId')
  @ApiOperation({ summary: 'User Panel yangilash' })
  updateUserPanel(
    @Param('userPanelId') userPanelId: string,
    @Body() dto: UpdateUserPanelDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.updateUserPanel(adminId, userPanelId, dto);
  }

  @Post('user-panels/:userPanelId/reset-password')
  @ApiOperation({ summary: 'User Panel parolini tasodifiy parolga almashtirish' })
  resetUserPanelPassword(
    @Param('userPanelId') userPanelId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.resetUserPanelPassword(adminId, userPanelId);
  }

  @Delete('user-panels/:userPanelId')
  @ApiOperation({ summary: "User Panel o'chirish" })
  deleteUserPanel(
    @CurrentUser('id') adminId: string,
    @Param('userPanelId') userPanelId: string,
  ) {
    return this.adminService.deleteUserPanel(adminId, userPanelId);
  }

  @Get('rops')
  @ApiOperation({ summary: "ROPlar ro'yxati" })
  getRops() {
    return this.adminService.getRops();
  }

  @Post('rops')
  @ApiOperation({ summary: 'ROP yaratish' })
  createRop(@Body() dto: CreateRopDto, @CurrentUser('id') adminId: string) {
    return this.adminService.createRop(dto, adminId);
  }

  @Put('rops/:ropId')
  @ApiOperation({ summary: 'ROP yangilash' })
  updateRop(
    @Param('ropId') ropId: string,
    @Body() dto: UpdateRopDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.updateRop(ropId, dto, adminId);
  }

  @Delete('rops/:ropId')
  @ApiOperation({ summary: "ROP o'chirish" })
  deleteRop(@Param('ropId') ropId: string, @CurrentUser('id') adminId: string) {
    return this.adminService.deleteRop(ropId, adminId);
  }

  @Get('rops/:ropId/detail')
  @ApiOperation({ summary: 'ROP batafsil' })
  getRopDetail(@Param('ropId') ropId: string) {
    return this.adminService.getRopDetail(ropId);
  }

  @Get('rops/:ropId/stats')
  @ApiOperation({ summary: 'ROP statistikasi' })
  getRopStats(@Param('ropId') ropId: string) {
    return this.adminService.getRopStats(ropId);
  }

  @Get('countries')
  @Roles(Role.ADMIN, Role.ROP, Role.OPERATOR, Role.CEO)
  @ApiOperation({ summary: "Davlatlar ro'yxati" })
  getCountries() {
    return this.adminService.getCountries();
  }

  @Post('countries')
  @ApiOperation({ summary: 'Davlat yaratish' })
  createCountry(@Body() dto: CreateCountryDto) {
    return this.adminService.createCountry(dto);
  }

  @Put('countries/:countryId')
  @ApiOperation({ summary: 'Davlat yangilash' })
  updateCountry(
    @Param('countryId') countryId: string,
    @Body() dto: UpdateCountryDto,
  ) {
    return this.adminService.updateCountry(countryId, dto);
  }

  @Delete('countries/:countryId')
  @ApiOperation({ summary: "Davlat o'chirish" })
  deleteCountry(@Param('countryId') countryId: string) {
    return this.adminService.deleteCountry(countryId);
  }

  @Get('jobs')
  @ApiOperation({ summary: "Ishlar ro'yxati" })
  getJobs(@Query('countryId') countryId?: string) {
    return this.adminService.getJobs(countryId);
  }

  @Post('jobs')
  @ApiOperation({ summary: 'Ish yaratish' })
  createJob(@Body() dto: CreateJobDto) {
    return this.adminService.createJob(dto);
  }

  @Put('jobs/:jobId')
  @ApiOperation({ summary: 'Ish yangilash' })
  updateJob(@Param('jobId') jobId: string, @Body() dto: UpdateJobDto) {
    return this.adminService.updateJob(jobId, dto);
  }

  @Delete('jobs/:jobId')
  @ApiOperation({ summary: "Ish o'chirish" })
  deleteJob(@Param('jobId') jobId: string) {
    return this.adminService.deleteJob(jobId);
  }

  // ─── JOB TYPES (Ish turlari) ───

  @Get('jobs/:jobId/job-types')
  @ApiOperation({ summary: "Ishga tegishli ish turlari ro'yxati" })
  getJobTypes(@Param('jobId') jobId: string) {
    return this.adminService.getJobTypes(jobId);
  }

  @Post('jobs/:jobId/job-types')
  @ApiOperation({ summary: 'Ish turi yaratish' })
  createJobType(@Param('jobId') jobId: string, @Body() dto: CreateJobTypeDto) {
    return this.adminService.createJobType(jobId, dto);
  }

  @Put('job-types/:id')
  @ApiOperation({ summary: 'Ish turini yangilash' })
  updateJobType(@Param('id') id: string, @Body() dto: UpdateJobTypeDto) {
    return this.adminService.updateJobType(id, dto);
  }

  @Delete('job-types/:id')
  @ApiOperation({ summary: "Ish turini o'chirish" })
  deleteJobType(@Param('id') id: string) {
    return this.adminService.deleteJobType(id);
  }

  @Get('questionnaires')
  @ApiOperation({ summary: 'Anketa savollari' })
  getQuestionnaires(@Query('jobId') jobId?: string) {
    return this.adminService.getQuestionnaires(jobId);
  }

  @Post('questionnaires')
  @ApiOperation({ summary: 'Savol yaratish' })
  createQuestionnaire(@Body() dto: CreateQuestionnaireDto) {
    return this.adminService.createQuestionnaire(dto);
  }

  @Put('questionnaires/:questionnaireId')
  @ApiOperation({ summary: 'Savol yangilash' })
  updateQuestionnaire(
    @Param('questionnaireId') questionnaireId: string,
    @Body() dto: UpdateQuestionnaireDto,
  ) {
    return this.adminService.updateQuestionnaire(questionnaireId, dto);
  }

  @Delete('questionnaires/:questionnaireId')
  @ApiOperation({ summary: "Savol o'chirish" })
  deleteQuestionnaire(@Param('questionnaireId') questionnaireId: string) {
    return this.adminService.deleteQuestionnaire(questionnaireId);
  }

  @Get('reminders')
  @ApiOperation({ summary: 'Mening eslatmalarim' })
  getMyReminders(@CurrentUser('id') adminId: string) {
    return this.adminService.getMyReminders(adminId);
  }

  @Post('reminders')
  @ApiOperation({ summary: 'Eslatma yaratish' })
  createReminder(
    @Body() dto: CreateReminderDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.createReminder(dto, adminId);
  }

  @Put('reminders/:reminderId/complete')
  @ApiOperation({ summary: 'Eslatmani bajarildi deb belgilash' })
  completeReminder(
    @Param('reminderId') reminderId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.completeReminder(reminderId, adminId);
  }

  @Delete('reminders/:reminderId')
  @ApiOperation({ summary: "Eslatmani o'chirish" })
  deleteReminder(
    @Param('reminderId') reminderId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.deleteReminder(reminderId, adminId);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'Mening bildirishnomalarim' })
  getMyNotifications(@CurrentUser('id') adminId: string) {
    return this.adminService.getMyNotifications(adminId);
  }

  @Put('notifications/read-all')
  @ApiOperation({ summary: "Barcha bildirishnomalarni o'qildi deb belgilash" })
  markAllNotificationsAsRead(@CurrentUser('id') adminId: string) {
    return this.adminService.markAllNotificationsAsRead(adminId);
  }

  @Put('notifications/:notificationId/read')
  @ApiOperation({ summary: "Bildirishnomani o'qildi deb belgilash" })
  markNotificationAsRead(
    @Param('notificationId') notificationId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.markNotificationAsRead(notificationId, adminId);
  }

  @Delete('notifications/:notificationId')
  @ApiOperation({ summary: "Bildirishnomani o'chirish" })
  deleteNotification(
    @Param('notificationId') notificationId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.deleteNotification(notificationId, adminId);
  }

  @Delete('notifications')
  @ApiOperation({ summary: "Barcha bildirishnomalarni o'chirish" })
  deleteAllNotifications(@CurrentUser('id') adminId: string) {
    return this.adminService.deleteAllNotifications(adminId);
  }

  // ========== LEAD DOCUMENTS (admin hujjat yuklash) ==========

  @Get('leads/:leadId/documents')
  @ApiOperation({ summary: 'Lead uchun admin yuklagan hujjatlar' })
  getLeadDocuments(
    @Param('leadId') leadId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.getLeadDocuments(adminId, leadId);
  }

  @Post('leads/:leadId/documents')
  @ApiOperation({ summary: 'Leadga hujjat yuklash' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `lead-doc-${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 50 * 1024 * 1024 },
      fileFilter: leadDocumentFileFilter,
    }),
  )
  uploadLeadDocument(
    @Param('leadId') leadId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { name: string },
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.uploadLeadDocument(leadId, file, body.name, adminId);
  }

  @Delete('leads/:leadId/documents/:docId')
  @ApiOperation({ summary: 'Lead hujjatni o\'chirish' })
  deleteLeadDocument(
    @Param('leadId') leadId: string,
    @Param('docId') docId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.deleteLeadDocument(leadId, docId, adminId);
  }

  @Get('leads/:leadId/templates')
  @ApiOperation({ summary: 'Lead uchun namuna hujjatlar' })
  getLeadTemplates(
    @Param('leadId') leadId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.getLeadTemplates(adminId, leadId);
  }

  @Post('leads/:leadId/templates')
  @ApiOperation({ summary: 'Namuna hujjat yuklash' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `template-${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: documentFileFilter,
    }),
  )
  uploadLeadTemplate(
    @Param('leadId') leadId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { title: string; documentType: string; description?: string },
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.uploadLeadTemplate(leadId, file, body, adminId);
  }

  @Delete('leads/:leadId/templates/:templateId')
  @ApiOperation({ summary: "Namuna hujjatni o'chirish" })
  deleteLeadTemplate(
    @Param('leadId') leadId: string,
    @Param('templateId') templateId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.deleteLeadTemplate(adminId, leadId, templateId);
  }

  @Put('user-documents/:docId/status')
  @ApiOperation({ summary: 'User hujjat statusini yangilash' })
  updateUserDocumentStatus(
    @Param('docId') docId: string,
    @Body() dto: { status: string; rejectionReason?: string },
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.updateUserDocumentStatus(adminId, docId, dto);
  }

  @Post('tasks')
  @ApiOperation({ summary: 'ROPga task tayinlash' })
  createTask(
    @Body()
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
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.createTask(dto, adminId);
  }

  @Get('tasks')
  @ApiOperation({ summary: 'Yaratilgan tasklar' })
  getTasks(@CurrentUser('id') adminId: string) {
    return this.adminService.getTasks(adminId);
  }

  @Get('kanban-stages')
  @ApiOperation({ summary: 'Kanban sub-stage ustunlari' })
  getKanbanStages() {
    return this.adminService.getKanbanStages();
  }

  @Post('kanban-stages')
  @ApiOperation({ summary: 'Yangi kanban ustun yaratish' })
  createKanbanStage(
    @Body() dto: CreateKanbanStageDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.createKanbanStage(dto, adminId);
  }

  @Put('kanban-stages/reorder')
  @ApiOperation({ summary: 'Kanban ustunlar tartibini yangilash' })
  reorderKanbanStages(
    @Body() dto: { stages: { id: string; position: number }[] },
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.reorderKanbanStages(dto.stages, adminId);
  }

  @Put('kanban-stages/:stageId')
  @ApiOperation({ summary: 'Kanban ustunni yangilash' })
  updateKanbanStage(
    @Param('stageId') stageId: string,
    @Body() dto: UpdateKanbanStageDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.updateKanbanStage(stageId, dto, adminId);
  }

  @Delete('kanban-stages/:stageId')
  @ApiOperation({ summary: "Kanban ustunni o'chirish" })
  deleteKanbanStage(
    @Param('stageId') stageId: string,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.deleteKanbanStage(stageId, adminId);
  }

  @Put('leads/:leadId/stage')
  @ApiOperation({ summary: "Lead sub-stage'ini o'zgartirish" })
  updateLeadStage(
    @Param('leadId') leadId: string,
    @Body() dto: UpdateLeadStageDto,
    @CurrentUser('id') adminId: string,
  ) {
    return this.adminService.updateLeadStage(leadId, dto, adminId);
  }

  @Get('document-types')
  @ApiOperation({ summary: "Kerakli hujjat turlari ro'yxati" })
  getRequiredDocumentTypes() {
    return this.adminService.getRequiredDocumentTypes();
  }

  @Post('document-types')
  @ApiOperation({ summary: 'Kerakli hujjat turi yaratish' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(
            null,
            `doctype-template-${uniqueSuffix}${extname(file.originalname)}`,
          );
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: documentFileFilter,
    }),
  )
  createRequiredDocumentType(
    @Body()
    body: {
      name: string;
      description?: string;
      isRequired?: boolean;
      position?: number;
    },
    @CurrentUser('id') adminId: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.adminService.createRequiredDocumentType(body, adminId, file);
  }

  @Put('document-types/:id')
  @ApiOperation({ summary: 'Kerakli hujjat turini yangilash' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(
            null,
            `doctype-template-${uniqueSuffix}${extname(file.originalname)}`,
          );
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: documentFileFilter,
    }),
  )
  updateRequiredDocumentType(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      isRequired?: boolean;
      isActive?: boolean;
      position?: number;
    },
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.adminService.updateRequiredDocumentType(id, body, file);
  }

  @Delete('document-types/:id')
  @ApiOperation({ summary: "Kerakli hujjat turini o'chirish" })
  deleteRequiredDocumentType(@Param('id') id: string) {
    return this.adminService.deleteRequiredDocumentType(id);
  }

  @Post('document-types/:id/template')
  @ApiOperation({ summary: 'Hujjat turiga namuna fayl yuklash' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(
            null,
            `doctype-template-${uniqueSuffix}${extname(file.originalname)}`,
          );
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: documentFileFilter,
    }),
  )
  uploadDocumentTypeTemplate(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.adminService.uploadDocumentTypeTemplate(id, file);
  }

  @Delete('document-types/:id/template')
  @ApiOperation({ summary: "Hujjat turi namuna faylini o'chirish" })
  removeDocumentTypeTemplate(@Param('id') id: string) {
    return this.adminService.removeDocumentTypeTemplate(id);
  }

  @Get('messages/conversations')
  @ApiOperation({ summary: 'Barcha suhbatlar royxati' })
  getConversations(@CurrentUser('id') adminId: string) {
    return this.adminService.getConversations(adminId);
  }

  @Get('messages/unread-count')
  @ApiOperation({ summary: "O'qilmagan xabarlar soni" })
  getTotalUnreadCount(@CurrentUser('id') adminId: string) {
    return this.adminService.getTotalUnreadCount(adminId);
  }

  @Get('messages/:userPanelId')
  @ApiOperation({ summary: 'User panel bilan xabarlar tarixi' })
  getUserPanelMessages(
    @CurrentUser('id') adminId: string,
    @Param('userPanelId') userPanelId: string,
  ) {
    return this.adminService.getUserPanelMessages(adminId, userPanelId);
  }

  @Delete('messages/:userPanelId')
  @ApiOperation({ summary: "Suhbatni o'chirish" })
  deleteConversation(
    @CurrentUser('id') adminId: string,
    @Param('userPanelId') userPanelId: string,
  ) {
    return this.adminService.deleteConversation(adminId, userPanelId);
  }

  @Patch('messages/:id/read')
  @ApiOperation({ summary: "Xabarni o'qilgan deb belgilash" })
  markMessageRead(@CurrentUser('id') adminId: string, @Param('id') id: string) {
    return this.adminService.markMessageRead(adminId, id);
  }

  @Post('messages/:userPanelId')
  @ApiOperation({ summary: 'User panelga xabar yuborish' })
  sendMessageToUserPanel(
    @CurrentUser('id') adminId: string,
    @Param('userPanelId') userPanelId: string,
    @Body() dto: { message: string; attachmentUrl?: string },
  ) {
    return this.adminService.sendMessageToUserPanel(adminId, userPanelId, dto);
  }

  @Post('messages/upload/file')
  @ApiOperation({ summary: 'Chat uchun fayl yuklash' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/chat',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `chat-${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 },
      fileFilter: (req, file, cb) => {
        const allowed = /\.(jpg|jpeg|png|gif|webp|pdf|doc|docx|xls|xlsx)$/i;
        if (allowed.test(extname(file.originalname))) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException("Fayl turi qo'llab-quvvatlanmaydi") as any,
            false,
          );
        }
      },
    }),
  )
  uploadChatFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Fayl yuklanmadi');
    const fileUrl = `/uploads/chat/${file.filename}`;
    const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(file.originalname);
    return {
      url: fileUrl,
      originalName: file.originalname,
      size: file.size,
      isImage,
    };
  }
}
