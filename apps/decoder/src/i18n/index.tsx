import { createContext, ReactNode, useContext, useMemo, useState } from 'react';
import { en } from './en';
import { pl, type Dictionary } from './pl';
import { uk } from './uk';

export type { Dictionary };
export type Language = 'pl' | 'uk' | 'en';

const dictionaries: Record<Language, Dictionary> = { pl, uk, en };

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Dictionary;
};

const LanguageContext = createContext<LanguageContextValue>({
  language: 'pl',
  setLanguage: () => {},
  t: pl,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('pl');
  const value = useMemo(() => ({ language, setLanguage, t: dictionaries[language] }), [language]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function useT(): Dictionary {
  return useContext(LanguageContext).t;
}

export function alertText(t: Dictionary, code: number): string {
  return (t.alerts as Record<number, string>)[code] ?? t.unknownAlert;
}
