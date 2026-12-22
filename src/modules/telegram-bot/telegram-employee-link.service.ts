import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { In, IsNull, Not, Repository } from 'typeorm';
import { Role } from '../../common/constants/roles.constant';
import { User } from '../core/users/entities';
import { TelegramBotUser } from './entities/telegram-bot-user.entity';
import { TelegramLinkCode } from './entities/telegram-link-code.entity';

export const EMPLOYEE_ROLES: Role[] = [
  Role.CEO,
  Role.ROP,
  Role.ADMIN,
  Role.OPERATOR,
];

export const LINK_CODE_TTL_MS = 10 * 60 * 1000;
export const INVITE_CODE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** Which employee roles each manager role may invite to Telegram. */
export const INVITE_ROLE_RULES: Partial<Record<Role, Role[]>> = {
  [Role.CEO]: EMPLOYEE_ROLES,
  [Role.ADMIN]: [Role.ROP],
  [Role.ROP]: [Role.OPERATOR],
};

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;
const CODE_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

export interface TelegramUserInfo {
  id: number;
  firstName?: string;
  lastName?: string;
  username?: string;
}

export type LinkCodeResult =
  | { ok: true; user: User }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' | 'taken' | 'inactive' };

export type LinkStatus = {
  linked: boolean;
  username: string | null;
  linkedAt: string | null;
  botUsername: string | null;
};

export type LinkCodeResponse = {
  code: string;
  expiresAt: string;
  ttlSeconds: number;
  deepLink: string | null;
  botUsername: string | null;
};

export type InviteCodeResponse = LinkCodeResponse & {
  userId: string;
  fullName: string;
  role: Role;
  telegramLinked: boolean;
};

@Injectable()
export class TelegramEmployeeLinkService {
  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(TelegramBotUser)
    private readonly botUserRepo: Repository<TelegramBotUser>,
    @InjectRepository(TelegramLinkCode)
    private readonly linkCodeRepo: Repository<TelegramLinkCode>,
  ) {}

  /** Normalizes user-entered code: "abcd-2345" -> "ABCD2345". */
  normalizeCode(raw: string): string {
    return String(raw || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
  }

  private hashCode(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }

  private generateCode(): string {
    const bytes = randomBytes(CODE_LENGTH);
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    return code;
  }

  private normalizePhone(phone?: string | null): string {
    const digits = String(phone || '').replace(/\D/g, '');
    return digits.length >= 9 ? digits.slice(-9) : '';
  }

  private getBotUsername(): string | null {
    const username = (
      this.configService.get<string>('TG_BOT_USERNAME', '') || ''
    ).trim();
    return /^[A-Za-z0-9_]{3,64}$/.test(username) ? username : null;
  }

  private isEmployee(user: User): boolean {
    return (
      EMPLOYEE_ROLES.includes(user.role as Role) &&
      user.isActive === true &&
      !user.deletedAt
    );
  }

  async findActiveEmployeeByTelegramId(
    telegramId: number,
  ): Promise<User | null> {
    if (!Number.isSafeInteger(telegramId) || telegramId <= 0) {
      return null;
    }

    return this.userRepo.findOne({
      where: {
        telegramId: String(telegramId),
        isActive: true,
        role: In(EMPLOYEE_ROLES),
        deletedAt: IsNull(),
      },
    });
  }

  async getLinkStatus(userId: string): Promise<LinkStatus> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Foydalanuvchi topilmadi');
    }

    const botUsername = this.getBotUsername();
    if (!user.telegramId) {
      return { linked: false, username: null, linkedAt: null, botUsername };
    }

    const botUser = await this.botUserRepo.findOne({
      where: { telegramId: Number(user.telegramId) },
    });

    return {
      linked: true,
      username: botUser?.username || null,
      linkedAt: botUser?.createdAt ? botUser.createdAt.toISOString() : null,
      botUsername,
    };
  }

  async createLinkCode(userId: string): Promise<LinkCodeResponse> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user || !this.isEmployee(user)) {
      throw new ForbiddenException(
        'Telegram ulash faqat faol xodimlar uchun mavjud',
      );
    }

    return this.issueCode(user.id, LINK_CODE_TTL_MS, 'link');
  }

  /** Manager-issued one-time invite link (7 days) for a specific employee. */
  async createInviteCode(
    requesterId: string,
    requesterRole: Role,
    targetUserId: string,
  ): Promise<InviteCodeResponse> {
    const allowedRoles = INVITE_ROLE_RULES[requesterRole];
    if (!allowedRoles) {
      throw new ForbiddenException(
        "Sizda Telegram taklif havolasini yaratish huquqi yo'q",
      );
    }
    if (!targetUserId || requesterId === targetUserId) {
      throw new BadRequestException(
        "O'zingizga taklif havolasini yarata olmaysiz",
      );
    }

    const target = await this.userRepo.findOne({
      where: { id: targetUserId, deletedAt: IsNull() },
    });
    if (!target) {
      throw new NotFoundException('Xodim topilmadi');
    }
    if (!this.isEmployee(target)) {
      throw new BadRequestException(
        'Telegram taklif faqat faol xodimlar uchun mavjud',
      );
    }
    if (!allowedRoles.includes(target.role as Role)) {
      throw new ForbiddenException(
        "Bu xodimga Telegram taklif havolasini yuborish huquqingiz yo'q",
      );
    }

    const issued = await this.issueCode(
      target.id,
      INVITE_CODE_TTL_MS,
      'invite',
    );

    return {
      ...issued,
      userId: target.id,
      fullName:
        `${target.firstName || ''} ${target.lastName || ''}`.trim() ||
        target.email,
      role: target.role,
      telegramLinked: Boolean(target.telegramId),
    };
  }

  private async issueCode(
    userId: string,
    ttlMs: number,
    prefix: 'link' | 'invite',
  ): Promise<LinkCodeResponse> {
    // Invalidate all previous unused codes for this user.
    await this.linkCodeRepo.delete({ userId, usedAt: IsNull() });

    const ttlSeconds = Math.floor(ttlMs / 1000);
    const expiresAt = new Date(Date.now() + ttlMs);

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = this.generateCode();
      const codeHash = this.hashCode(code);
      const existing = await this.linkCodeRepo.findOne({
        where: { codeHash },
      });
      if (existing) continue;

      await this.linkCodeRepo.save({
        userId,
        codeHash,
        expiresAt,
      });

      const botUsername = this.getBotUsername();
      return {
        code,
        expiresAt: expiresAt.toISOString(),
        ttlSeconds,
        botUsername,
        deepLink: botUsername
          ? `https://t.me/${botUsername}?start=${prefix}_${code}`
          : null,
      };
    }

    throw new BadRequestException(
      "Kod yaratib bo'lmadi, iltimos qayta urinib ko'ring",
    );
  }

  async linkCodeToTelegram(
    rawCode: string,
    telegramUser: TelegramUserInfo,
  ): Promise<LinkCodeResult> {
    if (
      !Number.isSafeInteger(telegramUser.id) ||
      telegramUser.id <= 0 ||
      !rawCode
    ) {
      return { ok: false, reason: 'invalid' };
    }

    const code = this.normalizeCode(rawCode);
    if (!CODE_REGEX.test(code)) {
      return { ok: false, reason: 'invalid' };
    }

    const codeHash = this.hashCode(code);
    const record = await this.linkCodeRepo.findOne({
      where: { codeHash },
    });
    if (!record) {
      return { ok: false, reason: 'invalid' };
    }
    if (record.usedAt) {
      return { ok: false, reason: 'used' };
    }
    if (record.expiresAt.getTime() <= Date.now()) {
      return { ok: false, reason: 'expired' };
    }

    const user = await this.userRepo.findOne({
      where: { id: record.userId, deletedAt: IsNull() },
    });
    if (!user || !this.isEmployee(user)) {
      return { ok: false, reason: 'inactive' };
    }

    const telegramId = String(telegramUser.id);

    const otherOwner = await this.userRepo.findOne({
      where: {
        telegramId,
        id: Not(user.id),
        deletedAt: IsNull(),
      },
    });
    if (otherOwner) {
      return { ok: false, reason: 'taken' };
    }

    // Atomically consume the code so two concurrent requests cannot reuse it.
    const consume = await this.linkCodeRepo.update(
      { id: record.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );
    if (!consume.affected) {
      return { ok: false, reason: 'used' };
    }

    await this.userRepo.update(user.id, { telegramId });
    user.telegramId = telegramId;

    await this.upsertBotUser(telegramUser);

    // Remove other pending codes for this user after successful linking.
    await this.linkCodeRepo.delete({ userId: user.id, usedAt: IsNull() });

    return { ok: true, user };
  }

  /**
   * Optional convenience flow: when a bot user shares their own phone contact
   * and exactly one active employee has that phone (last 9 digits), link them.
   */
  async linkByPhone(
    phone: string,
    telegramUser: TelegramUserInfo,
  ): Promise<User | null> {
    if (!Number.isSafeInteger(telegramUser.id) || telegramUser.id <= 0) {
      return null;
    }
    const last9 = this.normalizePhone(phone);
    if (!last9) return null;

    const matches = await this.userRepo
      .createQueryBuilder('u')
      .where('u.isActive = true')
      .andWhere('u.deletedAt IS NULL')
      .andWhere('u.role IN (:...roles)', { roles: EMPLOYEE_ROLES })
      .andWhere(
        `RIGHT(REGEXP_REPLACE(COALESCE(u.phone, ''), '[^0-9]', '', 'g'), 9) = :last9`,
        { last9 },
      )
      .getMany();

    if (matches.length !== 1) return null;
    const user = matches[0];
    const telegramId = String(telegramUser.id);
    if (user.telegramId && String(user.telegramId) !== telegramId) {
      return null;
    }

    const otherOwner = await this.userRepo.findOne({
      where: {
        telegramId,
        id: Not(user.id),
        deletedAt: IsNull(),
      },
    });
    if (otherOwner) return null;

    await this.userRepo.update(user.id, { telegramId });
    user.telegramId = telegramId;
    await this.upsertBotUser(telegramUser);
    return user;
  }

  async unlink(userId: string): Promise<{ success: true }> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('Foydalanuvchi topilmadi');
    }
    await this.userRepo.update(userId, { telegramId: null });
    await this.linkCodeRepo.delete({ userId });
    return { success: true };
  }

  async upsertBotUser(telegramUser: TelegramUserInfo): Promise<void> {
    if (!Number.isSafeInteger(telegramUser.id) || telegramUser.id <= 0) {
      return;
    }
    const existing = await this.botUserRepo.findOne({
      where: { telegramId: telegramUser.id },
    });
    if (existing) {
      const patch: Partial<TelegramBotUser> = {};
      if (telegramUser.firstName) patch.firstName = telegramUser.firstName;
      if (telegramUser.lastName) patch.lastName = telegramUser.lastName;
      if (telegramUser.username) patch.username = telegramUser.username;
      if (Object.keys(patch).length > 0) {
        await this.botUserRepo.update(existing.id, patch);
      }
      return;
    }

    await this.botUserRepo.save(
      this.botUserRepo.create({
        telegramId: telegramUser.id,
        firstName: telegramUser.firstName || '',
        lastName: telegramUser.lastName || '',
        username: telegramUser.username || '',
        phone: '',
        languageCode: 'uz',
        isActive: true,
        isAdmin: false,
      }),
    );
  }
}
