import { AsteriskService } from './asterisk.service';

// Production-like users: operator Sarvinoz on line 1 is online in the CRM;
// ROP Davron holds line 2 and is online too, but getOnlineOperators() (role
// operator only) never lists him; an ex-employee also held line 3.
const USERS: Record<string, any> = {
  sarvinoz: { id: 'sarvinoz', role: 'operator', sipExtension: '1', isActive: true, firstName: 'Sarvinoz', lastName: 'Ergasheva' },
  rop: { id: 'rop', role: 'rop', sipExtension: '2', isActive: true, firstName: 'Davron', lastName: 'H' },
  gone: { id: 'gone', role: 'operator', sipExtension: '3', isActive: false, firstName: 'Old', lastName: 'Op' },
};

function inboundService(online: string[] = ['sarvinoz']) {
  const service = Object.create(AsteriskService.prototype) as AsteriskService;
  const findOne = jest.fn(async ({ where }: any) => {
    if (where.id) return USERS[where.id] ?? null;
    return (
      Object.values(USERS).find(
        (u) =>
          u.sipExtension === where.sipExtension &&
          (where.isActive === undefined || u.isActive === where.isActive),
      ) ?? null
    );
  });
  const find = jest.fn(async ({ where }: any) => {
    const raw = where.id;
    const ids: string[] =
      raw?._value ?? raw?.value ?? (Array.isArray(raw) ? raw : [raw]);
    return Object.values(USERS).filter((u) => ids.includes(u.id));
  });
  const addToQueue = jest.fn().mockResolvedValue(undefined);
  Object.assign(service, {
    leadRepo: { manager: { getRepository: () => ({ findOne, find }) } },
    notificationGateway: {
      getOnlineOperators: () =>
        online.map((userId) => ({ userId, role: 'operator', socketIds: ['s'] })),
    },
    configService: { get: (_k: string, def?: string) => def },
    eventBuffer: '',
    peerDebounceTimers: new Map(),
    addLog: jest.fn(),
    addToQueue,
    removeFromQueue: jest.fn().mockResolvedValue(undefined),
  });
  return { service: service as any, findOne, addToQueue };
}

const peerStatus = (peer: string, status: string) =>
  `Event: PeerStatus\r\nPeer: PJSIP/${peer}\r\nPeerStatus: ${status}\r\n\r\n`;

describe('queue membership on PeerStatus Reachable', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('adds an operator who is online in the CRM', async () => {
    const { service, addToQueue } = inboundService();
    service.parseAmiEvents(peerStatus('operator1', 'Reachable'));
    await jest.advanceTimersByTimeAsync(5_000);
    expect(addToQueue).toHaveBeenCalledWith('operator1', 'Sarvinoz Ergasheva');
  });

  it('never adds a ROP found only through the DB fallback (his browser rejects queue calls)', async () => {
    const { service, addToQueue } = inboundService();
    service.parseAmiEvents(peerStatus('operator2', 'Reachable'));
    await jest.advanceTimersByTimeAsync(5_000);
    expect(addToQueue).not.toHaveBeenCalled();
  });
});

describe('operator lookup by extension', () => {
  it('online lookup ignores users the CRM does not list as online operators', async () => {
    const { service } = inboundService();
    await expect(service.findOnlineOperatorByExt('operator2')).resolves.toBeNull();
  });

  it('DB fallback returns only active users', async () => {
    const { service, findOne } = inboundService([]);
    await expect(service.findOnlineCrmOperatorByExt('operator3')).resolves.toBeNull();
    expect(findOne).toHaveBeenCalledWith({
      where: { sipExtension: '3', isActive: true },
    });
  });

  it('DB fallback still finds an active user for call bookkeeping', async () => {
    const { service } = inboundService([]);
    await expect(service.findOnlineCrmOperatorByExt('operator1')).resolves.toMatchObject({
      id: 'sarvinoz',
    });
  });
});

describe('generated Asterisk config', () => {
  const env: Record<string, string> = {
    SIP_OPERATOR1_PASS: 'a',
    SIP_OPERATOR7_PASS: 'b',
    SIP_OPERATOR11_PASS: 'c',
    SIP_TRUNK_HOST: '127.0.0.1',
    SIP_TRUNK_USERNAME: 'test-trunk',
    SIP_TRUNK_PASSWORD: 'test-password',
    SIP_LOCAL_IP: '127.0.0.1',
    SIP_LOCAL_NET: '255.255.255.0',
    SIP_EXTERNAL_IP: '127.0.0.1',
  };
  const service = Object.create(AsteriskService.prototype) as any;
  Object.assign(service, {
    configService: { get: (k: string, def?: string) => env[k] ?? def },
  });

  it('default pjsip.conf contains every configured line, not just operator1-5', () => {
    const conf: string = service.buildDefaultPjsipConf();
    for (const op of ['operator1', 'operator7', 'operator11']) {
      expect(conf).toContain(`[${op}-auth]`);
    }
    expect(conf).not.toContain('[operator2-auth]');
  });

  it('sticky routing rings every tab of the assigned operator, with a guard', () => {
    const plan: string = service.buildDialplan('uztelecom', 'operator1');
    expect(plan).toContain('Set(OP_DIAL=${PJSIP_DIAL_CONTACTS(${ASSIGNED_OP})})');
    expect(plan).toContain('GotoIf($["${OP_DIAL}" = ""]?queue)');
    expect(plan).toContain('Dial(${OP_DIAL},20,tTkK)');
    expect(plan).not.toContain('Dial(PJSIP/${ASSIGNED_OP}');
  });

  it('route-lookup goes through the /api/v1 prefix the backend serves', () => {
    const plan: string = service.buildDialplan('uztelecom', 'operator1');
    expect(plan).toContain('http://127.0.0.1:3000/api/v1/asterisk/route-lookup');
    expect(plan).not.toContain('3000/asterisk/route-lookup');
  });

  it('queue keeps waiting callers when members flap', () => {
    const conf: string = service.buildQueuesConf();
    expect(conf).toContain('leavewhenempty=no');
    expect(conf).not.toContain('leavewhenempty=strict');
  });
});
