import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { GermanyLiveService } from './germany-live.service';
import { TelegramBotService } from '../telegram-bot/telegram-bot.service';
import { Public } from '../../common/decorators/public.decorator';
import {
  TelegramAdminGuard,
  TelegramAuthenticatedRequest,
} from '../telegram-bot/telegram-init-data.guard';
import {
  SAFE_UPLOAD_PROFILES,
  SafeUploadInterceptor,
} from '../../common/interceptors/safe-upload.interceptor';
import { resolveUploadedMedia } from './uploaded-media.util';
import {
  CreateGlVacancyDto,
  UpdateGlVacancyDto,
  SendMessageDto,
  SendMediaDto,
  BroadcastDto,
  SubmitGlApplicationDto,
} from './dto';

@ApiTags('Germany Live')
@Controller('germany-live')
export class GermanyLiveController {
  constructor(
    private readonly glService: GermanyLiveService,
    private readonly botService: TelegramBotService,
  ) {}

  // ==============================
  // PUBLIC - Bot Web App endpoints
  // ==============================

  @Public()
  @Get('vacancies/active')
  @ApiOperation({ summary: 'Active GL vacancies for bot' })
  async getActiveVacancies() {
    return this.glService.getActiveVacancies();
  }

  @Public()
  @Get('vacancies/:id')
  @ApiOperation({ summary: 'Get GL vacancy by ID' })
  async getVacancyById(@Param('id') id: string) {
    return this.glService.getVacancyById(id);
  }

  @Public()
  @Post('apply')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('cv', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    }),
    new SafeUploadInterceptor({
      destination: './uploads/cv',
      allowedTypes: SAFE_UPLOAD_PROFILES.documents,
      maxSize: 10 * 1024 * 1024,
      prefix: 'cv',
    }),
  )
  @ApiOperation({ summary: 'Submit GL application with CV' })
  async submitApplication(
    @Body() dto: SubmitGlApplicationDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const cvPath = file ? `/uploads/cv/${file.filename}` : undefined;
    return this.glService.submitApplication(dto, cvPath);
  }

  // ==============================
  // ADMIN - Vacancy CRUD
  // ==============================

  @UseGuards(TelegramAdminGuard)
  @Get('admin/dashboard')
  @ApiOperation({ summary: 'GL Admin dashboard' })
  async getDashboard() {
    return this.glService.getDashboard();
  }

  @UseGuards(TelegramAdminGuard)
  @Get('admin/vacancies')
  @ApiOperation({ summary: 'List all GL vacancies (admin)' })
  async getVacancies(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.glService.getVacancies(
      Number(page) || 1,
      Number(limit) || 20,
    );
  }

  @UseGuards(TelegramAdminGuard)
  @Post('admin/vacancies')
  @ApiOperation({ summary: 'Create GL vacancy' })
  async createVacancy(
    @Body() dto: CreateGlVacancyDto,
    @Req() request: TelegramAuthenticatedRequest,
  ) {
    return this.glService.createVacancy(
      dto,
      String(request.telegramAuth.telegramId),
    );
  }

  @UseGuards(TelegramAdminGuard)
  @Put('admin/vacancies/:id')
  @ApiOperation({ summary: 'Update GL vacancy' })
  async updateVacancy(
    @Param('id') id: string,
    @Body() dto: UpdateGlVacancyDto,
  ) {
    return this.glService.updateVacancy(id, dto);
  }

  @UseGuards(TelegramAdminGuard)
  @Delete('admin/vacancies/:id')
  @ApiOperation({ summary: 'Delete GL vacancy' })
  async deleteVacancy(@Param('id') id: string) {
    return this.glService.deleteVacancy(id);
  }

  // ==============================
  // ADMIN - Applications / CVs
  // ==============================

  @UseGuards(TelegramAdminGuard)
  @Get('admin/applications')
  @ApiOperation({ summary: 'List GL applications/CVs' })
  async getApplications(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('vacancyId') vacancyId?: string,
  ) {
    return this.glService.getApplications(
      Number(page) || 1,
      Number(limit) || 20,
      vacancyId,
    );
  }

  @UseGuards(TelegramAdminGuard)
  @Get('admin/applications/:id')
  @ApiOperation({ summary: 'Get GL application detail' })
  async getApplicationById(@Param('id') id: string) {
    return this.glService.getApplicationById(id);
  }

  @UseGuards(TelegramAdminGuard)
  @Put('admin/applications/:id/status')
  @ApiOperation({ summary: 'Update GL application status' })
  async updateApplicationStatus(
    @Param('id') id: string,
    @Body('status') status: string,
  ) {
    return this.glService.updateApplicationStatus(id, status);
  }

  // ==============================
  // ADMIN - Bot Users
  // ==============================

  @UseGuards(TelegramAdminGuard)
  @Get('admin/users')
  @ApiOperation({ summary: 'List bot users' })
  async getUsers(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.botService.getAllUsers(
      Number(page) || 1,
      Number(limit) || 20,
      search,
    );
  }

  @UseGuards(TelegramAdminGuard)
  @Get('admin/users-with-photos')
  @ApiOperation({ summary: 'List bot users with profile photos' })
  async getUsersWithPhotos(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
  ) {
    return this.botService.getUsersWithPhotos(
      Number(page) || 1,
      Number(limit) || 20,
      search,
    );
  }

  @UseGuards(TelegramAdminGuard)
  @Get('admin/users/:telegramId/photo')
  @ApiOperation({ summary: 'Get user profile photo URL' })
  async getUserPhoto(@Param('telegramId') telegramId: string) {
    const url = await this.botService.getUserPhotoUrl(Number(telegramId));
    return { photoUrl: url };
  }

  @UseGuards(TelegramAdminGuard)
  @Post('admin/users/send-message')
  @ApiOperation({ summary: 'Send text message to user via bot' })
  async sendMessage(@Body() dto: SendMessageDto) {
    return this.botService.sendMessageToUser(dto.telegramId, dto.text);
  }

  @UseGuards(TelegramAdminGuard)
  @Post('admin/users/send-media')
  @ApiOperation({ summary: 'Send photo/video to user via bot' })
  async sendMedia(@Body() dto: SendMediaDto) {
    const mediaPath = await resolveUploadedMedia(dto.mediaUrl, dto.type);
    if (dto.type === 'photo') {
      return this.botService.sendPhotoToUser(
        dto.telegramId,
        mediaPath,
        dto.caption,
      );
    }
    return this.botService.sendVideoToUser(
      dto.telegramId,
      mediaPath,
      dto.caption,
    );
  }

  @UseGuards(TelegramAdminGuard)
  @Post('admin/users/broadcast')
  @ApiOperation({ summary: 'Broadcast message to all users' })
  async broadcast(@Body() dto: BroadcastDto) {
    let mediaPath: string | undefined;
    if (dto.mediaType) {
      if (!dto.mediaUrl) {
        throw new BadRequestException('Media fayl tanlanmagan');
      }
      mediaPath = await resolveUploadedMedia(dto.mediaUrl, dto.mediaType);
    }
    return this.botService.sendBroadcast(
      dto.text,
      dto.mediaType === 'photo' ? mediaPath : undefined,
      dto.mediaType === 'video' ? mediaPath : undefined,
      dto.caption,
    );
  }

  @UseGuards(TelegramAdminGuard)
  @Put('admin/users/:id/admin')
  @ApiOperation({ summary: 'Set user admin status' })
  async setUserAdmin(
    @Param('id') id: string,
    @Body('isAdmin') isAdmin: boolean,
  ) {
    return this.botService.setUserAdmin(id, isAdmin);
  }

  @UseGuards(TelegramAdminGuard)
  @Post('admin/upload-media')
  @ApiOperation({ summary: 'Upload photo/video file for messaging' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 20 * 1024 * 1024, files: 1 },
    }),
    new SafeUploadInterceptor({
      destination: './uploads/chat',
      allowedTypes: SAFE_UPLOAD_PROFILES.media,
      maxSize: 20 * 1024 * 1024,
      required: true,
      prefix: 'media',
    }),
  )
  async uploadMedia(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Fayl yuklanmadi');
    const url = `/uploads/chat/${file.filename}`;
    return { success: true, url };
  }
}
