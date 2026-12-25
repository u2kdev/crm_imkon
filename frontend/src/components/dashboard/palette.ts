/**
 * Single unified palette for the whole dashboard surface.
 * Platinum: Apple Blue accent + brushed-silver neutrals.
 * Red/green exist ONLY in economics.
 */
export const ACCENT = '#0A84FF';
export const ACCENT_STRONG = '#007AFF';
export const STEEL = '#C7C9CF';
export const MUTED = '#8E9098';

/** Economics-only semantic colors. */
export const ECON_POSITIVE = '#30D158';
export const ECON_NEGATIVE = '#FF453A';
export const ECON_NEUTRAL = '#B4B6BD';

/** Platinum ramp: Apple Blue -> brushed silver, used for any categorical chart / status list. */
export const CHART_RAMP: string[] = [
  '#0A84FF',
  '#D5D7DC',
  '#3F9BFF',
  '#A6A8B0',
  '#64D2FF',
  '#E4E5E9',
  '#0071E3',
  '#83858D',
  '#8ADBFF',
  '#C9CBD1',
  '#5E8FBF',
  '#5F6168',
];

/** Neutral-only ramp for non-categorical distribution bars. */
export const MONO_RAMP: string[] = [
  '#0A84FF',
  '#C7C9CF',
  '#3F9BFF',
  '#A6A8B0',
  '#64D2FF',
  '#83858D',
];

export function rampColor(index: number): string {
  return CHART_RAMP[Math.abs(index) % CHART_RAMP.length];
}
