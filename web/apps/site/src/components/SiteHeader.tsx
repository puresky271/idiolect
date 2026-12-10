"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Moon, Sun } from "lucide-react";
import { useSite } from "./SiteContext";

export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: "block" }}
    >
      <defs>
        <linearGradient id="id-nav-wave" x1="0%" y1="50%" x2="100%" y2="50%">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="65%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#22C3F1" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="97" height="97" rx="22" fill="#0B111E" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
      {/* Cobalt-cyan wave (beneath ring & inner lancet tip) */}
      <path
        d="M 42.5 50 H 48 C 50 50 51 44 53 44 C 55 44 56 58 58 58 C 60 58 61.5 38 63.5 38 C 65.5 38 67 58.5 69 58.5 C 71 58.5 72 44.5 74 44.5 C 75.5 44.5 76.5 50 78.5 50 H 82"
        stroke="url(#id-nav-wave)"
        strokeWidth="4.2"
        strokeLinecap="butt"
        strokeLinejoin="round"
      />
      {/* Bold ring + square cardinal ticks */}
      <circle cx="62" cy="50" r="20.5" stroke="#F8FAFC" strokeWidth="4.4" />
      {/* Three thick converging flat-ended bars + inner lancet tip */}
      <path d="M 11 38.5 L 32 38.5 C 37 38.5 40 41 42.5 46.5 L 38.5 46.5 C 36.5 44 34 43.5 30.5 43.5 L 11 43.5 Z" fill="#F8FAFC" />
      <path d="M 11 61.5 L 32 61.5 C 37 61.5 40 59 42.5 53.5 L 38.5 53.5 C 36.5 56 34 56.5 30.5 56.5 L 11 56.5 Z" fill="#F8FAFC" />
      <path d="M 11 47.2 L 42.2 47.2 Q 44.4 49.3 48 50 Q 44.4 50.7 42.2 52.8 L 11 52.8 Z" fill="#F8FAFC" />
      <rect x="59.8" y="21.5" width="4.4" height="13" fill="#F8FAFC" />
      <rect x="59.8" y="65.5" width="4.4" height="13" fill="#F8FAFC" />
      <rect x="81" y="47.8" width="9" height="4.4" fill="#F8FAFC" />
    </svg>
  );
}

export function SiteHeader({ solid = false }: { solid?: boolean }) {
  const { lang, setLang, theme, toggleTheme } = useSite();
  const pathname = usePathname() || "/";
  const [scrolled, setScrolled] = useState(solid);

  useEffect(() => {
    if (solid) {
      setScrolled(true);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [solid]);

  const isPlayground = pathname.includes("/playground");
  const isDocs = pathname.includes("/docs");
  const isPaper = pathname.includes("/paper");
  const isZh = lang === "zh";

  return (
    <header className="site-header" data-scrolled={scrolled ? "true" : "false"}>
      <div className="site-header-inner">
        <div className="site-header-left">
          <Link href="/" className="site-brand" aria-label="idiolect home">
            <BrandMark size={24} />
            <span className="site-wordmark">idiolect</span>
          </Link>

          <nav className="site-nav" aria-label="Primary navigation">
            <Link href="/#leaderboard" className="site-nav-link site-nav-hide-mobile">
              {isZh ? "实测榜单" : "Leaderboard"}
            </Link>
            <Link href="/paper" className="site-nav-link" data-active={isPaper ? "true" : "false"}>
              {isZh ? "技术报告" : "Paper"}
            </Link>
            <Link href="/#benchmarks" className="site-nav-link site-nav-hide-mobile">
              {isZh ? "离线套件" : "Harness"}
            </Link>
            <Link href="/#architecture" className="site-nav-link site-nav-hide-mobile">
              {isZh ? "架构" : "Architecture"}
            </Link>
            <Link href="/playground" className="site-nav-link site-nav-hide-mobile" data-active={isPlayground ? "true" : "false"}>
              {isZh ? "工作台" : "Studio"}
            </Link>
            <Link href="/docs" className="site-nav-link" data-active={isDocs ? "true" : "false"}>
              {isZh ? "文档" : "Docs"}
            </Link>
          </nav>
        </div>

        <div className="site-header-actions">
          <button
            type="button"
            className="site-icon-pill"
            onClick={() => setLang(isZh ? "en" : "zh")}
            aria-label={isZh ? "Switch to English" : "切换到简体中文"}
          >
            <span className="id-mono" style={{ fontSize: "0.78rem", fontWeight: 500 }}>
              {isZh ? "EN" : "中文"}
            </span>
          </button>

          <button
            type="button"
            className="site-icon-pill"
            onClick={toggleTheme}
            aria-label={
              isZh
                ? theme === "dark"
                  ? "切换到浅色主题"
                  : "切换到深色主题"
                : theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
            }
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          <a
            href="https://github.com/puresky271/idiolect"
            target="_blank"
            rel="noreferrer"
            className="site-pill-ghost site-nav-hide-mobile"
          >
            <span>GitHub</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>

          <Link href="/playground" className="site-pill-primary">
            {isZh ? "启动工作台" : "Open Studio"}
          </Link>
        </div>
      </div>
    </header>
  );
}
