import { randomInt } from 'crypto';

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const ALL = UPPER + LOWER + DIGITS;

/**
 * Generates a random one-time password for a client User Panel.
 * Never derives it from the client's phone number or other personal data.
 */
export function generateUserPanelPassword(length = 12): string {
  if (length < 8) {
    throw new Error('User panel password length must be at least 8');
  }

  const chars: string[] = [
    UPPER[randomInt(UPPER.length)],
    LOWER[randomInt(LOWER.length)],
    DIGITS[randomInt(DIGITS.length)],
  ];

  while (chars.length < length) {
    chars.push(ALL[randomInt(ALL.length)]);
  }

  // Fisher-Yates shuffle so the guaranteed characters are not at fixed positions
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
}
