"use client";

import React, { useEffect, useState } from "react";
import type { DataBridge } from "../bridge/DataBridge";
import { PRAGMATICS_PRESETS } from "../data/fixtures";
import { DICTIONARIES } from "../i18n";
import type { Lang, PragmaticsAnalysisResponse } from "../types";
import { CustomSelect } from "./CustomSelect";
import { StatusCell } from "./StatusCell";

interface PragmaticsSandboxProps {
  bridge: DataBridge;
  lang: Lang;
  flat?: boolean;
}

export function PragmaticsSandbox({ bridge, lang, flat = false }: PragmaticsSandboxProps) {
  const t = DICTIONARIES[lang].pragmatics;
  const [presetId, setPresetId] = useState(PRAGMATICS_PRESETS[0].id);
  const [text, setText] = useState(PRAGMATICS_PRESETS[0].text);
  const [lexiconText, setLexiconText] = useState(PRAGMATICS_PRESETS[0].lexicon);
  const [maxChars, setMaxChars] = useState(220);
  const [analysis, setAnalysis] = useState<PragmaticsAnalysisResponse | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const handlePreset = (id: string) => {
    setPresetId(id);
    const p = PRAGMATICS_PRESETS.find((x) => x.id === id);
    if (p) {
      setText(p.text);
      setLexiconText(p.lexicon);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const lex = lexiconText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    bridge
      .analyzePragmatics(text, lex, maxChars)
      .then((res) => {
        if (!cancelled) {
          setAnalysis(res);
          setAnalysisError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAnalysisError(err instanceof Error ? err.message : String(err));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bridge, text, lexiconText, maxChars]);

  const hitEntries = Object.entries(analysis?.pragmatics ?? {});

  return (
    <div className={flat ? "id-frame-flat" : "id-frame"}>
      <div className="id-controls-bar">
        <div className="id-field" style={{ minWidth: 240 }}>
          <label className="id-field-label" htmlFor="prag-preset">
            {t.presetLabel}
          </label>
          <CustomSelect
            id="prag-preset"
            ariaLabel={t.presetLabel}
            value={presetId}
            onChange={handlePreset}
            options={PRAGMATICS_PRESETS.map((p) => ({
              value: p.id,
              label: lang === "zh" ? p.label_zh : p.label_en,
            }))}
          />
        </div>

        <div className="id-field" style={{ flex: "1 1 200px" }}>
          <label className="id-field-label" htmlFor="prag-lexicon">
            {t.lexiconLabel}
          </label>
          <input
            id="prag-lexicon"
            type="text"
            className="id-input id-mono"
            value={lexiconText}
            onChange={(e) => setLexiconText(e.target.value)}
          />
        </div>

        <div className="id-field" style={{ width: 130 }}>
          <label className="id-field-label" htmlFor="prag-max">
            {t.maxCharsLabel}
          </label>
          <input
            id="prag-max"
            type="number"
            min={40}
            max={600}
            className="id-input id-mono"
            value={maxChars}
            onChange={(e) => setMaxChars(Number(e.target.value) || 220)}
          />
        </div>
      </div>

      {analysisError && (
        <div style={{ padding: "0.65rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
          <div className="id-banner" data-tone="fail">
            <span className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
              {analysisError}
            </span>
          </div>
        </div>
      )}

      <div className="id-grid-2">
        <div className="id-pane">
          <label className="id-pane-title" htmlFor="prag-input">
            <span>{t.inputLabel}</span>
            <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
              {text.length} chars
            </span>
          </label>
          <textarea
            id="prag-input"
            className="id-textarea id-mono"
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />

          <h4 className="id-pane-title" style={{ marginTop: "1rem" }}>
            <span>{t.hitsHeading}</span>
            <StatusCell tone={hitEntries.length > 0 ? "fail" : "pass"}>
              {hitEntries.length > 0 ? `${hitEntries.length} RULES` : "CLEAN"}
            </StatusCell>
          </h4>
          {hitEntries.length === 0 ? (
            <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--pass)" }}>{t.noHits}</p>
          ) : (
            <div className="id-table-wrap">
              <table className="id-table">
                <thead>
                  <tr>
                    <th>Rule</th>
                    <th>Matched span</th>
                  </tr>
                </thead>
                <tbody>
                  {hitEntries.map(([rule, spans]) => (
                    <tr key={rule}>
                      <td className="id-mono" style={{ color: "var(--fail)", fontWeight: 600 }}>
                        {rule}
                      </td>
                      <td className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                        {spans.join(" | ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="id-pane">
          <h4 className="id-pane-title">
            <span>{t.cleanHeading}</span>
            <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
              response-boundary/v1
            </span>
          </h4>
          <pre className="id-code-well" style={{ marginBottom: "0.9rem" }}>
            {analysis?.boundary.cleaned_text || "(empty)"}
          </pre>

          <div style={{ marginBottom: "0.85rem" }}>
            <div style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: "0.35rem" }}>
              {t.strippedLabel}
            </div>
            {analysis && analysis.boundary.stripped_events.length > 0 ? (
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                {analysis.boundary.stripped_events.map((ev) => (
                  <StatusCell key={ev} tone="warn">
                    {ev}
                  </StatusCell>
                ))}
              </div>
            ) : (
              <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>{t.noStripped}</div>
            )}
          </div>

          <div style={{ marginBottom: "0.85rem" }}>
            <div style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: "0.35rem" }}>
              {t.segmentsHeading} ({analysis?.boundary.segments.length ?? 0})
            </div>
            {(analysis?.boundary.segments ?? []).map((seg, i) => (
              <div
                key={`${i}-${seg.slice(0, 12)}`}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: "0.65rem",
                  fontSize: "var(--text-sm)",
                  padding: "0.52rem 0.78rem",
                  border: "1px solid var(--border-subtle)",
                  borderRadius: "var(--radius-md)",
                  background: "var(--surface-2)",
                  marginBottom: "0.42rem",
                  lineHeight: 1.55,
                }}
              >
                <span
                  className="id-mono"
                  style={{
                    fontSize: "var(--text-xs)",
                    color: "var(--ink-muted)",
                    flexShrink: 0,
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span style={{ color: "var(--ink)", minWidth: 0 }}>{seg}</span>
              </div>
            ))}
          </div>

          <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }} className="id-mono">
            {t.auditHashLabel}: raw={analysis?.boundary.audit.raw_sha256.slice(0, 14)} | clean=
            {analysis?.boundary.audit.cleaned_sha256.slice(0, 14)}
          </div>
        </div>
      </div>
    </div>
  );
}
