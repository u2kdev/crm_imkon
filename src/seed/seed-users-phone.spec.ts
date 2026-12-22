import * as bcrypt from 'bcrypt';
import { SeedService } from './seed.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn(async () => 'hashed-password'),
}));

function makeService(
  userRepository: any,
  nodeEnv: string | undefined = 'development',
) {
  const configService = {
    get: jest.fn((key: string, fallback?: any) =>
      key === 'NODE_ENV' ? nodeEnv ?? fallback : fallback,
    ),
  };
  return new SeedService(
    configService as any,
    {} as any,
    {} as any,
    {} as any,
    userRepository as any,
    {} as any,
  );
}

describe('SeedService.seedUsers - test phones (P5)', () => {
  it('creates seed users with unique local test phone numbers', async () => {
    const saved: any[] = [];
    const userRepository = {
      find: jest.fn(async () => []),
      create: jest.fn((data: any) => ({ ...data })),
      save: jest.fn(async (entity: any) => {
        saved.push(entity);
        return entity;
      }),
    };
    const service = makeService(userRepository);

    await (service as any).seedUsers();

    expect(bcrypt.hash).toHaveBeenCalled();
    expect(saved).toHaveLength(6);
    const phones = saved.map((u) => u.phone);
    for (const phone of phones) {
      expect(phone).toMatch(/^\+9989000000\d{2}$/);
    }
    expect(new Set(phones).size).toBe(6);
    expect(saved.map((u) => u.email).sort()).toEqual([
      'admin2@test.com',
      'admin@test.com',
      'ceo@test.com',
      'operator2@test.com',
      'operator@test.com',
      'rop@test.com',
    ]);
    expect(saved.every((u) => u.isActive === true && u.password)).toBe(true);
  });

  it('skips user creation when users already exist', async () => {
    const userRepository = {
      find: jest.fn(async () => [{ id: 'u1', email: 'someone@example.com' }]),
      create: jest.fn(),
      save: jest.fn(),
    };
    const service = makeService(userRepository);

    await (service as any).seedUsers();

    expect(userRepository.create).not.toHaveBeenCalled();
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('backfills empty phones for known seed accounts without overwriting existing phones', async () => {
    const users = [
      { id: 'u1', email: 'ceo@test.com', phone: null },
      { id: 'u2', email: 'admin@test.com', phone: '' },
      { id: 'u3', email: 'operator2@test.com', phone: '+998901234567' },
      { id: 'u4', email: 'other@example.com', phone: null },
    ];
    const userRepository = {
      find: jest.fn(async () => users),
      create: jest.fn(),
      save: jest.fn(async (u: any) => u),
    };
    const service = makeService(userRepository);

    await (service as any).seedUsers();

    expect(userRepository.create).not.toHaveBeenCalled();
    expect(userRepository.save).toHaveBeenCalledTimes(2);
    expect(users[0].phone).toBe('+998900000001');
    expect(users[1].phone).toBe('+998900000003');
    // Existing phone stays untouched
    expect(users[2].phone).toBe('+998901234567');
    expect(users[3].phone).toBeNull();
  });

  it('does not backfill phones in production', async () => {
    const users = [{ id: 'u1', email: 'ceo@test.com', phone: null }];
    const userRepository = {
      find: jest.fn(async () => users),
      create: jest.fn(),
      save: jest.fn(),
    };
    const service = makeService(userRepository, 'production');

    await (service as any).seedUsers();

    expect(userRepository.save).not.toHaveBeenCalled();
    expect(users[0].phone).toBeNull();
  });
});
