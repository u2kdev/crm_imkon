import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GermanyLiveController } from './germany-live.controller';
import { GermanyLiveService } from './germany-live.service';
import { GlVacancy, GlApplication } from './entities';
import { TelegramBotModule } from '../telegram-bot';

@Module({
  imports: [
    TypeOrmModule.forFeature([GlVacancy, GlApplication]),
    TelegramBotModule,
  ],
  controllers: [GermanyLiveController],
  providers: [GermanyLiveService],
  exports: [GermanyLiveService],
})
export class GermanyLiveModule {}
