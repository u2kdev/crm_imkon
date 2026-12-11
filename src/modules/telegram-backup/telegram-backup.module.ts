import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { TelegramBackupService } from './telegram-backup.service';
import { TelegramBackupController } from './telegram-backup.controller';
import { Lead } from '../core/leads/entities/lead.entity';
import { User } from '../core/users/entities';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { Vacancy } from '../core/vacancy/entities/vacancy.entity';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([Lead, User, CallRecord, Vacancy]),
  ],
  controllers: [TelegramBackupController],
  providers: [TelegramBackupService],
  exports: [TelegramBackupService],
})
export class TelegramBackupModule {}
