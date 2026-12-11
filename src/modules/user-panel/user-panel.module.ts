import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserPanelController } from './user-panel.controller';
import { UserPanelService } from './user-panel.service';
import { UserPanel, UserDocument, UserMessage } from './entities';
import { Notification } from '../core/shared/entities';
import { RequiredDocumentType } from '../admin/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UserPanel,
      UserDocument,
      UserMessage,
      Notification,
      RequiredDocumentType,
    ]),
  ],
  controllers: [UserPanelController],
  providers: [UserPanelService],
  exports: [UserPanelService],
})
export class UserPanelModule {}
