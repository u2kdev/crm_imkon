export function safeNum(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function formatNumber(v: number | string | null | undefined): string {
  return safeNum(v).toLocaleString('uz-UZ');
}

/** Compact money formatting: 1 250 000 -> 1.3M, 1200000000 -> 1.2B */
export function formatMoney(v: number | string | null | undefined): string {
  const n = safeNum(v);
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)} mlrd`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(1)} mln`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(1)} ming`;
  return `${sign}${abs.toLocaleString('uz-UZ')}`;
}

export function formatPercent(v: number | string | null | undefined, digits = 1): string {
  const n = safeNum(v);
  return `${n.toFixed(digits)}%`;
}

export function percentOf(part: number | string, total: number | string): number {
  const t = safeNum(total);
  if (t <= 0) return 0;
  return Math.max(0, Math.min(100, (safeNum(part) / t) * 100));
}

export function timeAgo(iso?: string | null): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return '';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'hozirgina';
  if (mins < 60) return `${mins} daq oldin`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} soat oldin`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} kun oldin`;
  return formatDateShort(iso);
}

const MONTHS_SHORT = [
  'yan', 'fev', 'mar', 'apr', 'may', 'iyn',
  'iyl', 'avg', 'sen', 'okt', 'noy', 'dek',
];

export function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function compactDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Build a continuous daily series for the last `days` days, merging sparse API data. */
export function buildDailySeries(
  rows: Array<{ date: string; count: number | string }> | undefined | null,
  days = 14,
): Array<{ date: string; label: string; count: number }> {
  const map = new Map<string, number>();
  (rows || []).forEach((r) => {
    const key = String(r.date || '').slice(0, 10);
    if (key) map.set(key, (map.get(key) || 0) + safeNum(r.count));
  });
  const out: Array<{ date: string; label: string; count: number }> = [];
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push({ date: key, label: compactDayLabel(d.toISOString()), count: map.get(key) || 0 });
  }
  return out;
}

export function initials(name?: string | null): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
}
