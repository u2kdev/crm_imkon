import { BadRequestException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

/** Upper bound for operatorN lines read from SIP_OPERATOR{N}_PASS (same as AsteriskService). */
const MAX_SIP_LINES = 50;

type Env = Record<string, string | undefined>;

export interface SipLineHolder {
  id: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  sipExtension: string;
}

export interface SipLineInfo {
  line: string;
  extension: string;
  holder: { id: string; fullName: string; role?: string } | null;
}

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

/** "6" | "operator9" | "operator 5" -> canonical key "operatorN". */
export function sipExtensionKey(ext: string): string {
  return /^\d+$/.test(ext)
    ? `operator${ext}`
    : ext.replace(/\s+/g, '');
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
 * Lines that may be assigned.
 * In production these are exactly the lines configured in Asterisk
 * (SIP_OPERATOR{N}_PASS). In local dev with no SIP passwords configured we
 * still assign the lowest free numeric line so operator numbering works.
 */
export function candidateSipLines(env: Env = process.env): string[] {
  const configured = configuredSipLines(env);
  if (configured.length > 0) return configured;
  return Array.from({ length: MAX_SIP_LINES }, (_, i) => String(i + 1));
}

async function collectSipLineHolders(
  userRepository: Repository<User>,
  excludeUserId?: string,
): Promise<Map<string, SipLineHolder>> {
  const activeUsers = await userRepository.find({
    select: ['id', 'firstName', 'lastName', 'sipExtension', 'role'],
    where: { isActive: true },
  });
  const holderOf = new Map<string, SipLineHolder>();
  for (const user of activeUsers) {
    if (user.id === excludeUserId || !user.sipExtension) continue;
    try {
      const held = normalizeSipExtension(user.sipExtension);
      if (held) holderOf.set(held, user as SipLineHolder);
    } catch {
      // legacy malformed value — it cannot match a real line anyway
    }
  }
  return holderOf;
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
  const holderOf = await collectSipLineHolders(userRepository, userId);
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

/** First free SIP line (lowest number), or null when every line is taken. */
export async function pickFreeSipLine(
  userRepository: Repository<User>,
  options: { env?: Env; excludeUserId?: string } = {},
): Promise<string | null> {
  const holderOf = await collectSipLineHolders(
    userRepository,
    options.excludeUserId,
  );
  const lines = candidateSipLines(options.env ?? process.env);
  return lines.find((line) => !holderOf.has(line)) ?? null;
}

/** Every assignable SIP line with its current holder (for the ROP UI). */
export async function listSipLines(
  userRepository: Repository<User>,
  env: Env = process.env,
): Promise<SipLineInfo[]> {
  const holderOf = await collectSipLineHolders(userRepository);
  return candidateSipLines(env).map((line) => {
    const holder = holderOf.get(line);
    return {
      line,
      extension: `operator${line}`,
      holder: holder
        ? {
            id: holder.id,
            fullName:
              `${holder.firstName || ''} ${holder.lastName || ''}`.trim() ||
              holder.id,
            role: holder.role,
          }
        : null,
    };
  });
}

/** True when a Postgres 23505 error is a sip_extension unique conflict. */
export function isSipExtensionConflict(error: unknown): boolean {
  const err = error as {
    code?: string;
    constraint?: string;
    detail?: string;
    message?: string;
  } | null;
  if (!err || err.code !== '23505') return false;
  const text = `${err.constraint || ''} ${err.detail || ''} ${err.message || ''}`;
  return /sip_?extension/i.test(text);
}
