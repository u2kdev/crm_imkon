import {
  IsOptional,
  IsString,
  IsEnum,
  IsDateString,
  IsInt,
  IsNumber,
  IsBoolean,
  IsUUID,
  IsIn,
  IsNotEmpty,
  Matches,
  Min,
  Max,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeadStatus } from '../../../common/constants/lead-status.constant';

/**
 * Lead filterlar (Operator uchun)
 */
export class OperatorLeadFilterDto {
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

/**
 * Lead status o'zgartirish
 * TZ v2.0: Operator statuslari - SUCCESS_BY_OPERATOR, BLOCKED, NO_ANSWER, REPROCESS
 */
export class UpdateLeadStatusDto {
  @ApiProperty({
    enum: [
      LeadStatus.SUCCESS_BY_OPERATOR,
      LeadStatus.BLOCKED,
      LeadStatus.NO_ANSWER,
      LeadStatus.REPROCESS,
    ],
  })
  @IsEnum(LeadStatus)
  status: LeadStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Qayta ishlash sanasi (REPROCESS uchun)',
  })
  @IsOptional()
  @IsDateString()
  nextContactDate?: string;
}

/**
 * To'lov qabul qilish
 * TZ v2.0: Operator birinchi to'lovni qabul qiladi
 */
export class AcceptPaymentDto {
  @ApiProperty({ description: "To'lov miqdori" })
  @IsNumber()
  @Min(1, { message: "To'lov miqdori kamida 1 bo'lishi kerak" })
  amount: number;

  @ApiPropertyOptional({ default: 'USD' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiProperty({
    description: "To'lov usuli",
    enum: ['operator_card', 'telegram', 'cash', 'bank_transfer', 'other'],
  })
  @IsString()
  @IsNotEmpty({ message: "To'lov usuli bo'sh bo'lmasligi kerak" })
  @IsIn(['operator_card', 'telegram', 'cash', 'bank_transfer', 'other'], {
    message: "Noto'g'ri to'lov usuli",
  })
  paymentMethod: string;

  @ApiPropertyOptional({ description: 'Izoh' })
  @IsOptional()
  @IsString()
  note?: string;
}

/**
 * Izoh qo'shish
 */
export class AddNoteDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  content: string;

  @ApiPropertyOptional({
    description: "Qo'ng'iroq davomiyligi (sekundlarda)",
  })
  @IsOptional()
  @IsNumber()
  callDuration?: number;

  @ApiPropertyOptional({
    description: "Qo'ng'iroq natijasi",
    enum: ['answered', 'no_answer', 'busy', 'wrong_number', 'callback'],
  })
  @IsOptional()
  @IsString()
  callResult?: string;

  @ApiPropertyOptional({
    description: "Qo'ng'iroq audio yozuvi URL",
  })
  @IsOptional()
  @IsString()
  audioUrl?: string;
}

/**
 * Eslatma yaratish
 */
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

/**
 * Qayta ishlash rejasi
 */
export class ScheduleReprocessDto {
  @ApiProperty()
  @IsDateString()
  nextContactDate: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}

/**
 * Lead ma'lumotlarini tahrirlash (Operator)
 */
export class EditLeadDto {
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
  @Matches(/^\+?[0-9]{9,15}$/, {
    message: "Telefon raqam formati noto'g'ri (9-15 raqam)",
  })
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  age?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  targetCountry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  targetJob?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  additionalPhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;
}

/**
 * Qo'lda lead yaratish (kiruvchi qo'ng'iroq)
 */
export class CreateLeadManualDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Ism kiritilishi shart' })
  firstName: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Familiya kiritilishi shart' })
  lastName: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  middleName?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Telefon raqam kiritilishi shart' })
  @Matches(/^\+?[0-9]{9,15}$/, {
    message: "Telefon raqam formati noto'g'ri (9-15 raqam)",
  })
  phone: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  targetCountry?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  targetJob?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: 'Lead manba (kim tomonidan keldi)' })
  @IsOptional()
  @IsString()
  source?: string;
}

/**
 * Hujjatlar filter (operator/documents)
 */
export class DocumentFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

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
  @Max(100)
  limit?: number = 20;
}

/**
 * To'lovlar filter (operator/payments)
 */
export class PaymentFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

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
  @Max(100)
  limit?: number = 20;
}

/**
 * KPI details filter
 */
export class KpiFilterDto {
  @ApiPropertyOptional({ enum: ['daily', 'weekly', 'monthly'] })
  @IsOptional()
  @IsString()
  @IsIn(['daily', 'weekly', 'monthly'])
  period?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dateTo?: string;
}

/**
 * Callback filter
 */
export class CallbackFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number = 500;
}

/**
 * Hujjatni tekshirish (tasdiqlash/rad etish)
 */
export class ReviewDocumentDto {
  @ApiProperty({ enum: ['approved', 'rejected'] })
  @IsString()
  @IsIn(['approved', 'rejected'], {
    message: "Status faqat 'approved' yoki 'rejected' bo'lishi mumkin",
  })
  status: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  comment?: string;
}

/**
 * To'lovni tasdiqlash
 */
export class ConfirmPaymentDto {
  @ApiProperty({ description: "To'lov usuli" })
  @IsString()
  @IsNotEmpty()
  method: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;
}

/**
 * To'lovni rad etish
 */
export class RejectPaymentDto {
  @ApiProperty({ description: 'Rad etish sababi' })
  @IsString()
  @IsNotEmpty({ message: 'Rad etish sababi kiritilishi shart' })
  reason: string;
}
