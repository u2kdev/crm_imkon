import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DatabaseIndexesService } from './database-indexes.service';
import { DatabaseSchemaService } from './database-schema.service';

// Core Entities
import { User } from '../modules/core/users/entities';
import {
  Country,
  Job,
  Questionnaire,
  JobType,
} from '../modules/core/lead-form/entities';
import {
  Reminder,
  Notification,
  ActivityLog,
} from '../modules/core/shared/entities';
import { CallRecord } from '../modules/core/shared/entities/call-record.entity';
import {
  Vacancy,
  VacancyLink,
  VacancyQuestion,
} from '../modules/core/vacancy/entities';

// User Panel Entities
import {
  UserPanel,
  UserDocument,
  UserMessage,
} from '../modules/user-panel/entities';

// CEO Entities
import { Expense, Income, EmployeePerformance } from '../modules/ceo/entities';

// Auth Entities
import { RefreshToken } from '../modules/auth/entities';
import {
  Lead,
  LeadHistory,
  LeadNote,
  LeadDocument,
} from 'src/modules/core/leads/entities/lead.entity';
import { LeadCategory } from 'src/modules/core/leads/entities/lead-category.entity';

// Admin Entities
import {
  AdminKanbanStage,
  RequiredDocumentType,
} from '../modules/admin/entities';

// Telegram Bot
import { TelegramBotUser } from '../modules/telegram-bot/entities/telegram-bot-user.entity';
import { TelegramLinkCode } from '../modules/telegram-bot/entities/telegram-link-code.entity';

// Germany Live
import { GlVacancy, GlApplication } from '../modules/germany-live/entities';
import { SalaryRateHistory } from '../modules/payroll/entities';

const entities = [
  // Core
  User,
  Lead,
  LeadHistory,
  LeadNote,
  LeadDocument,
  LeadCategory,
  Country,
  Job,
  Questionnaire,
  JobType,
  Reminder,
  Notification,
  ActivityLog,
  // Vacancy (TZ v2.0)
  Vacancy,
  VacancyLink,
  VacancyQuestion,
  // User Panel
  UserPanel,
  UserDocument,
  UserMessage,
  // CEO
  Expense,
  Income,
  EmployeePerformance,
  // Auth
  RefreshToken,
  // Admin
  AdminKanbanStage,
  RequiredDocumentType,
  // Call Records
  CallRecord,
  // Telegram Bot
  TelegramBotUser,
  TelegramLinkCode,
  // Germany Live
  GlVacancy,
  GlApplication,
  // Payroll
  SalaryRateHistory,
];

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get('DB_HOST', 'localhost'),
        port: configService.get<number>('DB_PORT', 5432),
        username: configService.get('DB_USERNAME', 'postgres'),
        password: configService.get('DB_PASSWORD', 'postgres'),
        database: configService.get('DB_NAME', 'imkon_crm'),
        entities: entities,
        synchronize: false,
        logging: false,
      }),
    }),
  ],
  providers: [DatabaseIndexesService, DatabaseSchemaService],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
