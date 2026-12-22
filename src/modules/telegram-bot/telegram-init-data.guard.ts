import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import {
  TelegramAuth,
  TelegramInitDataService,
} from './telegram-init-data.service';

export interface TelegramAuthenticatedRequest extends Request {
  telegramAuth: TelegramAuth;
}

function readInitData(request: Request): string {
  const header = request.headers['x-telegram-init-data'];
  if (Array.isArray(header) || typeof header !== 'string' || !header) {
    throw new UnauthorizedException('Telegram init data is required');
  }
  return header;
}

@Injectable()
export class TelegramUserGuard implements CanActivate {
  constructor(private readonly initDataService: TelegramInitDataService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<TelegramAuthenticatedRequest>();
    request.telegramAuth = this.initDataService.validate(readInitData(request));
    return true;
  }
}

@Injectable()
export class TelegramAdminGuard implements CanActivate {
  constructor(private readonly initDataService: TelegramInitDataService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<TelegramAuthenticatedRequest>();
    request.telegramAuth = await this.initDataService.validateAdmin(
      readInitData(request),
    );
    return true;
  }
}
