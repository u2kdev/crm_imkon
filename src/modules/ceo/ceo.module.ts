import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CeoController } from './ceo.controller';
import { CeoService } from './ceo.service';
import { User } from '../core/users/entities';
import { Lead, LeadHistory } from '../core/leads/entities';
import { Expense, Income, EmployeePerformance } from './entities';
import { Notification, ActivityLog, Reminder } from '../core/shared/entities';
import { Country } from '../core/lead-form/entities/lead-form.entity';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { PayrollModule } from '../payroll/payroll.module';

@Module({
  imports: [
    PayrollModule,
    TypeOrmModule.forFeature([
      User,
      Lead,
      LeadHistory,
      Expense,
      Income,
      EmployeePerformance,
      Notification,
      ActivityLog,
      Reminder,
      Country,
      CallRecord,
    ]),
  ],
  controllers: [CeoController],
  providers: [CeoService],
  exports: [CeoService],
})
export class CeoModule {}
