import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import * as bcrypt from 'bcrypt';
import { NotFoundException } from '@nestjs/common';
import { AdminService } from './admin.service';
import { CreateUserPanelDto } from './dto';
import { generateUserPanelPassword } from './user-panel-password.util';

function adminServiceWithMocks(overrides: {
  lead?: any;
  panelRepo?: any;
  dataSource?: any;
} = {}) {
  const saved: Array<{ entity: any; data: any }> = [];
  const manager = {
    save: jest.fn(async (entity: any, data: any) => {
      saved.push({ entity, data });
      return { ...data, id: data?.id || 'panel-1' };
    }),
  };
  const queryRunner = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    manager,
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
  };
  const leadRepository = {
    findOne: jest.fn().mockResolvedValue(
      overrides.lead ?? {
        id: 'lead-1',
        firstName: 'Ali',
        lastName: 'Valiyev',
        phone: '+998901234567',
        email: 'ali@test.com',
        status: 'in_progress',
      },
    ),
  };
  const userPanelRepository = overrides.panelRepo ?? {
    findOne: jest.fn().mockResolvedValue(null),
    save: jest.fn(async (panel: any) => panel),
  };
  const dataSource = overrides.dataSource ?? {
    createQueryRunner: jest.fn(() => queryRunner),
  };

  const service = Object.create(AdminService.prototype) as AdminService;
  Object.assign(service, {
    leadRepository,
    userPanelRepository,
    dataSource,
    notificationRepository: {},
  });
  return { service, saved, manager, queryRunner, userPanelRepository, leadRepository, dataSource };
}

describe('generateUserPanelPassword', () => {
  it('creates a strong password unrelated to the phone number', () => {
    const phone = '998901234567';
    const passwords = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const pwd = generateUserPanelPassword();
      expect(pwd).toHaveLength(12);
      expect(pwd).not.toBe(phone);
      expect(pwd).not.toMatch(/^\d+$/);
      expect(pwd).toMatch(/[A-Z]/);
      expect(pwd).toMatch(/[a-z]/);
      expect(pwd).toMatch(/[0-9]/);
      passwords.add(pwd);
    }
    expect(passwords.size).toBe(50);
  });
});

describe('AdminService.createUserPanel password', () => {
  afterEach(() => jest.restoreAllMocks());

  it('generates a random one-time password instead of the phone digits', async () => {
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-value' as never);
    const { service, saved } = adminServiceWithMocks();

    const result: any = await service.createUserPanel(
      { leadId: 'lead-1' } as CreateUserPanelDto,
      'admin-1',
    );

    expect(result.userPanel.login).toBe('ali');
    expect(result.userPanel.password).not.toBe('998901234567');
    expect(result.userPanel.password).toHaveLength(12);
    expect(result.userPanel.password).not.toMatch(/^\d+$/);

    const panelSaved = saved.find((entry) => entry.data?.login === 'ali');
    expect(panelSaved?.data.passwordHash).toBe('hashed-value');
    // The panel must belong to the creating admin right away, otherwise it is
    // missing in GET /admin/user-panels and reset-password returns 404.
    expect(panelSaved?.data.assignedAdminId).toBe('admin-1');
    // The password must not leak into the notification message
    const notificationSaved = saved.find((entry) => entry.data?.title === 'User Panel yaratildi');
    expect(JSON.stringify(notificationSaved?.data)).not.toContain(result.userPanel.password);
  });

  it('uses an explicitly provided password', async () => {
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('hashed-explicit' as never);
    const { service } = adminServiceWithMocks();

    const result: any = await service.createUserPanel(
      { leadId: 'lead-1', password: 'AdminSet!2026' } as CreateUserPanelDto,
      'admin-1',
    );

    expect(result.userPanel.password).toBe('AdminSet!2026');
    expect(bcrypt.hash).toHaveBeenCalledWith('AdminSet!2026', 12);
  });
});

describe('CreateUserPanelDto password validation', () => {
  it('rejects explicit passwords shorter than 8 characters', async () => {
    const dto = plainToInstance(CreateUserPanelDto, {
      leadId: '11111111-1111-4111-8111-111111111111',
      password: '1234',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'password')).toBe(true);
  });

  it('accepts an omitted password (server generates one)', async () => {
    const dto = plainToInstance(CreateUserPanelDto, {
      leadId: '11111111-1111-4111-8111-111111111111',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'password')).toBe(false);
  });
});

describe('AdminService.resetUserPanelPassword', () => {
  afterEach(() => jest.restoreAllMocks());

  it('replaces the hash with a fresh random password owned by the admin', async () => {
    jest.spyOn(bcrypt, 'hash').mockResolvedValue('new-hash' as never);
    const panel = {
      id: 'panel-1',
      login: 'ali',
      passwordHash: 'old-hash',
      assignedAdminId: 'admin-1',
    };
    const { service, userPanelRepository } = adminServiceWithMocks({
      panelRepo: {
        findOne: jest.fn().mockResolvedValue(panel),
        save: jest.fn(async (p: any) => p),
      },
    });

    const result: any = await service.resetUserPanelPassword('admin-1', 'panel-1');

    expect(result.success).toBe(true);
    expect(result.userPanel.login).toBe('ali');
    expect(result.userPanel.password).toHaveLength(12);
    expect(result.userPanel.password).not.toMatch(/^\d+$/);
    expect(panel.passwordHash).toBe('new-hash');
    expect(userPanelRepository.save).toHaveBeenCalledWith(panel);
  });

  it("throws 404 for another admin's panel", async () => {
    const { service } = adminServiceWithMocks({
      panelRepo: { findOne: jest.fn().mockResolvedValue(null), save: jest.fn() },
    });
    await expect(
      service.resetUserPanelPassword('admin-2', 'panel-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
