import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { PublicService } from './public.service';
import {
  SubmitLeadViaGlobalLinkDto,
  SubmitLeadViaVacancyLinkDto,
  GlobalLinkFormConfigDto,
  VacancyLinkFormConfigDto,
  LeadSubmissionResponseDto,
} from './dto/public.dto';

@ApiTags('Public - Lead Forms')
@Controller('public')
@Public()
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  @Get('apply/config')
  @ApiOperation({
    summary: 'Global link form konfiguratsiyasi',
    description:
      'Asosiy landing page uchun davlatlar, ishlar va anketa savollarini olish',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Form konfiguratsiyasi',
    type: GlobalLinkFormConfigDto,
  })
  async getGlobalLinkFormConfig(): Promise<GlobalLinkFormConfigDto> {
    return this.publicService.getGlobalLinkFormConfig();
  }

  @Post('apply')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @ApiOperation({
    summary: 'Global link orqali ariza yuborish',
    description:
      "Asosiy landing page orqali yangi lead yaratish. Foydalanuvchi davlat va ishni o'zi tanlaydi.",
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Lead muvaffaqiyatli yaratildi',
    type: LeadSubmissionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Noto'g'ri ma'lumotlar yoki duplikat telefon",
  })
  async submitLeadViaGlobalLink(
    @Body() dto: SubmitLeadViaGlobalLinkDto,
  ): Promise<LeadSubmissionResponseDto> {
    return this.publicService.submitLeadViaGlobalLink(dto);
  }

  @Get('apply/:code')
  @ApiOperation({
    summary: 'Vacancy link form konfiguratsiyasi',
    description:
      "ROP yaratgan maxsus link uchun vakansiya ma'lumotlari va savollarni olish",
  })
  @ApiParam({
    name: 'code',
    description: 'Vacancy link kodi (unique)',
    example: 'germany-2025-xyz123',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Vacancy form konfiguratsiyasi',
    type: VacancyLinkFormConfigDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: "Link topilmadi yoki muddati o'tgan",
  })
  async getVacancyLinkFormConfig(
    @Param('code') code: string,
  ): Promise<VacancyLinkFormConfigDto> {
    return this.publicService.getVacancyLinkFormConfig(code);
  }

  @Post('apply/:code')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  @ApiOperation({
    summary: 'Vacancy link orqali ariza yuborish',
    description:
      'ROP yaratgan maxsus link orqali yangi lead yaratish. Davlat va ish vakansiyadan olinadi.',
  })
  @ApiParam({
    name: 'code',
    description: 'Vacancy link kodi (unique)',
    example: 'germany-2025-xyz123',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'Lead muvaffaqiyatli yaratildi',
    type: LeadSubmissionResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: "Link topilmadi yoki muddati o'tgan",
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: "Noto'g'ri ma'lumotlar yoki duplikat telefon",
  })
  async submitLeadViaVacancyLink(
    @Param('code') code: string,
    @Body() dto: SubmitLeadViaVacancyLinkDto,
  ): Promise<LeadSubmissionResponseDto> {
    return this.publicService.submitLeadViaVacancyLink(code, dto);
  }

  @Get('jobs/:countryId')
  @ApiOperation({
    summary: "Davlat bo'yicha ishlar",
    description: "Tanlangan davlatdagi barcha faol ishlar ro'yxati",
  })
  @ApiParam({
    name: 'countryId',
    description: 'Davlat ID',
    example: 'uuid-country-id',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: "Ishlar ro'yxati",
  })
  async getJobsByCountry(@Param('countryId') countryId: string) {
    return this.publicService.getJobsByCountry(countryId);
  }

  @Get('questionnaires/:jobId')
  @ApiOperation({
    summary: "Ish bo'yicha anketa savollari",
    description: 'Tanlangan ish uchun anketa savollari',
  })
  @ApiParam({
    name: 'jobId',
    description: 'Ish ID',
    example: 'uuid-job-id',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Anketa savollari',
  })
  async getQuestionnairesByJob(@Param('jobId') jobId: string) {
    return this.publicService.getQuestionnairesByJob(jobId);
  }

  @Get('vacancies')
  @ApiOperation({
    summary: 'Faol vakansiyalar',
    description: "Barcha faol vakansiyalar ro'yxati (public view)",
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: "Vakansiyalar ro'yxati",
  })
  async getActiveVacancies() {
    return this.publicService.getActiveVacancies();
  }
}
