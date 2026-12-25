/**
 * Single unified palette for the whole dashboard surface.
 * Platinum: restrained silver/steel neutrals + Apple Blue accent only where needed.
 * Red/green exist ONLY in economics/status.
 */

export const ACCENT = '#4DB6FF';       /* softer Apple Blue for general use */
export const ACCENT_STRONG = '#007AFF'; /* stronger Apple Blue for primary actions */
export const STEEL = '#C7C9CF';
export const MUTED = '#8E9098';

/* Economics-only semantic colors. */
export const ECON_POSITIVE = '#30D158';
export const ECON_NEGATIVE = '#FF453A';
export const ECON_NEUTRAL = '#B4B6BD';

/** Platinum ramp: Apple Blue -> brushed silver, used for any categorical chart / status list.
 *  Index 0 is the accent; indices 1,3,5 are silver/neutral; even indices add light accent tints. */
export const CHART_RAMP: string[] = [
  '#4DB6FF',   /* 0: accent */
  '#C7C9CF',   /* 1: steel */
  '#64D2FF',   /* 2: light accent */
  '#A6A8B0',   /* 3: silver */
  '#3F9BFF',   /* 4: brighter accent */
  '#E4E5E9',   /* 5: light silver */
  '#0A84FF',   /* 6: strong accent (kept for backward compat) */
  '#83858D',   /* 7: mid platinum */
  '#6D6AFC',   /* 8: purple-slate accent */
  '#C9CBD1',   /* 9: silver */
  '#5E8FBF',   /* 10: steel-blue */
  '#5F6168',   /* 11: mid platinum */
];

/** Neutral-only ramp for non-categorical distribution bars. */
export const MONO_RAMP: string[] = [
  '#4DB6FF',
  '#C7C9CF',
  '#64D2FF',
  '#A6A8B0',
  '#3F9BFF',
  '#E4E5E9',
];

export function rampColor(index: number): string {
  return CHART_RAMP[Math.abs(index) % CHART_RAMP.length];
}

/* Semantic status colors - red/green ONLY for economics/status, not general UI. */
export const STATUS_LABELS = {
  new: { label: 'Yangi lid', color: rampColor(0) },
  assigned_to_operator: { label: 'Operatorga tayinlangan', color: rampColor(1) },
  assigned_to_admin: { label: 'Adminga tayinlangan', color: rampColor(2) },
  in_progress: { label: 'Jarayonda', color: rampColor(3) },
  waiting_documents: { label: 'Hujjat kutilmoqda', color: rampColor(4) },
  success_by_operator: { label: 'Operator tasdiqladi', color: rampColor(5) },
  contract_given: { label: 'Shartnoma berildi', color: ECON_POSITIVE },
  deposit_paid: { label: 'Depozit tolandi', color: ECON_POSITIVE },
  submitted_migration: { label: 'Migration tugallandi', color: ECON_POSITIVE },
  permit_received: { label: 'Ruxsat olindi', color: ECON_POSITIVE },
  visa_submitted: { label: 'Viza yuborildi', color: ECON_POSITIVE },
  visa_ready: { label: 'Viza tayyor', color: ECON_POSITIVE },
  departed: { label: 'Keypti', color: ECON_NEGATIVE },
  success: { label: 'Muvvaffaqiyatli', color: ECON_POSITIVE },
  reprocess: { label: 'Qayta ishlash', color: ECON_NEGATIVE },
  no_answer: { label: 'Javob berilmagan', color: ECON_NEGATIVE },
  blocked: { label: 'Bloklandi', color: ECON_NEGATIVE },
  reject_by_admin: { label: 'Admin tomonidan rad etildi', color: ECON_NEGATIVE },
  visa_rejected: { label: 'Viza rad etildi', color: ECON_NEGATIVE },
  problematic: { label: 'Muammali', color: '#FF9F0A' }, /* warning/orange */
  cancelled: { label: 'Bekor qilingan', color: '#8E8E93' },
};

/* Chart series colors for line/area charts - shifted toward platinum */
export const CHART_SERIES: string[] = [
  '#4DB6FF',   /* blue */
  '#3F9BFF',   /* lighter blue */
  '#A6A8B0',   /* silver */
  '#8ADBFF',   /* accent tint */
  '#C7C9CF',   /* steel */
  '#E4E5E9',   /* platinum tint */
];

export function statusColor(statusKey: string): string {
  const meta = STATUS_LABELS[statusKey];
  return meta ? meta.color : rampColor(0);
}