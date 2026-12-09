"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { DataBridge } from "../bridge/DataBridge";
import { DICTIONARIES } from "../i18n";
import type { BridgeMode, Lang, Theme, WorkbenchTab } from "../types";
import { BlindAdjudicationWorkbench } from "./BlindAdjudicationWorkbench";
import { ContextHorizonWorkbench } from "./ContextHorizonWorkbench";
import { DualAxisMutationWorkbench } from "./DualAxisMutationWorkbench";
import { SegmentedControl } from "./SegmentedControl";

export interface StudioShellProps {
  initialTab?: WorkbenchTab;
  lang?: Lang;
  onLangChange?: (lang: Lang) => void;
  theme?: Theme;
  onThemeChange?: (theme: Theme) => void;
  standalone?: boolean;
  embedded?: boolean;
  probeLive?: boolean;
  apiBaseUrl?: string;
}

export function StudioShell({
  initialTab = "horizon",
  lang: controlledLang,
  onLangChange,
  theme: controlledTheme,
  onThemeChange,
  standalone = false,
  embedded = false,
  probeLive = false,
  apiBaseUrl = "",
}: StudioShellProps) {
  const [internalLang, setInternalLang] = useState<Lang>("en");
  const [internalTheme, setInternalTheme] = useState<Theme>("light");
  const [activeTab, setActiveTab] = useState<WorkbenchTab>(initialTab);
  const [mode, setMode] = useState<BridgeMode>("static");
  const [serverVersion, setServerVersion] = useState<string>("0.2.0");

  const lang = controlledLang ?? internalLang;
  const theme = controlledTheme ?? internalTheme;

  const setLang = (next: Lang) => {
    if (onLangChange) onLangChange(next);
    else setInternalLang(next);
  };

  const toggleTheme = () => {
    const next: Theme = theme === "light" ? "dark" : "light";
    if (onThemeChange) onThemeChange(next);
    else setInternalTheme(next);
  };

  const bridge = useMemo(() => new DataBridge("static", apiBaseUrl), [apiBaseUrl]);

  useEffect(() => {
    if (standalone && typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", theme);
    }
  }, [standalone, theme]);

  useEffect(() => {
    if (!probeLive) return;
    let cancelled = false;
    bridge.detectLiveBackend().then(({ mode: detected, health }) => {
      if (!cancelled) {
        setMode(detected);
        if (health?.version) setServerVersion(health.version);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [bridge, probeLive]);

  const t = DICTIONARIES[lang].app;

  return (
    <div className="id-root" data-theme={theme}>
      <div className="id-frame">
        <div className="id-topbar">
          <div className="id-topbar-left">
            {standalone && (
              <div style={{ display: "flex", alignItems: "baseline", gap: "0.65rem" }}>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: "1.2rem",
                    letterSpacing: "-0.03em",
                    color: "var(--ink)",
                  }}
                >
                  {t.brand}
                </span>
                <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                  v{serverVersion}
                </span>
              </div>
            )}

            <SegmentedControl
              ariaLabel="Audit workbench selector"
              value={activeTab}
              onChange={setActiveTab}
              options={[
                { value: "horizon", label: t.tabHorizon },
                { value: "matrix", label: t.tabMatrix },
                { value: "adjudicate", label: t.tabAdjudicate },
              ]}
            />
          </div>

          <div className="id-topbar-right">
            <div className="id-mode-indicator" title={mode === "live" ? t.modeLiveHint : t.modeStaticHint}>
              <span className="id-mode-dot" data-mode={mode} />
              <span>{mode === "live" ? t.modeLive : t.modeStatic}</span>
            </div>

            {standalone && (
              <>
                <SegmentedControl
                  ariaLabel="Language"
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
                  onClick={toggleTheme}
                  aria-label={theme === "light" ? t.darkTheme : t.lightTheme}
                >
                  {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
                </button>
              </>
            )}
          </div>
        </div>

        {activeTab === "horizon" && (
          <ContextHorizonWorkbench bridge={bridge} lang={lang} compact={embedded} />
        )}
        {activeTab === "matrix" && <DualAxisMutationWorkbench bridge={bridge} lang={lang} />}
        {activeTab === "adjudicate" && (
          <BlindAdjudicationWorkbench bridge={bridge} mode={mode} lang={lang} />
        )}

        <div className="id-footer-note">
          <span>{t.syntheticNotice}</span>
          <span className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
            {mode === "live" ? "idiolect serve (stdlib)" : "client deterministic replay"}
          </span>
        </div>
      </div>
    </div>
  );
}
