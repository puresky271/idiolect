"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Moon, Sun } from "lucide-react";
import { SegmentedControl } from "@idiolect/workbench";
import { useSite } from "./SiteContext";

export function SiteHeader({ solid = false }: { solid?: boolean }) {
  const { lang, setLang, theme, toggleTheme } = useSite();
  const pathname = usePathname() || "/";
  const [scrolled, setScrolled] = useState(solid);

  useEffect(() => {
    if (solid) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [solid]);

  const isPlayground = pathname.includes("/playground");
  const isDocs = pathname.includes("/docs");

  return (
    <header className="site-header" data-scrolled={scrolled ? "true" : "false"}>
      <div className="site-header-inner">
        <Link href="/" className="site-wordmark">
          idiolect
        </Link>

        <nav className="site-nav" aria-label="Primary navigation">
          <Link href="/playground" className="site-nav-link" data-active={isPlayground ? "true" : "false"}>
            {lang === "zh" ? "交互工作台" : "Playground"}
          </Link>
          <Link href="/docs" className="site-nav-link" data-active={isDocs ? "true" : "false"}>
            {lang === "zh" ? "文档与复现" : "Docs"}
          </Link>
          <a
            href="https://github.com/puresky271/idiolect"
            target="_blank"
            rel="noreferrer"
            className="site-nav-link site-nav-hide-mobile"
          >
            GitHub
          </a>
        </nav>

        <div className="site-header-actions">
          <SegmentedControl
            ariaLabel="Language selector"
            value={lang}
            onChange={setLang}
            options={[
              { value: "en", label: "EN" },
              { value: "zh", label: "中文" },
            ]}
          />
          <button
            type="button"
            className="id-btn"
            style={{ padding: "0.42rem 0.55rem" }}
            onClick={toggleTheme}
            aria-label={
              lang === "zh"
                ? theme === "light"
                  ? "切换到深色主题"
                  : "切换到浅色主题"
                : theme === "light"
                  ? "Switch to dark theme"
                  : "Switch to light theme"
            }
          >
            {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </div>
    </header>
  );
}
