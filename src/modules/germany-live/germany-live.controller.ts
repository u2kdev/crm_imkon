import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { v4 as uuid } from 'uuid';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { GermanyLiveService } from './germany-live.service';
import { TelegramBotService } from '../telegram-bot/telegram-bot.service';
import { Public } from '../../common/decorators/public.decorator';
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
  @UseInterceptors(
    FileInterceptor('cv', {
      storage: diskStorage({
        destination: './uploads/cv',
        filename: (req, file, cb) => {
          const name = uuid() + extname(file.originalname);
          cb(null, name);
        },
      }),
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
      fileFilter: (req, file, cb) => {
        const allowed = ['.pdf', '.doc', '.docx', '.jpg', '.jpeg', '.png'];
        const ext = extname(file.originalname).toLowerCase();
        if (allowed.includes(ext)) cb(null, true);
        else cb(new BadRequestException('Faqat PDF, DOC, DOCX, JPG, PNG'), false);
      },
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

  @Public() // TODO: protect with admin guard using tgId check
  @Get('admin/dashboard')
  @ApiOperation({ summary: 'GL Admin dashboard' })
  async getDashboard() {
    return this.glService.getDashboard();
  }

  @Public()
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

  @Public()
  @Post('admin/vacancies')
  @ApiOperation({ summary: 'Create GL vacancy' })
  async createVacancy(
    @Body() dto: CreateGlVacancyDto,
    @Query('tgId') tgId?: string,
  ) {
    return this.glService.createVacancy(dto, tgId);
  }

  @Public()
  @Put('admin/vacancies/:id')
  @ApiOperation({ summary: 'Update GL vacancy' })
  async updateVacancy(
    @Param('id') id: string,
    @Body() dto: UpdateGlVacancyDto,
  ) {
    return this.glService.updateVacancy(id, dto);
  }

  @Public()
  @Delete('admin/vacancies/:id')
  @ApiOperation({ summary: 'Delete GL vacancy' })
  async deleteVacancy(@Param('id') id: string) {
    return this.glService.deleteVacancy(id);
  }

  // ==============================
  // ADMIN - Applications / CVs
  // ==============================

  @Public()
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

  @Public()
  @Get('admin/applications/:id')
  @ApiOperation({ summary: 'Get GL application detail' })
  async getApplicationById(@Param('id') id: string) {
    return this.glService.getApplicationById(id);
  }

  @Public()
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

  @Public()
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

  @Public()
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

  @Public()
  @Get('admin/users/:telegramId/photo')
  @ApiOperation({ summary: 'Get user profile photo URL' })
  async getUserPhoto(@Param('telegramId') telegramId: string) {
    const url = await this.botService.getUserPhotoUrl(Number(telegramId));
    return { photoUrl: url };
  }

  @Public()
  @Post('admin/users/send-message')
  @ApiOperation({ summary: 'Send text message to user via bot' })
  async sendMessage(@Body() dto: SendMessageDto) {
    return this.botService.sendMessageToUser(dto.telegramId, dto.text);
  }

  @Public()
  @Post('admin/users/send-media')
  @ApiOperation({ summary: 'Send photo/video to user via bot' })
  async sendMedia(@Body() dto: SendMediaDto) {
    if (dto.type === 'photo') {
      return this.botService.sendPhotoToUser(dto.telegramId, dto.mediaUrl, dto.caption);
    } else {
      return this.botService.sendVideoToUser(dto.telegramId, dto.mediaUrl, dto.caption);
    }
  }

  @Public()
  @Post('admin/users/broadcast')
  @ApiOperation({ summary: 'Broadcast message to all users' })
  async broadcast(@Body() dto: BroadcastDto) {
    const photoUrl = dto.mediaType === 'photo' ? dto.mediaUrl : undefined;
    const videoUrl = dto.mediaType === 'video' ? dto.mediaUrl : undefined;
    return this.botService.sendBroadcast(dto.text, photoUrl, videoUrl, dto.caption);
  }

  @Public()
  @Put('admin/users/:id/admin')
  @ApiOperation({ summary: 'Set user admin status' })
  async setUserAdmin(
    @Param('id') id: string,
    @Body('isAdmin') isAdmin: boolean,
  ) {
    return this.botService.setUserAdmin(id, isAdmin);
  }

  @Public()
  @Post('admin/upload-media')
  @ApiOperation({ summary: 'Upload photo/video file for messaging' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/chat',
        filename: (_req, file, cb) => {
          const ext = extname(file.originalname) || '.jpg';
          cb(null, `${uuid()}${ext}`);
        },
      }),
      limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
    }),
  )
  async uploadMedia(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Fayl yuklanmadi');
    const url = `/uploads/chat/${file.filename}`;
    return { success: true, url };
  }
}
