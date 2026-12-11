import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TelegramBotService } from './telegram-bot.service';
import { TelegramBotController } from './telegram-bot.controller';
import { TelegramBotUser } from './entities/telegram-bot-user.entity';
import { Lead } from '../core/leads/entities/lead.entity';
import { Vacancy, VacancyLink } from '../core/vacancy/entities/vacancy.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([TelegramBotUser, Lead, Vacancy, VacancyLink]),
  ],
  controllers: [TelegramBotController],
  providers: [TelegramBotService],
  exports: [TelegramBotService],
})
export class TelegramBotModule {}
