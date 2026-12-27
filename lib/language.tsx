// The language the customer chose with the button in the header. Texts are written in
// English in the screens; lib/arabic.ts has the Arabic for each. A text without one,
// such as a product name, stays in English.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ARABIC } from './arabic';
import { getItem, setItem } from './storage';

export type Language = 'en' | 'ar';

/** Translates a text. `{name}` in it is replaced by the value given for `name`. */
export type Translate = (text: string, values?: Record<string, string | number>) => string;

type LanguageValue = { language: Language; t: Translate; toggleLanguage: () => void };

const KEY = 'bp_language';

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>('en');

  useEffect(() => {
    getItem(KEY).then(saved => {
      if (saved === 'ar') setLanguage('ar');
    });
  }, []);

  const toggleLanguage = useCallback(() => {
    const next = language === 'en' ? 'ar' : 'en';
    setLanguage(next);
    setItem(KEY, next);
  }, [language]);

  const value = useMemo(() => {
    const t: Translate = (text, values = {}) =>
      ((language === 'ar' && ARABIC[text]) || text).replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all));
    return { language, t, toggleLanguage };
  }, [language, toggleLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within a LanguageProvider');
  return ctx;
}
