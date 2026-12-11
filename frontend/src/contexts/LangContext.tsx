'use client';

import React, { createContext, useContext, useCallback } from 'react';
import { uz } from '@/i18n';

interface LangCtx {
  lang: string;
  setLang: (l: string) => void;
  t: (key: string) => string;
}

const LangContext = createContext<LangCtx>({
  lang: 'uz',
  setLang: () => {},
  t: (k) => k,
});

export type Lang = 'uz';

export function LangProvider({ children }: { children: React.ReactNode }) {
  const t = useCallback(
    (key: string): string => (uz as Record<string, string>)[key] ?? key,
    [],
  );

  return (
    <LangContext.Provider value={{ lang: 'uz', setLang: () => {}, t }}>
      {children}
    </LangContext.Provider>
  );
}

export const useT = () => useContext(LangContext).t;
export const useLang = () => useContext(LangContext);
