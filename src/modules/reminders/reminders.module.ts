import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Reminder, Notification } from '../core/shared/entities';
import { ReminderSchedulerService } from './reminder-scheduler.service';

@Module({
  imports: [TypeOrmModule.forFeature([Reminder, Notification])],
  providers: [ReminderSchedulerService],
})
export class RemindersModule {}
