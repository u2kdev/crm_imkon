import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TelegramBotService } from './telegram-bot.service';
import { TelegramBotController } from './telegram-bot.controller';
import { TelegramBotUser } from './entities/telegram-bot-user.entity';
import { TelegramLinkCode } from './entities/telegram-link-code.entity';
import { User } from '../core/users/entities';
import { Lead } from '../core/leads/entities/lead.entity';
import { Vacancy, VacancyLink } from '../core/vacancy/entities/vacancy.entity';
import { TelegramInitDataService } from './telegram-init-data.service';
import { TelegramEmployeeLinkService } from './telegram-employee-link.service';
import {
  TelegramAdminGuard,
  TelegramUserGuard,
} from './telegram-init-data.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TelegramBotUser,
      TelegramLinkCode,
      User,
      Lead,
      Vacancy,
      VacancyLink,
    ]),
  ],
  controllers: [TelegramBotController],
  providers: [
    TelegramBotService,
    TelegramInitDataService,
    TelegramEmployeeLinkService,
    TelegramAdminGuard,
    TelegramUserGuard,
  ],
  exports: [
    TelegramBotService,
    TelegramInitDataService,
    TelegramEmployeeLinkService,
    TelegramAdminGuard,
    TelegramUserGuard,
  ],
})
export class TelegramBotModule {}
