"use client";

import React from "react";
import { StudioShell } from "@idiolect/workbench";
import { useSite } from "../../components/SiteContext";
import { SiteHeader } from "../../components/SiteHeader";

export default function PlaygroundPage() {
  const { lang, setLang, theme, toggleTheme } = useSite();

  return (
    <>
      <SiteHeader solid />
      <main className="playground-shell">
        <StudioShell
          lang={lang}
          onLangChange={setLang}
          theme={theme}
          onThemeChange={toggleTheme}
          probeLive
        />
      </main>
    </>
  );
}
