"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Lock, Minus, Plus } from "lucide-react";
import type { DataBridge } from "../bridge/DataBridge";
import { HORIZON_SCENARIOS, LAYER_ORDER } from "../data/fixtures";
import { DICTIONARIES } from "../i18n";
import type { Lang, SimulateResponse } from "../types";
import { CustomSelect } from "./CustomSelect";
import { SegmentedControl } from "./SegmentedControl";
import { StatusCell } from "./StatusCell";

interface ContextHorizonWorkbenchProps {
  bridge: DataBridge;
  lang: Lang;
  compact?: boolean;
}

export function ContextHorizonWorkbench({
  bridge,
  lang,
  compact = false,
}: ContextHorizonWorkbenchProps) {
  const t = DICTIONARIES[lang].horizon;
  const [scenarioId, setScenarioId] = useState(HORIZON_SCENARIOS[0].id);
  const scenario = useMemo(
    () => HORIZON_SCENARIOS.find((s) => s.id === scenarioId) ?? HORIZON_SCENARIOS[0],
    [scenarioId]
  );

  const [lensId, setLensId] = useState(scenario.lenses[0].id);
  const [promptLocale, setPromptLocale] = useState<Lang>(lang);
  const [budget, setBudget] = useState<number>(scenario.default_budget);
  const [fatigueEnabled, setFatigueEnabled] = useState<boolean>(true);
  const [topicReopen, setTopicReopen] = useState<boolean>(false);
  const [explicitRecall, setExplicitRecall] = useState<boolean>(false);
  const [seenOverrides, setSeenOverrides] = useState<Record<string, number>>({});
  const [result, setResult] = useState<SimulateResponse | null>(null);
  const [simError, setSimError] = useState<string | null>(null);

  useEffect(() => {
    setLensId(scenario.lenses[0].id);
    setBudget(scenario.default_budget);
    setSeenOverrides({});
  }, [scenario]);

  useEffect(() => {
    setPromptLocale(lang);
  }, [lang]);

  const activeLens = useMemo(
    () => scenario.lenses.find((l) => l.id === lensId) ?? scenario.lenses[0],
    [scenario, lensId]
  );

  const activeBlocks = promptLocale === "zh" ? scenario.blocks_zh : scenario.blocks_en;
  const activeFacts = promptLocale === "zh" ? scenario.facts_zh : scenario.facts_en;
  const userMsg = promptLocale === "zh" ? scenario.user_msg_zh : scenario.user_msg_en;

  useEffect(() => {
    let cancelled = false;
    const ledger: Record<string, { seen: number; consumed: number }> = {};
    for (const f of activeFacts) {
      ledger[f.id] = {
        seen: seenOverrides[f.id] ?? f.seen,
        consumed: f.consumed,
      };
    }

    bridge
      .simulateWorkspace({
        actor: scenario.actor,
        user_msg: userMsg,
        locale: promptLocale,
        blocks: activeBlocks,
        evidence_context: activeLens.evidence_context,
        fact_records: activeFacts.map(({ id, text, kind, channel, canonical_key, created_at_ms }) => ({
          id,
          text,
          kind,
          channel,
          canonical_key,
          created_at_ms,
        })),
        injection_ledger: ledger,
        consumption_shadow: {},
        topic_reopen: topicReopen,
        explicit_recall: explicitRecall,
        fatigue_enabled: fatigueEnabled,
        budget_chars: budget,
      })
      .then((res) => {
        if (!cancelled) {
          setResult(res);
          setSimError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setSimError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    bridge,
    scenario,
    activeLens,
    activeBlocks,
    activeFacts,
    userMsg,
    promptLocale,
    budget,
    fatigueEnabled,
    topicReopen,
    explicitRecall,
    seenOverrides,
  ]);

  const evidenceEvicted = Boolean(result?.trace?.trimmed?.includes("on_demand_evidence"));
  const budgetPct =
    scenario.max_slider > 0 ? Math.min(100, Math.max(0, (budget / scenario.max_slider) * 100)) : 0;
  const maxLayerChars = useMemo(() => {
    const vals = Object.values(result?.trace?.chars ?? {});
    return Math.max(1, ...vals);
  }, [result]);

  const adjustSeen = (id: string, delta: number, fallback: number) => {
    setSeenOverrides((prev) => {
      const current = prev[id] ?? fallback;
      return { ...prev, [id]: Math.max(0, Math.min(8, current + delta)) };
    });
  };

  const factStatusLabel = (status: string) => {
    switch (status) {
      case "selected":
        return { text: t.factStatusSelected, tone: "pass" as const };
      case "canonical_dedup":
        return { text: t.factStatusDedup, tone: "na" as const };
      case "fatigue_cooled":
        return { text: t.factStatusCooled, tone: "warn" as const };
      case "budget_dropped":
        return { text: t.factStatusDropped, tone: "fail" as const };
      default:
        return { text: t.factStatusThreshold, tone: "na" as const };
    }
  };

  return (
    <div>
      {!compact && (
        <div className="id-wb-head">
          <div>
            <h2 className="id-wb-title">{t.heading}</h2>
            <p className="id-wb-desc">{t.summary}</p>
          </div>
          <SegmentedControl
            ariaLabel={t.localeToggle}
            value={promptLocale}
            onChange={setPromptLocale}
            options={[
              { value: "en", label: "EN prompt" },
              { value: "zh", label: "ZH prompt" },
            ]}
          />
        </div>
      )}

      {/* Primary Interactive Controls */}
      <div className="id-controls-bar">
        <div className="id-field" style={{ minWidth: 220 }}>
          <label className="id-field-label" htmlFor="horizon-scenario">
            {t.scenarioLabel}
          </label>
          <CustomSelect
            id="horizon-scenario"
            ariaLabel={t.scenarioLabel}
            value={scenarioId}
            onChange={setScenarioId}
            options={HORIZON_SCENARIOS.map((s) => ({
              value: s.id,
              label: lang === "zh" ? s.label_zh : s.label_en,
            }))}
          />
        </div>

        {scenario.lenses.length > 1 && (
          <div className="id-field" style={{ minWidth: 220 }}>
            <label className="id-field-label" htmlFor="horizon-lens">
              {t.observerLens}
            </label>
            <CustomSelect
              id="horizon-lens"
              ariaLabel={t.observerLens}
              value={lensId}
              onChange={setLensId}
              options={scenario.lenses.map((l) => ({
                value: l.id,
                label: lang === "zh" ? l.label_zh : l.label_en,
              }))}
            />
          </div>
        )}

        <div className="id-field" style={{ flex: "1 1 240px", maxWidth: 340 }}>
          <label
            className="id-field-label"
            htmlFor="horizon-budget"
            style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem" }}
          >
            <span>{t.budgetLabel}</span>
            <span className="id-mono" style={{ color: evidenceEvicted ? "var(--fail)" : "var(--ink)" }}>
              {budget === 0 ? t.budgetUnlimited : `${budget} ${t.charsUnit}`}
            </span>
          </label>
          <input
            id="horizon-budget"
            type="range"
            className="id-range"
            data-alert={evidenceEvicted ? "true" : "false"}
            min={0}
            max={scenario.max_slider}
            step={50}
            value={budget}
            style={{ ["--range-pct" as string]: `${budgetPct}%` }}
            onChange={(e) => setBudget(Number(e.target.value))}
          />
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.9rem", alignItems: "center" }}>
          <label className="id-switch">
            <input
              type="checkbox"
              checked={fatigueEnabled}
              onChange={(e) => setFatigueEnabled(e.target.checked)}
            />
            <span>{t.fatigueToggle}</span>
          </label>
          <label className="id-switch">
            <input
              type="checkbox"
              checked={topicReopen}
              onChange={(e) => setTopicReopen(e.target.checked)}
            />
            <span>{t.topicReopenToggle}</span>
          </label>
          {!compact && (
            <label className="id-switch">
              <input
                type="checkbox"
                checked={explicitRecall}
                onChange={(e) => setExplicitRecall(e.target.checked)}
              />
              <span>{t.explicitRecallToggle}</span>
            </label>
          )}
        </div>
      </div>

      {simError && (
        <div style={{ padding: "0.75rem 1.5rem", borderBottom: "1px solid var(--border)" }}>
          <div className="id-banner" data-tone="fail">
            <span className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
              {simError}
            </span>
          </div>
        </div>
      )}

      {/* Live Metrics Strip */}
      <div className="id-metrics-strip">
        <div className="id-metric-cell">
          <div className="id-metric-label">{t.promptCharsTotal}</div>
          <div className="id-metric-value">
            {result ? result.trace.total_chars : 0}
            {budget > 0 && (
              <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)", fontWeight: 400 }}>
                {" "}
                / {budget}
              </span>
            )}
          </div>
        </div>
        <div className="id-metric-cell">
          <div className="id-metric-label">{t.trimmedLayersCount}</div>
          <div
            className="id-metric-value"
            style={{ color: result && result.trace.trimmed.length > 0 ? "var(--fail)" : "var(--pass)" }}
          >
            {result ? result.trace.trimmed.length : 0}
          </div>
        </div>
        <div className="id-metric-cell">
          <div className="id-metric-label">{t.fatigueDecayedCount}</div>
          <div className="id-metric-value">
            {result
              ? result.fact_trace.fatigue_decayed_count + result.fact_trace.fatigue_cooled_count
              : 0}
          </div>
        </div>
        <div className="id-metric-cell">
          <div className="id-metric-label">{t.canonicalDedupCount}</div>
          <div className="id-metric-value">
            {result ? result.fact_trace.canonical_duplicate_count : 0}
          </div>
        </div>
      </div>

      {/* Two-Column Instrument Body */}
      <div className="id-grid-2">
        {/* Left Pane: 12-Layer Stack + Injection Fatigue Fact Table */}
        <div className="id-pane">
          <h3 className="id-pane-title">
            <span>{t.layersHeading}</span>
          </h3>
          <div className="id-layer-list">
            {LAYER_ORDER.map((layerKey, index) => {
              const chars = result?.trace?.chars?.[layerKey] ?? 0;
              const isPinned = result?.trace?.pinned?.includes(layerKey) ?? false;
              const isTrimmed = result?.trace?.trimmed?.includes(layerKey) ?? false;
              const isActive = result?.trace?.layers?.includes(layerKey) ?? false;
              const state = isTrimmed ? "evicted" : isActive ? "active" : "empty";
              const widthPct = chars > 0 ? Math.max(4, Math.round((chars / maxLayerChars) * 100)) : 0;

              return (
                <div key={layerKey} className="id-layer-row" data-state={state}>
                  <span className="id-layer-idx">{String(index + 1).padStart(2, "0")}</span>
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="id-mono"
                      style={{
                        fontSize: "var(--text-sm)",
                        fontWeight: isActive || isTrimmed ? 600 : 400,
                        color: isTrimmed ? "var(--fail)" : "var(--ink)",
                        textDecoration: isTrimmed ? "line-through" : "none",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {layerKey}
                    </div>
                    {chars > 0 && (
                      <div className="id-layer-bar-track">
                        <div className="id-layer-bar-fill" style={{ width: `${widthPct}%` }} />
                      </div>
                    )}
                  </div>
                  <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                    {chars > 0 ? `${chars}` : "0"}
                  </span>
                  <div>
                    {isPinned ? (
                      <StatusCell tone="accent">
                        <Lock size={11} aria-hidden="true" />
                        {t.layerPinned}
                      </StatusCell>
                    ) : isTrimmed ? (
                      <StatusCell tone="fail">{t.layerEvicted}</StatusCell>
                    ) : isActive ? (
                      <StatusCell tone="pass">{t.layerActive}</StatusCell>
                    ) : (
                      <StatusCell tone="na">0</StatusCell>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Fact Workspace & Injection Fatigue Ledger */}
          <h3 className="id-pane-title" style={{ marginTop: "1.5rem" }}>
            <span>{t.factsHeading}</span>
          </h3>
          <div className="id-table-wrap">
            <table className="id-table">
              <thead>
                <tr>
                  <th>ID / Canonical key</th>
                  <th>{t.factSeen}</th>
                  <th>{t.factMultiplier}</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {activeFacts.map((fact) => {
                  const traceRow = result?.fact_trace.facts.find((r) => r.id === fact.id);
                  const currentSeen = seenOverrides[fact.id] ?? fact.seen;
                  const statusMeta = factStatusLabel(traceRow?.status ?? "selected");
                  return (
                    <tr key={fact.id}>
                      <td>
                        <div className="id-mono" style={{ fontSize: "var(--text-xs)", fontWeight: 600 }}>
                          {fact.id}
                        </div>
                        <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                          {fact.canonical_key}
                        </div>
                      </td>
                      <td>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                          <button
                            type="button"
                            className="id-btn"
                            aria-label={`Decrease seen for ${fact.id}`}
                            style={{ padding: "0.2rem 0.35rem" }}
                            onClick={() => adjustSeen(fact.id, -1, fact.seen)}
                          >
                            <Minus size={12} />
                          </button>
                          <span className="id-mono" style={{ minWidth: 18, textAlign: "center" }}>
                            {currentSeen}
                          </span>
                          <button
                            type="button"
                            className="id-btn"
                            aria-label={`Increase seen for ${fact.id}`}
                            style={{ padding: "0.2rem 0.35rem" }}
                            onClick={() => adjustSeen(fact.id, 1, fact.seen)}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </td>
                      <td className="id-mono">
                        {traceRow ? `${traceRow.fatigue_multiplier.toFixed(2)}x` : "1.00x"}
                      </td>
                      <td>
                        <StatusCell tone={statusMeta.tone}>{statusMeta.text}</StatusCell>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Pane: Tri-state Epistemic Horizon + Boundary Verdict + Compiled Prompt */}
        <div className="id-pane">
          <h3 className="id-pane-title">
            <span>{t.evidenceHeading}</span>
            <StatusCell tone={evidenceEvicted ? "fail" : "pass"}>
              {result ? (evidenceEvicted
                ? (lang === "zh" ? "证据层已裁剪" : "Evidence evicted")
                : (lang === "zh" ? "证据层未裁剪" : "No evidence eviction")) : "…"}
            </StatusCell>
          </h3>

          <div
            className="id-banner"
            data-tone={evidenceEvicted ? "fail" : "pass"}
            style={{ marginBottom: "1rem" }}
          >
            {evidenceEvicted ? (
              <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            )}
            <span>{evidenceEvicted ? t.evictedHorizonAlert : t.boundaryHealthy}</span>
          </div>

          <div
            style={{
              opacity: evidenceEvicted ? 0.55 : 1,
              transition: "opacity 180ms var(--ease-out)",
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            {(
              [
                ["current", t.evidenceCurrent, "pass", activeLens.evidence_context.current],
                ["history", t.evidenceHistory, "warn", activeLens.evidence_context.history],
                ["unknown", t.evidenceUnknown, "na", activeLens.evidence_context.unknown],
              ] as const
            ).map(([bucket, label, tone, items]) => (
              <div
                key={bucket}
                style={{
                  padding: "0.75rem 0",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ marginBottom: "0.45rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <StatusCell tone={evidenceEvicted ? "fail" : tone}>{label}</StatusCell>
                  <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                    {items.length}
                  </span>
                </div>
                {items.map((item) => (
                  <div
                    key={item.evidence_id}
                    style={{
                      display: "flex",
                      gap: "0.6rem",
                      fontSize: "var(--text-sm)",
                      marginTop: "0.35rem",
                      textDecoration: evidenceEvicted ? "line-through" : "none",
                    }}
                  >
                    <span className="id-mono" style={{ color: "var(--ink-muted)", flexShrink: 0 }}>
                      {item.evidence_id}
                    </span>
                    <span style={{ color: "var(--ink)" }}>{item.text}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Prompt Boundary Checks */}
          <h3 className="id-pane-title" style={{ marginTop: "1.25rem" }}>
            <span>{t.boundaryHeading}</span>
          </h3>
          <div className="id-table-wrap" style={{ marginBottom: "1.25rem" }}>
            <table className="id-table">
              <thead>
                <tr>
                  <th>Check</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(result?.boundary_summary.checks ?? []).map((chk) => (
                  <tr key={chk.check}>
                    <td>
                      <div className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                        {chk.check}
                      </div>
                      {chk.reason && (
                        <div
                          style={{
                            fontSize: "var(--text-xs)",
                            color: chk.status === "fail" ? "var(--fail)" : "var(--ink-muted)",
                          }}
                        >
                          {lang === "en" && chk.reason === "任务没有隐藏值"
                            ? "No hidden values in this task"
                            : chk.reason}
                        </div>
                      )}
                    </td>
                    <td>
                      <StatusCell
                        tone={
                          chk.status === "pass"
                            ? "pass"
                            : chk.status === "fail"
                              ? "fail"
                              : chk.status === "needs_review"
                                ? "warn"
                                : "na"
                        }
                      >
                        {chk.status.toUpperCase()}
                      </StatusCell>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!compact && (
            <>
              <h3 className="id-pane-title">
                <span>{t.compiledPromptHeading}</span>
                <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                  {result ? `${result.messages.length} messages` : ""}
                </span>
              </h3>
              <pre className="id-code-well" style={{ maxHeight: 240 }}>
                {result
                  ? result.messages
                      .map((m, idx) => `[${idx + 1}:${m.role}]\n${m.content}`)
                      .join("\n\n---\n\n")
                  : ""}
              </pre>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
