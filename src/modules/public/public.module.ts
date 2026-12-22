import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PublicController } from './public.controller';
import { PublicService } from './public.service';

// Core Entities
import { Lead, LeadHistory } from '../core/leads/entities/lead.entity';
import {
  Country,
  Job,
  Questionnaire,
  JobType,
} from '../core/lead-form/entities/lead-form.entity';
import {
  Vacancy,
  VacancyLink,
  VacancyQuestion,
} from '../core/vacancy/entities/vacancy.entity';
import { RopModule } from '../rop/rop.module';

/**
 * PUBLIC MODULE - TZ v2.0
 *
 * Autentifikatsiyasiz foydalaniladigan public modul.
 *
 * Asosiy funksiyalar:
 * 1. Global Link orqali lead qabul qilish
 * 2. Vacancy Link orqali lead qabul qilish
 * 3. Form konfiguratsiyalarini berish
 *
 * Entities:
 * - Lead, LeadHistory - Lead yaratish va tarix
 * - Country, Job, Questionnaire - Form uchun reference data
 * - Vacancy, VacancyLink, VacancyQuestion - Vacancy link funksionalligi
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      // Lead entities
      Lead,
      LeadHistory,
      // Reference data
      Country,
      Job,
      Questionnaire,
      JobType,
      // Vacancy entities
      Vacancy,
      VacancyLink,
      VacancyQuestion,
    ]),
    RopModule,
  ],
  controllers: [PublicController],
  providers: [PublicService],
  exports: [PublicService],
})
export class PublicModule {}
