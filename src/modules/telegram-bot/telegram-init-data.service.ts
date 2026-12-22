import {
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, timingSafeEqual } from 'crypto';
import { Repository } from 'typeorm';
import { TelegramBotUser } from './entities/telegram-bot-user.entity';

export interface TelegramAuth {
  telegramId: number;
  authDate: number;
  user: Record<string, unknown>;
}

@Injectable()
export class TelegramInitDataService {
  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(TelegramBotUser)
    private readonly botUserRepo: Repository<TelegramBotUser>,
  ) {}

  validate(initData: string): TelegramAuth {
    if (!initData || initData.length > 8192) {
      throw new UnauthorizedException('Invalid Telegram init data');
    }

    const params = new URLSearchParams(initData);
    const receivedHash = params.get('hash') || '';
    if (!/^[a-f0-9]{64}$/i.test(receivedHash)) {
      throw new UnauthorizedException('Invalid Telegram signature');
    }
    params.delete('hash');

    const dataCheckString = Array.from(params.entries())
      .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
      .map(([key, value]) => `${key}=${value}`)
      .join('\n');

    const token = this.configService.get<string>('TG_BOT_TOKEN');
    if (!token) {
      throw new ServiceUnavailableException(
        'Telegram authentication is not configured',
      );
    }

    const secret = createHmac('sha256', 'WebAppData').update(token).digest();
    const expectedHash = createHmac('sha256', secret)
      .update(dataCheckString)
      .digest('hex');
    const expected = Buffer.from(expectedHash, 'hex');
    const received = Buffer.from(receivedHash, 'hex');
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      throw new UnauthorizedException('Invalid Telegram signature');
    }

    const authDate = Number(params.get('auth_date'));
    const nowSeconds = Math.floor(Date.now() / 1000);
    const configuredTtl = Number(
      this.configService.get('TG_INIT_DATA_TTL_SECONDS', 900),
    );
    const ttl =
      Number.isFinite(configuredTtl) && configuredTtl > 0
        ? configuredTtl
        : 900;
    if (
      !Number.isSafeInteger(authDate) ||
      authDate <= 0 ||
      authDate > nowSeconds + 60 ||
      nowSeconds - authDate > ttl
    ) {
      throw new UnauthorizedException('Telegram init data has expired');
    }

    let user: Record<string, unknown>;
    try {
      user = JSON.parse(params.get('user') || '');
    } catch {
      throw new UnauthorizedException('Invalid Telegram user data');
    }
    const telegramId = Number(user?.id);
    if (!Number.isSafeInteger(telegramId) || telegramId <= 0) {
      throw new UnauthorizedException('Invalid Telegram user data');
    }

    return { telegramId, authDate, user };
  }

  async isActiveAdmin(telegramId: number): Promise<boolean> {
    const configuredAdminId = (
      this.configService.get<string>('TG_ADMIN_ID', '') || ''
    ).trim();
    if (configuredAdminId) {
      const allowedId = Number(configuredAdminId);
      if (
        Number.isSafeInteger(allowedId) &&
        allowedId > 0 &&
        allowedId === telegramId
      ) {
        const existing = await this.botUserRepo.findOne({
          select: ['id', 'isActive'],
          where: { telegramId },
        });
        return !existing || existing.isActive;
      }
    }

    const user = await this.botUserRepo.findOne({
      select: ['id'],
      where: { telegramId, isActive: true, isAdmin: true },
    });
    return Boolean(user);
  }

  async validateAdmin(initData: string): Promise<TelegramAuth> {
    const auth = this.validate(initData);
    if (!(await this.isActiveAdmin(auth.telegramId))) {
      throw new ForbiddenException('Telegram admin access is required');
    }
    return auth;
  }
}
