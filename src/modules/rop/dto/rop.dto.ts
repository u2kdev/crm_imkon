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
  Min,
  Max,
  MinLength,
  ArrayMinSize,
  ArrayMaxSize,
  IsObject,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeadStatus } from '../../../common/constants/lead-status.constant';

/**
 * Lead filterlar
 */
export class RopLeadFilterDto {
  @ApiPropertyOptional({ enum: LeadStatus })
  @IsOptional()
  @IsEnum(LeadStatus)
  status?: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  operatorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  adminId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  countryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  vacancyId?: string;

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
  limit?: number = 20;
}

/**
 * Rad etilgan ustundagi leadlarni butunlay o'chirish (bulk yoki donalab).
 * leadIds berilmasa — barcha rad etilgan (cancelled / blocked / reject_by_admin)
 * statusdagi leadlar o'chiriladi.
 */
export class DeleteRejectedLeadsDto {
  @ApiProperty({
    type: [String],
    description:
      "O'chiriladigan lead ID lari. Majburiy maydon — kamida 1 ta ID kiritilishi shart. Maksimal 50 ta.",
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @IsUUID('4', { each: true })
  leadIds!: string[];
}

/**
 * Operatorga tayinlash
 */
export class AssignToOperatorDto {
  @ApiProperty()
  @IsString()
  @IsUUID()
  operatorId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  comment?: string;
}

/**
 * Adminga tayinlash (SUCCESS_BY_OPERATOR leadlarni)
 */
export class AssignToAdminDto {
  @ApiProperty()
  @IsString()
  @IsUUID()
  adminId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  comment?: string;
}

/**
 * Lead statusini o'zgartirish (drag-and-drop)
 */
export class UpdateLeadStatusDto {
  @ApiProperty({ enum: LeadStatus })
  @IsEnum(LeadStatus)
  status: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  comment?: string;

  // BUG-06: Required when status is ASSIGNED_TO_ADMIN
  @ApiPropertyOptional({ description: 'Admin ID to assign when status is ASSIGNED_TO_ADMIN' })
  @IsOptional()
  @IsUUID()
  assignToAdmin?: string;
}

/**
 * Bildirishnoma yuborish
 */
export class SendNotificationDto {
  @ApiProperty({ enum: ['all', 'operator'] })
  @IsString()
  recipientType: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  recipientId?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  message?: string;

  @ApiPropertyOptional({
    enum: ['notification', 'warning', 'success', 'error'],
  })
  @IsOptional()
  @IsString()
  type?: string;
}

/**
 * Operatorga task yuborish
 */
export class CreateTaskForOperatorDto {
  @ApiProperty({ description: 'Task sarlavhasi' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiPropertyOptional({ description: 'Task tavsifi' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Muhimlik darajasi',
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  })
  @IsOptional()
  @IsString()
  priority?: string;

  @ApiPropertyOptional({ description: 'Deadline sanasi' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;
}

/**
 * Operatorga bildirishnoma yuborish
 */
export class SendNotificationToOperatorDto {
  @ApiProperty({ description: 'Bildirishnoma sarlavhasi' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiPropertyOptional({ description: 'Bildirishnoma matni' })
  @IsOptional()
  @IsString()
  message?: string;

  @ApiPropertyOptional({
    description: 'Bildirishnoma turi',
    enum: ['notification', 'warning', 'success', 'error', 'info'],
    default: 'notification',
  })
  @IsOptional()
  @IsString()
  type?: string;
}

// ==================== VACANCY & LINK DTOs ====================

/**
 * Vakansiya yaratish
 */
export class CreateVacancyDto {
  @ApiProperty({ description: 'Vakansiya nomi' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Davlat ID' })
  @IsString()
  @IsUUID()
  countryId: string;

  @ApiPropertyOptional({ description: 'Ish ID' })
  @IsOptional()
  @IsString()
  @IsUUID()
  jobId?: string;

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
  @IsString()
  requirements?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredDocuments?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}

/**
 * Vakansiya yangilash
 */
export class UpdateVacancyDto {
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
  @IsUUID()
  countryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsUUID()
  jobId?: string;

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
  @IsString()
  requirements?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  requiredDocuments?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}

/**
 * Vakansiya link yaratish
 */
export class CreateVacancyLinkDto {
  @ApiProperty({ description: 'Vakansiya ID' })
  @IsString()
  @IsUUID()
  vacancyId: string;

  @ApiPropertyOptional({ description: 'Link nomi (ichki foydalanish uchun)' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  utmSource?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  utmMedium?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  utmCampaign?: string;

  @ApiPropertyOptional({ description: 'Link amal qilish muddati' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({
    description:
      "Platformalar ro'yxati (telegram, instagram, facebook, whatsapp, other)",
    type: [String],
    example: ['telegram', 'instagram'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  platforms?: string[];
}

/**
 * Vakansiya uchun savol qo'shish
 */
export class CreateVacancyQuestionDto {
  @ApiProperty()
  @IsString()
  @IsUUID()
  vacancyId: string;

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
  @IsNumber()
  sortOrder?: number;
}

// ==================== OPERATOR MANAGEMENT ====================

/**
 * Operator yaratish
 */
export class CreateOperatorDto {
  @ApiProperty()
  @IsString()
  email: string;

  @ApiProperty()
  @IsString()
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

  @ApiPropertyOptional({
    description: "SIP liniya (masalan: 3 yoki operator3). Bo'sh bo'lsa avtomatik tanlanadi",
  })
  @IsOptional()
  @IsString()
  sipExtension?: string;
}

/**
 * Operator yangilash
 */
export class UpdateOperatorDto {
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

  @ApiPropertyOptional({
    description: "SIP liniya (masalan: 3 yoki operator3). Bo'sh bo'lsa liniya olib tashlanadi",
  })
  @IsOptional()
  @IsString()
  sipExtension?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ==================== CATEGORY DTOs ====================

/**
 * Kategoriya yaratish
 */
export class CreateCategoryDto {
  @ApiProperty({ description: 'Kategoriya nomi' })
  @IsString()
  @MinLength(1)
  name: string;

  @ApiPropertyOptional({ description: 'Rang (hex)', default: '#3b82f6' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({
    description: 'Icon nomi',
    enum: [
      'folder',
      'star',
      'heart',
      'flag',
      'bookmark',
      'tag',
      'zap',
      'award',
      'briefcase',
      'users',
      'rocket',
      'crown',
      'shield',
      'flame',
      'sparkles',
      'diamond',
    ],
    default: 'folder',
  })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({ description: 'Tartib raqami' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;
}

/**
 * Kategoriya yangilash
 */
export class UpdateCategoryDto {
  @ApiPropertyOptional({ description: 'Kategoriya nomi' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({ description: 'Rang (hex)' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiPropertyOptional({
    description: 'Icon nomi',
    enum: [
      'folder',
      'star',
      'heart',
      'flag',
      'bookmark',
      'tag',
      'zap',
      'award',
      'briefcase',
      'users',
      'rocket',
      'crown',
      'shield',
      'flame',
      'sparkles',
      'diamond',
    ],
  })
  @IsOptional()
  @IsString()
  icon?: string;

  @ApiPropertyOptional({ description: 'Tartib raqami' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

/**
 * Leadga kategoriya tayinlash
 */
export class AssignCategoryDto {
  @ApiPropertyOptional({
    description: 'Kategoriya ID (null = kategoriyadan chiqarish)',
  })
  @IsOptional()
  @IsString()
  categoryId?: string | null;
}

// ==================== KPI SETTINGS ====================

export class UpdateKpiSettingsDto {
  @ApiPropertyOptional({ description: "Kunlik minimal leadlar soni" })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minLeadsPerDay?: number;

  @ApiPropertyOptional({ description: 'Hedef konversiya foizi (%)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  targetConversionRate?: number;

  @ApiPropertyOptional({ description: 'Bonus chegarasi (%)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  bonusThreshold?: number;

  @ApiPropertyOptional({ description: 'Jarima chegarasi (%)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  penaltyThreshold?: number;

  @ApiPropertyOptional({ description: 'Avtomatik taqsimot' })
  @IsOptional()
  @IsBoolean()
  autoDistribution?: boolean;

  @ApiPropertyOptional({ description: 'Yuqori KPI - ko\'proq lead' })
  @IsOptional()
  @IsBoolean()
  highKpiMoreLeads?: boolean;

  @ApiPropertyOptional({ description: 'Global qoidalari (massiv)' })
  @IsOptional()
  @IsArray()
  globalRules?: any[];

  @ApiPropertyOptional({ description: 'Operator maoshlari (obyekt)' })
  @IsOptional()
  @IsObject()
  operatorSalaries?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Bonus har lead uchun' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  bonusPerLead?: number;

  @ApiPropertyOptional({ description: 'Tarix (bonus o\'zgarishlari)' })
  @IsOptional()
  @IsArray()
  history?: Array<{ bonusPerLead: number; changedAt: string }>;

  // Legacy fields for backward compatibility
  @ApiPropertyOptional({ description: "Kunlik qo'ng'iroqlar soni (target)" })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  dailyCallTarget?: number;

  @ApiPropertyOptional({ description: 'Haftalik leadlar soni (target)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  weeklyLeadTarget?: number;

  @ApiPropertyOptional({ description: 'Oylik success leadlar soni (target)' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlySuccessTarget?: number;
}

// ==================== CALL FILTER ====================

export class CallFilterDto {
  @ApiPropertyOptional({ description: 'Sahifa raqami', minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'Har sahifadagi yozuvlar',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Turi', enum: ['incoming', 'outgoing'] })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ description: 'Holati' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Operator ID' })
  @IsOptional()
  @IsString()
  operatorId?: string;

  @ApiPropertyOptional({ description: 'Sana filtri' })
  @IsOptional()
  @IsString()
  dateFilter?: string;

  @ApiPropertyOptional({ description: 'Boshlanish sanasi' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Tugash sanasi' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

// ==================== REMINDER ====================

export class CreateRopReminderDto {
  @ApiProperty({ description: 'Eslatma sarlavhasi' })
  @IsString()
  @MinLength(1)
  title: string;

  @ApiPropertyOptional({ description: 'Eslatma tavsifi' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Eslatma sanasi' })
  @IsDateString()
  reminderDate: string;

  @ApiPropertyOptional({ description: 'Lead ID' })
  @IsOptional()
  @IsString()
  leadId?: string;
}

export class UpdateRopReminderDto {
  @ApiPropertyOptional({ description: 'Eslatma sarlavhasi' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @ApiPropertyOptional({ description: 'Eslatma tavsifi' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Eslatma sanasi' })
  @IsOptional()
  @IsDateString()
  reminderDate?: string;

  @ApiPropertyOptional({ description: 'Bajarilganmi' })
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;
}
