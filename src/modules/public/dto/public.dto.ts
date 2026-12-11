import {
  IsString,
  IsOptional,
  IsEmail,
  IsObject,
  IsDateString,
  IsArray,
  ValidateIf,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * PUBLIC MODULE DTOs - TZ v2.0
 *
 * Bu modul ikkita lead qabul qilish usulini qo'llab-quvvatlaydi:
 * 1. Global Link - Umumiy landing page orqali
 * 2. Vacancy Link - ROP tomonidan yaratilgan maxsus link orqali
 */

// ============================================
// LEAD SUBMISSION DTOs
// ============================================

/**
 * Global Link orqali lead yuborish
 * Foydalanuvchi o'zi davlat va ishni tanlaydi
 */
export class SubmitLeadViaGlobalLinkDto {
  @ApiProperty({
    description: 'Ism',
    example: 'Alisher',
  })
  @IsString()
  firstName: string;

  @ApiProperty({
    description: 'Familiya',
    example: 'Karimov',
  })
  @IsString()
  lastName: string;

  @ApiPropertyOptional({
    description: 'Otasining ismi',
    example: "Sherzod o'g'li",
  })
  @IsOptional()
  @IsString()
  middleName?: string;

  @ApiPropertyOptional({
    description: 'Email manzili',
    example: 'alisher@example.com',
  })
  @IsOptional()
  @ValidateIf((o) => o.email && o.email.length > 0)
  @IsEmail()
  email?: string;

  @ApiProperty({
    description: 'Telefon raqami',
    example: '+998901234567',
  })
  @IsString()
  phone: string;

  @ApiPropertyOptional({
    description: "Qo'shimcha telefon raqami",
    example: '+998907654321',
  })
  @IsOptional()
  @IsString()
  additionalPhone?: string;

  @ApiPropertyOptional({
    description: "Tug'ilgan sana",
    example: '1995-05-15',
  })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiProperty({
    description: 'Maqsad davlat ID',
    example: 'uuid-country-id',
  })
  @IsString()
  targetCountryId: string;

  @ApiProperty({
    description: 'Maqsad ish ID',
    example: 'uuid-job-id',
  })
  @IsString()
  targetJobId: string;

  @ApiPropertyOptional({
    description: 'Anketa javoblari',
    example: { experience: '3-5 yil', education: 'Oliy', language: 'B1' },
  })
  @IsOptional()
  @IsObject()
  questionnaireAnswers?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Tanlangan ish turlari (max 2 ta)',
    example: ['uuid-job-type-1', 'uuid-job-type-2'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedJobTypeIds?: string[];

  @ApiPropertyOptional({
    description: 'UTM Source',
    example: 'google',
  })
  @IsOptional()
  @IsString()
  utmSource?: string;

  @ApiPropertyOptional({
    description: 'UTM Medium',
    example: 'cpc',
  })
  @IsOptional()
  @IsString()
  utmMedium?: string;

  @ApiPropertyOptional({
    description: 'UTM Campaign',
    example: 'germany_jobs_2025',
  })
  @IsOptional()
  @IsString()
  utmCampaign?: string;
}

/**
 * Vacancy Link orqali lead yuborish
 * Davlat va ish vacancy dan avtomatik olinadi
 */
export class SubmitLeadViaVacancyLinkDto {
  @ApiProperty({
    description: 'Ism',
    example: 'Alisher',
  })
  @IsString()
  firstName: string;

  @ApiProperty({
    description: 'Familiya',
    example: 'Karimov',
  })
  @IsString()
  lastName: string;

  @ApiPropertyOptional({
    description: 'Otasining ismi',
    example: "Sherzod o'g'li",
  })
  @IsOptional()
  @IsString()
  middleName?: string;

  @ApiPropertyOptional({
    description: 'Email manzili',
    example: 'alisher@example.com',
  })
  @IsOptional()
  @ValidateIf((o) => o.email && o.email.length > 0)
  @IsEmail()
  email?: string;

  @ApiProperty({
    description: 'Telefon raqami',
    example: '+998901234567',
  })
  @IsString()
  phone: string;

  @ApiPropertyOptional({
    description: "Qo'shimcha telefon raqami",
    example: '+998907654321',
  })
  @IsOptional()
  @IsString()
  additionalPhone?: string;

  @ApiPropertyOptional({
    description: "Tug'ilgan sana",
    example: '1995-05-15',
  })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiPropertyOptional({
    description: 'Vacancy-specific anketa javoblari',
    example: { experience: '3-5 yil', education: 'Oliy' },
  })
  @IsOptional()
  @IsObject()
  questionnaireAnswers?: Record<string, any>;

  @ApiPropertyOptional({
    description: 'Global link uchun tanlangan ish ID',
    example: 'uuid-job-id',
  })
  @IsOptional()
  @IsString()
  selectedJobId?: string;

  @ApiPropertyOptional({
    description: 'Tanlangan ish turlari ID lari (max 2)',
    example: ['uuid-1', 'uuid-2'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedJobTypeIds?: string[];

  @ApiPropertyOptional({
    description: 'UTM Source (linkdan olinadi)',
    example: 'telegram',
  })
  @IsOptional()
  @IsString()
  utmSource?: string;

  @ApiPropertyOptional({
    description: 'UTM Medium (linkdan olinadi)',
    example: 'social',
  })
  @IsOptional()
  @IsString()
  utmMedium?: string;

  @ApiPropertyOptional({
    description: 'UTM Campaign (linkdan olinadi)',
    example: 'germany_2025',
  })
  @IsOptional()
  @IsString()
  utmCampaign?: string;
}

// ============================================
// CONFIGURATION DTOs
// ============================================

/**
 * Global Link uchun form konfiguratsiyasi
 */
export class GlobalLinkFormConfigDto {
  countries: {
    id: string;
    name: string;
    code: string;
  }[];

  jobs: {
    id: string;
    title: string;
    countryId: string;
    countryName: string;
  }[];

  questionnaires: {
    id: string;
    question: string;
    fieldType: string;
    options?: string[];
    isRequired: boolean;
    countryId?: string;
    jobId?: string;
  }[];
}

/**
 * Vacancy Link uchun form konfiguratsiyasi
 */
export class VacancyLinkFormConfigDto {
  vacancy: {
    id: string;
    title: string;
    description: string;
    country: string;
    countryId?: string;
    countryCode?: string;
    targetJob: string;
    requirements: string[];
    requiredDocuments: string[];
    salary?: string;
    workingHours?: string;
    benefits?: string[];
    /** jobId yo'q = global link, ish tanlash kerak */
    isGlobal?: boolean;
  };

  questions: {
    id: string;
    question: string;
    fieldType: string;
    options?: string[];
    isRequired: boolean;
  }[];

  linkInfo: {
    code: string;
    name: string;
    platform?: string | null;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  };

  /** Global link uchun: shu davlatdagi barcha ish turlari */
  availableJobs?: {
    id: string;
    title: string;
    jobTypes?: { id: string; title: string }[];
  }[];

  /** Admin paneldan qo'shilgan sorovnomalar (Questionnaire - kasbga bog'langan) */
  adminQuestionnaires?: {
    id: string;
    question: string;
    fieldType: string;
    options?: string[];
    isRequired: boolean;
  }[];

  /** Kasbga tegishli ish turlari (JobType) */
  jobTypes?: {
    id: string;
    title: string;
  }[];
}

// ============================================
// RESPONSE DTOs
// ============================================

export class LeadSubmissionResponseDto {
  success: boolean;
  message: string;
  leadId?: string;
  trackingCode?: string;
}

export class VacancyPublicInfoDto {
  id: string;
  title: string;
  description: string;
  country: string;
  targetJob: string;
  requirements: string[];
  salary?: string;
  benefits?: string[];
  isActive: boolean;
}
