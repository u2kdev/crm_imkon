import { ForbiddenException } from '@nestjs/common';
import { Role } from '../../common/constants/roles.constant';
import { AuthService } from './auth.service';

function makeService(user: any) {
  const userRepository = {
    update: jest.fn(async () => ({ affected: 1 })),
  };
  const initData = {
    validate: jest.fn().mockReturnValue({ telegramId: 42, authDate: 1, user: {} }),
  };
  const linkService = {
    findActiveEmployeeByTelegramId: jest.fn().mockResolvedValue(user),
  };

  const service = new AuthService(
    userRepository as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    initData as any,
    linkService as any,
  );
  const generateTokens = jest
    .fn()
    .mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' });
  (service as any).generateTokens = generateTokens;

  return {
    service,
    userRepository,
    initData,
    linkService,
    generateTokens,
  };
}

function employee(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'ceo@test.local',
    fullName: 'Ali Valiyev',
    role: Role.CEO,
    isActive: true,
    deletedAt: null,
    ...overrides,
  };
}

describe('AuthService.telegramLogin', () => {
  it('issues CRM tokens for a linked active employee', async () => {
    const user = employee();
    const { service, initData, linkService, generateTokens, userRepository } =
      makeService(user);

    const result = await service.telegramLogin(
      { initData: 'signed-init-data' },
      '127.0.0.1',
      'Telegram WebApp',
    );

    expect(initData.validate).toHaveBeenCalledWith('signed-init-data');
    expect(linkService.findActiveEmployeeByTelegramId).toHaveBeenCalledWith(42);
    expect(generateTokens).toHaveBeenCalledWith(
      user,
      '127.0.0.1',
      'Telegram WebApp',
    );
    expect(userRepository.update).toHaveBeenCalledWith(
      'user-1',
      expect.objectContaining({ lastLoginAt: expect.any(Date) }),
    );
    expect(result).toEqual({
      user: {
        id: 'user-1',
        email: 'ceo@test.local',
        fullName: 'Ali Valiyev',
        role: Role.CEO,
      },
      accessToken: 'access',
      refreshToken: 'refresh',
    });
  });

  it('rejects unlinked Telegram accounts without issuing tokens', async () => {
    const { service, generateTokens } = makeService(null);
    await expect(
      service.telegramLogin({ initData: 'signed-init-data' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(generateTokens).not.toHaveBeenCalled();
  });

  it.each([
    ['inactive', employee({ isActive: false })],
    ['deleted', employee({ deletedAt: new Date() })],
    ['client role', employee({ role: Role.USER })],
  ])('rejects %s accounts', async (_label, user) => {
    const { service, generateTokens } = makeService(user);
    await expect(
      service.telegramLogin({ initData: 'signed-init-data' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(generateTokens).not.toHaveBeenCalled();
  });
});
