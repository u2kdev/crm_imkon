import { BadRequestException } from '@nestjs/common';

export function assertAmiText(
  field: string,
  value: string,
  maxLength = 4096,
): void {
  if (
    typeof value !== 'string' ||
    !value.length ||
    value.length > maxLength ||
    /[\r\n\0]/.test(value)
  ) {
    throw new BadRequestException(`Invalid AMI value: ${field}`);
  }
}

export function assertAmiIdentifier(
  field: string,
  value: string,
  pattern = /^[A-Za-z0-9_.-]{1,64}$/,
): void {
  if (typeof value !== 'string' || !pattern.test(value)) {
    throw new BadRequestException(`Invalid AMI identifier: ${field}`);
  }
}

/** sendCommand uses CRLF as transport framing; untrusted values are checked earlier. */
export function assertAmiCommandShape(command: string): void {
  if (
    typeof command !== 'string' ||
    !command.length ||
    command.length > 65536 ||
    command.includes('\0')
  ) {
    throw new BadRequestException('Invalid AMI command');
  }

  const lines = command.replace(/[\r\n]+$/, '').split(/\r?\n/);
  const actionCount = lines.filter((line) => /^Action\s*:/i.test(line)).length;
  if (actionCount !== 1) {
    throw new BadRequestException('AMI command must contain exactly one action');
  }
}

export function maskAsteriskSecrets(value: string): string {
  return value
    .split(/\r?\n/)
    .map((line) => {
      if (/^\s*(?:password|secret|auth_password)\s*[=:]/i.test(line)) {
        return line.replace(/([=:]).*/, '$1 [HIDDEN]');
      }
      return line.replace(
        /\b((?:password|secret|auth_password)\s*[=:]\s*)[^\s;]+/gi,
        '$1[HIDDEN]',
      );
    })
    .join('\n');
}
