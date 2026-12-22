'use client';

import { useEffect, useRef } from 'react';

export type UrlFilterValue = string | number | readonly string[] | undefined | null;

/**
 * Stage 6.5: lightweight URL query sync without extra dependencies.
 * Uses history.replaceState so it does not trigger Next.js navigations.
 */

/** Read the given keys from the current URL query (client only). */
export function readUrlFilters<K extends string>(
  keys: readonly K[],
): Partial<Record<K, string>> {
  if (typeof window === 'undefined') return {};
  const sp = new URLSearchParams(window.location.search);
  const out: Partial<Record<K, string>> = {};
  for (const key of keys) {
    const value = sp.get(key);
    if (value !== null) out[key] = value;
  }
  return out;
}

/** Parse a comma-separated URL value into a non-empty string array. */
export function parseUrlList(value: string | undefined | null): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
}

/** Parse a positive page number from the URL (defaults to 1). */
export function parseUrlPage(value: string | undefined | null): number {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

/**
 * Mirror filter state into the URL. Empty values are removed, so the default
 * page URL stays clean. The first render is skipped (state is hydrated from
 * the URL by the page's own mount effect).
 */
export function useUrlFilters(values: Record<string, UrlFilterValue>): void {
  const isFirstRun = useRef(true);
  useEffect(() => {
    // Skip the very first render: pages hydrate their state from the URL in
    // their own mount effect, and we must not erase query params before that.
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    let changed = false;

    for (const [key, value] of Object.entries(values)) {
      let serialized: string;
      if (Array.isArray(value)) {
        serialized = value.filter((v) => String(v).trim() !== '').join(',');
      } else if (value === undefined || value === null) {
        serialized = '';
      } else {
        serialized = String(value);
      }

      const current = sp.get(key) ?? '';
      if (serialized === current) continue;
      if (serialized === '') sp.delete(key);
      else sp.set(key, serialized);
      changed = true;
    }

    if (!changed) return;
    const qs = sp.toString();
    const next = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (next !== currentUrl) {
      window.history.replaceState(window.history.state, '', next);
    }
  });
}
