'use client';

import { getFlag2Code } from '@/lib/flag-utils';

/**
 * FlagIcon — renders a country flag using the `flag-icons` CSS library.
 * Works on all platforms including Windows (which doesn't support flag emoji).
 *
 * Accepts 2-letter (alpha-2) or 3-letter (alpha-3) codes, plus local
 * aliases like "BAA" (Birlashgan Arab Amirliklari → AE).
 *
 * Usage:
 *   <FlagIcon code="de" />            // 🇩🇪
 *   <FlagIcon code="ARE" size={20} /> // 🇦🇪 from alpha-3
 *   <FlagIcon code="BAA" />           // 🇦🇪 from local alias
 */

interface FlagIconProps {
  /** Country code: ISO alpha-2, alpha-3, or local alias */
  code: string | null | undefined;
  /** Width in pixels (height is auto 3:4 ratio). Default 20 */
  size?: number;
  /** Add rounded corners */
  rounded?: boolean;
  /** Additional CSS classes */
  className?: string;
}

export function FlagIcon({
  code,
  size = 20,
  rounded = true,
  className = '',
}: FlagIconProps) {
  if (!code || code.length < 2) return null;

  const iso = getFlag2Code(code);
  const height = Math.round(size * 0.75);

  return (
    <span
      className={`fi fi-${iso} fis ${rounded ? 'rounded-sm' : ''} inline-block flex-shrink-0 bg-center bg-cover ${className}`}
      style={{ width: size, height, fontSize: size, lineHeight: `${height}px` }}
      role="img"
      aria-label={iso.toUpperCase()}
    />
  );
}

export default FlagIcon;
