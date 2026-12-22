import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan, LessThan, Not } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import * as bcrypt from 'bcrypt';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { User } from '../core/users/entities';
import { UserPanel } from '../user-panel/entities';
import { RefreshToken } from './entities';
import {
  LoginDto,
  ChangePasswordDto,
  UserPanelLoginDto,
  TelegramLoginDto,
} from './dto';
import { TelegramInitDataService } from '../telegram-bot/telegram-init-data.service';
import {
  EMPLOYEE_ROLES,
  TelegramEmployeeLinkService,
} from '../telegram-bot/telegram-employee-link.service';
import { Role } from '../../common/constants/roles.constant';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(UserPanel)
    private userPanelRepository: Repository<UserPanel>,
    @InjectRepository(RefreshToken)
    private refreshTokenRepository: Repository<RefreshToken>,
    private jwtService: JwtService,
    private configService: ConfigService,
    private readonly telegramInitData: TelegramInitDataService,
    private readonly telegramEmployeeLink: TelegramEmployeeLinkService,
  ) {}

  /**
   * Login: email yoki telefon raqam orqali. Telefon istalgan formatda
   * qabul qilinadi (+998 90 123 45 67, 998901234567, 901234567) va
   * oxirgi 9 raqamga normallashtiriladi (telefoniya bilan bir xil qoida).
   */
  async login(loginDto: LoginDto, ipAddress?: string, deviceInfo?: string) {
    const identifier = (loginDto.login || '').trim();
    const digits = identifier.replace(/\D/g, '');
    const isPhone = digits.length >= 9 && !identifier.includes('@');

    let user: User | null = null;

    if (isPhone) {
      const last9 = digits.slice(-9);
      // Telefon noyob emas: bitta raqam bir nechta faol xodimga bog'langan
      // bo'lsa, noaniqlikni email orqali hal qilamiz (ma'lumot oshkor qilmasdan).
      const matches = await this.userRepository
        .createQueryBuilder('user')
        .addSelect('user.password')
        .where("right(regexp_replace(user.phone, '\\D', '', 'g'), 9) = :last9", {
          last9,
        })
        .andWhere('user.isActive = :isActive', { isActive: true })
        .getMany();

      if (matches.length > 1) {
        throw new UnauthorizedException(
          "Bu telefon raqam bir nechta xodimga bog'langan. Email orqali kiring.",
        );
      }

      user = matches[0] || null;
    } else {
      user = await this.userRepository
        .createQueryBuilder('user')
        .addSelect('user.password')
        .where('user.email = :email', { email: identifier })
        .andWhere('user.isActive = :isActive', { isActive: true })
        .getOne();
    }

    if (!user) {
      this.logger.warn('Login failed: no active user found');
      throw new UnauthorizedException("Login yoki parol noto'g'ri");
    }

    let isPasswordValid = await bcrypt.compare(
      loginDto.password,
      user.password,
    );
    // Forgive accidental leading/trailing spaces from copy-paste without
    // changing passwords that intentionally contain them.
    const trimmedPassword = loginDto.password.trim();
    if (!isPasswordValid && trimmedPassword !== loginDto.password) {
      isPasswordValid = await bcrypt.compare(trimmedPassword, user.password);
    }
    if (!isPasswordValid) {
      this.logger.warn(`Login failed: wrong password (user ${user.id})`);
      throw new UnauthorizedException("Login yoki parol noto'g'ri");
    }

    const tokens = await this.generateTokens(user, ipAddress, deviceInfo);

    await this.userRepository.update(user.id, { lastLoginAt: new Date() });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      ...tokens,
    };
  }

  /**
   * Telegram Mini App (WebApp) initData orqali xodim sessiyasini ochish.
   * initData HMAC-SHA256 bilan tekshiriladi, so'ng Telegram ID faol xodim
   * profili bilan bog'langanligi qidiradi (CEO/ROP/Admin/Operator).
   */
  async telegramLogin(
    dto: TelegramLoginDto,
    ipAddress?: string,
    deviceInfo?: string,
  ) {
    const auth = this.telegramInitData.validate(dto.initData);
    const user = await this.telegramEmployeeLink.findActiveEmployeeByTelegramId(
      auth.telegramId,
    );

    if (
      !user ||
      user.isActive !== true ||
      user.deletedAt ||
      !EMPLOYEE_ROLES.includes(user.role as Role)
    ) {
      throw new ForbiddenException(
        "Telegram akkaunt xodim profiliga ulanmagan. Rahbaringiz yuborgan taklif havolasini oching yoki CRM sozlamalarida Telegram ulash kodini olib, botga /link buyrug'ini yuboring.",
      );
    }

    const tokens = await this.generateTokens(
      user,
      ipAddress,
      deviceInfo || 'Telegram WebApp',
    );

    await this.userRepository.update(user.id, { lastLoginAt: new Date() });

    return {
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
      ...tokens,
    };
  }

  async getTelegramLinkStatus(userId: string) {
    return this.telegramEmployeeLink.getLinkStatus(userId);
  }

  async createTelegramLinkCode(userId: string) {
    return this.telegramEmployeeLink.createLinkCode(userId);
  }

  async createTelegramInvite(
    requesterId: string,
    requesterRole: Role,
    targetUserId: string,
  ) {
    return this.telegramEmployeeLink.createInviteCode(
      requesterId,
      requesterRole,
      targetUserId,
    );
  }

  async unlinkTelegram(userId: string) {
    return this.telegramEmployeeLink.unlink(userId);
  }

  async userPanelLogin(
    dto: UserPanelLoginDto,
    ipAddress?: string,
    deviceInfo?: string,
  ) {
    const panel = await this.userPanelRepository
      .createQueryBuilder('panel')
      .addSelect('panel.passwordHash')
      .where('panel.login = :login', { login: dto.login })
      .andWhere('panel.isActive = :isActive', { isActive: true })
      .getOne();

    if (!panel) {
      throw new UnauthorizedException("Login yoki parol noto'g'ri");
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      panel.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException("Login yoki parol noto'g'ri");
    }

    const refreshToken = uuidv4();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30d refresh
    const savedRefreshToken = await this.refreshTokenRepository.save({
      userId: panel.id,
      token: refreshToken,
      expiresAt,
      ipAddress,
      deviceInfo,
    });

    const payload = {
      sub: panel.id,
      email: panel.email,
      role: 'user',
      sid: savedRefreshToken.id,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get('jwt.accessSecret'),
      expiresIn: '1h', // reduced from 7d
    });

    await this.userPanelRepository.update(panel.id, {
      lastLoginAt: new Date(),
    });

    return {
      user: {
        id: panel.id,
        email: panel.email,
        fullName: panel.fullName,
        role: 'user',
      },
      accessToken,
      refreshToken,
      expiresIn: '1h',
    };
  }

  async getProfile(userId: string) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (user) {
      return {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        phone: user.phone,
        avatar: user.avatar,
        sipExtension: user.sipExtension || null,
        isActive: user.isActive,
        salary: user.salary || null,
        kpiSettings: user.kpiSettings || null,
        createdAt: user.createdAt,
      };
    }

    const panel = await this.userPanelRepository.findOne({
      where: { id: userId },
    });

    if (panel) {
      return {
        id: panel.id,
        email: panel.email,
        fullName: panel.fullName,
        role: 'user',
        phone: panel.phone,
        isActive: panel.isActive,
        createdAt: panel.createdAt,
      };
    }

    throw new UnauthorizedException('Foydalanuvchi topilmadi');
  }

  async updateProfile(
    userId: string,
    dto: { fullName?: string; email?: string; phone?: string },
  ) {
    const user = await this.userRepository.findOne({
      where: { id: userId },
    });

    if (user) {
      const updateData: Record<string, unknown> = {};

      if (dto.fullName) {
        const parts = dto.fullName.trim().split(/\s+/);
        updateData.firstName = parts[0];
        updateData.lastName = parts.slice(1).join(' ') || user.lastName;
      }

      if (dto.email && dto.email !== user.email) {
        const existing = await this.userRepository.findOne({
          where: { email: dto.email },
        });
        if (existing && existing.id !== userId) {
          throw new BadRequestException('Bu email allaqachon ishlatilmoqda');
        }
        updateData.email = dto.email;
      }

      if (dto.phone !== undefined) {
        updateData.phone = dto.phone;
      }

      if (Object.keys(updateData).length > 0) {
        await this.userRepository.update(userId, updateData);
      }

      return this.getProfile(userId);
    }

    const panel = await this.userPanelRepository.findOne({
      where: { id: userId },
    });

    if (panel) {
      const updateData: Record<string, unknown> = {};

      if (dto.fullName) {
        updateData.fullName = dto.fullName;
      }
      if (dto.email) {
        updateData.email = dto.email;
      }
      if (dto.phone !== undefined) {
        updateData.phone = dto.phone;
      }

      if (Object.keys(updateData).length > 0) {
        await this.userPanelRepository.update(userId, updateData);
      }

      return this.getProfile(userId);
    }

    throw new UnauthorizedException('Foydalanuvchi topilmadi');
  }

  async refreshTokens(
    refreshToken: string,
    ipAddress?: string,
    deviceInfo?: string,
  ) {
    const tokenRecord = await this.refreshTokenRepository.findOne({
      where: {
        token: refreshToken,
        isRevoked: false,
        expiresAt: MoreThan(new Date()),
      },
    });

    if (!tokenRecord) {
      throw new UnauthorizedException('Token yaroqsiz yoki muddati tugagan');
    }

    const user = await this.userRepository.findOne({
      where: { id: tokenRecord.userId, isActive: true },
    });

    if (!user) {
      const panel = await this.userPanelRepository.findOne({
        where: { id: tokenRecord.userId, isActive: true },
      });

      if (!panel) {
        throw new UnauthorizedException(
          'Foydalanuvchi topilmadi yoki faol emas',
        );
      }

      await this.refreshTokenRepository.update(tokenRecord.id, {
        isRevoked: true,
      });

      const newRefreshToken = uuidv4();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30);

      const savedRefreshToken = await this.refreshTokenRepository.save({
        userId: panel.id,
        token: newRefreshToken,
        expiresAt,
        ipAddress,
        deviceInfo,
      });

      const payload = {
        sub: panel.id,
        email: panel.email,
        role: 'user',
        sid: savedRefreshToken.id,
      };

      const accessToken = this.jwtService.sign(payload, {
        secret: this.configService.get('jwt.accessSecret'),
        expiresIn: '1h',
      });

      return {
        accessToken,
        refreshToken: newRefreshToken,
        expiresIn: '1h',
      };
    }

    await this.refreshTokenRepository.update(tokenRecord.id, {
      isRevoked: true,
    });

    return this.generateTokens(user, ipAddress, deviceInfo);
  }

  async logout(userId: string, refreshToken?: string) {
    if (refreshToken) {
      await this.refreshTokenRepository.update(
        { userId, token: refreshToken },
        { isRevoked: true },
      );
    } else {
      await this.refreshTokenRepository.update(
        { userId, isRevoked: false },
        { isRevoked: true },
      );
    }
    return { message: 'Tizimdan chiqildi' };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id: userId })
      .getOne();

    if (!user) {
      throw new BadRequestException('Foydalanuvchi topilmadi');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.currentPassword,
      user.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException("Joriy parol noto'g'ri");
    }

    const newPassword = await bcrypt.hash(dto.newPassword, 10);
    await this.userRepository.update(userId, { password: newPassword });

    // revoke all tokens
    await this.refreshTokenRepository.update(
      { userId, isRevoked: false },
      { isRevoked: true },
    );

    return { message: "Parol muvaffaqiyatli o'zgartirildi" };
  }

  private async generateTokens(
    user: User,
    ipAddress?: string,
    deviceInfo?: string,
  ) {
    const refreshToken = uuidv4();
    const refreshExpiresIn = this.configService.get('jwt.refreshExpiresIn');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // 30 kun

    const savedRefreshToken = await this.refreshTokenRepository.save({
      userId: user.id,
      token: refreshToken,
      expiresAt,
      ipAddress,
      deviceInfo,
    });

    // Stage 7.3: include the session id so /auth/sessions can flag the
    // current device (`current: true`).
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      sid: savedRefreshToken.id,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get('jwt.accessSecret'),
      expiresIn: this.configService.get('jwt.accessExpiresIn'),
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.configService.get('jwt.accessExpiresIn', '1h'),
    };
  }

  async uploadAvatar(userId: string, file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Fayl yuklanmadi');
    }

    const avatarPath = `/uploads/avatars/${file.filename}`;

    // Check users table first
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (user) {
      // delete old avatar
      if (user.avatar) {
        try {
          const uploadsDir = path.resolve(process.cwd(), 'uploads');
          const oldPath = path.resolve(process.cwd(), user.avatar);
          // path traversal guard
          if (oldPath.startsWith(uploadsDir) && fs.existsSync(oldPath)) {
            fs.unlinkSync(oldPath);
          }
        } catch {
          /* ignore */
        }
      }
      await this.userRepository.update(userId, { avatar: avatarPath });
      return { avatar: avatarPath, message: 'Avatar yangilandi' };
    }

    const panel = await this.userPanelRepository.findOne({
      where: { id: userId },
    });
    if (panel) {
      await this.userPanelRepository.update(userId, { avatar: avatarPath });
      return { avatar: avatarPath, message: 'Avatar yangilandi' };
    }

    throw new BadRequestException('Foydalanuvchi topilmadi');
  }

  async validateUser(userId: string): Promise<any | null> {
    const user = await this.userRepository.findOne({
      where: { id: userId, isActive: true },
    });
    if (user) return user;

    const panel = await this.userPanelRepository.findOne({
      where: { id: userId, isActive: true },
    });
    if (panel) {
      return {
        id: panel.id,
        email: panel.email,
        role: 'user',
        fullName: panel.fullName,
      };
    }

    return null;
  }

  /**
   * Parse device info from user-agent string
   */
  private parseDeviceInfo(userAgent?: string): {
    device: string;
    browser: string;
    os: string;
  } {
    if (!userAgent) return { device: 'Noma\'lum', browser: 'Noma\'lum', os: '' };

    let browser = 'Noma\'lum';
    let device = 'Desktop';
    let os = '';

    // Detect browser
    if (userAgent.includes('Edg/')) browser = 'Microsoft Edge';
    else if (userAgent.includes('OPR/') || userAgent.includes('Opera'))
      browser = 'Opera';
    else if (userAgent.includes('Chrome/') && !userAgent.includes('Chromium'))
      browser = 'Google Chrome';
    else if (userAgent.includes('Firefox/')) browser = 'Mozilla Firefox';
    else if (
      userAgent.includes('Safari/') &&
      !userAgent.includes('Chrome')
    )
      browser = 'Safari';

    // Detect OS
    if (userAgent.includes('Windows')) os = 'Windows';
    else if (userAgent.includes('Mac OS')) os = 'macOS';
    else if (userAgent.includes('Linux') && !userAgent.includes('Android'))
      os = 'Linux';
    else if (userAgent.includes('Android')) os = 'Android';
    else if (
      userAgent.includes('iPhone') ||
      userAgent.includes('iPad')
    )
      os = 'iOS';

    // Detect device type
    if (
      userAgent.includes('Mobile') ||
      userAgent.includes('Android') ||
      userAgent.includes('iPhone')
    )
      device = 'Telefon';
    else if (userAgent.includes('iPad') || userAgent.includes('Tablet'))
      device = 'Planshet';
    else device = 'Kompyuter';

    return { device, browser, os };
  }

  /**
   * Get active sessions for a user
   */
  async getActiveSessions(userId: string, currentSessionId?: string) {
    const tokens = await this.refreshTokenRepository.find({
      where: {
        userId,
        isRevoked: false,
        expiresAt: MoreThan(new Date()),
      },
      order: { createdAt: 'DESC' },
    });

    // Only return sessions that have real device info (user-agent)
    const validTokens = tokens.filter(
      (t) => t.deviceInfo && t.deviceInfo.trim().length > 0,
    );

    return validTokens.map((token) => {
      const parsed = this.parseDeviceInfo(token.deviceInfo);
      const ip = (token.ipAddress || '').replace(/^::ffff:/, '') || 'Noma\'lum';
      return {
        id: token.id,
        device: parsed.device,
        browser: parsed.browser,
        os: parsed.os,
        ip,
        createdAt: token.createdAt,
        current: currentSessionId ? token.id === currentSessionId : false,
        deviceInfo: token.deviceInfo || null,
      };
    });
  }

  /**
   * Revoke a specific session
   */
  async revokeSession(userId: string, sessionId: string) {
    const token = await this.refreshTokenRepository.findOne({
      where: { id: sessionId, userId, isRevoked: false },
    });

    if (!token) {
      throw new NotFoundException('Sessiya topilmadi');
    }

    await this.refreshTokenRepository.update(sessionId, { isRevoked: true });
    return { message: 'Sessiya tugatildi' };
  }

  /**
   * Revoke all sessions except current
   */
  async revokeAllSessions(userId: string, currentSessionId?: string) {
    const qb = this.refreshTokenRepository
      .createQueryBuilder()
      .update()
      .set({ isRevoked: true })
      .where('userId = :userId', { userId })
      .andWhere('isRevoked = false');

    if (currentSessionId) {
      qb.andWhere('id != :sessionId', { sessionId: currentSessionId });
    }

    await qb.execute();
    return { message: 'Barcha sessiyalar tugatildi' };
  }

  // cron: cleanup expired tokens
  @Cron('0 * * * *')
  async cleanupExpiredTokens() {
    const result = await this.refreshTokenRepository
      .createQueryBuilder()
      .delete()
      .where('expiresAt < :now', { now: new Date() })
      .orWhere('isRevoked = true AND expiresAt < :weekAgo', {
        weekAgo: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      })
      .execute();

    if (result.affected && result.affected > 0) {
      this.logger.log(
        `Cleaned up ${result.affected} expired/revoked refresh tokens`,
      );
    }
  }
}
