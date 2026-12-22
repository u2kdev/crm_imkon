/**
 * Format a Date as local YYYY-MM-DD (BUG-13).
 * `toISOString().slice(0, 10)` converts to UTC and shifts the date back
 * in positive timezones (e.g. UTC+5), breaking month boundaries.
 */
export function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** First day of month as local YYYY-MM-DD. */
export function localMonthStart(year: number, monthIndex: number): string {
  return formatLocalDate(new Date(year, monthIndex, 1));
}

/** Last day of month as local YYYY-MM-DD. */
export function localMonthEnd(year: number, monthIndex: number): string {
  return formatLocalDate(new Date(year, monthIndex + 1, 0));
}

/** Local start of day (00:00:00.000) for a Date, never UTC-shifted. */
export function localDayStart(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

/**
 * Local start of week, Monday 00:00:00.000 (ISO week: Mon–Sun).
 * `getDay()` returns 0 for Sunday, so shift Sunday to the end of the week.
 */
export function localWeekStart(date: Date = new Date()): Date {
  const start = localDayStart(date);
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday);
  return start;
}

/** Local first day of month (00:00:00.000) as a Date. */
export function localMonthStartDate(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
}
