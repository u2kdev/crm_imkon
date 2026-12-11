import {
  Controller,
  Get,
  Query,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { TelegramBotService } from './telegram-bot.service';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Telegram Bot')
@Controller('bot')
export class TelegramBotController {
  constructor(private readonly botService: TelegramBotService) {}

  /**
   * Dashboard ma'lumotlari
   */
  @Public()
  @Get('dashboard')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bot Web App dashboard' })
  async getDashboard(@Query('tgId') tgId: string) {
    if (!tgId) throw new BadRequestException('tgId is required');
    return this.botService.getDashboard(Number(tgId));
  }

  /**
   * Faol vakansiyalar ro'yxati
   */
  @Public()
  @Get('vacancies')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Active vacancies for bot' })
  async getVacancies() {
    return this.botService.getActiveVacancies();
  }

  /**
   * User arizalari
   */
  @Public()
  @Get('applications')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User applications by telegram id' })
  async getApplications(@Query('tgId') tgId: string) {
    if (!tgId) throw new BadRequestException('tgId is required');
    const user = await this.botService.getUserByTelegramId(Number(tgId));
    if (!user || !user.phone) return [];
    return this.botService.getUserApplications(user.phone);
  }

  /**
   * User profili
   */
  @Public()
  @Get('profile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User profile' })
  async getProfile(@Query('tgId') tgId: string) {
    if (!tgId) throw new BadRequestException('tgId is required');
    return this.botService.getUserProfile(Number(tgId));
  }
}
