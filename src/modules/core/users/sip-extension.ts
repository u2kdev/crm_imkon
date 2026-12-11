import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

/** Upper bound for operatorN lines read from SIP_OPERATOR{N}_PASS (same as AsteriskService). */
const MAX_SIP_LINES = 50;

type Env = Record<string, string | undefined>;

/** "operator5" | "operator 5" | "5" -> "5"; empty -> null (no line). */
export function normalizeSipExtension(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null;
  const value = String(raw).trim();
  if (!value) return null;
  const match = value.match(/^(?:operator\s*)?(\d{1,3})$/i);
  if (!match || Number(match[1]) === 0) {
    throw new BadRequestException(
      "SIP liniya raqam bo'lishi kerak, masalan: 3 yoki operator3",
    );
  }
  return String(Number(match[1]));
}

/** Line numbers that have a SIP password configured, i.e. exist in Asterisk. */
export function configuredSipLines(env: Env = process.env): string[] {
  const lines: string[] = [];
  for (let i = 1; i <= MAX_SIP_LINES; i++) {
    if (env[`SIP_OPERATOR${i}_PASS`]) lines.push(String(i));
  }
  return lines;
}

/**
 * One SIP line per active employee. Two browsers on one line make Asterisk
 * deliver call-backs to the wrong person, and calls hang on "Ulanmoqda".
 * Throws a BadRequest that lists the free lines.
 */
export async function assertSipLineAvailable(
  userRepository: Repository<User>,
  line: string,
  userId?: string,
  env: Env = process.env,
): Promise<void> {
  const activeUsers = await userRepository.find({
    select: ['id', 'firstName', 'lastName', 'sipExtension'],
    where: { isActive: true },
  });
  const holderOf = new Map<string, User>();
  for (const user of activeUsers) {
    if (user.id === userId || !user.sipExtension) continue;
    try {
      const held = normalizeSipExtension(user.sipExtension);
      if (held) holderOf.set(held, user);
    } catch {
      // legacy malformed value — it cannot match a real line anyway
    }
  }

  const lines = configuredSipLines(env);
  const freeLines = lines.filter((l) => !holderOf.has(l)).join(', ') || "yo'q";
  if (lines.length > 0 && !lines.includes(line)) {
    throw new BadRequestException(
      `operator${line} liniyasi Asterisk'da sozlanmagan. Bo'sh liniyalar: ${freeLines}`,
    );
  }
  const holder = holderOf.get(line);
  if (holder) {
    throw new BadRequestException(
      `operator${line} liniyasi allaqachon ${holder.firstName} ${holder.lastName} ga biriktirilgan. Bo'sh liniyalar: ${freeLines}`,
    );
  }
}
