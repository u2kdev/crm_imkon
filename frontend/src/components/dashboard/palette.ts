/**
 * Single unified palette for the whole dashboard surface.
 * Apple-style azure accent + cool steel neutrals.
 * Red/green exist ONLY in economics.
 */
export const ACCENT = '#4DB6FF';
export const ACCENT_STRONG = '#007AFF';
export const STEEL = '#93A3B5';
export const MUTED = '#6D7D8E';

/** Economics-only semantic colors. */
export const ECON_POSITIVE = '#3DD66E';
export const ECON_NEGATIVE = '#FF5A4F';
export const ECON_NEUTRAL = '#93A3B5';

/** Single-hue azure -> steel ramp used for any categorical chart / status list. */
export const CHART_RAMP: string[] = [
  '#4DB6FF',
  '#007AFF',
  '#93A3B5',
  '#6DC6FF',
  '#5E8FBF',
  '#B8C7D9',
  '#2E7DC4',
  '#6D7D8E',
  '#A7D8FF',
  '#3A5670',
  '#7CA9D6',
  '#C2D5E6',
];

/** Neutral-only ramp for non-categorical distribution bars. */
export const MONO_RAMP: string[] = [
  '#4DB6FF',
  '#93A3B5',
  '#007AFF',
  '#B8C7D9',
  '#5E8FBF',
  '#6D7D8E',
];

export function rampColor(index: number): string {
  return CHART_RAMP[Math.abs(index) % CHART_RAMP.length];
}
