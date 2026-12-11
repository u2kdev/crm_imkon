import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as TelegramBot from 'node-telegram-bot-api';
import { TelegramBotUser } from './entities/telegram-bot-user.entity';
import { Lead } from '../core/leads/entities/lead.entity';
import {
  Vacancy,
  VacancyLink,
} from '../core/vacancy/entities/vacancy.entity';

@Injectable()
export class TelegramBotService implements OnModuleInit {
  private readonly logger = new Logger(TelegramBotService.name);
  private bot: TelegramBot;
  private webAppUrl: string;

  constructor(
    private configService: ConfigService,
    @InjectRepository(TelegramBotUser)
    private botUserRepo: Repository<TelegramBotUser>,
    @InjectRepository(Lead)
    private leadRepo: Repository<Lead>,
    @InjectRepository(Vacancy)
    private vacancyRepo: Repository<Vacancy>,
    @InjectRepository(VacancyLink)
    private vacancyLinkRepo: Repository<VacancyLink>,
  ) {}

  onModuleInit() {
    const token = this.configService.get<string>('TG_BOT_TOKEN');
    this.webAppUrl = this.configService.get<string>(
      'TG_WEBAPP_URL',
      'http://localhost:3000/bot',
    );

    if (!token) {
      this.logger.warn('TG_BOT_TOKEN not set — Telegram Bot disabled');
      return;
    }

    try {
      // Create bot WITHOUT polling first, attach error handlers, then start polling
      this.bot = new TelegramBot(token, { polling: false });

      // Handle polling errors gracefully — BEFORE starting polling
      this.bot.on('polling_error', (error: any) => {
        this.logger.error(`Polling error: ${error.message || error}`);
      });
      this.bot.on('error', (error: any) => {
        this.logger.error(`Bot error: ${error.message || error}`);
      });

      this.setupHandlers();

      // Now start polling after handlers are set up
      this.bot.startPolling();
      this.logger.log('Telegram Bot started (polling)');
    } catch (err) {
      this.logger.error(`Failed to initialize Telegram Bot: ${err.message}`);
    }
  }

  // ==================================================
  // BOT HANDLERS
  // ==================================================

  private setupHandlers() {
    // /start command
    this.bot.onText(/\/start(.*)/, async (msg, match) => {
      const chatId = msg.chat.id;
      const telegramId = msg.from!.id;

      // Check if user already registered
      const existing = await this.botUserRepo.findOne({
        where: { telegramId },
      });

      if (existing && existing.phone) {
        // User already registered — show web app
        await this.sendMainMenu(chatId, existing.firstName || 'Foydalanuvchi');
        return;
      }

      // New user — request contact
      await this.bot.sendMessage(
        chatId,
        `🇺🇿 *Assalomu alaykum!*\n\n` +
          `Imkon CRM botiga xush kelibsiz.\n\n` +
          `Ro'yxatdan o'tish uchun pastdagi *"📱 Kontaktni ulashish"* tugmasini bosing.`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            keyboard: [
              [
                {
                  text: '📱 Kontaktni ulashish',
                  request_contact: true,
                },
              ],
            ],
            resize_keyboard: true,
            one_time_keyboard: true,
          },
        },
      );
    });

    // Contact received
    this.bot.on('contact', async (msg) => {
      const chatId = msg.chat.id;
      const telegramId = msg.from!.id;
      const contact = msg.contact!;

      // Ensure they shared their own contact
      if (contact.user_id !== telegramId) {
        await this.bot.sendMessage(
          chatId,
          '⚠️ Iltimos, o\'zingizning kontaktingizni ulashing.',
        );
        return;
      }

      // Normalize phone
      let phone = contact.phone_number;
      if (!phone.startsWith('+')) phone = '+' + phone;

      // Save or update user
      let user = await this.botUserRepo.findOne({
        where: { telegramId },
      });

      if (user) {
        user.phone = phone;
        user.firstName = contact.first_name || user.firstName;
        user.lastName = contact.last_name || user.lastName;
      } else {
        user = this.botUserRepo.create({
          telegramId,
          firstName: contact.first_name || '',
          lastName: contact.last_name || '',
          username: msg.from!.username || '',
          phone,
          languageCode: msg.from!.language_code || 'uz',
        });
      }

      await this.botUserRepo.save(user);

      this.logger.log(
        `New bot user registered: ${user.firstName} ${phone}`,
      );

      await this.sendMainMenu(chatId, user.firstName || 'Foydalanuvchi');
    });

    // Web App data callback
    this.bot.on('web_app_data', async (msg) => {
      const chatId = msg.chat.id;
      try {
        const data = JSON.parse(msg.web_app_data!.data);
        this.logger.log(`Web App data from ${chatId}: ${JSON.stringify(data)}`);

        if (data.action === 'apply') {
          await this.bot.sendMessage(
            chatId,
            `✅ Arizangiz muvaffaqiyatli yuborildi!\n\nTez orada siz bilan bog'lanamiz.`,
          );
        }
      } catch (e) {
        this.logger.error('Web App data error', e);
      }
    });

    // Callback query handler
    this.bot.on('callback_query', async (query) => {
      const chatId = query.message!.chat.id;
      const data = query.data;

      await this.bot.answerCallbackQuery(query.id);

      if (data === 'open_webapp') {
        await this.sendMainMenu(chatId, query.from.first_name || 'Foydalanuvchi');
      }
    });
  }

  // ==================================================
  // MAIN MENU — SHOW WEB APP
  // ==================================================

  private async sendMainMenu(chatId: number, name: string) {
    // Check if user is admin
    const user = await this.botUserRepo.findOne({ where: { telegramId: chatId } });
    const isAdmin = user?.isAdmin === true;

    const keyboard: TelegramBot.InlineKeyboardButton[][] = [
      [
        {
          text: '📱 Ilovani ochish',
          web_app: { url: this.webAppUrl },
        },
      ],
    ];

    // Add admin panel button for admins
    if (isAdmin) {
      keyboard.push([
        {
          text: '🔐 Admin Panel',
          web_app: { url: this.webAppUrl + '/admin/' },
        },
      ]);
    }

    await this.bot.sendMessage(
      chatId,
      `✅ *Xush kelibsiz, ${name}!*\n\n` +
        `Quyidagi tugma orqali ilovani oching:\n\n` +
        `📋 Vakansiyalar ko'rish\n` +
        `📝 Ariza topshirish\n` +
        `📊 Arizalarim holati\n` +
        `🇩🇪 Germaniya Live\n` +
        `👤 Profil`,
      {
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: keyboard,
        },
      },
    );
  }

  // ==================================================
  // API METHODS (Controller uchun)
  // ==================================================

  /**
   * Telegram ID orqali user olish
   */
  async getUserByTelegramId(telegramId: number): Promise<TelegramBotUser | null> {
    return this.botUserRepo.findOne({ where: { telegramId } });
  }

  /**
   * Faol vakansiyalar ro'yxati
   */
  async getActiveVacancies() {
    const vacancies = await this.vacancyRepo.find({
      where: { isActive: true },
      relations: ['country', 'job', 'links'],
      order: { createdAt: 'DESC' },
    });

    return vacancies.map((v) => ({
      id: v.id,
      title: v.title,
      description: v.description,
      country: v.country?.name || '',
      countryCode: v.country?.code || '',
      job: v.job?.title || '',
      salaryFrom: v.salaryFrom,
      salaryTo: v.salaryTo,
      currency: v.currency || 'USD',
      requirements: v.requirements,
      requiredDocuments: v.requiredDocuments || [],
      additionalConditions: v.additionalConditions || {},
      createdAt: v.createdAt,
      // Faqat faol linkni berish
      applyLink: v.links?.find((l) => l.isActive)?.code || null,
    }));
  }

  /**
   * Telefon raqam orqali user arizalarini olish
   */
  async getUserApplications(phone: string) {
    const leads = await this.leadRepo.find({
      where: { phone },
      relations: ['country', 'job', 'vacancy'],
      order: { createdAt: 'DESC' },
    });

    return leads.map((l) => ({
      id: l.id,
      firstName: l.firstName,
      lastName: l.lastName,
      targetCountry: l.targetCountry || l.country?.name || '',
      targetJob: l.targetJob || l.job?.title || '',
      status: l.status,
      statusLabel: this.getStatusLabel(l.status),
      statusColor: this.getStatusColor(l.status),
      createdAt: l.createdAt,
      updatedAt: l.updatedAt,
      vacancyTitle: l.vacancy?.title || '',
    }));
  }

  /**
   * Telegram user profil rasmini olish
   */
  async getUserPhotoUrl(telegramId: number): Promise<string | null> {
    if (!this.bot) return null;
    try {
      const photos = await this.bot.getUserProfilePhotos(telegramId, {
        limit: 1,
      });
      if (photos.total_count > 0 && photos.photos[0]?.length > 0) {
        const fileId =
          photos.photos[0][photos.photos[0].length - 1].file_id;
        const file = await this.bot.getFile(fileId);
        const token = this.configService.get<string>('TG_BOT_TOKEN');
        return `https://api.telegram.org/file/bot${token}/${file.file_path}`;
      }
    } catch (e) {
      this.logger.warn(`Failed to get profile photo for ${telegramId}: ${e.message}`);
    }
    return null;
  }

  /**
   * User profilini olish
   */
  async getUserProfile(telegramId: number) {
    const user = await this.botUserRepo.findOne({ where: { telegramId } });
    if (!user) return null;

    // Arizalar soni
    const applicationsCount = user.phone
      ? await this.leadRepo.count({ where: { phone: user.phone } })
      : 0;

    // Profil rasmi
    const photoUrl = await this.getUserPhotoUrl(telegramId);

    return {
      id: user.id,
      telegramId: user.telegramId,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      phone: user.phone,
      languageCode: user.languageCode,
      applicationsCount,
      registeredAt: user.createdAt,
      photoUrl,
    };
  }

  /**
   * Dashboard statistika
   */
  async getDashboard(telegramId: number) {
    const user = await this.botUserRepo.findOne({ where: { telegramId } });

    const totalVacancies = await this.vacancyRepo.count({
      where: { isActive: true },
    });

    let myApplications = 0;
    let activeApplications = 0;
    let successApplications = 0;

    if (user?.phone) {
      const leads = await this.leadRepo.find({
        where: { phone: user.phone },
      });
      myApplications = leads.length;
      activeApplications = leads.filter(
        (l) =>
          !['blocked', 'rejected', 'successfully'].includes(
            l.status?.toLowerCase() || '',
          ),
      ).length;
      successApplications = leads.filter(
        (l) => l.status?.toLowerCase() === 'successfully',
      ).length;
    }

    return {
      totalVacancies,
      myApplications,
      activeApplications,
      successApplications,
      userName: user?.firstName || '',
    };
  }

  // ==================================================
  // BOT INSTANCE (backup service uchun)
  // ==================================================

  /**
   * Bot instanceni qaytaradi — backup service shu orqali xabar/fayl yuboradi
   */
  getBotInstance(): TelegramBot | null {
    return this.bot || null;
  }

  // ==================================================
  // ADMIN METHODS
  // ==================================================

  /**
   * Barcha bot foydalanuvchilari
   */
  async getAllUsers(page = 1, limit = 20, search?: string) {
    const qb = this.botUserRepo.createQueryBuilder('u');
    if (search) {
      qb.where(
        'u.first_name ILIKE :s OR u.last_name ILIKE :s OR u.phone ILIKE :s OR u.username ILIKE :s',
        { s: `%${search}%` },
      );
    }
    qb.orderBy('u.created_at', 'DESC');
    qb.skip((page - 1) * limit).take(limit);
    const [data, total] = await qb.getManyAndCount();
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Userga xabar yuborish
   */
  async sendMessageToUser(telegramId: number, text: string) {
    if (!this.bot) throw new Error('Bot not initialized');
    await this.bot.sendMessage(telegramId, text, { parse_mode: 'HTML' });
    return { success: true };
  }

  /**
   * Userga rasm yuborish
   */
  async sendPhotoToUser(telegramId: number, photoUrl: string, caption?: string) {
    if (!this.bot) throw new Error('Bot not initialized');
    await this.bot.sendPhoto(telegramId, photoUrl, {
      caption: caption || '',
      parse_mode: 'HTML',
    });
    return { success: true };
  }

  /**
   * Userga video yuborish
   */
  async sendVideoToUser(telegramId: number, videoUrl: string, caption?: string) {
    if (!this.bot) throw new Error('Bot not initialized');
    await this.bot.sendVideo(telegramId, videoUrl, {
      caption: caption || '',
      parse_mode: 'HTML',
    });
    return { success: true };
  }

  /**
   * Barcha userlarga broadcast (text / photo / video)
   */
  async sendBroadcast(text?: string, photoUrl?: string, videoUrl?: string, caption?: string) {
    if (!this.bot) throw new Error('Bot not initialized');
    const users = await this.botUserRepo.find({ where: { isActive: true } });
    let sent = 0;
    let failed = 0;
    for (const u of users) {
      try {
        if (photoUrl) {
          await this.bot.sendPhoto(u.telegramId, photoUrl, {
            caption: caption || text || '',
            parse_mode: 'HTML',
          });
        } else if (videoUrl) {
          await this.bot.sendVideo(u.telegramId, videoUrl, {
            caption: caption || text || '',
            parse_mode: 'HTML',
          });
        } else if (text) {
          await this.bot.sendMessage(u.telegramId, text, { parse_mode: 'HTML' });
        }
        sent++;
        // 50ms delay to avoid Telegram rate limit
        await new Promise(r => setTimeout(r, 50));
      } catch (e) {
        failed++;
        this.logger.warn(`Broadcast failed for ${u.telegramId}: ${e.message}`);
      }
    }
    return { success: true, sent, failed, total: users.length };
  }

  /**
   * Admin uchun user profil rasmlarini olish
   */
  async getUsersWithPhotos(page = 1, limit = 20, search?: string) {
    const result = await this.getAllUsers(page, limit, search);
    const usersWithPhotos = await Promise.all(
      result.data.map(async (u) => {
        let photoUrl: string | null = null;
        try {
          photoUrl = await this.getUserPhotoUrl(u.telegramId);
        } catch (e) {
          // ignore
        }
        return { ...u, photoUrl };
      }),
    );
    return { ...result, data: usersWithPhotos };
  }

  /**
   * User admin rolini o'zgartirish
   */
  async setUserAdmin(userId: string, isAdmin: boolean) {
    await this.botUserRepo.update(userId, { isAdmin });
    return { success: true };
  }

  // ==================================================
  // HELPERS
  // ==================================================

  private getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      new: 'Yangi',
      contacted: 'Bog\'lanildi',
      interested: 'Qiziqdi',
      documents_collecting: 'Hujjat yig\'ilmoqda',
      documents_submitted: 'Hujjat topshirildi',
      visa_applied: 'Viza uchun topshirildi',
      visa_approved: 'Viza tasdiqlandi',
      visa_rejected: 'Viza rad etildi',
      successfully: 'Muvaffaqiyatli',
      rejected: 'Rad etildi',
      blocked: 'Bloklangan',
      success_by_operator: 'Operator muvaffaqiyatli',
      reprocess: 'Qayta ishlash',
    };
    return map[status?.toLowerCase()] || status || 'Noma\'lum';
  }

  private getStatusColor(status: string): string {
    const map: Record<string, string> = {
      new: '#3B82F6',
      contacted: '#8B5CF6',
      interested: '#F59E0B',
      documents_collecting: '#F97316',
      documents_submitted: '#06B6D4',
      visa_applied: '#6366F1',
      visa_approved: '#10B981',
      visa_rejected: '#EF4444',
      successfully: '#22C55E',
      rejected: '#EF4444',
      blocked: '#6B7280',
      success_by_operator: '#14B8A6',
      reprocess: '#F59E0B',
    };
    return map[status?.toLowerCase()] || '#6B7280';
  }
}
