import { BadRequestException } from '@nestjs/common';
import { RopService } from './rop.service';

function candidateQueryBuilder(rows: any[]) {
  return {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    setParameters: jest.fn().mockReturnThis(),
    groupBy: jest.fn().mockReturnThis(),
    getRawMany: jest.fn().mockResolvedValue(rows),
  };
}

function updateQueryBuilder(affected: number) {
  const set = jest.fn().mockReturnThis();
  return {
    update: jest.fn().mockReturnThis(),
    set,
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    execute: jest.fn().mockResolvedValue({ affected }),
  };
}

const lead = {
  id: 'lead-1',
  status: 'new',
  operatorId: null,
  firstName: 'Ali',
  lastName: 'Valiyev',
  phone: '+998901234567',
};

const rop = {
  id: 'rop-1',
  role: 'rop',
  isActive: true,
  kpiSettings: { autoDistribution: true, highKpiMoreLeads: true },
};

describe('RopService auto-distribution', () => {
  it('assigns a NEW lead to the least loaded operator', async () => {
    const ops = [
      { id: 'op-1', supervisorId: 'rop-1' },
      { id: 'op-2', supervisorId: 'rop-1' },
    ];
    const statRows = [
      { operatorId: 'op-1', total: '10', success: '8', active: '2', lastAssignedAt: new Date() },
      { operatorId: 'op-2', total: '4', success: '1', active: '0', lastAssignedAt: null },
    ];
    const candidatesQb = candidateQueryBuilder(statRows);
    const updateQb = updateQueryBuilder(1);
    const leadRepository = {
      findOne: jest.fn().mockResolvedValue({ ...lead }),
      createQueryBuilder: jest.fn((alias?: string) =>
        alias === 'lead' ? candidatesQb : updateQb,
      ),
    };
    const userRepository = {
      find: jest
        .fn()
        .mockResolvedValueOnce([rop])
        .mockResolvedValueOnce(ops),
    };
    const historyRepository = { save: jest.fn().mockResolvedValue({}) };
    const notificationRepository = { save: jest.fn().mockResolvedValue({}) };

    const service = Object.create(RopService.prototype) as RopService;
    Object.assign(service, {
      leadRepository,
      userRepository,
      historyRepository,
      notificationRepository,
    });

    const result = await service.autoDistributeLead('lead-1');

    expect(result).toEqual({ assigned: true, operatorId: 'op-2' });
    expect(updateQb.set).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'assigned_to_operator',
        operatorId: 'op-2',
        currentRole: 'operator',
      }),
    );
    expect(historyRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        leadId: 'lead-1',
        toStatus: 'assigned_to_operator',
        changedById: 'rop-1',
        metadata: { auto: true, operatorId: 'op-2' },
      }),
    );
    expect(notificationRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'op-2', category: 'lead', entityId: 'lead-1' }),
    );
  });

  it('falls back to unowned operators when the ROP has no owned operators', async () => {
    const candidatesQb = candidateQueryBuilder([
      { operatorId: 'op-legacy', total: '0', success: '0', active: '0', lastAssignedAt: null },
    ]);
    const updateQb = updateQueryBuilder(1);
    const leadRepository = {
      findOne: jest.fn().mockResolvedValue({ ...lead }),
      createQueryBuilder: jest.fn((alias?: string) =>
        alias === 'lead' ? candidatesQb : updateQb,
      ),
    };
    const userRepository = {
      find: jest
        .fn()
        .mockResolvedValueOnce([rop])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 'op-legacy', supervisorId: null }]),
    };
    const service = Object.create(RopService.prototype) as RopService;
    Object.assign(service, {
      leadRepository,
      userRepository,
      historyRepository: { save: jest.fn().mockResolvedValue({}) },
      notificationRepository: { save: jest.fn().mockResolvedValue({}) },
    });

    const result = await service.autoDistributeLead('lead-1');

    expect(result).toEqual({ assigned: true, operatorId: 'op-legacy' });
    expect(userRepository.find).toHaveBeenCalledTimes(3);
  });

  it('does nothing when autoDistribution is disabled', async () => {
    const leadRepository = {
      findOne: jest.fn().mockResolvedValue({ ...lead }),
      createQueryBuilder: jest.fn(),
    };
    const userRepository = {
      find: jest.fn().mockResolvedValue([
        { ...rop, kpiSettings: { autoDistribution: false } },
      ]),
    };
    const service = Object.create(RopService.prototype) as RopService;
    Object.assign(service, { leadRepository, userRepository });

    const result = await service.autoDistributeLead('lead-1');

    expect(result).toEqual({ assigned: false, reason: 'disabled' });
    expect(leadRepository.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('skips a lead that was already taken (race guard)', async () => {
    const candidatesQb = candidateQueryBuilder([
      { operatorId: 'op-1', total: '0', success: '0', active: '0', lastAssignedAt: null },
    ]);
    const updateQb = updateQueryBuilder(0);
    const leadRepository = {
      findOne: jest.fn().mockResolvedValue({ ...lead }),
      createQueryBuilder: jest.fn((alias?: string) =>
        alias === 'lead' ? candidatesQb : updateQb,
      ),
    };
    const userRepository = {
      find: jest
        .fn()
        .mockResolvedValueOnce([rop])
        .mockResolvedValueOnce([{ id: 'op-1', supervisorId: 'rop-1' }]),
    };
    const historyRepository = { save: jest.fn() };
    const service = Object.create(RopService.prototype) as RopService;
    Object.assign(service, {
      leadRepository,
      userRepository,
      historyRepository,
      notificationRepository: { save: jest.fn() },
    });

    const result = await service.autoDistributeLead('lead-1');

    expect(result).toEqual({ assigned: false, reason: 'already_assigned' });
    expect(historyRepository.save).not.toHaveBeenCalled();
  });

  it('ROP auto-distribute endpoint processes pending NEW leads for own operators', async () => {
    const pending = { ...lead, id: 'lead-pending' };
    const candidatesQb = candidateQueryBuilder([
      { operatorId: 'op-1', total: '0', success: '0', active: '0', lastAssignedAt: null },
      { operatorId: 'op-2', total: '0', success: '0', active: '0', lastAssignedAt: null },
    ]);
    const updateQb = updateQueryBuilder(1);
    const leadRepository = {
      find: jest.fn().mockResolvedValue([pending]),
      createQueryBuilder: jest.fn((alias?: string) =>
        alias === 'lead' ? candidatesQb : updateQb,
      ),
    };
    const userRepository = {
      findOne: jest.fn().mockResolvedValue(rop),
      find: jest.fn().mockResolvedValue([
        { id: 'op-1', supervisorId: 'rop-1' },
        { id: 'op-2', supervisorId: 'rop-1' },
      ]),
    };
    const service = Object.create(RopService.prototype) as RopService;
    Object.assign(service, {
      leadRepository,
      userRepository,
      historyRepository: { save: jest.fn().mockResolvedValue({}) },
      notificationRepository: { save: jest.fn().mockResolvedValue({}) },
    });

    const result = await service.autoDistributePendingLeads('rop-1');

    expect(result).toEqual({ success: true, total: 1, assigned: 1, skipped: 0 });
    expect(leadRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        order: { createdAt: 'ASC' },
        take: 100,
      }),
    );
  });

  it('ROP auto-distribute endpoint rejects when the toggle is off', async () => {
    const userRepository = {
      findOne: jest.fn().mockResolvedValue({
        ...rop,
        kpiSettings: { autoDistribution: false },
      }),
      find: jest.fn(),
    };
    const leadRepository = { find: jest.fn() };
    const service = Object.create(RopService.prototype) as RopService;
    Object.assign(service, { userRepository, leadRepository });

    await expect(service.autoDistributePendingLeads('rop-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(leadRepository.find).not.toHaveBeenCalled();
  });
});
