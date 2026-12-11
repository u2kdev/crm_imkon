import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GlVacancy } from './entities/gl-vacancy.entity';
import { GlApplication } from './entities/gl-application.entity';
import { TelegramBotService } from '../telegram-bot/telegram-bot.service';
import {
  CreateGlVacancyDto,
  UpdateGlVacancyDto,
  SubmitGlApplicationDto,
} from './dto';

@Injectable()
export class GermanyLiveService {
  private readonly logger = new Logger(GermanyLiveService.name);

  constructor(
    @InjectRepository(GlVacancy)
    private vacancyRepo: Repository<GlVacancy>,
    @InjectRepository(GlApplication)
    private applicationRepo: Repository<GlApplication>,
    private botService: TelegramBotService,
    private configService: ConfigService,
  ) {}

  // ==============================
  // VACANCY CRUD
  // ==============================

  async createVacancy(dto: CreateGlVacancyDto, createdBy?: string) {
    const vacancy = this.vacancyRepo.create({ ...dto, createdBy });
    return this.vacancyRepo.save(vacancy);
  }

  async updateVacancy(id: string, dto: UpdateGlVacancyDto) {
    const vacancy = await this.vacancyRepo.findOne({ where: { id } });
    if (!vacancy) throw new NotFoundException('Vakansiya topilmadi');
    Object.assign(vacancy, dto);
    return this.vacancyRepo.save(vacancy);
  }

  async deleteVacancy(id: string) {
    const vacancy = await this.vacancyRepo.findOne({ where: { id } });
    if (!vacancy) throw new NotFoundException('Vakansiya topilmadi');
    await this.vacancyRepo.remove(vacancy);
    return { success: true };
  }

  async getVacancies(page = 1, limit = 20) {
    const [data, total] = await this.vacancyRepo.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getActiveVacancies() {
    return this.vacancyRepo.find({
      where: { isActive: true },
      order: { createdAt: 'DESC' },
    });
  }

  async getVacancyById(id: string) {
    const v = await this.vacancyRepo.findOne({ where: { id } });
    if (!v) throw new NotFoundException('Vakansiya topilmadi');
    return v;
  }

  // ==============================
  // APPLICATIONS / CVs
  // ==============================

  async submitApplication(dto: SubmitGlApplicationDto, cvFile?: string) {
    const vacancy = await this.vacancyRepo.findOne({
      where: { id: dto.vacancyId },
    });
    if (!vacancy) throw new NotFoundException('Vakansiya topilmadi');

    const app = this.applicationRepo.create({
      ...dto,
      cvFile: cvFile || undefined,
    });
    const saved = await this.applicationRepo.save(app);

    // Notify admin via bot (requires TG_ADMIN_ID env variable; empty value disables notification)
    try {
      const bot = this.botService.getBotInstance();
      const adminTgIdRaw = (
        this.configService.get<string>('TG_ADMIN_ID', '') || ''
      ).trim();
      const adminTgId = Number(adminTgIdRaw);
      if (bot && adminTgIdRaw && Number.isSafeInteger(adminTgId) && adminTgId > 0) {
        await bot.sendMessage(
          adminTgId,
          `📋 <b>Yangi CV yuborildi!</b>\n\n` +
            `👤 <b>Ism:</b> ${dto.fullName}\n` +
            `📞 <b>Tel:</b> ${dto.phone || '—'}\n` +
            `💼 <b>Vakansiya:</b> ${vacancy.title}\n` +
            `🏢 <b>Kompaniya:</b> ${vacancy.company || '—'}\n` +
            `💬 <b>Xabar:</b> ${dto.message || '—'}`,
          { parse_mode: 'HTML' },
        );
      }
    } catch (e) {
      this.logger.warn(`Failed to notify admin: ${e.message}`);
    }

    return saved;
  }

  async getApplications(page = 1, limit = 20, vacancyId?: string) {
    const where: any = {};
    if (vacancyId) {
      where.vacancyId = vacancyId;
    }
    const [data, total] = await this.applicationRepo.findAndCount({
      where,
      relations: ['vacancy'],
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getApplicationById(id: string) {
    const app = await this.applicationRepo.findOne({
      where: { id },
      relations: ['vacancy'],
    });
    if (!app) throw new NotFoundException('Ariza topilmadi');
    return app;
  }

  async updateApplicationStatus(id: string, status: string) {
    const app = await this.applicationRepo.findOne({ where: { id } });
    if (!app) throw new NotFoundException('Ariza topilmadi');
    app.status = status;
    return this.applicationRepo.save(app);
  }

  // ==============================
  // ADMIN DASHBOARD
  // ==============================

  async getDashboard() {
    const totalVacancies = await this.vacancyRepo.count();
    const activeVacancies = await this.vacancyRepo.count({
      where: { isActive: true },
    });
    const totalApplications = await this.applicationRepo.count();
    const newApplications = await this.applicationRepo.count({
      where: { status: 'new' },
    });
    const totalUsers = await this.botService.getAllUsers(1, 1);

    return {
      totalVacancies,
      activeVacancies,
      totalApplications,
      newApplications,
      totalUsers: totalUsers.total,
    };
  }
}
