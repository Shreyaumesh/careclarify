"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { LANGUAGE_STORAGE_KEY, isSupportedLanguage, languageLocales, type SupportedLanguage } from "@/lib/language-preference";

const LanguageContext = createContext<SupportedLanguage>("en");
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<SupportedLanguage>("en");
  useEffect(() => {
    const sync = () => {
      const value = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      const nextLanguage = isSupportedLanguage(value) ? value : "en";
      setLanguage(nextLanguage);
      document.documentElement.lang = languageLocales[nextLanguage];
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("careclarify-languagechange", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("careclarify-languagechange", sync);
    };
  }, []);
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}
export const useLanguage = () => useContext(LanguageContext);
