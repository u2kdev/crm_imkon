import { ForbiddenException } from '@nestjs/common';
import { createHash } from 'crypto';
import { Role } from '../../common/constants/roles.constant';
import {
  LINK_CODE_TTL_MS,
  TelegramEmployeeLinkService,
} from './telegram-employee-link.service';

function createRepo() {
  return {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(async (value: any) => value),
    create: jest.fn((value: any) => value),
    update: jest.fn(async () => ({ affected: 1 })),
    delete: jest.fn(async () => ({ affected: 1 })),
    createQueryBuilder: jest.fn(),
  };
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function makeService(options: {
  botUsername?: string;
  user?: any;
  botUser?: any;
  linkCode?: any;
  botUserLookup?: any;
  otherOwner?: any;
} = {}) {
  const config = {
    get: (key: string, fallback?: unknown) => {
      if (key === 'TG_BOT_USERNAME') return options.botUsername ?? '';
      return fallback;
    },
  };
  const userRepo = createRepo();
  const botUserRepo = createRepo();
  const linkCodeRepo = createRepo();

  userRepo.findOne.mockImplementation(async (query: any) => {
    const where = query?.where || {};
    if (where.id && where.telegramId !== undefined) {
      return options.otherOwner ?? null;
    }
    if (where.id) return options.user ?? null;
    if (where.telegramId !== undefined) return options.user ?? null;
    return null;
  });
  botUserRepo.findOne.mockResolvedValue(
    options.botUserLookup === undefined ? null : options.botUserLookup,
  );
  linkCodeRepo.findOne.mockResolvedValue(options.linkCode ?? null);

  const service = new TelegramEmployeeLinkService(
    config as any,
    userRepo as any,
    botUserRepo as any,
    linkCodeRepo as any,
  );

  return { service, userRepo, botUserRepo, linkCodeRepo };
}

function employee(overrides: Record<string, unknown> = {}) {
  return {
    id: 'user-1',
    email: 'ceo@test.local',
    firstName: 'Ali',
    lastName: 'Valiyev',
    role: Role.CEO,
    isActive: true,
    deletedAt: null,
    telegramId: null,
    ...overrides,
  };
}

describe('TelegramEmployeeLinkService', () => {
  describe('normalizeCode', () => {
    it('uppercases and strips non-alphanumeric characters', () => {
      const { service } = makeService();
      expect(service.normalizeCode('ab12-cd34')).toBe('AB12CD34');
      expect(service.normalizeCode('  ab cd ')).toBe('ABCD');
    });
  });

  describe('findActiveEmployeeByTelegramId', () => {
    it.each([0, -1, 1.5, Number.NaN])(
      'returns null for invalid id %p',
      async (value) => {
        const { service, userRepo } = makeService();
        await expect(
          service.findActiveEmployeeByTelegramId(value),
        ).resolves.toBeNull();
        expect(userRepo.findOne).not.toHaveBeenCalled();
      },
    );

    it('queries only active non-deleted employees', async () => {
      const found = employee({ telegramId: '42' });
      const { service, userRepo } = makeService({ user: found });
      await expect(
        service.findActiveEmployeeByTelegramId(42),
      ).resolves.toBe(found);

      const where = userRepo.findOne.mock.calls[0][0].where;
      expect(where.telegramId).toBe('42');
      expect(where.isActive).toBe(true);
      expect(where.role).toBeDefined();
    });
  });

  describe('createLinkCode', () => {
    it('rejects client role accounts', async () => {
      const { service, linkCodeRepo } = makeService({
        user: employee({ role: Role.USER }),
      });
      await expect(service.createLinkCode('user-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(linkCodeRepo.save).not.toHaveBeenCalled();
    });

    it('rejects inactive employees', async () => {
      const { service, linkCodeRepo } = makeService({
        user: employee({ isActive: false }),
      });
      await expect(service.createLinkCode('user-1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(linkCodeRepo.save).not.toHaveBeenCalled();
    });

    it('stores only the hash of a single-use code and returns a deep link', async () => {
      const { service, linkCodeRepo } = makeService({
        user: employee(),
        botUsername: 'imkon_crm_bot',
      });

      const result = await service.createLinkCode('user-1');

      expect(result.code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
      expect(result.ttlSeconds).toBe(LINK_CODE_TTL_MS / 1000);
      expect(result.botUsername).toBe('imkon_crm_bot');
      expect(result.deepLink).toBe(
        `https://t.me/imkon_crm_bot?start=link_${result.code}`,
      );

      expect(linkCodeRepo.delete).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-1' }),
      );
      const saved = linkCodeRepo.save.mock.calls[0][0];
      expect(saved.userId).toBe('user-1');
      expect(saved.codeHash).toBe(sha256(result.code));
      expect(saved.codeHash).not.toContain(result.code);
      expect(saved.expiresAt.getTime()).toBeGreaterThan(
        Date.now() + LINK_CODE_TTL_MS - 5000,
      );
    });

    it('omits the deep link when bot username is not configured', async () => {
      const { service } = makeService({ user: employee(), botUsername: '' });
      const result = await service.createLinkCode('user-1');
      expect(result.deepLink).toBeNull();
      expect(result.botUsername).toBeNull();
    });
  });

  describe('linkCodeToTelegram', () => {
    const tgUser = {
      id: 777,
      firstName: 'Ali',
      lastName: 'Valiyev',
      username: 'ali',
    };

    it('rejects malformed codes without querying the database', async () => {
      const { service, linkCodeRepo } = makeService();
      await expect(
        service.linkCodeToTelegram('short', tgUser),
      ).resolves.toEqual({ ok: false, reason: 'invalid' });
      await expect(
        service.linkCodeToTelegram('ABCDEFGH', { id: 0 }),
      ).resolves.toEqual({ ok: false, reason: 'invalid' });
      expect(linkCodeRepo.findOne).not.toHaveBeenCalled();
    });

    it('returns invalid when no code record exists', async () => {
      const { service, linkCodeRepo } = makeService({ linkCode: null });
      await expect(
        service.linkCodeToTelegram('ABCD2345', tgUser),
      ).resolves.toEqual({ ok: false, reason: 'invalid' });
      expect(linkCodeRepo.findOne).toHaveBeenCalledWith({
        where: { codeHash: sha256('ABCD2345') },
      });
    });

    it('returns used / expired / inactive states', async () => {
      const future = new Date(Date.now() + 60_000);
      const past = new Date(Date.now() - 60_000);
      const baseCode = {
        id: 'code-1',
        userId: 'user-1',
        codeHash: sha256('ABCD2345'),
        expiresAt: future,
        usedAt: null,
      };

      const used = makeService({
        linkCode: { ...baseCode, usedAt: new Date() },
      });
      await expect(
        used.service.linkCodeToTelegram('ABCD2345', tgUser),
      ).resolves.toEqual({ ok: false, reason: 'used' });

      const expired = makeService({
        linkCode: { ...baseCode, expiresAt: past },
      });
      await expect(
        expired.service.linkCodeToTelegram('ABCD2345', tgUser),
      ).resolves.toEqual({ ok: false, reason: 'expired' });

      const inactive = makeService({
        linkCode: baseCode,
        user: employee({ isActive: false }),
      });
      await expect(
        inactive.service.linkCodeToTelegram('ABCD2345', tgUser),
      ).resolves.toEqual({ ok: false, reason: 'inactive' });
    });

    it('returns taken when the Telegram account belongs to another employee', async () => {
      const code = {
        id: 'code-1',
        userId: 'user-1',
        codeHash: sha256('ABCD2345'),
        expiresAt: new Date(Date.now() + 60_000),
        usedAt: null,
      };
      const { service, userRepo, linkCodeRepo } = makeService({
        linkCode: code,
        user: employee(),
        otherOwner: employee({ id: 'other-user', telegramId: '777' }),
      });

      await expect(
        service.linkCodeToTelegram('ABCD-2345', tgUser),
      ).resolves.toEqual({ ok: false, reason: 'taken' });
      expect(linkCodeRepo.update).not.toHaveBeenCalled();
    });

    it('atomically consumes the code and links the employee', async () => {
      const code = {
        id: 'code-1',
        userId: 'user-1',
        codeHash: sha256('ABCD2345'),
        expiresAt: new Date(Date.now() + 60_000),
        usedAt: null,
      };
      const { service, userRepo, botUserRepo, linkCodeRepo } = makeService({
        linkCode: code,
        user: employee(),
      });

      const result = await service.linkCodeToTelegram('abcd-2345', tgUser);

      expect(result.ok).toBe(true);
      expect(linkCodeRepo.update).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'code-1' }),
        expect.objectContaining({ usedAt: expect.any(Date) }),
      );
      expect(userRepo.update).toHaveBeenCalledWith('user-1', {
        telegramId: '777',
      });
      expect(botUserRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          telegramId: 777,
          firstName: 'Ali',
          username: 'ali',
          isAdmin: false,
        }),
      );
    });

    it('does not link when the consuming update loses the race', async () => {
      const code = {
        id: 'code-1',
        userId: 'user-1',
        codeHash: sha256('ABCD2345'),
        expiresAt: new Date(Date.now() + 60_000),
        usedAt: null,
      };
      const { service, userRepo, linkCodeRepo } = makeService({
        linkCode: code,
        user: employee(),
      });
      linkCodeRepo.update.mockResolvedValue({ affected: 0 });

      await expect(
        service.linkCodeToTelegram('ABCD2345', tgUser),
      ).resolves.toEqual({ ok: false, reason: 'used' });
      expect(userRepo.update).not.toHaveBeenCalled();
    });
  });
});
