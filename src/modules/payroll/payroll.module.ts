import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../core/users/entities';
import { Lead } from '../core/leads/entities';
import { SalaryRateHistory } from './entities';
import { PayrollService } from './payroll.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Lead, SalaryRateHistory])],
  providers: [PayrollService],
  exports: [PayrollService],
})
export class PayrollModule {}
