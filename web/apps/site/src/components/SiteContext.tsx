"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Lang, Theme } from "@idiolect/workbench";

interface SiteContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  theme: Theme;
  toggleTheme: () => void;
}

const SiteContext = createContext<SiteContextValue>({
  lang: "en",
  setLang: () => {},
  theme: "dark",
  toggleTheme: () => {},
});

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("lang", lang === "zh" ? "zh-CN" : "en");
  }, [lang]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  return (
    <SiteContext.Provider value={{ lang, setLang, theme, toggleTheme }}>
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  return useContext(SiteContext);
}
