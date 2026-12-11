import { BadRequestException } from '@nestjs/common';
import { AsteriskController } from './asterisk.controller';
import { CONTACT_NOT_REGISTERED } from './asterisk.service';

const TARGET =
  'PJSIP/operator1/sip:h1d4spkn@127.0.0.1:41102;transport=WS';

function setup() {
  const asteriskService = {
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
  const leadRepo = { manager: { getRepository: () => userRepo } };
  const controller = new AsteriskController(
    asteriskService as any,
    callRecordService as any,
    {} as any,
    {} as any,
    leadRepo as any,
  );
  return { controller, asteriskService, callRecordService, userRepo };
}

const user = { id: 'u1', fullName: 'Test Operator' } as any;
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
    ['operator calls page', { from: 'webrtc_operator' }],
  ])('keeps the old behaviour for callers without a contact (%s)', async (_, body) => {
    await ctx.controller.originateCall(call(body) as any, user);

    expect(ctx.asteriskService.resolveContactChannel).not.toHaveBeenCalled();
    expect(ctx.asteriskService.originateCall).toHaveBeenCalledTimes(1);
    expect(ctx.asteriskService.originateCall.mock.calls[0][4]).toBeUndefined();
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
