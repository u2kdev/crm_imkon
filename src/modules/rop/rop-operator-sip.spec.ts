import { BadRequestException } from '@nestjs/common';
import { RopService } from './rop.service';

const baseDto = {
  email: 'new.op@test.com',
  password: 'SecretPass1!',
  firstName: 'New',
  lastName: 'Operator',
  phone: '+998900000000',
};

function activeUser(sipExtension: string, id = 'holder-' + sipExtension) {
  return {
    id,
    firstName: 'Holder',
    lastName: sipExtension,
    role: 'operator',
    sipExtension,
    isActive: true,
    deletedAt: null,
  };
}

function makeService(overrides: {
  findOne?: any;
  find?: any;
  save?: any;
} = {}) {
  const service = Object.create(RopService.prototype) as RopService;
  const userRepository = {
    findOne: jest.fn(overrides.findOne ?? (async () => null)),
    find: jest.fn(overrides.find ?? (async () => [])),
    save: jest.fn(overrides.save ?? (async (u: any) => u)),
    softDelete: jest.fn(),
  };
  Object.assign(service, { userRepository });
  return { service, userRepository };
}

const sipConflict = () => {
  const err: any = new Error(
    'duplicate key value violates unique constraint "uq_users_sip_extension_active"',
  );
  err.code = '23505';
  err.constraint = 'uq_users_sip_extension_active';
  return err;
};

beforeAll(() => {
  // Make sure no real SIP env leaks into these tests.
  for (let i = 1; i <= 50; i++) delete process.env[`SIP_OPERATOR${i}_PASS`];
});

describe('RopService.createOperator - SIP line', () => {
  it('auto-assigns the lowest free line when no line is requested', async () => {
    const { service, userRepository } = makeService({
      find: async () => [activeUser('1'), activeUser('4')],
    });

    const created = await service.createOperator(baseDto, 'rop-1');

    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ sipExtension: '2', role: 'operator' }),
    );
    expect(created.sipExtension).toBe('2');
    expect(created.password).toBeUndefined();
  });

  it('uses an explicitly requested free line in normalized form', async () => {
    const { service, userRepository } = makeService();
    await service.createOperator(
      { ...baseDto, sipExtension: 'operator 7' } as any,
      'rop-1',
    );
    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ sipExtension: '7' }),
    );
  });

  it("rejects another active user's line and saves nothing", async () => {
    const { service, userRepository } = makeService({
      find: async () => [activeUser('5')],
    });
    await expect(
      service.createOperator(
        { ...baseDto, sipExtension: 'operator5' } as any,
        'rop-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('retries with the next free line after a concurrent 23505 conflict', async () => {
    let findCalls = 0;
    let saveCalls = 0;
    const { service } = makeService({
      find: async () => {
        findCalls += 1;
        // Initially all lines are free; after losing the race line 1 is taken.
        return findCalls === 1 ? [] : [activeUser('1', 'winner')];
      },
      save: async (u: any) => {
        saveCalls += 1;
        if (saveCalls === 1) throw sipConflict();
        return u;
      },
    });

    const created = await service.createOperator(baseDto, 'rop-1');
    expect(created.sipExtension).toBe('2');
    expect(saveCalls).toBe(2);
  });

  it('reports a conflict when an explicitly chosen line loses a concurrent race', async () => {
    const { service } = makeService({
      save: async () => {
        throw sipConflict();
      },
    });
    await expect(
      service.createOperator(
        { ...baseDto, sipExtension: '3' } as any,
        'rop-1',
      ),
    ).rejects.toThrow(/operator3/);
  });
});

describe('RopService.createOperator - restoring a soft-deleted operator', () => {
  const deleted = (sipExtension: string | null) => ({
    id: 'old-op',
    email: baseDto.email,
    firstName: 'Old',
    lastName: 'Name',
    phone: '+998900000001',
    role: 'operator',
    sipExtension,
    isActive: false,
    deletedAt: new Date('2026-01-01T00:00:00Z'),
  });

  it('keeps the previous line while it is still free', async () => {
    const existing = deleted('1');
    const { service, userRepository } = makeService({
      findOne: async () => existing,
      find: async () => [],
    });

    const restored = await service.createOperator(baseDto, 'rop-1');

    expect(restored.sipExtension).toBe('1');
    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'old-op',
        sipExtension: '1',
        isActive: true,
        deletedAt: null,
      }),
    );
  });

  it('takes a new free line when the old one is now held by someone else', async () => {
    const existing = deleted('1');
    const { service, userRepository } = makeService({
      findOne: async () => existing,
      find: async () => [activeUser('1', 'new-owner'), activeUser('2', 'other')],
    });

    const restored = await service.createOperator(baseDto, 'rop-1');

    expect(restored.sipExtension).toBe('3');
    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ sipExtension: '3' }),
    );
  });

  it('honours an explicitly requested line during restore and rejects a taken one', async () => {
    const taken = makeService({
      findOne: async () => deleted('1'),
      find: async () => [activeUser('9')],
    });
    await expect(
      taken.service.createOperator(
        { ...baseDto, sipExtension: '9' } as any,
        'rop-1',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(taken.userRepository.save).not.toHaveBeenCalled();

    const free = makeService({
      findOne: async () => deleted('1'),
      find: async () => [],
    });
    const restored = await free.service.createOperator(
      { ...baseDto, sipExtension: '4' } as any,
      'rop-1',
    );
    expect(restored.sipExtension).toBe('4');
  });
});

describe('RopService.updateOperator / getSipLines - SIP line', () => {
  const existingOp = (sipExtension: string | null, isActive = true) => ({
    id: 'op-1',
    role: 'operator',
    firstName: 'Op',
    lastName: 'One',
    email: 'op1@test.com',
    phone: '+998900000011',
    sipExtension,
    isActive,
  });

  it("refuses to move to another active user's line and saves nothing", async () => {
    const { service, userRepository } = makeService({
      findOne: async () => existingOp('2'),
      find: async () => [activeUser('6')],
    });
    await expect(
      service.updateOperator(
        'op-1',
        { sipExtension: 'operator6' } as any,
        'rop-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(userRepository.save).not.toHaveBeenCalled();
  });

  it('keeps the own line without a holder check when it is sent unchanged', async () => {
    const { service, userRepository } = makeService({
      findOne: async () => existingOp('2'),
    });
    const updated = await service.updateOperator(
      'op-1',
      { sipExtension: 'operator2', phone: '+998' } as any,
      'rop-1',
    );
    expect(userRepository.find).not.toHaveBeenCalled();
    expect(updated.sipExtension).toBe('2');
  });

  it('does not touch the line when sipExtension is omitted', async () => {
    const { service, userRepository } = makeService({
      findOne: async () => existingOp('2'),
    });
    await service.updateOperator('op-1', { firstName: 'X' } as any, 'rop-1');
    expect(userRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ sipExtension: '2' }),
    );
  });

  it('checks the line again when reactivating a deactivated operator', async () => {
    const { service } = makeService({
      findOne: async () => existingOp('6', false),
      find: async () => [activeUser('6')],
    });
    await expect(
      service.updateOperator('op-1', { isActive: true } as any, 'rop-1'),
    ).rejects.toThrow(/operator6/);
  });

  it('lists lines with their current holders', async () => {
    const { service } = makeService({
      find: async () => [activeUser('1', 'u1')],
    });
    const lines = await service.getSipLines();
    expect(lines.length).toBeGreaterThan(1);
    expect(lines[0]).toMatchObject({
      line: '1',
      extension: 'operator1',
      holder: { id: 'u1', fullName: 'Holder 1' },
    });
    expect(lines[1]).toMatchObject({
      line: '2',
      extension: 'operator2',
      holder: null,
    });
  });
});
