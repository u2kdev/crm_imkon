import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import * as TelegramBot from 'node-telegram-bot-api';
import * as https from 'https';
import { TelegramBotUser } from './entities/telegram-bot-user.entity';
import {
  TelegramEmployeeLinkService,
  TelegramUserInfo,
} from './telegram-employee-link.service';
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
  private crmWebAppUrl: string;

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
    private readonly employeeLinkService: TelegramEmployeeLinkService,
  ) {}

  onModuleInit() {
    const token = this.configService.get<string>('TG_BOT_TOKEN');
    this.webAppUrl = this.configService.get<string>(
      'TG_WEBAPP_URL',
      'http://localhost:3000/bot',
    );
    this.crmWebAppUrl = this.configService.get<string>(
      'TG_CRM_WEBAPP_URL',
      'http://localhost:3001/tg',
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

      if (
        String(this.configService.get('TG_BOT_POLLING', 'true')).toLowerCase() ===
        'false'
      ) {
        this.logger.warn('Telegram Bot polling disabled (TG_BOT_POLLING=false)');
        return;
      }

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
    // /start command (deep link: /start link_CODE)
    this.bot.onText(/\/start(?:\s+(.*))?/, async (msg, match) => {
      const chatId = msg.chat.id;
      const from = msg.from!;
      const telegramId = from.id;
      const startPayload = (match?.[1] || '').trim();

      const payloadMatch = startPayload.match(/^(link|invite)_(.+)$/i);
      if (payloadMatch) {
        const kind = payloadMatch[1].toLowerCase();
        const rawCode = payloadMatch[2];
        const result = await this.employeeLinkService.linkCodeToTelegram(
          rawCode,
          this.toTelegramUserInfo(from),
        );
        if (result.ok) {
          if (kind === 'invite') {
            this.logger.log(
              `Telegram ${telegramId} linked to employee ${result.user.id} via invite link`,
            );
            await this.bot.sendMessage(
              chatId,
              `✅ <b>Xush kelibsiz!</b>\n\n` +
                `Telegram akkauntingiz xodim kabinetiga ulandi.\n` +
                `Quyidagi <b>«💼 CRM kabinetini ochish»</b> tugmasi orqali parolsiz kiring.`,
              { parse_mode: 'HTML' },
            );
          } else {
            await this.bot.sendMessage(
              chatId,
              `✅ <b>Telegram akkauntingiz xodim profiliga ulandi!</b>\n\n` +
                `Endi CRM kabinetini Telegram orqali ochishingiz mumkin.`,
              { parse_mode: 'HTML' },
            );
          }
        } else {
          const errorText =
            kind === 'invite'
              ? this.getInviteErrorMessage(result.reason)
              : this.getLinkErrorMessage(result.reason);
          await this.bot.sendMessage(chatId, errorText, {
            parse_mode: 'HTML',
          });
        }
      }

      // Check if this Telegram account is already linked to an active employee
      const linkedEmployee =
        await this.employeeLinkService.findActiveEmployeeByTelegramId(telegramId);
      if (linkedEmployee) {
        await this.sendMainMenu(
          chatId,
          linkedEmployee.firstName || from.first_name || 'Foydalanuvchi',
        );
        return;
      }

      // Check if client user already registered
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
        `🇺🇿 <b>Assalomu alaykum!</b>\n\n` +
          `Imkon CRM botiga xush kelibsiz.\n\n` +
          `Ro'yxatdan o'tish uchun pastdagi <b>«📱 Kontaktni ulashish»</b> tugmasini bosing.\n\n` +
          `<i>Xodimmisiz? CRM sozlamalarida olingan kodni</i> <code>/link KOD</code> <i>ko'rinishida yuboring.</i>`,
        {
          parse_mode: 'HTML',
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

    // /link CODE command for employees linking their CRM profile to Telegram
    this.bot.onText(/\/link(?:\s+(.+))?/, async (msg, match) => {
      const chatId = msg.chat.id;
      const from = msg.from!;
      const rawCode = (match?.[1] || '').trim();

      if (!rawCode) {
        await this.bot.sendMessage(
          chatId,
          `🔗 <b>Telegram ulash</b>\n\n` +
            `CRM kabinetida <b>Sozlamalar → Telegram</b> bo'limidan kod oling, ` +
            `so'ng uni quyidagicha yuboring:\n<code>/link KOD</code>`,
          { parse_mode: 'HTML' },
        );
        return;
      }

      const result = await this.employeeLinkService.linkCodeToTelegram(
        rawCode,
        this.toTelegramUserInfo(from),
      );
      if (!result.ok) {
        await this.bot.sendMessage(chatId, this.getLinkErrorMessage(result.reason), {
          parse_mode: 'HTML',
        });
        return;
      }

      this.logger.log(
        `Telegram ${from.id} linked to employee ${result.user.id} (${result.user.role})`,
      );
      await this.sendMainMenu(
        chatId,
        result.user.firstName || from.first_name || 'Foydalanuvchi',
      );
    });

    // Contact received
    this.bot.on('contact', async (msg) => {
      const chatId = msg.chat.id;
      const from = msg.from!;
      const telegramId = from.id;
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
          username: from.username || '',
          phone,
          languageCode: from.language_code || 'uz',
        });
      }

      await this.botUserRepo.save(user);

      // If exactly one active employee has this phone, link the accounts.
      const linkedByPhone = await this.employeeLinkService.linkByPhone(
        phone,
        this.toTelegramUserInfo(from, contact.first_name, contact.last_name),
      );
      if (linkedByPhone) {
        this.logger.log(
          `Telegram ${telegramId} linked by phone to employee ${linkedByPhone.id}`,
        );
      }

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

  private toTelegramUserInfo(
    from: {
      id: number;
      first_name?: string;
      last_name?: string;
      username?: string;
    },
    overrideFirstName?: string,
    overrideLastName?: string,
  ): TelegramUserInfo {
    return {
      id: from.id,
      firstName: overrideFirstName || from.first_name,
      lastName: overrideLastName || from.last_name,
      username: from.username,
    };
  }

  private escapeHtml(value: string): string {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  private getRoleLabel(role: string): string {
    const labels: Record<string, string> = {
      ceo: 'Bosh direktor',
      rop: "ROP (savdo bo'limi boshlig'i)",
      admin: 'Administrator',
      operator: 'Operator',
    };
    return labels[role] || role;
  }

  private getLinkErrorMessage(reason: string): string {
    const messages: Record<string, string> = {
      invalid:
        `❌ <b>Kod noto'g'ri.</b>\n\n` +
        `CRM kabinetidagi <b>Sozlamalar → Telegram</b> bo'limidan yangi kod oling va ` +
        `<code>/link KOD</code> ko'rinishida yuboring.`,
      expired:
        `⏰ <b>Kodning muddati tugagan.</b>\n\n` +
        `CRM kabinetida yangi kod oling va qayta yuboring.`,
      used:
        `♻️ <b>Bu kod allaqachon ishlatilgan.</b>\n\n` +
        `CRM kabinetida yangi kod oling.`,
      taken:
        `⚠️ <b>Bu Telegram akkaunt boshqa xodim profiliga ulangan.</b>\n\n` +
        `Avval o'sha profilda Telegram ulanishini uzing yoki boshqa Telegram akkauntdan foydalaning.`,
      inactive:
        `🚫 <b>Xodim profili faol emas.</b>\n\n` +
        `Administrator bilan bog'laning.`,
    };
    return messages[reason] || messages.invalid;
  }

  private getInviteErrorMessage(reason: string): string {
    const messages: Record<string, string> = {
      invalid:
        `❌ <b>Taklif havolasi noto'g'ri yoki eskirgan.</b>\n\n` +
        `Rahbaringizdan yangi havola so'rang.`,
      expired:
        `⏰ <b>Taklif havolasining muddati tugagan.</b>\n\n` +
        `Rahbaringizdan yangi havola so'rang.`,
      used:
        `♻️ <b>Bu taklif havolasi allaqachon ishlatilgan.</b>\n\n` +
        `Rahbaringizdan yangi havola so'rang.`,
      taken:
        `⚠️ <b>Bu Telegram akkaunt boshqa xodim profiliga ulangan.</b>\n\n` +
        `Avval o'sha profilda Telegram ulanishini uzing yoki boshqa Telegram akkauntdan foydalaning.`,
      inactive:
        `🚫 <b>Xodim profili faol emas.</b>\n\n` +
        `Administrator bilan bog'laning.`,
    };
    return messages[reason] || messages.invalid;
  }

  // ==================================================
  // MAIN MENU — SHOW WEB APP
  // ==================================================

  private async sendMainMenu(chatId: number, name: string) {
    // Check if user is admin
    const user = await this.botUserRepo.findOne({ where: { telegramId: chatId } });
    const isAdmin = user?.isAdmin === true;
    const linkedEmployee =
      await this.employeeLinkService.findActiveEmployeeByTelegramId(chatId);

    const keyboard: TelegramBot.InlineKeyboardButton[][] = [];

    if (linkedEmployee) {
      keyboard.push([
        {
          text: '💼 CRM kabinetini ochish',
          web_app: { url: this.crmWebAppUrl },
        },
      ]);
    }

    keyboard.push([
      {
        text: linkedEmployee
          ? '📱 Mijozlar ilovasini ochish'
          : '📱 Ilovani ochish',
        web_app: { url: this.webAppUrl },
      },
    ]);

    // Add admin panel button for admins
    if (isAdmin) {
      keyboard.push([
        {
          text: '🔐 Admin Panel',
          web_app: { url: this.webAppUrl + '/admin/' },
        },
      ]);
    }

    const safeName = this.escapeHtml(name);
    let text: string;
    if (linkedEmployee) {
      text =
        `✅ <b>Xush kelibsiz, ${safeName}!</b>\n\n` +
        `Siz CRM kabinetiga ulangansiz.\n` +
        `👤 Rol: <b>${this.escapeHtml(this.getRoleLabel(linkedEmployee.role))}</b>\n\n` +
        `Quyidagi tugma orqali xodimlar kabinetini oching.`;
    } else {
      text =
        `✅ <b>Xush kelibsiz, ${safeName}!</b>\n\n` +
        `Quyidagi tugma orqali mijozlar ilovasini oching:\n\n` +
        `📋 Vakansiyalar ko'rish\n` +
        `📝 Ariza topshirish\n` +
        `📊 Arizalarim holati\n` +
        `🇩🇪 Germaniya Live\n` +
        `👤 Profil\n\n` +
        `👔 <b>Xodimmisiz?</b>\n` +
        `Rahbaringiz yuborgan <b>taklif havolasini</b> oching — kabinet avtomatik ulanadi.\n` +
        `Yoki veb-saytda profilingizga kirib <b>Sozlamalar → Telegram</b> bo'limida kod oling, ` +
        `so'ng shu botga <code>/link KOD</code> yuboring.`;
    }

    await this.bot.sendMessage(chatId, text, {
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: keyboard,
      },
    });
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
   * Public API never receives a Telegram file URL: it contains the bot token.
   * The client loads this protected local URL with Telegram initData instead.
   */
  async getUserPhotoUrl(telegramId: number): Promise<string | null> {
    if (!this.bot || !Number.isSafeInteger(telegramId) || telegramId <= 0) {
      return null;
    }
    return `/api/v1/bot/photo/${telegramId}`;
  }

  async getUserPhotoContent(
    telegramId: number,
  ): Promise<{ data: Buffer; contentType: string } | null> {
    if (!this.bot || !Number.isSafeInteger(telegramId) || telegramId <= 0) {
      return null;
    }

    try {
      const photos = await this.bot.getUserProfilePhotos(telegramId, {
        limit: 1,
      });
      if (!photos.total_count || !photos.photos[0]?.length) return null;

      const fileId =
        photos.photos[0][photos.photos[0].length - 1].file_id;
      const file = await this.bot.getFile(fileId);
      const filePath = file.file_path || '';
      if (
        !filePath ||
        filePath.includes('..') ||
        !/^[A-Za-z0-9_./-]+$/.test(filePath)
      ) {
        return null;
      }

      const token = this.configService.get<string>('TG_BOT_TOKEN');
      if (!token) return null;
      return await this.downloadTelegramPhoto(
        `https://api.telegram.org/file/bot${token}/${filePath}`,
        filePath,
      );
    } catch (error) {
      this.logger.warn('Failed to load Telegram profile photo');
      return null;
    }
  }

  private downloadTelegramPhoto(
    url: string,
    filePath: string,
  ): Promise<{ data: Buffer; contentType: string } | null> {
    return new Promise((resolve) => {
      let settled = false;
      const finish = (result: { data: Buffer; contentType: string } | null) => {
        if (settled) return;
        settled = true;
        resolve(result);
      };

      const request = https.get(url, { timeout: 10000 }, (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          finish(null);
          return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        response.on('data', (chunk: Buffer) => {
          if (settled) return;
          size += chunk.length;
          if (size > 5 * 1024 * 1024) {
            request.destroy();
            finish(null);
            return;
          }
          chunks.push(chunk);
        });
        response.on('end', () => {
          if (settled) return;
          const data = Buffer.concat(chunks);
          let contentType = '';
          if (
            data.length >= 3 &&
            data[0] === 0xff &&
            data[1] === 0xd8 &&
            data[2] === 0xff
          ) {
            contentType = 'image/jpeg';
          } else if (
            data.length >= 8 &&
            data.toString('hex', 0, 8) === '89504e470d0a1a0a'
          ) {
            contentType = 'image/png';
          } else if (
            data.length >= 12 &&
            data.toString('ascii', 0, 4) === 'RIFF' &&
            data.toString('ascii', 8, 12) === 'WEBP'
          ) {
            contentType = 'image/webp';
          }

          if (!contentType || !/\.(jpe?g|png|webp)$/i.test(filePath)) {
            finish(null);
            return;
          }
          finish({ data, contentType });
        });
        response.on('error', () => finish(null));
      });
      request.on('timeout', () => {
        request.destroy();
        finish(null);
      });
      request.on('error', () => finish(null));
    });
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
