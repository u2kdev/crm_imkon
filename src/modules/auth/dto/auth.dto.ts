import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    description: "Email yoki telefon raqam (masalan: admin@crm.uz yoki +998901234567)",
    example: 'admin@crm.uz',
    minLength: 3,
  })
  @IsString()
  @MinLength(3)
  @MaxLength(255)
  login: string;

  @ApiProperty({
    description: 'Foydalanuvchi paroli (kamida 6 belgi)',
    example: 'password123',
    minLength: 6,
  })
  @IsString()
  @MinLength(6)
  password: string;
}

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Refresh token',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  @IsString()
  refreshToken: string;
}

export class UserPanelLoginDto {
  @ApiProperty({
    description: 'Foydalanuvchi panel logini',
    example: 'ali_valiyev',
  })
  @IsString()
  login: string;

  @ApiProperty({
    description: 'Foydalanuvchi panel paroli',
    example: '+998901234567',
  })
  @IsString()
  @MinLength(1)
  password: string;
}

export class ChangePasswordDto {
  @ApiProperty({
    description: 'Joriy parol',
    example: 'oldPassword123',
    minLength: 6,
  })
  @IsString()
  @MinLength(6)
  currentPassword: string;

  @ApiProperty({
    description: 'Yangi parol',
    example: 'newPassword456',
    minLength: 6,
  })
  @IsString()
  @MinLength(6)
  newPassword: string;
}

export class TelegramLoginDto {
  @ApiProperty({
    description: 'Telegram WebApp initData',
  })
  @IsString()
  @MaxLength(8192)
  initData: string;
}

export class UpdateProfileDto {
  @ApiProperty({
    description: "To'liq ism",
    example: 'Ali Valiyev',
    required: false,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiProperty({
    description: 'Email manzili',
    example: 'ali@crm.uz',
    required: false,
  })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({
    description: 'Telefon raqam',
    example: '+998901234567',
    required: false,
  })
  @IsOptional()
  @IsString()
  phone?: string;
}
