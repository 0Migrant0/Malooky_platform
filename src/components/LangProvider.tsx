"use client";

import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import { usePathname } from "next/navigation";
import { t as tFn, translate, dirFor, type Dict, type Lang } from "@/lib/i18n";
import { localizedPath, stripLangPrefix } from "@/lib/locale-path";

type LanguageContextValue = {
  lang: Lang;
  t: Dict;
  dir: "rtl" | "ltr";
  tr: (source: string) => string;
  setLanguage: (lang: Lang) => void;
};

const LangCtx = createContext<LanguageContextValue>({
  lang: "ar",
  t: tFn("ar"),
  dir: "rtl",
  tr: (source) => translate("ar", source),
  setLanguage: () => {},
});

export function LangProvider({ children, initialLang = "ar" }: { children: React.ReactNode; initialLang?: Lang }) {
  const pathname = usePathname() || "/";
  const lang = initialLang;

  const setLanguage = useCallback((next: Lang) => {
    localStorage.setItem("malooky.lang", next);
    if (typeof window === "undefined") return;
    const target = localizedPath(next, stripLangPrefix(pathname)) + window.location.search + window.location.hash;
    window.location.assign(target);
  }, [pathname]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dirFor(lang);
    document.documentElement.dataset.lang = lang;
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({ lang, t: tFn(lang), dir: dirFor(lang), tr: (source) => translate(lang, source), setLanguage }),
    [lang, setLanguage],
  );

  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>;
}

export function useLang() {
  return useContext(LangCtx);
}
