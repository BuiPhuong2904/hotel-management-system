import { useCallback, useMemo, useState } from 'react';
import LanguageContext from './languageStateContext';
import { customerTranslations } from '../utils/customerTranslations';

const STORAGE_KEY = 'grand_hotel_lang';

function getInitialLanguage() {
  try {
    const savedLanguage = window.localStorage.getItem(STORAGE_KEY);
    return savedLanguage === 'en' || savedLanguage === 'vi' ? savedLanguage : 'vi';
  } catch {
    return 'vi';
  }
}

function findTranslation(dictionary, key) {
  if (Object.prototype.hasOwnProperty.call(dictionary, key)) {
    return dictionary[key];
  }
  for (const value of Object.values(dictionary)) {
    if (value && typeof value === 'object') {
      const result = findTranslation(value, key);
      if (result !== undefined) return result;
    }
  }
  return undefined;
}

function findSourceKey(dictionary, translatedText) {
  for (const [key, value] of Object.entries(dictionary)) {
    if (value === translatedText) return key;
    if (value && typeof value === 'object') {
      const result = findSourceKey(value, translatedText);
      if (result !== undefined) return result;
    }
  }
  return undefined;
}

export function LanguageProvider({ children }) {
  const [lang, setLanguage] = useState(getInitialLanguage);

  const setLang = useCallback((nextLanguage) => {
    if (nextLanguage !== 'vi' && nextLanguage !== 'en') return;
    setLanguage(nextLanguage);
    try {
      window.localStorage.setItem(STORAGE_KEY, nextLanguage);
    } catch {
      // The in-memory language remains usable when storage is unavailable.
    }
  }, []);

  const toggleLang = useCallback(() => setLang(lang === 'vi' ? 'en' : 'vi'), [lang, setLang]);
  const t = useCallback((key, params = {}) => {
    const languageDictionary = customerTranslations[lang] || customerTranslations.vi;
    const fallbackDictionary = customerTranslations.vi;
    const sourceKey = findSourceKey(customerTranslations.en, key)
      ?? findSourceKey(customerTranslations.vi, key)
      ?? key;
    const translated = findTranslation(languageDictionary, sourceKey)
      ?? findTranslation(fallbackDictionary, sourceKey)
      ?? key;
    return String(translated).replace(/\{\{(\w+)\}\}/g, (match, name) => (
      Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
    ));
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, toggleLang, t }), [lang, setLang, toggleLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

