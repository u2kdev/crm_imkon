import { BadRequestException } from '@nestjs/common';
import { CeoService } from '../../ceo/ceo.service';
import { AdminService } from '../../admin/admin.service';

// Production-like state: ROP holds line 6, CEO holds line 9 (stored as "operator9")
const activeUsers = () => [
  { id: 'rop', firstName: 'Habibullayev', lastName: 'Davron', sipExtension: '6', isActive: true },
  { id: 'ceo', firstName: 'CEO', lastName: 'Admin', sipExtension: 'operator9', isActive: true },
];

function ceoWith(employee: Record<string, unknown>) {
  const service = Object.create(CeoService.prototype) as CeoService;
  const userRepository = {
    findOne: jest.fn().mockResolvedValue({ ...employee }),
    find: jest.fn().mockResolvedValue(activeUsers()),
    save: jest.fn(async (u) => u),
  };
  const activityLogRepository = { save: jest.fn() };
  Object.assign(service, { userRepository, activityLogRepository });
  return { service, userRepository, activityLogRepository };
}

const karina = { id: 'karina', firstName: 'Karina', sipExtension: '8', isActive: true };

describe('CeoService.updateEmployee — SIP line', () => {
  it("refuses another active user's line and saves nothing", async () => {
    const { service, userRepository } = ceoWith(karina);
    await expect(
      service.updateEmployee('karina', { sipExtension: '6' } as any, 'ceo'),
    ).rejects.toThrow('Habibullayev Davron');
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('matches a holder stored as "operatorN"', async () => {
    const { service } = ceoWith(karina);
    await expect(
      service.updateEmployee('karina', { sipExtension: '9' } as any, 'ceo'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('stores a free line in the normalized "N" form', async () => {
    const { service, userRepository } = ceoWith(karina);
    await service.updateEmployee('karina', { sipExtension: 'operator 2' } as any, 'ceo');
    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ sipExtension: '2' }),
    );
  });

  it('does not block unrelated edits of someone already sharing a line', async () => {
    const shared = { id: 'karina2', firstName: 'Karina', sipExtension: '6', isActive: true };
    const { service, userRepository } = ceoWith(shared);
    await service.updateEmployee(
      'karina2',
      { salary: 5000000, sipExtension: '6' } as any,
      'ceo',
    );
    expect(userRepository.find).not.toHaveBeenCalled();
    expect(userRepository.save).toHaveBeenCalled();
  });

  it('checks the line again when an ex-employee is reactivated', async () => {
    const formerRop = { id: 'old', firstName: 'Old', sipExtension: '6', isActive: false };
    const { service } = ceoWith(formerRop);
    await expect(
      service.updateEmployee('old', { isActive: true } as any, 'ceo'),
    ).rejects.toThrow('operator6');
  });

  it('never writes the plain-text password to the audit log', async () => {
    const { service, activityLogRepository } = ceoWith(karina);
    await service.updateEmployee('karina', { password: '123456' } as any, 'ceo');
    const details = activityLogRepository.save.mock.calls[0][0].details;
    expect(JSON.stringify(details)).not.toContain('123456');
    expect(details.password).toBe('[changed]');
  });
});

describe('CeoService.createEmployee — SIP line', () => {
  it("refuses another active user's line", async () => {
    const { service, userRepository } = ceoWith({});
    userRepository.findOne.mockResolvedValue(null); // email is free
    await expect(
      service.createEmployee(
        { email: 'new@x.uz', password: 'p', sipExtension: 'operator6' } as any,
        'ceo',
      ),
    ).rejects.toThrow('operator6');
    expect(userRepository.save).not.toHaveBeenCalled();
  });
});

describe('AdminService.updateRop — SIP line', () => {
  function adminWith(rop: Record<string, unknown>) {
    const service = Object.create(AdminService.prototype) as AdminService;
    const userRepository = {
      findOne: jest.fn().mockResolvedValue({ ...rop }),
      find: jest.fn().mockResolvedValue(activeUsers()),
      save: jest.fn(async (u) => u),
    };
    Object.assign(service, { userRepository });
    return { service, userRepository };
  }

  it("refuses another active user's line", async () => {
    const { service, userRepository } = adminWith({ id: 'rop2', sipExtension: null, isActive: true });
    await expect(
      service.updateRop('rop2', { sipExtension: '9' } as any),
    ).rejects.toThrow('CEO Admin');
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('keeps its own unchanged line without re-checking', async () => {
    const { service, userRepository } = adminWith({ id: 'rop', sipExtension: '6', isActive: true });
    await service.updateRop('rop', { sipExtension: 'operator6', phone: '+998' } as any);
    expect(userRepository.find).not.toHaveBeenCalled();
    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ sipExtension: '6' }),
    );
  });
});
