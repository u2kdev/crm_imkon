import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MulterModule } from '@nestjs/platform-express';
import { OperatorController } from './operator.controller';
import { OperatorService } from './operator.service';
import {
  Lead,
  LeadHistory,
  LeadNote,
  LeadDocument,
} from '../core/leads/entities';
import { Reminder, Notification } from '../core/shared/entities';
import { Country } from '../core/lead-form/entities/lead-form.entity';
import { User } from '../core/users/entities/user.entity';
import { AsteriskModule } from '../asterisk/asterisk.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Lead,
      LeadHistory,
      LeadNote,
      LeadDocument,
      Reminder,
      Notification,
      Country,
      User,
    ]),
    MulterModule.register({
      dest: './uploads/documents',
    }),
    forwardRef(() => AsteriskModule),
  ],
  controllers: [OperatorController],
  providers: [OperatorService],
  exports: [OperatorService],
})
export class OperatorModule {}
