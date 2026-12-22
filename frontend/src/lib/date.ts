/**
 * Stage 7.2: local-time date helpers for the frontend.
 * `Date#toISOString()` converts to UTC and shifts dates in non-UTC timezones
 * (e.g. UTC+5), which breaks filters, CSV filenames and datetime-local inputs.
 */

export function formatLocalDate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Value for `<input type="datetime-local">` in local time (YYYY-MM-DDTHH:mm). */
export function formatLocalDateTimeInput(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${formatLocalDate(date)}T${hh}:${mm}`;
}

/** First day of a local month as YYYY-MM-DD. */
export function localMonthStart(year: number, monthIndex: number): string {
  return formatLocalDate(new Date(year, monthIndex, 1));
}

/** Last day of a local month as YYYY-MM-DD. */
export function localMonthEnd(year: number, monthIndex: number): string {
  return formatLocalDate(new Date(year, monthIndex + 1, 0));
}
