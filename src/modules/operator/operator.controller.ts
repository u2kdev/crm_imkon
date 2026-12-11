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
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiConsumes,
} from '@nestjs/swagger';
import { OperatorService } from './operator.service';
import {
  OperatorLeadFilterDto,
  UpdateLeadStatusDto,
  AcceptPaymentDto,
  AddNoteDto,
  CreateReminderDto,
  CreateLeadManualDto,
  EditLeadDto,
  DocumentFilterDto,
  PaymentFilterDto,
  KpiFilterDto,
  CallbackFilterDto,
  ReviewDocumentDto,
  ConfirmPaymentDto,
  RejectPaymentDto,
} from './dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/constants/roles.constant';

@ApiTags('Operator')
@ApiBearerAuth('JWT-auth')
@Controller('operator')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.OPERATOR)
export class OperatorController {
  constructor(private readonly operatorService: OperatorService) {}

  // ==================== DASHBOARD ====================

  @Get('dashboard')
  @ApiOperation({ summary: 'Operator Dashboard' })
  getDashboard(
    @CurrentUser('id') operatorId: string,
    @Query('period') period?: string,
    @Query('customDate') customDate?: string,
  ) {
    return this.operatorService.getDashboard(operatorId, period, customDate);
  }

  // ==================== LEADS ====================

  @Get('leads')
  @ApiOperation({ summary: 'Menga tayinlangan leadlar' })
  getMyLeads(
    @CurrentUser('id') operatorId: string,
    @Query() filters: OperatorLeadFilterDto,
  ) {
    return this.operatorService.getMyLeads(operatorId, filters);
  }

  @Get('leads/reprocess')
  @ApiOperation({ summary: 'Qayta ishlash kerak (vaqti yetgan)' })
  getReprocessLeads(@CurrentUser('id') operatorId: string) {
    return this.operatorService.getReprocessLeads(operatorId);
  }

  @Get('leads/:leadId')
  @ApiOperation({ summary: 'Lead details' })
  getLeadDetails(
    @Param('leadId') leadId: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.getLeadDetails(leadId, operatorId);
  }

  @Put('leads/:leadId/status')
  @ApiOperation({ summary: "Lead statusini o'zgartirish" })
  updateLeadStatus(
    @Param('leadId') leadId: string,
    @Body() dto: UpdateLeadStatusDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.updateLeadStatus(leadId, dto, operatorId);
  }

  @Put('leads/:leadId/edit')
  @ApiOperation({ summary: "Lead ma'lumotlarini tahrirlash" })
  editLead(
    @Param('leadId') leadId: string,
    @Body() dto: EditLeadDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.editLead(leadId, dto, operatorId);
  }

  // ==================== CHEK RASMI ====================

  @Post('leads/:leadId/check-image')
  @ApiOperation({ summary: 'Chek rasmi yuklash (muvaffaqiyatli status uchun)' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/checks',
        filename: (_req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `check-${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (_req, file, cb) => {
        if (file.mimetype.match(/\/(jpg|jpeg|png|gif|webp|pdf)$/)) {
          cb(null, true);
        } else {
          cb(
            new BadRequestException(
              'Faqat rasm yoki PDF fayl yuklash mumkin',
            ) as any,
            false,
          );
        }
      },
    }),
  )
  async uploadCheckImage(
    @Param('leadId') leadId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('note') note: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.saveCheckImage(leadId, file, note, operatorId);
  }

  // ==================== TO'LOV ====================

  @Post('leads/:leadId/payment')
  @ApiOperation({ summary: "To'lov qabul qilish" })
  acceptPayment(
    @Param('leadId') leadId: string,
    @Body() dto: AcceptPaymentDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.acceptPayment(leadId, dto, operatorId);
  }

  // ==================== HUJJATLAR ====================

  @Post('leads/:leadId/documents')
  @ApiOperation({ summary: 'Hujjat yuklash' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (_req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `doc-${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (_req, file, cb) => {
        if (
          file.mimetype.match(
            /\/(jpg|jpeg|png|gif|webp|pdf|doc|docx|xls|xlsx)$/,
          )
        ) {
          cb(null, true);
        } else {
          cb(
            new Error('Faqat rasm, PDF yoki hujjat fayllari qabul qilinadi'),
            false,
          );
        }
      },
    }),
  )
  uploadDocument(
    @Param('leadId') leadId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('documentType') documentType: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.uploadDocument(
      leadId,
      file,
      documentType,
      operatorId,
    );
  }

  @Get('leads/:leadId/documents')
  @ApiOperation({ summary: 'Lead hujjatlari' })
  getLeadDocuments(
    @Param('leadId') leadId: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.getLeadDocuments(leadId, operatorId);
  }

  // ==================== IZOHLAR ====================

  @Post('leads/:leadId/notes')
  @ApiOperation({ summary: "Izoh qo'shish" })
  addNote(
    @Param('leadId') leadId: string,
    @Body() dto: AddNoteDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.addNote(leadId, dto, operatorId);
  }

  @Get('leads/:leadId/notes')
  @ApiOperation({ summary: 'Lead izohlari' })
  getLeadNotes(
    @Param('leadId') leadId: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.getLeadNotes(leadId, operatorId);
  }

  // ==================== HUJJATLAR (ALL DOCUMENTS) ====================

  @Get('documents')
  @ApiOperation({ summary: 'Barcha hujjatlar' })
  getAllDocuments(
    @CurrentUser('id') operatorId: string,
    @Query() params: DocumentFilterDto,
  ) {
    return this.operatorService.getAllDocuments(operatorId, params);
  }

  @Get('documents/:documentId')
  @ApiOperation({ summary: 'Hujjat detallari' })
  getDocumentDetails(
    @Param('documentId') documentId: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.getDocumentDetails(documentId, operatorId);
  }

  @Put('documents/:documentId/review')
  @ApiOperation({ summary: 'Hujjatni tekshirish (tasdiqlash/rad etish)' })
  reviewDocument(
    @Param('documentId') documentId: string,
    @Body() data: ReviewDocumentDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.reviewDocument(documentId, data, operatorId);
  }

  // ==================== TO'LOVLAR ====================

  @Get('payments')
  @ApiOperation({ summary: "To'lovlar ro'yxati" })
  getPayments(
    @CurrentUser('id') operatorId: string,
    @Query() params: PaymentFilterDto,
  ) {
    return this.operatorService.getPayments(operatorId, params);
  }

  @Get('payments/:paymentId')
  @ApiOperation({ summary: "To'lov detallari" })
  getPaymentDetails(
    @Param('paymentId') paymentId: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.getPaymentDetails(paymentId, operatorId);
  }

  @Put('payments/:paymentId/confirm')
  @ApiOperation({ summary: "To'lovni tasdiqlash" })
  confirmPayment(
    @Param('paymentId') paymentId: string,
    @Body() data: ConfirmPaymentDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.confirmPayment(paymentId, data, operatorId);
  }

  @Put('payments/:paymentId/reject')
  @ApiOperation({ summary: "To'lovni rad etish" })
  rejectPayment(
    @Param('paymentId') paymentId: string,
    @Body() data: RejectPaymentDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.rejectPayment(paymentId, data, operatorId);
  }

  // ==================== KPI ====================

  @Get('kpi')
  @ApiOperation({ summary: 'Mening KPI' })
  getMyKpi(@CurrentUser('id') operatorId: string) {
    return this.operatorService.getMyKpi(operatorId);
  }

  @Get('kpi/details')
  @ApiOperation({ summary: 'KPI detallari' })
  getKpiDetails(
    @CurrentUser('id') operatorId: string,
    @Query() params: KpiFilterDto,
  ) {
    return this.operatorService.getKpiDetails(operatorId, params);
  }

  @Get('salary-history')
  @ApiOperation({ summary: 'Oylik maosh tarixi' })
  getSalaryHistory(@CurrentUser('id') operatorId: string) {
    return this.operatorService.getSalaryHistory(operatorId);
  }

  @Get('success-leads')
  @ApiOperation({ summary: 'Muvaffaqiyatli lidlar ro\'yxati (lead_history asosida)' })
  getSuccessLeads(
    @CurrentUser('id') operatorId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.operatorService.getSuccessLeadsList(operatorId, dateFrom, dateTo);
  }

  // ==================== CALLBACKS ====================

  @Get('callbacks')
  @ApiOperation({ summary: 'Callback leadlar' })
  getCallbacks(
    @CurrentUser('id') operatorId: string,
    @Query() params: CallbackFilterDto,
  ) {
    return this.operatorService.getCallbacks(operatorId, params);
  }

  // ==================== ESLATMALAR ====================

  @Get('reminders')
  @ApiOperation({ summary: 'Mening eslatmalarim' })
  getMyReminders(@CurrentUser('id') operatorId: string) {
    return this.operatorService.getMyReminders(operatorId);
  }

  @Post('reminders')
  @ApiOperation({ summary: 'Eslatma yaratish' })
  createReminder(
    @Body() dto: CreateReminderDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.createReminder(dto, operatorId);
  }

  @Put('reminders/:reminderId/complete')
  @ApiOperation({ summary: 'Eslatmani bajarildi deb belgilash' })
  completeReminder(
    @Param('reminderId') reminderId: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.completeReminder(reminderId, operatorId);
  }

  @Delete('reminders/:reminderId')
  @ApiOperation({ summary: "Eslatmani o'chirish" })
  deleteReminder(
    @Param('reminderId') reminderId: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.deleteReminder(reminderId, operatorId);
  }

  // ==================== BILDIRISHNOMALAR ====================

  @Get('notifications')
  @ApiOperation({ summary: 'Mening bildirishnomalarim' })
  getMyNotifications(@CurrentUser('id') operatorId: string) {
    return this.operatorService.getMyNotifications(operatorId);
  }

  @Put('notifications/:notificationId/read')
  @ApiOperation({ summary: "Bildirishnomani o'qildi deb belgilash" })
  markNotificationAsRead(
    @Param('notificationId') notificationId: string,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.markNotificationAsRead(
      notificationId,
      operatorId,
    );
  }

  @Put('notifications/read-all')
  @ApiOperation({ summary: "Barchasini o'qildi deb belgilash" })
  markAllNotificationsAsRead(@CurrentUser('id') operatorId: string) {
    return this.operatorService.markAllNotificationsAsRead(operatorId);
  }

  // ==================== QO'LDA LEAD YARATISH ====================

  @Post('leads/manual')
  @ApiOperation({ summary: "Kiruvchi qo'ng'iroq asosida lead yaratish" })
  createLeadManual(
    @Body() dto: CreateLeadManualDto,
    @CurrentUser('id') operatorId: string,
  ) {
    return this.operatorService.createLeadManual(dto, operatorId);
  }

  // ==================== STATISTIKA ====================

  @Get('stats')
  @ApiOperation({ summary: 'Mening statistikam' })
  getMyStats(@CurrentUser('id') operatorId: string) {
    return this.operatorService.getMyStats(operatorId);
  }

  // ==================== COUNTRIES (read-only) ====================

  @Get('countries')
  @Roles(Role.OPERATOR, Role.ADMIN, Role.ROP, Role.CEO)
  @ApiOperation({ summary: "Faol davlatlar ro'yxati" })
  getCountries() {
    return this.operatorService.getCountries();
  }
}
