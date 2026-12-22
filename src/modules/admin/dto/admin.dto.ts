import {
  IsOptional,
  IsString,
  IsEnum,
  IsDateString,
  IsInt,
  IsNumber,
  IsBoolean,
  IsArray,
  IsUUID,
  IsEmail,
  Min,
  Max,
  MinLength,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeadStatus } from '../../../common/constants/lead-status.constant';

export class CreateKanbanStageDto {
  @ApiProperty({ description: 'Ustun nomi' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiProperty({ description: 'Rang (hex)', example: '#f97316' })
  @IsString()
  color: string;

  @ApiPropertyOptional({
    description: 'Icon nomi (lucide)',
    example: 'FileSearch',
  })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiProperty({ description: 'Ota status', enum: LeadStatus })
  @IsEnum(LeadStatus)
  parentStatus: LeadStatus;

  @ApiPropertyOptional({ description: 'Tartib raqami' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  position?: number;
}

export class UpdateKanbanStageDto {
  @ApiPropertyOptional({ description: 'Ustun nomi' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({ description: 'Rang (hex)' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({ description: 'Icon nomi' })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({ description: 'Tartib raqami' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  position?: number;

  @ApiPropertyOptional({ description: 'Faol/nofaol' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateLeadStageDto {
  @ApiPropertyOptional({ description: 'Stage slug (null = asosiy ustun)' })
  @IsOptional()
  @IsString()
  stageSlug: string | null;
}

export class DashboardFilterDto {
  @ApiPropertyOptional({ enum: ['today', 'yesterday', 'week', 'month'] })
  @IsOptional()
  @IsString()
  period?: 'today' | 'yesterday' | 'week' | 'month';

  @ApiPropertyOptional({ enum: ['all', 'mine'] })
  @IsOptional()
  @IsString()
  filter?: 'all' | 'mine';
}

export class AnalyticsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional({ enum: ['daily', 'weekly', 'monthly'] })
  @IsOptional()
  @IsString()
  groupBy?: 'daily' | 'weekly' | 'monthly';
}

export class UpdateUserPanelDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  visaStatus?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AdminLeadFilterDto {
  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5000)
  limit?: number = 20;
}

export class AdminUpdateStatusDto {
  @ApiProperty({
    enum: [
      LeadStatus.IN_PROGRESS,
      LeadStatus.WAITING_DOCUMENTS,
      LeadStatus.SUCCESSFULLY,
      LeadStatus.REJECT_BY_ADMIN,
      LeadStatus.PAYMENT_RETURNED,
      LeadStatus.CONTRACT_GIVEN,
      LeadStatus.DEPOSIT_PAID,
      LeadStatus.SUBMITTED_MIGRATION,
      LeadStatus.PERMIT_RECEIVED,
      LeadStatus.VISA_SUBMITTED,
      LeadStatus.VISA_READY,
      LeadStatus.DEPARTED,
      LeadStatus.VISA_REJECTED,
      LeadStatus.PROBLEMATIC,
    ],
  })
  @IsEnum(LeadStatus)
  status: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

export class CreateUserPanelDto {
  @ApiProperty({ description: 'Lead ID' })
  @IsString()
  @IsUUID()
  leadId: string;

  @ApiPropertyOptional({ description: 'Login (default: ism)' })
  @IsOptional()
  @IsString()
  login?: string;

  @ApiPropertyOptional({
    description:
      'Parol (default: tasodifiy bir martalik parol; telefon raqami endi ishlatilmaydi)',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password?: string;
}

export class CreateRopDto {
  @ApiProperty()
  @IsEmail()
  email: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty()
  @IsString()
  firstName: string;

  @ApiProperty()
  @IsString()
  lastName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'SIP extension (masalan: operator1)' })
  @IsOptional()
  @IsString()
  sipExtension?: string;
}

export class UpdateRopDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'SIP extension (masalan: operator1)' })
  @IsOptional()
  @IsString()
  sipExtension?: string;
}

export class CreateCountryDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty()
  @IsString()
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  flagUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class UpdateCountryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  flagUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class CreateJobDto {
  @ApiProperty()
  @IsString()
  @IsUUID()
  countryId: string;

  @ApiProperty()
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  requirements?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  salaryFrom?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  salaryTo?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class UpdateJobDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsUUID()
  countryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  requirements?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  salaryFrom?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  salaryTo?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

// ==================== JOB TYPE DTO ====================

export class CreateJobTypeDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class UpdateJobTypeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class CreateQuestionnaireDto {
  @ApiProperty()
  @IsString()
  @IsUUID()
  jobId: string;

  @ApiProperty()
  @IsString()
  question: string;

  @ApiPropertyOptional({
    enum: ['text', 'select', 'multiselect', 'date', 'number', 'file'],
  })
  @IsOptional()
  @IsString()
  fieldType?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class UpdateQuestionnaireDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  question?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fieldType?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  options?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class CreateReminderDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty()
  @IsDateString()
  reminderDate: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsUUID()
  leadId?: string;
}

export class AddNoteDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  content: string;
}

export class UpdateReminderDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  reminderDate?: string;
}

export class CreateAdminLeadDto {
  @ApiProperty({ description: 'Ism' })
  @IsString()
  @MinLength(1)
  firstName: string;

  @ApiProperty({ description: 'Familiya' })
  @IsString()
  @MinLength(1)
  lastName: string;

  @ApiProperty({ description: 'Telefon raqam' })
  @IsString()
  @MinLength(1)
  phone: string;

  @ApiPropertyOptional({ description: 'Email' })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({ description: "Tug'ilgan sana" })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiPropertyOptional({ description: 'Davlat ID' })
  @IsOptional()
  @IsString()
  @IsUUID()
  countryId?: string;

  @ApiPropertyOptional({ description: 'Ish ID' })
  @IsOptional()
  @IsString()
  @IsUUID()
  jobId?: string;

  @ApiPropertyOptional({ description: 'Izoh' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateAdminLeadDto {
  @ApiPropertyOptional({ description: 'Ism' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  firstName?: string;

  @ApiPropertyOptional({ description: 'Familiya' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  lastName?: string;

  @ApiPropertyOptional({ description: 'Telefon raqam' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Email' })
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional({ description: "Tug'ilgan sana" })
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiPropertyOptional({ description: 'Davlat ID' })
  @IsOptional()
  @IsString()
  @IsUUID()
  countryId?: string;

  @ApiPropertyOptional({ description: 'Ish ID' })
  @IsOptional()
  @IsString()
  @IsUUID()
  jobId?: string;

  @ApiPropertyOptional({ description: 'Izoh' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Status',
    enum: [
      LeadStatus.IN_PROGRESS,
      LeadStatus.WAITING_DOCUMENTS,
      LeadStatus.SUCCESSFULLY,
      LeadStatus.REJECT_BY_ADMIN,
      LeadStatus.PAYMENT_RETURNED,
    ],
  })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;
}
