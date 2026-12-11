import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import {
  Lead,
  LeadHistory,
  LeadNote,
  LeadDocument,
} from '../core/leads/entities';
import {
  Country,
  Job,
  Questionnaire,
  JobType,
} from '../core/lead-form/entities';
import { UserPanel, UserDocument, UserMessage } from '../user-panel/entities';
import { User } from '../core/users/entities';
import { Reminder, Notification } from '../core/shared/entities';
import { AdminKanbanStage, RequiredDocumentType } from './entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Lead,
      LeadHistory,
      LeadNote,
      LeadDocument,
      Country,
      Job,
      Questionnaire,
      JobType,
      UserPanel,
      UserDocument,
      UserMessage,
      User,
      Reminder,
      Notification,
      AdminKanbanStage,
      RequiredDocumentType,
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
