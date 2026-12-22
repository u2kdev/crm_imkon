import { BadRequestException } from '@nestjs/common';
import {
  assertSipLineAvailable,
  candidateSipLines,
  configuredSipLines,
  isSipExtensionConflict,
  normalizeSipExtension,
} from './sip-extension';

const ENV = {
  SIP_OPERATOR1_PASS: 'a',
  SIP_OPERATOR2_PASS: 'b',
  SIP_OPERATOR6_PASS: 'c',
  SIP_OPERATOR8_PASS: 'd',
  SIP_OPERATOR9_PASS: 'e',
};

/** Active users as returned by userRepository.find({ where: { isActive: true } }) */
const ACTIVE = [
  { id: 'rop', firstName: 'Habibullayev', lastName: 'Davron', sipExtension: '6' },
  { id: 'ceo', firstName: 'CEO', lastName: 'Admin', sipExtension: 'operator9' },
  { id: 'sarv', firstName: 'Sarvinoz', lastName: 'Ergasheva', sipExtension: '1' },
  { id: 'legacy', firstName: 'Old', lastName: 'Format', sipExtension: 'operator 5' },
];
const repo = () => ({ find: jest.fn().mockResolvedValue(ACTIVE) }) as any;

describe('normalizeSipExtension', () => {
  it.each([
    ['5', '5'],
    ['operator5', '5'],
    ['operator 5', '5'],
    [' Operator08 ', '8'],
    [8, '8'],
  ])('normalizes %p to %p', (raw, expected) => {
    expect(normalizeSipExtension(raw)).toBe(expected);
  });

  it.each([undefined, null, '', '   '])('treats %p as "no line"', (raw) => {
    expect(normalizeSipExtension(raw)).toBeNull();
  });

  it.each(['operatorX', '5;evil', 'operator1\r\nAction: Command', '0'])(
    'rejects %p',
    (raw) => {
      expect(() => normalizeSipExtension(raw)).toThrow(BadRequestException);
    },
  );
});

describe('configuredSipLines', () => {
  it('lists lines that have a SIP password, in order', () => {
    expect(configuredSipLines(ENV)).toEqual(['1', '2', '6', '8', '9']);
  });
});

describe('assertSipLineAvailable', () => {
  it('allows a free configured line', async () => {
    await expect(
      assertSipLineAvailable(repo(), '8', 'karina', ENV),
    ).resolves.toBeUndefined();
  });

  it('rejects a line held by another active user and lists the free ones', async () => {
    await expect(
      assertSipLineAvailable(repo(), '6', 'karina', ENV),
    ).rejects.toThrow(
      "operator6 liniyasi allaqachon Habibullayev Davron ga biriktirilgan. Bo'sh liniyalar: 2, 8",
    );
  });

  it('matches holders stored in the "operatorN" format too', async () => {
    await expect(
      assertSipLineAvailable(repo(), '9', 'kumush', ENV),
    ).rejects.toThrow('CEO Admin');
  });

  it('lets a user keep their own line', async () => {
    await expect(
      assertSipLineAvailable(repo(), '6', 'rop', ENV),
    ).resolves.toBeUndefined();
  });

  it('rejects a line that does not exist in Asterisk', async () => {
    await expect(
      assertSipLineAvailable(repo(), '12', 'karina', ENV),
    ).rejects.toThrow("operator12 liniyasi Asterisk'da sozlanmagan");
  });

  it('skips the Asterisk check when no SIP passwords are configured (dev)', async () => {
    await expect(
      assertSipLineAvailable(repo(), '12', 'karina', {}),
    ).resolves.toBeUndefined();
  });

  it('only looks at active users', async () => {
    const r = repo();
    await assertSipLineAvailable(r, '8', 'karina', ENV);
    expect(r.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isActive: true } }),
    );
  });
});

describe('candidateSipLines', () => {
  it('returns only configured lines when any SIP password exists', () => {
    expect(candidateSipLines(ENV)).toEqual(['1', '2', '6', '8', '9']);
  });

  it('falls back to 1..50 in local dev without SIP passwords', () => {
    const lines = candidateSipLines({});
    expect(lines[0]).toBe('1');
    expect(lines).toHaveLength(50);
    expect(lines[49]).toBe('50');
  });
});

describe('isSipExtensionConflict', () => {
  it('detects a Postgres 23505 on the sip_extension index only', () => {
    expect(
      isSipExtensionConflict({
        code: '23505',
        constraint: 'uq_users_sip_extension_active',
        message: 'duplicate key value violates unique constraint',
      }),
    ).toBe(true);
    expect(
      isSipExtensionConflict({
        code: '23505',
        constraint: 'UQ_email',
        detail: 'Key (email)=(a@b.c) already exists.',
      }),
    ).toBe(false);
    expect(isSipExtensionConflict({ code: '23502' })).toBe(false);
    expect(isSipExtensionConflict(null)).toBe(false);
  });
});
