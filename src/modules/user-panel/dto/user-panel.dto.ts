import {
  IsOptional,
  IsString,
  IsNumber,
  IsNotEmpty,
  Min,
  Max,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// ==================== FILTER DTOs ====================

export class DocumentFilterDto {
  @ApiPropertyOptional({
    description: 'Hujjat holati',
    enum: ['pending', 'approved', 'rejected'],
    example: 'pending',
  })
  @IsOptional()
  @IsString()
  status?: 'pending' | 'approved' | 'rejected';

  @ApiPropertyOptional({
    description: 'Hujjat turi',
    example: 'passport_copy',
  })
  @IsOptional()
  @IsString()
  documentType?: string;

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

// ==================== DOCUMENT DTOs ====================

export class UploadDocumentDto {
  @ApiProperty({
    description: 'Hujjat turi',
    example: 'passport_copy',
  })
  @IsString()
  @IsNotEmpty({ message: 'Hujjat turi kiritilishi shart' })
  documentType: string;

  @ApiProperty({
    description: 'Hujjat nomi',
    example: 'Pasport nusxasi',
  })
  @IsString()
  @IsNotEmpty({ message: 'Hujjat nomi kiritilishi shart' })
  title: string;

  @ApiPropertyOptional({
    description: 'Fayl URL manzili',
    example: 'https://storage.example.com/documents/my_passport.pdf',
  })
  @IsOptional()
  @IsString()
  fileUrl?: string;

  @ApiPropertyOptional({
    description: 'Fayl nomi',
    example: 'my_passport.pdf',
  })
  @IsOptional()
  @IsString()
  fileName?: string;

  @ApiPropertyOptional({
    description: "Hujjat haqida qo'shimcha ma'lumot",
    example: 'Pasport old tomoni',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

// ==================== MESSAGE DTOs ====================

export class SendUserMessageDto {
  @ApiProperty({
    description: 'Xabar matni',
    example: "Salom, mening hujjatlarim qachon ko'rib chiqiladi?",
  })
  @IsString()
  message: string;

  @ApiPropertyOptional({
    description: 'Ilova fayli URL manzili',
    example: 'https://storage.example.com/attachments/question.pdf',
  })
  @IsOptional()
  @IsString()
  attachmentUrl?: string;
}

// ==================== PROFILE DTOs ====================

export class UpdateProfileDto {
  @ApiPropertyOptional({
    description: 'Telefon raqami',
    example: '+998901234567',
  })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({
    description: 'Manzil',
    example: 'Toshkent sh., Chilonzor tumani, 10-mavze',
  })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({
    description: 'Favqulodda aloqa shaxsi',
    example: 'Karimov Sherzod (ota)',
  })
  @IsOptional()
  @IsString()
  emergencyContact?: string;

  @ApiPropertyOptional({
    description: 'Favqulodda aloqa telefoni',
    example: '+998901234568',
  })
  @IsOptional()
  @IsString()
  emergencyPhone?: string;
}

export class ChangePasswordDto {
  @ApiProperty({
    description: 'Joriy parol',
    example: 'currentPassword123',
  })
  @IsString()
  currentPassword: string;

  @ApiProperty({
    description: 'Yangi parol',
    example: 'newSecurePassword456',
  })
  @IsString()
  @MinLength(6, { message: "Parol kamida 6 ta belgidan iborat bo'lishi kerak" })
  newPassword: string;
}

// ==================== QUESTIONNAIRE DTO ====================

export class SubmitQuestionnaireDto {
  @ApiProperty({ description: 'Anketa javoblari' })
  answers: Record<string, any>;
}
