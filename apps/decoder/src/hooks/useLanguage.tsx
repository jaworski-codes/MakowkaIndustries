import { createContext, useContext } from 'react';
import { type Language, type Strings, strings } from '../data/strings';

const LanguageContext = createContext<Language>('pl');

export const LanguageProvider = LanguageContext.Provider;

export function useLanguage(): { language: Language; t: Strings } {
  const language = useContext(LanguageContext);
  return { language, t: strings[language] };
}
