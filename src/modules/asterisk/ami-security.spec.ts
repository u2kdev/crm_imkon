import { BadRequestException } from '@nestjs/common';
import {
  assertAmiCommandShape,
  assertAmiIdentifier,
  assertAmiText,
  maskAsteriskSecrets,
} from './ami-security';

describe('AMI security', () => {
  it.each(['line\r\nAction: System', 'line\nAction: System', 'line\0value'])(
    'rejects control characters in an AMI value',
    (value) => {
      expect(() => assertAmiText('reason', value)).toThrow(BadRequestException);
    },
  );

  it('rejects an invalid endpoint identifier', () => {
    expect(() =>
      assertAmiIdentifier('endpoint', 'operator1;qualify'),
    ).toThrow(BadRequestException);
  });

  it('accepts a normal command but rejects a second injected action', () => {
    expect(() =>
      assertAmiCommandShape('Action: Ping\r\nActionID: test'),
    ).not.toThrow();
    expect(() =>
      assertAmiCommandShape(
        'Action: Command\r\nCommand: core show channels\r\nAction: System',
      ),
    ).toThrow(BadRequestException);
  });

  it('masks configuration secrets without exposing their values', () => {
    const masked = maskAsteriskSecrets(
      'password = top-secret\r\nsecret=another-secret\nauth_password : third-secret\nusername = user',
    );
    expect(masked).not.toContain('top-secret');
    expect(masked).not.toContain('another-secret');
    expect(masked).not.toContain('third-secret');
    expect(masked).toContain('username = user');
    expect(masked).toContain('[HIDDEN]');
  });
});
