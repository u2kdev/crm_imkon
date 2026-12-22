/**
 * Single unified palette for the whole dashboard surface.
 * Saturated azure accent + cool steel neutrals.
 * Red/green exist ONLY in economics.
 */
export const ACCENT = '#22c4ee';
export const ACCENT_STRONG = '#0a7c9f';
export const STEEL = '#7094b8';
export const MUTED = '#8595a6';

/** Economics-only semantic colors. */
export const ECON_POSITIVE = '#2fae6e';
export const ECON_NEGATIVE = '#e25b55';
export const ECON_NEUTRAL = '#8595a6';

/** Single-hue azure -> steel ramp used for any categorical chart / status list. */
export const CHART_RAMP: string[] = [
  '#22c4ee',
  '#0d9dc7',
  '#7094b8',
  '#55d4f6',
  '#0a7c9f',
  '#9bb8d2',
  '#0a6b8d',
  '#5a80a0',
  '#a3e8fb',
  '#3a5670',
  '#14b0dc',
  '#c2d5e6',
];

/** Neutral-only ramp for non-categorical distribution bars. */
export const MONO_RAMP: string[] = [
  '#22c4ee',
  '#7094b8',
  '#0d9dc7',
  '#9bb8d2',
  '#0a6b8d',
  '#5a80a0',
];

export function rampColor(index: number): string {
  return CHART_RAMP[Math.abs(index) % CHART_RAMP.length];
}
