import {
  Controller,
  Get,
  Param,
  Req,
  HttpCode,
  HttpStatus,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  StreamableFile,
  UseGuards,
  Header,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { TelegramBotService } from './telegram-bot.service';
import {
  TelegramAuthenticatedRequest,
  TelegramUserGuard,
} from './telegram-init-data.guard';
import { TelegramInitDataService } from './telegram-init-data.service';

@ApiTags('Telegram Bot')
@Controller('bot')
export class TelegramBotController {
  constructor(
    private readonly botService: TelegramBotService,
    private readonly initDataService: TelegramInitDataService,
  ) {}

  /**
   * Dashboard ma'lumotlari
   * SEC-13: Requires valid Telegram initData HMAC-SHA256 (via TelegramUserGuard)
   * tgId is extracted from validated initData, not from query parameter
   */
  @Public()
  @UseGuards(TelegramUserGuard)
  @Get('dashboard')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bot Web App dashboard' })
  async getDashboard(@Req() request: TelegramAuthenticatedRequest) {
    const tgId = request.telegramAuth.telegramId;
    return this.botService.getDashboard(tgId);
  }

  /**
   * Faol vakansiyalar ro'yxati
   * SEC-13: Requires valid Telegram initData HMAC-SHA256
   */
  @Public()
  @UseGuards(TelegramUserGuard)
  @Get('vacancies')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Active vacancies for bot' })
  async getVacancies() {
    return this.botService.getActiveVacancies();
  }

  /**
   * User arizalari
   * SEC-13: Requires valid Telegram initData HMAC-SHA256
   * tgId is extracted from validated initData
   */
  @Public()
  @UseGuards(TelegramUserGuard)
  @Get('applications')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User applications by telegram id' })
  async getApplications(@Req() request: TelegramAuthenticatedRequest) {
    const tgId = request.telegramAuth.telegramId;
    const user = await this.botService.getUserByTelegramId(tgId);
    if (!user || !user.phone) return [];
    return this.botService.getUserApplications(user.phone);
  }

  @Public()
  @Get('photo/:telegramId')
  @UseGuards(TelegramUserGuard)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Protected Telegram profile photo proxy' })
  async getProfilePhoto(
    @Param('telegramId') telegramIdParam: string,
    @Req() request: TelegramAuthenticatedRequest,
  ): Promise<StreamableFile> {
    const telegramId = Number(telegramIdParam);
    if (!Number.isSafeInteger(telegramId) || telegramId <= 0) {
      throw new BadRequestException('Invalid Telegram user ID');
    }
    if (
      request.telegramAuth.telegramId !== telegramId &&
      !(await this.initDataService.isActiveAdmin(
        request.telegramAuth.telegramId,
      ))
    ) {
      throw new ForbiddenException('Access to this photo is denied');
    }

    const photo = await this.botService.getUserPhotoContent(telegramId);
    if (!photo) throw new NotFoundException('Profile photo not found');
    return new StreamableFile(photo.data, {
      type: photo.contentType,
      length: photo.data.length,
    });
  }

  /**
   * User profili (SEC-13: Telegram ID faqat tekshirilgan initData'dan olinadi)
   */
  @Public()
  @UseGuards(TelegramUserGuard)
  @Get('profile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User profile' })
  async getProfile(@Req() request: TelegramAuthenticatedRequest) {
    return this.botService.getUserProfile(request.telegramAuth.telegramId);
  }
}
