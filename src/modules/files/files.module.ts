import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FilesController } from './files.controller';
import { Lead } from '../core/leads/entities/lead.entity';
import { UserPanel } from '../user-panel/entities/user-panel.entity';
import { CallRecord } from '../core/shared/entities/call-record.entity';
import { User } from '../core/users/entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lead, UserPanel, CallRecord, User]),
  ],
  controllers: [FilesController],
})
export class FilesModule {}