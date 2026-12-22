import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Role } from '../../common/constants/roles.constant';
import { AuthService } from './auth.service';

jest.mock('bcrypt', () => ({
  compare: jest.fn(),
}));

function makeService(queryResult: any[]) {
  const createQueryBuilder = () => {
    const qb: any = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(queryResult),
      getOne: jest.fn().mockResolvedValue(queryResult[0] ?? null),
    };
    return qb;
  };
  const userRepository = {
    createQueryBuilder: jest.fn(createQueryBuilder),
    update: jest.fn(async () => ({ affected: 1 })),
  };

  const service = new AuthService(
    userRepository as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
    {} as any,
  );
  const generateTokens = jest
    .fn()
    .mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' });
  (service as any).generateTokens = generateTokens;

  return { service, userRepository, generateTokens };
}

function employee(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'ceo@test.local',
    fullName: 'Ali Valiyev',
    role: Role.CEO,
    isActive: true,
    deletedAt: null,
    phone: '+998901234567',
    password: 'hashed-password',
    ...overrides,
  };
}

describe('AuthService.login (email yoki telefon)', () => {
  beforeEach(() => {
    (bcrypt.compare as jest.Mock).mockReset();
  });

  it('logs in by email as before', async () => {
    const user = employee();
    const { service, userRepository, generateTokens } = makeService([user]);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    const result = await service.login({
      login: 'ceo@test.local',
      password: 'secret-password',
    });

    const qb = userRepository.createQueryBuilder.mock.results[0].value;
    expect(qb.where).toHaveBeenCalledWith('user.email = :email', {
      email: 'ceo@test.local',
    });
    expect(generateTokens).toHaveBeenCalledWith(user, undefined, undefined);
    expect(result.user.role).toBe(Role.CEO);
  });

  it.each([
    ['clean phone', '+998901234567'],
    ['spaces and dashes', '+998 (90) 123-45-67'],
    ['without plus', '998901234567'],
    ['local format', '901234567'],
  ])('logs in by phone (%s), normalized to last 9 digits', async (_label, input) => {
    const user = employee();
    const { service, userRepository, generateTokens } = makeService([user]);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    await service.login({ login: input, password: 'secret-password' });

    const qb = userRepository.createQueryBuilder.mock.results[0].value;
    expect(qb.where).toHaveBeenCalledWith(
      "right(regexp_replace(user.phone, '\\D', '', 'g'), 9) = :last9",
      { last9: '901234567' },
    );
    expect(generateTokens).toHaveBeenCalledWith(user, undefined, undefined);
  });

  it('rejects a phone shared by several active employees', async () => {
    const { service, generateTokens } = makeService([
      employee({ id: 'user-1' }),
      employee({ id: 'user-2', email: 'other@test.local' }),
    ]);

    await expect(
      service.login({ login: '901234567', password: 'secret-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(generateTokens).not.toHaveBeenCalled();
  });

  it('forgives accidental surrounding whitespace in the password', async () => {
    const { service, generateTokens } = makeService([employee()]);
    (bcrypt.compare as jest.Mock).mockImplementation(
      async (candidate: string) => candidate === 'secret-password',
    );

    await service.login({
      login: 'ceo@test.local',
      password: '  secret-password ',
    });

    expect(generateTokens).toHaveBeenCalled();
  });

  it('rejects wrong password for phone login', async () => {
    const { service, generateTokens } = makeService([employee()]);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await expect(
      service.login({ login: '+998901234567', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(generateTokens).not.toHaveBeenCalled();
  });

  it('rejects unknown identifier without issuing tokens', async () => {
    const { service, generateTokens } = makeService([]);

    await expect(
      service.login({
        login: 'nobody@test.local',
        password: 'secret-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(generateTokens).not.toHaveBeenCalled();
  });
});
