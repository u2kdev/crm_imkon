'use client';

import { useEffect, useState } from 'react';

/**
 * Hook to detect mobile breakpoint (max-width: 767px).
 * Returns null during SSR / first render, then true/false.
 */
export function useIsMobile(): boolean | null {
  const [isMobile, setIsMobile] = useState<boolean | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return isMobile;
}