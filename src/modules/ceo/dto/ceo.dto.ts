import {
  IsOptional,
  IsString,
  IsDateString,
  IsEnum,
  IsNumber,
  IsEmail,
  IsUUID,
  Min,
  Max,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '../../../common/constants/roles.constant';

// ==================== FILTER DTOs ====================

export class DateRangeFilterDto {
  @ApiPropertyOptional({
    description: 'Boshlanish sanasi',
    example: '2026-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Tugash sanasi',
    example: '2026-01-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Sahifa raqami',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: 'Har sahifadagi yozuvlar soni',
    example: 20,
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 20;
}

export class EmployeeFilterDto extends DateRangeFilterDto {
  @ApiPropertyOptional({
    description: 'Xodim roli',
    enum: Role,
    example: Role.OPERATOR,
  })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({
    description: "Qidiruv so'zi (ism, email)",
    example: 'Alisher',
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({
    description: 'Rahbar ID si',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  supervisorId?: string;
}

export class FinanceFilterDto extends DateRangeFilterDto {
  @ApiPropertyOptional({
    description: 'Kategoriya',
    example: 'salary',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description: 'Turi: daromad yoki xarajat',
    enum: ['income', 'expense'],
    example: 'expense',
  })
  @IsOptional()
  @IsString()
  type?: 'income' | 'expense';
}

// ==================== EMPLOYEE DTOs ====================

export class CreateEmployeeDto {
  @ApiProperty({
    description: 'Email manzili',
    example: 'employee@crm.uz',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'Parol',
    example: 'securePassword123',
  })
  @IsString()
  @MinLength(6)
  password: string;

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

  @ApiProperty({
    description: 'Rol',
    enum: Role,
    example: Role.OPERATOR,
  })
  @IsEnum(Role)
  role: Role;

  @ApiPropertyOptional({
    description: 'Telefon raqami',
    example: '+998901234567',
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    description: 'Rahbar ID si',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  supervisorId?: string;

  @ApiPropertyOptional({
    description: 'Maosh (UZS)',
    example: 5000000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  salary?: number;

  @ApiPropertyOptional({
    description: 'SIP extension nomi (masalan: operator1)',
    example: 'operator1',
  })
  @IsOptional()
  @IsString()
  sipExtension?: string;
}

export class UpdateEmployeeDto {
  @ApiPropertyOptional({
    description: 'Email manzili',
    example: 'employee@crm.uz',
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    description: 'Parol (bo\'sh = o\'zgarmaydi)',
    example: 'newPassword123',
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @ApiPropertyOptional({
    description: 'Ism',
    example: 'Alisher',
  })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiPropertyOptional({
    description: 'Familiya',
    example: 'Karimov',
  })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiPropertyOptional({
    description: 'Rol',
    enum: Role,
    example: Role.OPERATOR,
  })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({
    description: 'Telefon raqami',
    example: '+998901234567',
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    description: 'Rahbar ID si',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  supervisorId?: string;

  @ApiPropertyOptional({
    description: 'Maosh (UZS)',
    example: 5000000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  salary?: number;

  @ApiPropertyOptional({
    description: 'Faollik holati',
    example: true,
  })
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({
    description: 'SIP extension nomi (masalan: operator1)',
    example: 'operator1',
  })
  @IsOptional()
  @IsString()
  sipExtension?: string;

  @ApiPropertyOptional({
    description:
      'Har bir muvaffaqiyatli lid uchun bonus miqdori (UZS)',
    example: 50000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  bonusPerLead?: number;
}

export class SetSalaryDto {
  @ApiProperty({
    description: 'Maosh miqdori (UZS)',
    example: 5000000,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  salary: number;

  @ApiPropertyOptional({
    description: 'Kuchga kirish sanasi',
    example: '2026-02-01',
  })
  @IsOptional()
  @IsString()
  effectiveDate?: string;
}

// ==================== FINANCE DTOs ====================

export class CreateExpenseDto {
  @ApiProperty({
    description: 'Xarajat nomi',
    example: 'Ofis ijarasi',
  })
  @IsString()
  title: string;

  @ApiPropertyOptional({
    description: 'Tavsif',
    example: '2026-yil yanvar oyi uchun ofis ijarasi',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Summa (UZS)',
    example: 10000000,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  amount: number;

  @ApiProperty({
    description: 'Kategoriya',
    example: 'rent',
  })
  @IsString()
  category: string;

  @ApiPropertyOptional({
    description: "Xodim ID si (agar xarajat xodimga bog'liq bo'lsa)",
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiPropertyOptional({
    description: 'Xarajat sanasi',
    example: '2026-01-15',
  })
  @IsOptional()
  @IsDateString()
  expenseDate?: string;
}

export class CreateIncomeDto {
  @ApiProperty({
    description: 'Daromad nomi',
    example: "Xizmat to'lovi",
  })
  @IsString()
  title: string;

  @ApiPropertyOptional({
    description: 'Tavsif',
    example: "Germaniyaga jo'natish uchun xizmat to'lovi",
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Summa (UZS)',
    example: 25000000,
    minimum: 0,
  })
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  amount: number;

  @ApiProperty({
    description: 'Kategoriya',
    example: 'service_fee',
  })
  @IsString()
  category: string;

  @ApiPropertyOptional({
    description: 'Lead ID si',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  leadId?: string;

  @ApiPropertyOptional({
    description: 'Mijoz ismi',
    example: 'Alisher Karimov',
  })
  @IsOptional()
  @IsString()
  clientName?: string;

  @ApiPropertyOptional({
    description: 'Daromad sanasi',
    example: '2026-01-20',
  })
  @IsOptional()
  @IsDateString()
  incomeDate?: string;
}

export class UpdateIncomeDto {
  @ApiPropertyOptional({
    description: 'Daromad nomi',
    example: "Xizmat to'lovi",
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({
    description: 'Tavsif',
    example: "Germaniyaga jo'natish uchun xizmat to'lovi",
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Summa (UZS)',
    example: 25000000,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  amount?: number;

  @ApiPropertyOptional({
    description: 'Kategoriya',
    example: 'service_fee',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description: 'Lead ID si',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  leadId?: string;

  @ApiPropertyOptional({
    description: 'Mijoz ismi',
    example: 'Alisher Karimov',
  })
  @IsOptional()
  @IsString()
  clientName?: string;

  @ApiPropertyOptional({
    description: 'Daromad sanasi',
    example: '2026-01-20',
  })
  @IsOptional()
  @IsDateString()
  incomeDate?: string;
}

export class UpdateExpenseDto {
  @ApiPropertyOptional({
    description: 'Xarajat nomi',
    example: 'Ofis ijarasi',
  })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({
    description: 'Tavsif',
    example: '2026-yil yanvar oyi uchun ofis ijarasi',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: 'Summa (UZS)',
    example: 10000000,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  amount?: number;

  @ApiPropertyOptional({
    description: 'Kategoriya',
    example: 'rent',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    description: "Xodim ID si (agar xarajat xodimga bog'liq bo'lsa)",
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  employeeId?: string;

  @ApiPropertyOptional({
    description: 'Xarajat sanasi',
    example: '2026-01-15',
  })
  @IsOptional()
  @IsDateString()
  expenseDate?: string;
}

// ==================== ANALYTICS DTOs ====================

export class AnalyticsFilterDto {
  @ApiPropertyOptional({
    description: 'Boshlanish sanasi',
    example: '2026-01-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'Tugash sanasi',
    example: '2026-01-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: "Rol bo'yicha filtrlash",
    enum: Role,
    example: Role.OPERATOR,
  })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({
    description: 'Xodim ID si',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  employeeId?: string;
}

// ==================== NOTIFICATION DTOs ====================

export class BroadcastNotificationDto {
  @ApiProperty({
    description: 'Xabar sarlavhasi',
    example: "Muhim e'lon",
  })
  @IsString()
  title: string;

  @ApiProperty({
    description: 'Xabar matni',
    example: "Ertaga soat 10:00 da umumiy yig'ilish bo'ladi",
  })
  @IsString()
  message: string;

  @ApiPropertyOptional({
    description: 'Qaysi rollarga yuborish',
    type: [String],
    enum: Role,
    example: [Role.OPERATOR, Role.ADMIN],
  })
  @IsOptional()
  roles?: Role[];
}

// ==================== REMINDER DTOs ====================

export class CreateCeoReminderDto {
  @ApiProperty({
    description: 'Eslatma sarlavhasi',
    example: 'Xodim bilan uchrashuv',
  })
  @IsString()
  title: string;

  @ApiPropertyOptional({
    description: 'Eslatma tavsifi',
    example: 'KPI natijalarini muhokama qilish',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Eslatma sanasi va vaqti',
    example: '2026-02-15T10:00:00.000Z',
  })
  @IsDateString()
  reminderDate: string;

  @ApiPropertyOptional({
    description: 'Xodim IDsi (eslatma kimga tegishli)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsString()
  employeeId?: string;
}

// ==================== KPI SETTINGS DTO ====================

export class UpdateRopKpiSettingsDto {
  @ApiPropertyOptional({
    description: "Kunlik qo'ng'iroqlar soni (target)",
    example: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  dailyCallTarget?: number;

  @ApiPropertyOptional({
    description: 'Haftalik leadlar soni (target)',
    example: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  weeklyLeadTarget?: number;

  @ApiPropertyOptional({
    description: 'Oylik success leadlar soni (target)',
    example: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  monthlySuccessTarget?: number;

  @ApiPropertyOptional({
    description: 'Bonus har bir lead uchun (UZS)',
    example: 50000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  bonusPerLead?: number;

  @ApiPropertyOptional({
    description: 'Global qoidalari (array of rules)',
    type: 'array',
    items: { type: 'object' },
  })
  @IsOptional()
  globalRules?: any[];

  @ApiPropertyOptional({
    description: "Operator oyliklari (ID -> maosh/bonus)",
    type: 'object',
    additionalProperties: { type: 'object' },
  })
  @IsOptional()
  operatorSalaries?: Record<string, any>;
}

// ==================== LEADS FILTER DTO ====================

export class CeoLeadFilterDto {
  @ApiPropertyOptional({ description: 'Sahifa raqami', minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'Har sahifadagi yozuvlar',
    minimum: 1,
    maximum: 500,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(500)
  limit?: number;

  @ApiPropertyOptional({ description: 'Qidiruv' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Operator ID' })
  @IsOptional()
  @IsString()
  operatorId?: string;

  @ApiPropertyOptional({ description: 'Admin ID' })
  @IsOptional()
  @IsString()
  adminId?: string;

  @ApiPropertyOptional({ description: 'Davlat ID' })
  @IsOptional()
  @IsString()
  countryId?: string;

  @ApiPropertyOptional({
    description: 'Export qilish',
    enum: ['true', 'false'],
  })
  @IsOptional()
  @IsString()
  export?: string;

  @ApiPropertyOptional({ description: 'Boshlanish sanasi' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Tugash sanasi' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

// ==================== REPORTS FILTER DTO ====================

export class CeoReportFilterDto {
  @ApiPropertyOptional({ description: 'Hisobot turi' })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional({ description: 'Boshlanish sanasi' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Tugash sanasi' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}
