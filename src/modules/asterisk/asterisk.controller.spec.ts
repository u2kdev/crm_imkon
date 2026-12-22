import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { AsteriskController } from './asterisk.controller';
import { CONTACT_NOT_REGISTERED } from './asterisk.service';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/constants/roles.constant';

const TARGET =
  'PJSIP/operator1/sip:h1d4spkn@127.0.0.1:41102;transport=WS';

function setup() {
  const asteriskService = {
    isEnabled: jest.fn().mockReturnValue(true),
    resolveContactChannel: jest.fn(),
    originateCall: jest.fn().mockResolvedValue({ success: true, data: 'ok' }),
    getConfiguredExtensions: jest.fn(),
    getWebRTCConfig: jest.fn((ext: string) => ({ extension: ext })),
    addLog: jest.fn(),
  };
  const callRecordService = {
    createCallRecord: jest.fn().mockResolvedValue({ id: 'rec-1' }),
    updateCallStatus: jest.fn(),
  };
  const userRepo = { find: jest.fn(), update: jest.fn() };
  const manager = {
    getRepository: () => userRepo,
    transaction: jest.fn(async (cb: (em: any) => unknown) =>
      cb({ getRepository: () => userRepo }),
    ),
  };
  const leadRepo = { manager, createQueryBuilder: jest.fn() };
  const controller = new AsteriskController(
    asteriskService as any,
    callRecordService as any,
    {} as any,
    {} as any,
    leadRepo as any,
  );
  return {
    controller,
    asteriskService,
    callRecordService,
    userRepo,
    manager,
    leadRepo,
  };
}

const user = { id: 'u1', fullName: 'Test Operator', sipExtension: 'operator1' } as any;
const call = (body: Record<string, unknown>) => ({
  from: 'operator1',
  to: '998901234567',
  ...body,
});

describe('AsteriskController.originateCall', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });
  afterEach(() => ctx.controller.onModuleDestroy());

  it('rejects a "from" that could inject AMI headers', async () => {
    await expect(
      ctx.controller.originateCall(
        call({ from: 'operator1\r\nAction: Command' }) as any,
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ctx.asteriskService.originateCall).not.toHaveBeenCalled();
  });

  it('rejects a malformed contact token', async () => {
    await expect(
      ctx.controller.originateCall(call({ contact: 'ab;c' }) as any, user),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('originates to the exact contact of the calling tab', async () => {
    ctx.asteriskService.resolveContactChannel.mockResolvedValue(TARGET);

    const res = await ctx.controller.originateCall(
      call({ contact: 'h1d4spkn' }) as any,
      user,
    );

    expect(ctx.asteriskService.resolveContactChannel).toHaveBeenCalledWith(
      'operator1',
      'h1d4spkn',
    );
    expect(ctx.asteriskService.originateCall).toHaveBeenCalledWith(
      'operator1',
      '998901234567',
      undefined,
      undefined,
      TARGET,
    );
    expect(res).toMatchObject({ success: true, callRecordId: 'rec-1' });
  });

  it('fails fast without a call record when the tab is not registered, and does not throttle the retry', async () => {
    ctx.asteriskService.resolveContactChannel.mockResolvedValue(null);

    const res = await ctx.controller.originateCall(
      call({ contact: 'h1d4spkn' }) as any,
      user,
    );

    expect(res).toMatchObject({ success: false, code: CONTACT_NOT_REGISTERED });
    expect(ctx.callRecordService.createCallRecord).not.toHaveBeenCalled();
    expect(ctx.asteriskService.originateCall).not.toHaveBeenCalled();

    // The tab re-registers and retries right away — must not hit the 5s limit
    ctx.asteriskService.resolveContactChannel.mockResolvedValue(TARGET);
    await expect(
      ctx.controller.originateCall(call({ contact: 'h1d4spkn' }) as any, user),
    ).resolves.toMatchObject({ success: true });
  });

  it('falls back to dialing the endpoint when the contact lookup fails', async () => {
    ctx.asteriskService.resolveContactChannel.mockRejectedValue(
      new Error('AMI not connected'),
    );

    await ctx.controller.originateCall(call({ contact: 'h1d4spkn' }) as any, user);

    expect(ctx.asteriskService.originateCall).toHaveBeenCalledWith(
      'operator1',
      '998901234567',
      undefined,
      undefined,
      undefined,
    );
  });

  it.each([
    ['admin VoIP page', { from: 'operator1', trunk: 'uztelecom' }],
    ['operator calls page', { from: 'operator1' }],
  ])('keeps the old behaviour for callers without a contact (%s)', async (_, body) => {
    await ctx.controller.originateCall(call(body) as any, user);

    expect(ctx.asteriskService.resolveContactChannel).not.toHaveBeenCalled();
    expect(ctx.asteriskService.originateCall).toHaveBeenCalledTimes(1);
    expect(ctx.asteriskService.originateCall.mock.calls[0][4]).toBeUndefined();
  });

  it('rejects an injected trunk before creating a call record', async () => {
    await expect(
      ctx.controller.originateCall(
        call({ trunk: 'trunk\r\nAction: System' }) as any,
        user,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ctx.callRecordService.createCallRecord).not.toHaveBeenCalled();
    expect(ctx.asteriskService.originateCall).not.toHaveBeenCalled();
  });

  it('does not touch AMI in WebRTC mode', async () => {
    const res = await ctx.controller.originateCall(
      call({ webrtc: true, contact: 'h1d4spkn' }) as any,
      user,
    );

    expect(ctx.asteriskService.resolveContactChannel).not.toHaveBeenCalled();
    expect(ctx.asteriskService.originateCall).not.toHaveBeenCalled();
    expect(res).toMatchObject({ success: true, callRecordId: 'rec-1' });
  });
});

describe('AsteriskController.getWebRTCConfig auto-assign', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
    ctx.asteriskService.getConfiguredExtensions.mockReturnValue([
      'operator1',
      'operator2',
    ]);
  });
  afterEach(() => ctx.controller.onModuleDestroy());

  it('gives a line held only by an ex-employee and clears their claim', async () => {
    ctx.userRepo.find.mockResolvedValue([
      { id: 'a', sipExtension: '1', isActive: true, deletedAt: null },
      { id: 'old', sipExtension: '2', isActive: false, deletedAt: null },
    ]);

    const res = await ctx.controller.getWebRTCConfig({ id: 'new' } as any);

    expect(ctx.userRepo.update).toHaveBeenCalledWith(['old'], {
      sipExtension: null,
    });
    expect(ctx.userRepo.update).toHaveBeenCalledWith('new', {
      sipExtension: '2',
    });
    expect(res).toEqual({ extension: 'operator2' });
  });

  it('never falls back to operator1 when every line is taken', async () => {
    ctx.userRepo.find.mockResolvedValue([
      { id: 'a', sipExtension: '1', isActive: true, deletedAt: null },
      { id: 'b', sipExtension: 'operator2', isActive: true, deletedAt: null },
    ]);
    ctx.asteriskService.getWebRTCConfig.mockImplementation((ext: string) => {
      if (!ext) throw new Error('no line');
      return { extension: ext };
    });

    await expect(
      ctx.controller.getWebRTCConfig({ id: 'new' } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ctx.asteriskService.getWebRTCConfig).toHaveBeenCalledWith('');
    expect(ctx.userRepo.update).not.toHaveBeenCalled();
  });

  it('uses the stored extension without auto-assigning', async () => {
    const res = await ctx.controller.getWebRTCConfig({
      id: 'u',
      sipExtension: '8',
    } as any);

    expect(ctx.userRepo.find).not.toHaveBeenCalled();
    expect(res).toEqual({ extension: 'operator8' });
  });
});

describe('AsteriskController.getWebRTCConfig race retry', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
    ctx.asteriskService.getConfiguredExtensions.mockReturnValue([
      'operator1',
      'operator2',
    ]);
  });
  afterEach(() => ctx.controller.onModuleDestroy());

  it('retries with the next free line when a concurrent request took the line', async () => {
    const conflict: any = new Error(
      'duplicate key value violates unique constraint "uq_users_sip_extension_active"',
    );
    conflict.code = '23505';
    conflict.constraint = 'uq_users_sip_extension_active';
    ctx.userRepo.update.mockRejectedValueOnce(conflict);
    ctx.userRepo.find
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          id: 'winner',
          sipExtension: '1',
          isActive: true,
          deletedAt: null,
        },
      ]);

    const res = await ctx.controller.getWebRTCConfig({ id: 'new' } as any);

    expect(ctx.manager.transaction).toHaveBeenCalledTimes(2);
    expect(ctx.userRepo.update).toHaveBeenLastCalledWith('new', {
      sipExtension: '2',
    });
    expect(res).toEqual({ extension: 'operator2' });
  });

  it('gives up on repeated conflicts without falling back to operator1', async () => {
    const conflict: any = new Error('dup');
    conflict.code = '23505';
    conflict.constraint = 'uq_users_sip_extension_active';
    ctx.userRepo.update.mockRejectedValue(conflict);
    ctx.userRepo.find.mockResolvedValue([]);
    ctx.asteriskService.getWebRTCConfig.mockImplementation((ext: string) => {
      if (!ext) throw new Error('no line');
      return { extension: ext };
    });

    await expect(
      ctx.controller.getWebRTCConfig({ id: 'new' } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(ctx.manager.transaction).toHaveBeenCalledTimes(5);
    expect(ctx.asteriskService.getWebRTCConfig).toHaveBeenCalledWith('');
  });
});

describe('AsteriskController.lookupLead deterministic selection', () => {
  function setupLookup(rows: any[]) {
    const qb: any = {};
    for (const m of [
      'leftJoinAndSelect',
      'where',
      'andWhere',
      'orderBy',
      'addOrderBy',
      'take',
    ]) {
      qb[m] = jest.fn(() => qb);
    }
    qb.getMany = jest.fn().mockResolvedValue(rows);
    const asteriskService = { isEnabled: jest.fn(), addLog: jest.fn() };
    const callRecordService = {
      findLatestRingingByPhone: jest.fn().mockResolvedValue(null),
    };
    const leadRepo = { createQueryBuilder: jest.fn(() => qb) };
    const controller = new AsteriskController(
      asteriskService as any,
      callRecordService as any,
      {} as any,
      {} as any,
      leadRepo as any,
    );
    return { controller, qb };
  }

  it.each([
    ['operator', true],
    ['admin', false],
  ])(
    'picks the freshest lead deterministically for %s',
    async (role, restrict) => {
      const fresh = {
        id: 'lead-fresh',
        phone: '+998901234567',
        firstName: 'Fresh',
        lastName: 'Lead',
      };
      const stale = {
        id: 'lead-old',
        phone: '+998901234567',
        firstName: 'Old',
        lastName: 'Lead',
      };
      const { controller, qb } = setupLookup([fresh, stale]);

      const res = await controller.lookupLead('+998901234567', {
        id: 'op-1',
        role,
      } as any);
      controller.onModuleDestroy();

      expect(qb.orderBy).toHaveBeenCalledWith('l.updatedAt', 'DESC');
      expect(qb.addOrderBy).toHaveBeenCalledWith('l.id', 'DESC');
      expect(qb.take).toHaveBeenCalledWith(2);
      if (restrict) {
        expect(qb.andWhere).toHaveBeenCalledWith(
          'l.operatorId = :operatorId',
          { operatorId: 'op-1' },
        );
      } else {
        expect(qb.andWhere).not.toHaveBeenCalledWith(
          'l.operatorId = :operatorId',
          expect.anything(),
        );
      }
      expect(res).toMatchObject({ found: true, id: 'lead-fresh' });
    },
  );
});

describe('AsteriskController.routeLookup deterministic selection', () => {
  it('routes by the most recent assigned lead and breaks ties by id', async () => {
    const qb: any = {};
    for (const m of [
      'leftJoinAndSelect',
      'where',
      'andWhere',
      'orderBy',
      'addOrderBy',
      'take',
    ]) {
      qb[m] = jest.fn(() => qb);
    }
    qb.getMany = jest.fn().mockResolvedValue([
      {
        id: 'lead-fresh',
        operator: { sipExtension: '2', isActive: true },
      },
      {
        id: 'lead-old',
        operator: { sipExtension: '1', isActive: true },
      },
    ]);
    const configService = {
      get: jest.fn((key: string, def?: any) =>
        key === 'ASTERISK_ROUTE_SECRET' ? 'route-secret' : def,
      ),
    };
    const leadRepo = { createQueryBuilder: jest.fn(() => qb) };
    const controller = new AsteriskController(
      {} as any,
      { findLastAnsweredOperatorByPhone: jest.fn() } as any,
      {} as any,
      configService as any,
      leadRepo as any,
    );
    const res = { status: jest.fn().mockReturnThis(), send: jest.fn() };
    const req: any = {
      socket: { remoteAddress: '::ffff:127.0.0.1' },
      headers: { 'x-asterisk-secret': 'route-secret' },
    };

    await controller.routeLookup('+998901234567', req, res as any);
    controller.onModuleDestroy();

    expect(qb.orderBy).toHaveBeenCalledWith('l.updatedAt', 'DESC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('l.id', 'DESC');
    expect(qb.take).toHaveBeenCalledWith(2);
    expect(res.send).toHaveBeenCalledWith('operator2');
  });
});

describe('AsteriskController diagnostics RBAC', () => {
  it('limits connection status (host/port) to ADMIN', () => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        AsteriskController.prototype.getStatus,
      ),
    ).toEqual([Role.ADMIN]);
  });

  it('limits trunk diagnostics to ADMIN', () => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        AsteriskController.prototype.getTrunkDiagnostics,
      ),
    ).toEqual([Role.ADMIN]);
  });
});
