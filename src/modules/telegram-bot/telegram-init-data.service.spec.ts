import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'crypto';
import { TelegramInitDataService } from './telegram-init-data.service';

function createInitData(
  token: string,
  authDate: number,
  telegramId = 42,
): string {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    user: JSON.stringify({ id: telegramId, first_name: 'Test' }),
  });
  const dataCheckString = Array.from(params.entries())
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = createHmac('sha256', secret).update(dataCheckString).digest('hex');
  params.set('hash', hash);
  return params.toString();
}

function setup(admin = true, configuredAdminId = '') {
  const config = {
    get: (key: string, fallback?: unknown) => {
      if (key === 'TG_BOT_TOKEN') return 'test-token';
      if (key === 'TG_ADMIN_ID') return configuredAdminId;
      return fallback;
    },
  };
  const repo = {
    findOne: jest.fn().mockResolvedValue(admin ? { id: 'admin-row' } : null),
  };
  const service = new TelegramInitDataService(config as any, repo as any);
  return { service, repo };
}

describe('TelegramInitDataService', () => {
  it('accepts a valid signature and extracts the verified user', () => {
    const { service } = setup();
    const now = Math.floor(Date.now() / 1000);
    const auth = service.validate(createInitData('test-token', now));
    expect(auth.telegramId).toBe(42);
  });

  it('rejects modified user data', () => {
    const { service } = setup();
    const now = Math.floor(Date.now() / 1000);
    const params = new URLSearchParams(createInitData('test-token', now));
    params.set('user', JSON.stringify({ id: 43 }));
    expect(() => service.validate(params.toString())).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects expired init data', () => {
    const { service } = setup();
    const expired = Math.floor(Date.now() / 1000) - 1000;
    expect(() =>
      service.validate(createInitData('test-token', expired)),
    ).toThrow(UnauthorizedException);
  });

  it('denies admin access when the DB has no active admin row', async () => {
    const { service } = setup(false);
    const now = Math.floor(Date.now() / 1000);
    await expect(
      service.validateAdmin(createInitData('test-token', now)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a non-empty configured admin ID only after signature validation', async () => {
    const { service } = setup(false, '42');
    const now = Math.floor(Date.now() / 1000);
    await expect(
      service.validateAdmin(createInitData('test-token', now)),
    ).resolves.toMatchObject({ telegramId: 42 });
  });
});
