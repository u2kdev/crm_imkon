import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RopController } from './rop.controller';
import { RopService } from './rop.service';
import {
  Lead,
  LeadHistory,
  LeadDocument,
  LeadCategory,
} from '../core/leads/entities';
import { User } from '../core/users/entities';
import {
  Vacancy,
  VacancyLink,
  VacancyQuestion,
} from '../core/vacancy/entities';
import { Country, Job } from '../core/lead-form/entities/lead-form.entity';
import { Notification, Reminder } from '../core/shared/entities';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { CallRecordService } from '../asterisk/call-record.service';
import { AsteriskModule } from '../asterisk';
import { UserPanel } from '../user-panel/entities';
import { RefreshToken } from '../auth/entities';
import { PayrollModule } from '../payroll/payroll.module';

@Module({
  imports: [
    AsteriskModule,
    PayrollModule,
    TypeOrmModule.forFeature([
      Lead,
      LeadHistory,
      LeadDocument,
      LeadCategory,
      User,
      Vacancy,
      VacancyLink,
      VacancyQuestion,
      Country,
      Job,
      Notification,
      Reminder,
      CallRecord,
      UserPanel,
      RefreshToken,
    ]),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('jwt.accessSecret'),
        signOptions: {
          expiresIn: configService.get('jwt.accessExpiresIn'),
        },
      }),
    }),
  ],
  controllers: [RopController],
  providers: [RopService, CallRecordService],
  exports: [RopService],
})
export class RopModule {}
