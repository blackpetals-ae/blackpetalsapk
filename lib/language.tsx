// The app is in English: the language button was removed. Screens still get their texts
// through `t`, and lib/arabic.ts keeps the Arabic for each, so a switch can come back.

import React, { createContext, useContext } from 'react';
import { ARABIC } from './arabic';

export type Language = 'en' | 'ar';

/** Translates a text. `{name}` in it is replaced by the value given for `name`. */
export type Translate = (text: string, values?: Record<string, string | number>) => string;

type LanguageValue = { language: Language; t: Translate };

const valueFor = (language: Language): LanguageValue => ({
  language,
  t: (text, values = {}) =>
    ((language === 'ar' && ARABIC[text]) || text).replace(/\{(\w+)\}/g, (all, name) => String(values[name] ?? all)),
});

// Also for phones where Arabic was chosen before: they have no button to change it back.
const ENGLISH = valueFor('en');

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  return <LanguageContext.Provider value={ENGLISH}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within a LanguageProvider');
  return ctx;
}
