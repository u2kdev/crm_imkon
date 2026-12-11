import { findContactUri, isCompleteAorOutput } from './contact-target';

// AMI "Command: pjsip show aor operator1" reply. Contact rows and parameter
// lines are copied from production (Asterisk 18.10, WebRTC via nginx /ws).
const AOR_OUTPUT = [
  'Response: Success',
  'Message: Command output follows',
  'Output: ',
  'Output:       Aor:  <Aor..............................................>  <MaxContact>',
  'Output:     Contact:  <Aor/ContactUri............................> <Hash....> <Status> <RTT(ms)..>',
  'Output: ==========================================================================================',
  'Output: ',
  'Output:       Aor:  operator1                                            10',
  'Output:     Contact:  operator1/sip:h1d4spkn@127.0.0.1:41102;trans 5eacbdff56 Avail        35.280',
  'Output:     Contact:  operator1/sip:0onemv32@127.0.0.1:42644;trans c80c607f04 Avail         5.307',
  'Output: ',
  'Output:  ParameterName        : ParameterValue',
  'Output:  ======================================================',
  'Output:  authenticate_qualify : false',
  'Output:  contact              : sip:h1d4spkn@127.0.0.1:41102;transport=WS',
  'Output:  contact              : sip:0onemv32@127.0.0.1:42644;transport=WS',
  'Output:  default_expiration   : 3600',
  'Output:  max_contacts         : 10',
  'Output:  remove_existing      : true',
  'Output:  remove_unavailable   : true',
  '',
  '',
].join('\r\n');

describe('findContactUri', () => {
  it('returns the full (untruncated) URI of the tab with the given token', () => {
    expect(findContactUri(AOR_OUTPUT, '0onemv32')).toBe(
      'sip:0onemv32@127.0.0.1:42644;transport=WS',
    );
    expect(findContactUri(AOR_OUTPUT, 'h1d4spkn')).toBe(
      'sip:h1d4spkn@127.0.0.1:41102;transport=WS',
    );
  });

  it('returns null when the tab is not registered', () => {
    expect(findContactUri(AOR_OUTPUT, 'zz99zz99')).toBeNull();
  });

  it('does not match a token that is only a prefix of a registered one', () => {
    expect(findContactUri(AOR_OUTPUT, 'h1d4')).toBeNull();
  });

  it('rejects tokens that are not plain alphanumerics', () => {
    expect(findContactUri(AOR_OUTPUT, '.*')).toBeNull();
    expect(findContactUri(AOR_OUTPUT, '')).toBeNull();
  });

  it('returns null for an AOR without contacts', () => {
    const empty = AOR_OUTPUT.split('\r\n')
      .filter((line) => !/contact/i.test(line) || /<Aor\/ContactUri/.test(line))
      .join('\r\n');
    expect(findContactUri(empty, 'h1d4spkn')).toBeNull();
  });
});

describe('isCompleteAorOutput', () => {
  it('accepts a full reply', () => {
    expect(isCompleteAorOutput(AOR_OUTPUT)).toBe(true);
  });

  it('rejects a reply cut off before the parameter section ends', () => {
    const cut = AOR_OUTPUT.slice(0, AOR_OUTPUT.indexOf('Output:  contact'));
    expect(isCompleteAorOutput(cut)).toBe(false);
  });

  it('rejects an unknown AOR and an empty reply', () => {
    expect(
      isCompleteAorOutput(
        'Response: Success\r\nOutput: Unable to find object operator99.\r\n\r\n',
      ),
    ).toBe(false);
    expect(isCompleteAorOutput('')).toBe(false);
  });
});
