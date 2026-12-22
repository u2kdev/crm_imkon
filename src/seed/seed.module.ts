import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeedService } from './seed.service';
import {
  Country,
  Job,
  Questionnaire,
} from '../modules/core/lead-form/entities';
import { User } from '../modules/core/users/entities';
import { Lead } from '../modules/core/leads/entities';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Country, Job, Questionnaire, User, Lead]),
  ],
  providers: [SeedService],
  exports: [SeedService],
})
export class SeedModule {}
