import { formatLocalDate } from '../../common/utils/date.util';

/** A call's recording file is created at call setup, allow for small clock skew. */
const WINDOW_BEFORE_MS = 60_000;
/** Extra tolerance after the call ends (Asterisk closes the file a bit later). */
const WINDOW_AFTER_MS = 120_000;

/**
 * Asterisk dialplan stores recordings as
 *   YYYYMMDD-HHMMSS-<caller>-<destination>.wav
 * with local server time from STRFTIME(Epoch).
 */
export function parseRecordingTimestamp(filename: string): Date | null {
  const match = /^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})-/.exec(filename);
  if (!match) return null;
  const [, y, mo, d, h, mi, s] = match;
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  const date = new Date(
    year,
    month - 1,
    day,
    Number(h),
    Number(mi),
    Number(s),
  );
  if (Number.isNaN(date.getTime())) return null;
  // JS rolls invalid calendar dates over silently (e.g. Feb 31 -> Mar 3).
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Local YYYYMMDD key used in recording file names (never UTC). */
export function recordingDateKey(date: Date): string {
  return formatLocalDate(date).replace(/-/g, '');
}

export interface CallRecordingWindow {
  createdAt: Date;
  endedAt?: Date | null;
  phone?: string | null;
}

export type RecordingMatchReason = 'matched' | 'ambiguous' | 'none';

export interface RecordingMatch {
  file: string | null;
  reason: RecordingMatchReason;
}

/**
 * Pick the recording that belongs to one specific call.
 *
 * Files are filtered by the phone's last 9 digits and by the local date of
 * the call. Among them only files whose embedded timestamp falls into
 * [createdAt - 60s; endedAt + 120s] are accepted; if several files match the
 * window the result is ambiguous and nothing is bound ("don't guess").
 * When the window has no files, the nearest file by time is used if it is a
 * unique closest match.
 */
export function matchRecordingForCall(
  files: string[],
  call: CallRecordingWindow,
): RecordingMatch {
  const phone = String(call.phone || '');
  const last9 = phone.replace(/[^0-9]/g, '').slice(-9);
  const createdAt = new Date(call.createdAt);
  if (last9.length < 9 || Number.isNaN(createdAt.getTime())) {
    return { file: null, reason: 'none' };
  }

  const dateKey = recordingDateKey(createdAt);
  const endedAt = call.endedAt ? new Date(call.endedAt) : null;
  const end =
    endedAt && !Number.isNaN(endedAt.getTime()) && endedAt > createdAt
      ? endedAt
      : createdAt;

  const candidates = files
    .filter((f) => f.endsWith('.wav') && f.includes(last9))
    .map((file) => ({ file, ts: parseRecordingTimestamp(file) }))
    .filter(
      (c): c is { file: string; ts: Date } =>
        !!c.ts && recordingDateKey(c.ts) === dateKey,
    );

  if (candidates.length === 0) return { file: null, reason: 'none' };

  const windowStart = createdAt.getTime() - WINDOW_BEFORE_MS;
  const windowEnd = end.getTime() + WINDOW_AFTER_MS;
  const inWindow = candidates.filter((c) => {
    const t = c.ts.getTime();
    return t >= windowStart && t <= windowEnd;
  });

  if (inWindow.length === 1) {
    return { file: inWindow[0].file, reason: 'matched' };
  }
  if (inWindow.length > 1) {
    return { file: null, reason: 'ambiguous' };
  }

  // No file inside the window: fall back to the nearest one, but only when it
  // is unambiguous (two files equally close must not be guessed).
  const distance = (ts: Date) => {
    const t = ts.getTime();
    if (t < windowStart) return windowStart - t;
    if (t > windowEnd) return t - windowEnd;
    return 0;
  };
  const sorted = [...candidates].sort(
    (a, b) =>
      distance(a.ts) - distance(b.ts) || a.ts.getTime() - b.ts.getTime(),
  );
  if (
    sorted.length > 1 &&
    distance(sorted[0].ts) === distance(sorted[1].ts)
  ) {
    return { file: null, reason: 'ambiguous' };
  }
  return { file: sorted[0].file, reason: 'matched' };
}

/** Convenience wrapper returning only the matched file (or null). */
export function pickRecordingForCall(
  files: string[],
  call: CallRecordingWindow,
): string | null {
  return matchRecordingForCall(files, call).file;
}
