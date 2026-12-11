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
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { UserPanelService } from './user-panel.service';
import {
  DocumentFilterDto,
  UploadDocumentDto,
  UpdateProfileDto,
  SendUserMessageDto,
  ChangePasswordDto,
  SubmitQuestionnaireDto,
} from './dto';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/constants/roles.constant';

@ApiTags('USER_PANEL')
@ApiBearerAuth('JWT-auth')
@Controller('user-panel')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.USER)
export class UserPanelController {
  constructor(private readonly userPanelService: UserPanelService) {}

  @Get('dashboard')
  async getDashboard(@Request() req) {
    return this.userPanelService.getDashboard(req.user.id);
  }

  @Get('visa-status')
  async getVisaStatus(@Request() req) {
    return this.userPanelService.getVisaStatus(req.user.id);
  }

  @Get('documents')
  async getMyDocuments(@Request() req, @Query() filters: DocumentFilterDto) {
    return this.userPanelService.getMyDocuments(req.user.id, filters);
  }

  @Get('documents/templates')
  async getTemplateDocuments(@Request() req) {
    return this.userPanelService.getTemplateDocuments(req.user.id);
  }

  // must be before :id route
  @Get('documents/required')
  async getRequiredDocuments(@Request() req) {
    return this.userPanelService.getRequiredDocuments(req.user.id);
  }

  @Get('documents/:id')
  async getDocument(@Request() req, @Param('id') id: string) {
    return this.userPanelService.getDocument(req.user.id, id);
  }

  @Delete('documents/:id')
  async deleteDocument(@Request() req, @Param('id') id: string) {
    return this.userPanelService.deleteDocument(req.user.id, id);
  }

  @Post('documents/upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/documents',
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          cb(null, `user-doc-${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (req, file, cb) => {
        const allowed =
          /\.(jpg|jpeg|png|gif|webp|pdf|doc|docx|xls|xlsx|txt|zip|rar)$/i;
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
  async uploadDocumentFile(
    @Request() req,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: UploadDocumentDto,
  ) {
    if (!file) {
      throw new BadRequestException('Fayl yuklanmadi');
    }
    const dto: UploadDocumentDto = {
      documentType: body.documentType || body.title || 'other',
      title: body.title || body.documentType || file.originalname,
      fileUrl: `uploads/documents/${file.filename}`,
      fileName: file.originalname,
      description: body.description || '',
    };
    return this.userPanelService.uploadDocument(req.user.id, dto, file);
  }

  @Get('messages')
  async getMessages(@Request() req) {
    return this.userPanelService.getMessages(req.user.id);
  }

  @Post('messages')
  async sendMessage(@Request() req, @Body() dto: SendUserMessageDto) {
    return this.userPanelService.sendMessage(req.user.id, dto);
  }

  @Post('messages/upload')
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
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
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
  async uploadChatFile(@UploadedFile() file: Express.Multer.File) {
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

  @Patch('messages/:id/read')
  async markMessageRead(@Request() req, @Param('id') id: string) {
    return this.userPanelService.markMessageRead(req.user.id, id);
  }

  @Get('profile')
  async getProfile(@Request() req) {
    return this.userPanelService.getProfile(req.user.id);
  }

  @Put('profile')
  async updateProfile(@Request() req, @Body() dto: UpdateProfileDto) {
    return this.userPanelService.updateProfile(req.user.id, dto);
  }

  @Post('change-password')
  async changePassword(@Request() req, @Body() dto: ChangePasswordDto) {
    return this.userPanelService.changePassword(req.user.id, dto);
  }

  @Get('progress')
  async getProgress(@Request() req) {
    return this.userPanelService.getProgress(req.user.id);
  }

  @Get('status')
  async getStatus(@Request() req) {
    return this.userPanelService.getStatus(req.user.id);
  }

  @Get('notifications')
  async getNotifications(@Request() req) {
    return this.userPanelService.getNotifications(req.user.id);
  }

  // must be before :id route
  @Patch('notifications/read-all')
  async markAllNotificationsRead(@Request() req) {
    return this.userPanelService.markAllNotificationsRead(req.user.id);
  }

  @Patch('notifications/:id/read')
  async markNotificationRead(@Request() req, @Param('id') id: string) {
    return this.userPanelService.markNotificationRead(req.user.id, id);
  }

  @Delete('notifications/messages')
  async deleteMessageNotifications(@Request() req) {
    return this.userPanelService.deleteMessageNotifications(req.user.id);
  }

  @Delete('notifications/:id')
  async deleteNotification(@Request() req, @Param('id') id: string) {
    return this.userPanelService.deleteNotification(req.user.id, id);
  }

  @Get('payments')
  async getPayments(@Request() req) {
    return this.userPanelService.getPayments(req.user.id);
  }

  @Get('payments/summary')
  async getPaymentSummary(@Request() req) {
    return this.userPanelService.getPaymentSummary(req.user.id);
  }

  @Get('questionnaires')
  async getQuestionnaires(@Request() req) {
    return this.userPanelService.getQuestionnaires(req.user.id);
  }

  @Get('questionnaires/:id')
  async getQuestionnaireDetails(@Request() req, @Param('id') id: string) {
    return this.userPanelService.getQuestionnaireDetails(req.user.id, id);
  }

  @Post('questionnaires/:id/submit')
  async submitQuestionnaire(
    @Request() req,
    @Param('id') id: string,
    @Body() data: SubmitQuestionnaireDto,
  ) {
    return this.userPanelService.submitQuestionnaire(req.user.id, id, data);
  }
}
