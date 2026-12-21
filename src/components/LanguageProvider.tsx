"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

interface LangContextValue {
  lang: Lang;
  setLang: (next: Lang) => void;
  toggleLang: () => void;
  t: Dictionary;
}

const LangContext = createContext<LangContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLang = "en",
}: {
  children: React.ReactNode;
  initialLang?: Lang;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    const saved = window.localStorage.getItem("inkora_lang");
    if (saved === "hi" || saved === "en") {
      setLangState(saved);
    }
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    window.localStorage.setItem("inkora_lang", next);
    document.cookie = `inkora_lang=${next}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = next === "hi" ? "hi" : "en";
  };

  const toggleLang = () => setLang(lang === "en" ? "hi" : "en");

  return (
    <LangContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        t: getDictionary(lang),
      }}
    >
      {children}
    </LangContext.Provider>
  );
}

export function useLanguage(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
