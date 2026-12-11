import { AsteriskService } from './asterisk.service';

const COMPLETE = [
  'Output:  contact              : sip:h1d4spkn@127.0.0.1:41102;transport=WS',
  'Output:  max_contacts         : 10',
].join('\r\n');
const CUT_SHORT = 'Response: Success\r\nOutput:       Aor:  operator1';

/** Service without Nest DI or an AMI socket — only the methods under test. */
function serviceWith(env: Record<string, string>, cliReplies: string[] = []) {
  const service = Object.create(AsteriskService.prototype) as AsteriskService;
  const runCliCommand = jest.fn();
  cliReplies.forEach((reply) => runCliCommand.mockResolvedValueOnce(reply));
  Object.assign(service, {
    configService: { get: (key: string, def?: string) => env[key] ?? def },
    host: '10.0.0.1',
    runCliCommand,
  });
  return { service, runCliCommand };
}

describe('AsteriskService.resolveContactChannel', () => {
  it('returns a dial string for the exact contact', async () => {
    const { service } = serviceWith({}, [COMPLETE]);
    await expect(
      service.resolveContactChannel('operator1', 'h1d4spkn'),
    ).resolves.toBe('PJSIP/operator1/sip:h1d4spkn@127.0.0.1:41102;transport=WS');
  });

  it('returns null when the tab is not registered', async () => {
    const { service } = serviceWith({}, [COMPLETE]);
    await expect(
      service.resolveContactChannel('operator1', 'zz99zz99'),
    ).resolves.toBeNull();
  });

  it('retries once when the AMI reply is cut short', async () => {
    const { service, runCliCommand } = serviceWith({}, [CUT_SHORT, COMPLETE]);
    await expect(
      service.resolveContactChannel('operator1', 'h1d4spkn'),
    ).resolves.toContain('sip:h1d4spkn@');
    expect(runCliCommand).toHaveBeenCalledTimes(2);
  });

  it('throws (so the caller falls back) when the reply stays incomplete', async () => {
    const { service } = serviceWith({}, [CUT_SHORT, CUT_SHORT]);
    await expect(
      service.resolveContactChannel('operator1', 'h1d4spkn'),
    ).rejects.toThrow('Incomplete');
  });
});

describe('AsteriskService extensions', () => {
  const env = {
    SIP_OPERATOR1_PASS: 'p1',
    SIP_OPERATOR2_PASS: '',
    SIP_OPERATOR11_PASS: 'p11',
  };

  it('lists only extensions that have a password, beyond operator10 too', () => {
    const { service } = serviceWith(env);
    expect(service.getConfiguredExtensions()).toEqual([
      'operator1',
      'operator11',
    ]);
  });

  it('never falls back to operator1 for a user without a line', () => {
    const { service } = serviceWith(env);
    expect(() => service.getWebRTCConfig('')).toThrow('SIP liniya');
  });

  it('returns the config of the requested line', () => {
    const { service } = serviceWith(env);
    expect(service.getWebRTCConfig('operator11')).toMatchObject({
      extension: 'operator11',
      password: 'p11',
    });
  });
});
