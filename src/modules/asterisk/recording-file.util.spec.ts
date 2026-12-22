import {
  matchRecordingForCall,
  parseRecordingTimestamp,
  pickRecordingForCall,
  recordingDateKey,
} from './recording-file.util';

const PHONE = '+998901234567';

const local = (
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  s = 0,
) => new Date(y, mo - 1, d, h, mi, s);

describe('parseRecordingTimestamp', () => {
  it('reads the local YYYYMMDD-HHMMSS prefix', () => {
    const ts = parseRecordingTimestamp(
      '20261221-003005-998901234567-operator1.wav',
    );
    expect(ts).toEqual(local(2026, 12, 21, 0, 30, 5));
  });

  it('rejects files without a timestamp prefix', () => {
    expect(parseRecordingTimestamp('random-file.wav')).toBeNull();
    expect(parseRecordingTimestamp('20261340-250000-x.wav')).toBeNull();
  });
});

describe('recordingDateKey', () => {
  it('uses local date, not UTC, around midnight', () => {
    // 00:30 local time is still the previous day in UTC+5
    const at0030 = local(2026, 12, 21, 0, 30, 0);
    expect(recordingDateKey(at0030)).toBe('20261221');
  });
});

describe('pickRecordingForCall', () => {
  it('gives each of two calls on the same day its own file', () => {
    const files = [
      '20261221-100005-998901234567-operator1.wav',
      '20261221-123010-998901234567-operator1.wav',
    ];
    const firstCall = {
      createdAt: local(2026, 12, 21, 10, 0, 0),
      endedAt: local(2026, 12, 21, 10, 5, 0),
      phone: PHONE,
    };
    const secondCall = {
      createdAt: local(2026, 12, 21, 12, 30, 5),
      endedAt: local(2026, 12, 21, 12, 35, 0),
      phone: PHONE,
    };

    expect(pickRecordingForCall(files, firstCall)).toBe(files[0]);
    expect(pickRecordingForCall(files, secondCall)).toBe(files[1]);
  });

  it('includes a file written slightly before the call record was created', () => {
    const files = ['20261221-095905-998901234567-operator1.wav'];
    const call = {
      createdAt: local(2026, 12, 21, 10, 0, 0),
      endedAt: local(2026, 12, 21, 10, 1, 0),
      phone: PHONE,
    };
    // 55 seconds before createdAt is inside the 60s tolerance
    expect(pickRecordingForCall(files, call)).toBe(files[0]);
  });

  it('does not guess when two files fall into the same call window', () => {
    const files = [
      '20261221-100005-998901234567-operator1.wav',
      '20261221-100040-998901234567-operator2.wav',
    ];
    const match = matchRecordingForCall(files, {
      createdAt: local(2026, 12, 21, 10, 0, 0),
      endedAt: local(2026, 12, 21, 10, 5, 0),
      phone: PHONE,
    });
    expect(match).toEqual({ file: null, reason: 'ambiguous' });
  });

  it('falls back to the nearest file when none is inside the window', () => {
    const files = [
      '20261221-080000-998901234567-operator1.wav',
      '20261221-131000-998901234567-operator1.wav',
    ];
    const call = {
      createdAt: local(2026, 12, 21, 12, 50, 0),
      endedAt: local(2026, 12, 21, 12, 55, 0),
      phone: PHONE,
    };
    expect(pickRecordingForCall(files, call)).toBe(files[1]);
  });

  it('returns null on an equidistant tie outside the window', () => {
    const files = [
      '20261221-102400-998901234567-operator1.wav',
      '20261221-103700-998901234567-operator1.wav',
    ];
    // Call window is [10:29; 10:32]; both files are 5 minutes away from it
    const call = {
      createdAt: local(2026, 12, 21, 10, 30, 0),
      endedAt: local(2026, 12, 21, 10, 30, 0),
      phone: PHONE,
    };
    const match = matchRecordingForCall(files, call);
    expect(match.file).toBeNull();
    expect(match.reason).toBe('ambiguous');
  });

  it('ignores files of other phones and other days', () => {
    const files = [
      '20261221-100005-998900000000-operator1.wav',
      '20261220-100005-998901234567-operator1.wav',
    ];
    expect(
      pickRecordingForCall(files, {
        createdAt: local(2026, 12, 21, 10, 0, 0),
        endedAt: local(2026, 12, 21, 10, 5, 0),
        phone: PHONE,
      }),
    ).toBeNull();
  });

  it('handles a call right after local midnight (no UTC date shift)', () => {
    const files = ['20261221-003005-998901234567-operator1.wav'];
    const call = {
      createdAt: local(2026, 12, 21, 0, 30, 0),
      endedAt: local(2026, 12, 21, 0, 35, 0),
      phone: PHONE,
    };
    expect(pickRecordingForCall(files, call)).toBe(files[0]);
  });
});
