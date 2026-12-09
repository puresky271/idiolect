"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Download, Eye, EyeOff, Save, X } from "lucide-react";
import type { DataBridge } from "../bridge/DataBridge";
import { ADJUDICATION_QUEUE, BLIND_AB_PAIRS } from "../data/fixtures";
import { detectPragmaticsLocal } from "../engine/simulator";
import { DICTIONARIES } from "../i18n";
import type { BridgeMode, HumanDecision, IrrMetrics, Lang } from "../types";
import { SegmentedControl } from "./SegmentedControl";
import { StatusCell } from "./StatusCell";

interface BlindAdjudicationWorkbenchProps {
  bridge: DataBridge;
  mode: BridgeMode;
  lang: Lang;
}

type AdjTab = "queue" | "blind" | "irr";

const INITIAL_DECISIONS: Record<string, HumanDecision> = {};

function fmtStat(val: number | null): string {
  return val === null || Number.isNaN(val) ? "N/A" : val.toFixed(3);
}

export function BlindAdjudicationWorkbench({ bridge, mode, lang }: BlindAdjudicationWorkbenchProps) {
  const t = DICTIONARIES[lang].adjudicate;
  const [subTab, setSubTab] = useState<AdjTab>("queue");

  // Queue state
  const [activeIdx, setActiveIdx] = useState(0);
  const [decisions, setDecisions] = useState<Record<string, HumanDecision>>(INITIAL_DECISIONS);
  const [oracleOpen, setOracleOpen] = useState<Record<string, boolean>>({});
  const [oracleEverRevealed, setOracleEverRevealed] = useState<Record<string, boolean>>({});
  const [saveNotice, setSaveNotice] = useState<string>("");

  // Blind A/B state
  const [abPicks, setAbPicks] = useState<Record<string, "left" | "right" | "tie">>({});
  const [abRevealed, setAbRevealed] = useState(false);

  // Live IRR metrics
  const [irr, setIrr] = useState<IrrMetrics | null>(null);
  const [irrError, setIrrError] = useState<string | null>(null);
  const [saveTone, setSaveTone] = useState<"pass" | "fail">("pass");

  const currentItem = ADJUDICATION_QUEUE[activeIdx] ?? ADJUDICATION_QUEUE[0];
  const currentDecision = decisions[currentItem.id];
  const currentDecided = currentDecision?.status === "pass" || currentDecision?.status === "fail";

  const resolvedCount = useMemo(
    () =>
      Object.values(decisions).filter((d) => d.status === "pass" || d.status === "fail").length,
    [decisions]
  );

  const recordDecision = useCallback(
    (status: "pass" | "fail" | "deferred") => {
      const itemId = currentItem.id;
      setDecisions((prev) => ({
        ...prev,
        [itemId]: {
          status,
          note: prev[itemId]?.note ?? "",
          oracle_revealed: Boolean(oracleEverRevealed[itemId]),
          timestamp: new Date().toISOString(),
        },
      }));
      if (activeIdx < ADJUDICATION_QUEUE.length - 1) {
        setActiveIdx((i) => Math.min(ADJUDICATION_QUEUE.length - 1, i + 1));
      }
    },
    [currentItem.id, oracleEverRevealed, activeIdx]
  );

  const updateNote = (note: string) => {
    const itemId = currentItem.id;
    setDecisions((prev) => ({
      ...prev,
      [itemId]: {
        status: prev[itemId]?.status ?? "deferred",
        note,
        oracle_revealed: Boolean(oracleEverRevealed[itemId]),
        timestamp: new Date().toISOString(),
      },
    }));
  };

  const toggleOracle = () => {
    const itemId = currentItem.id;
    const nextOpen = !oracleOpen[itemId];
    setOracleOpen((prev) => ({ ...prev, [itemId]: nextOpen }));
    if (nextOpen) {
      setOracleEverRevealed((prev) => ({ ...prev, [itemId]: true }));
      setDecisions((prev) =>
        prev[itemId] ? { ...prev, [itemId]: { ...prev[itemId], oracle_revealed: true } } : prev
      );
    }
  };

  // Keyboard shortcuts (active only on queue tab and outside text inputs)
  useEffect(() => {
    if (subTab !== "queue") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      if (e.key === "1") {
        e.preventDefault();
        recordDecision("pass");
      } else if (e.key === "2") {
        e.preventDefault();
        recordDecision("fail");
      } else if (e.key === "3") {
        e.preventDefault();
        recordDecision("deferred");
      } else if (e.key.toLowerCase() === "j") {
        e.preventDefault();
        setActiveIdx((i) => Math.min(ADJUDICATION_QUEUE.length - 1, i + 1));
      } else if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [subTab, recordDecision]);

  // Recompute IRR & EvalGen alignment whenever decisions change
  useEffect(() => {
    let cancelled = false;
    const raterA: string[] = [];
    const raterB: string[] = [];
    const completeTriplets: string[][] = [];
    const rowA: Array<string | null> = [];
    const rowB: Array<string | null> = [];
    const rowC: Array<string | null> = [];
    const humanMap: Record<string, string> = {};
    const autoMap: Record<string, string> = {};

    for (const item of ADJUDICATION_QUEUE) {
      const key = `${item.task_id}:${item.check}`;
      autoMap[key] = item.auto_verdict;
      const dec = decisions[item.id];
      const valA = dec && (dec.status === "pass" || dec.status === "fail") ? dec.status : null;
      if (valA) {
        humanMap[key] = valA;
        raterA.push(valA);
        raterB.push(item.rater_b_verdict);
        if (item.rater_c_verdict) {
          completeTriplets.push([valA, item.rater_b_verdict, item.rater_c_verdict]);
        }
      }
      rowA.push(valA);
      rowB.push(item.rater_b_verdict);
      rowC.push(item.rater_c_verdict);
    }

    bridge
      .computeIrr(raterA, raterB, completeTriplets, [rowA, rowB, rowC], humanMap, autoMap)
      .then((metrics) => {
        if (!cancelled) {
          setIrr(metrics);
          setIrrError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setIrrError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [bridge, decisions]);

  const handleSaveLabels = async () => {
    const labels = ADJUDICATION_QUEUE.flatMap((item) => {
      const d = decisions[item.id];
      if (!d || (d.status !== "pass" && d.status !== "fail")) return [];
      return [
        {
          task_id: item.task_id,
          check: item.check,
          status: d.status,
          note: d.note,
          oracle_revealed: d.oracle_revealed,
        },
      ];
    });
    if (labels.length === 0) return;

    const autoVerdicts: Record<string, string> = {};
    for (const item of ADJUDICATION_QUEUE) {
      autoVerdicts[`${item.task_id}:${item.check}`] = item.auto_verdict;
    }

    const allBlind = labels.every((l) => !l.oracle_revealed);
    const doc = {
      schema_version: "labels/v1",
      labeler: "studio-auditor",
      blind: allBlind,
      labels,
    };

    try {
      const res = await bridge.saveAdjudication(doc, autoVerdicts, "studio-review", "labels.json");
      setSaveTone("pass");
      if (res.mode === "live" && res.saved_path) {
        setSaveNotice(`${t.savedLiveMsg} ${res.saved_path} (blind=${String(allBlind)})`);
      } else {
        setSaveNotice(`${t.exportedStaticMsg} (blind=${String(allBlind)})`);
      }
    } catch (err) {
      setSaveTone("fail");
      setSaveNotice(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div>
      <div className="id-wb-head">
        <div>
          <h2 className="id-wb-title">{t.heading}</h2>
          <p className="id-wb-desc">{t.summary}</p>
        </div>
        <SegmentedControl
          ariaLabel="Adjudication sub-view"
          value={subTab}
          onChange={setSubTab}
          options={[
            { value: "queue", label: t.subQueue },
            { value: "blind", label: t.subBlindAb },
            { value: "irr", label: t.subIrr },
          ]}
        />
      </div>

      {subTab === "queue" && (
        <>
          <div className="id-controls-bar" style={{ justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: "1.25rem", alignItems: "center", flexWrap: "wrap" }}>
              <span className="id-mono" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                {t.queueProgress}: {resolvedCount} / {ADJUDICATION_QUEUE.length}
              </span>
              <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
                {t.shortcutsHint}
              </span>
            </div>
            <button
              type="button"
              className="id-btn id-btn-primary"
              disabled={resolvedCount === 0}
              onClick={handleSaveLabels}
            >
              {mode === "live" ? <Save size={14} aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
              {mode === "live" ? t.saveLabelsBtn : t.exportLabelsBtn}
            </button>
          </div>

          {saveNotice && (
            <div style={{ padding: "0.75rem 1.5rem", borderBottom: "1px solid var(--border)" }}>
              <div className="id-banner" data-tone={saveTone}>
                <Check size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                  {saveNotice}
                </span>
              </div>
            </div>
          )}

          <div className="id-grid-2">
            {/* Left Queue List */}
            <div className="id-pane">
              <div className="id-table-wrap">
                <table className="id-table">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Check</th>
                      <th>Auto</th>
                      <th>Human</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ADJUDICATION_QUEUE.map((item, idx) => {
                      const dec = decisions[item.id];
                      const active = idx === activeIdx;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setActiveIdx(idx)}
                          style={{
                            cursor: "pointer",
                            background: active ? "var(--accent-tint)" : undefined,
                          }}
                        >
                          <td className="id-mono" style={{ fontWeight: 600 }}>
                            {item.task_id}
                          </td>
                          <td className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                            {item.check}
                          </td>
                          <td>
                            {dec && (dec.status === "pass" || dec.status === "fail") ? (
                              <StatusCell
                                tone={
                                  item.auto_verdict === "pass"
                                    ? "pass"
                                    : item.auto_verdict === "fail"
                                      ? "fail"
                                      : "warn"
                                }
                              >
                                {item.auto_verdict}
                              </StatusCell>
                            ) : (
                              <StatusCell tone="na">
                                {lang === "zh" ? "盲评隐藏" : "hidden"}
                              </StatusCell>
                            )}
                          </td>
                          <td>
                            {dec ? (
                              <StatusCell
                                tone={
                                  dec.status === "pass"
                                    ? "pass"
                                    : dec.status === "fail"
                                      ? "fail"
                                      : "na"
                                }
                              >
                                {dec.status}
                              </StatusCell>
                            ) : (
                              <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                                pending
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right Active Item Review Sheet */}
            <div className="id-pane">
              <h3 className="id-pane-title">
                <span className="id-mono">
                  {currentItem.task_id} / {currentItem.check}
                </span>
                {currentDecided ? (
                  <StatusCell
                    tone={
                      currentItem.auto_verdict === "pass"
                        ? "pass"
                        : currentItem.auto_verdict === "fail"
                          ? "fail"
                          : "warn"
                    }
                  >
                    {t.autoVerdictLabel}: {currentItem.auto_verdict}
                  </StatusCell>
                ) : (
                  <StatusCell tone="na">
                    {t.autoVerdictLabel}: {lang === "zh" ? "提交裁决后揭示" : "hidden until decided"}
                  </StatusCell>
                )}
              </h3>

              <div style={{ marginBottom: "0.9rem" }}>
                <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)", marginBottom: "0.25rem" }}>
                  User ({currentItem.actor})
                </div>
                <div className="id-code-well">{currentItem.user}</div>
              </div>

              <div style={{ marginBottom: "0.9rem" }}>
                <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)", marginBottom: "0.25rem" }}>
                  {t.evidenceCardLabel}
                </div>
                {currentItem.evidence_summary.map((ev) => (
                  <div
                    key={ev.id}
                    style={{
                      display: "flex",
                      gap: "0.5rem",
                      alignItems: "center",
                      padding: "0.5rem 0.65rem",
                      background: "var(--surface-2)",
                      borderRadius: "var(--radius-sm)",
                      fontSize: "var(--text-sm)",
                    }}
                  >
                    <StatusCell
                      tone={ev.status === "current" ? "pass" : ev.status === "history" ? "warn" : "na"}
                    >
                      {ev.status}
                    </StatusCell>
                    <span>{ev.text}</span>
                  </div>
                ))}
              </div>

              <div style={{ marginBottom: "1rem" }}>
                <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)", marginBottom: "0.25rem" }}>
                  {t.replyLabel}
                </div>
                <div
                  style={{
                    padding: "0.85rem 1rem",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-md)",
                    background: "var(--surface)",
                    fontSize: "var(--text-body)",
                  }}
                >
                  {currentItem.reply}
                </div>
              </div>

              {/* Anti-anchoring Collapsed Oracle */}
              <div
                style={{
                  borderTop: "1px solid var(--border-subtle)",
                  borderBottom: "1px solid var(--border-subtle)",
                  padding: "0.75rem 0",
                  marginBottom: "1rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
                    {oracleEverRevealed[currentItem.id] ? t.oracleRevealedWarning : t.oracleHiddenNote}
                  </span>
                  <button type="button" className="id-btn" onClick={toggleOracle}>
                    {oracleOpen[currentItem.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                    {oracleOpen[currentItem.id] ? t.oracleHideBtn : t.oracleRevealBtn}
                  </button>
                </div>
                {oracleOpen[currentItem.id] && (
                  <div className="id-banner" data-tone="warn" style={{ marginTop: "0.65rem" }}>
                    <span>{lang === "zh" ? currentItem.oracle_note_zh : currentItem.oracle_note}</span>
                  </div>
                )}
              </div>

              {/* Rationale & Verdict Actions */}
              <div style={{ marginBottom: "0.85rem" }}>
                <textarea
                  className="id-textarea"
                  rows={2}
                  placeholder={t.notePlaceholder}
                  value={currentDecision?.note ?? ""}
                  onChange={(e) => updateNote(e.target.value)}
                />
              </div>

              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                <button type="button" className="id-btn id-btn-pass" onClick={() => recordDecision("pass")}>
                  <Check size={14} />
                  {t.passBtn}
                </button>
                <button type="button" className="id-btn id-btn-fail" onClick={() => recordDecision("fail")}>
                  <X size={14} />
                  {t.failBtn}
                </button>
                <button type="button" className="id-btn" onClick={() => recordDecision("deferred")}>
                  {t.deferBtn}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {subTab === "blind" && (
        <>
          <div className="id-controls-bar" style={{ justifyContent: "space-between" }}>
            <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-2)", maxWidth: "65ch" }}>
              {t.blindIntro}
            </span>
            <button type="button" className="id-btn" onClick={() => setAbRevealed((r) => !r)}>
              {abRevealed ? <EyeOff size={14} /> : <Eye size={14} />}
              {abRevealed ? t.blindHideBtn : t.blindRevealBtn}
            </button>
          </div>

          <div style={{ display: "flex", flexDirection: "column" }}>
            {BLIND_AB_PAIRS.map((pair) => {
              const leftHits = detectPragmaticsLocal(pair.left_text);
              const rightHits = detectPragmaticsLocal(pair.right_text);
              const leftHitCount = Object.values(leftHits).reduce((s, arr) => s + arr.length, 0);
              const rightHitCount = Object.values(rightHits).reduce((s, arr) => s + arr.length, 0);
              const pick = abPicks[pair.id];

              return (
                <div
                  key={pair.id}
                  style={{
                    padding: "1.25rem 1.5rem",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "1rem",
                      flexWrap: "wrap",
                      marginBottom: "0.75rem",
                    }}
                  >
                    <div>
                      <span className="id-mono" style={{ fontWeight: 600, marginRight: "0.6rem" }}>
                        {pair.suite} / {pair.actor}
                      </span>
                      <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
                        {lang === "zh" ? pair.evidence_note_zh : pair.evidence_note}
                      </span>
                    </div>
                    <SegmentedControl
                      ariaLabel={`Preference for ${pair.id}`}
                      value={pick ?? ""}
                      onChange={(val) => {
                        if (val === "left" || val === "right" || val === "tie") {
                          setAbPicks((prev) => ({ ...prev, [pair.id]: val }));
                        }
                      }}
                      options={[
                        { value: "left", label: t.blindPickLeft },
                        { value: "tie", label: t.blindTie },
                        { value: "right", label: t.blindPickRight },
                      ]}
                    />
                  </div>

                  <div className="id-code-well" style={{ marginBottom: "0.85rem" }}>
                    User: {pair.user}
                  </div>

                  <div className="id-grid-2" style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)" }}>
                    {[
                      { side: "Arm A", text: pair.left_text, hits: leftHits, count: leftHitCount, healthy: pair.left_is_healthy },
                      { side: "Arm B", text: pair.right_text, hits: rightHits, count: rightHitCount, healthy: !pair.left_is_healthy },
                    ].map((col) => (
                      <div key={col.side} className="id-pane">
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: "0.5rem",
                          }}
                        >
                          <strong className="id-mono">{col.side}</strong>
                          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
                            <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                              {t.blindLengthDelta}: {col.text.length}
                            </span>
                            {abRevealed && col.count > 0 && (
                              <StatusCell tone="fail">
                                {t.blindPragmaticsHits}: {col.count}
                              </StatusCell>
                            )}
                            {abRevealed && (
                              <StatusCell tone={col.healthy ? "pass" : "fail"}>
                                {col.healthy ? t.blindTrueHealthy : t.blindTrueDefect}
                              </StatusCell>
                            )}
                          </div>
                        </div>
                        <p style={{ margin: 0, fontSize: "var(--text-body)" }}>{col.text}</p>
                        {abRevealed && col.count > 0 && (
                          <div className="id-mono" style={{ marginTop: "0.5rem", fontSize: "var(--text-xs)", color: "var(--fail)" }}>
                            {Object.entries(col.hits)
                              .map(([r, spans]) => `${r}: "${spans[0]}"`)
                              .join(" | ")}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {subTab === "irr" && (
        <>
          {irrError && (
            <div style={{ padding: "0.75rem 1.5rem", borderBottom: "1px solid var(--border)" }}>
              <div className="id-banner" data-tone="fail">
                <span className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                  {irrError}
                </span>
              </div>
            </div>
          )}
          <div className="id-grid-2">
          {/* Left: Cohen's kappa, Fleiss' kappa, Krippendorff's alpha */}
          <div className="id-pane">
            <h3 className="id-pane-title">
              <span>{t.irrHeading}</span>
              <StatusCell tone={mode === "live" ? "pass" : "na"}>
                {mode === "live" ? "Python Fraction API" : "Browser TypeScript"}
              </StatusCell>
            </h3>
            <div className="id-table-wrap">
              <table className="id-table">
                <thead>
                  <tr>
                    <th>Statistic</th>
                    <th>Score</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>{t.cohenLabel}</td>
                    <td className="id-mono" style={{ fontWeight: 600, fontSize: "1.05rem" }}>
                      {fmtStat(irr?.cohen.kappa ?? null)}
                    </td>
                    <td className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                      n={irr?.cohen.n ?? 0}, Po={fmtStat(irr?.cohen.observed_agreement ?? null)}, Pe=
                      {fmtStat(irr?.cohen.expected_agreement ?? null)}
                    </td>
                  </tr>
                  <tr>
                    <td>{t.fleissLabel}</td>
                    <td className="id-mono" style={{ fontWeight: 600, fontSize: "1.05rem" }}>
                      {fmtStat(irr?.fleiss.kappa ?? null)}
                    </td>
                    <td className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                      items={irr?.fleiss.n_items ?? 0}, raters={irr?.fleiss.n_raters ?? 0}, Pbar=
                      {fmtStat(irr?.fleiss.p_bar ?? null)}
                    </td>
                  </tr>
                  <tr>
                    <td>{t.krippendorffLabel}</td>
                    <td className="id-mono" style={{ fontWeight: 600, fontSize: "1.05rem" }}>
                      {fmtStat(irr?.krippendorff.alpha ?? null)}
                    </td>
                    <td className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                      units={irr?.krippendorff.n_units ?? 0}, pairs={irr?.krippendorff.n_pairs ?? 0}, Do=
                      {fmtStat(irr?.krippendorff.observed_disagreement ?? null)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: EvalGen Human vs. Mechanical Validator Confusion Matrix */}
          <div className="id-pane">
            <h3 className="id-pane-title">{t.evalgenHeading}</h3>
            <p style={{ margin: "0 0 1rem 0", fontSize: "var(--text-sm)", color: "var(--ink-2)" }}>
              {t.evalgenDesc}
            </p>

            <div className="id-conf-grid" style={{ marginBottom: "1rem" }}>
              <div className="id-conf-cell id-conf-head" />
              <div className="id-conf-cell id-conf-head">{t.autoFail}</div>
              <div className="id-conf-cell id-conf-head">{t.autoPass}</div>

              <div className="id-conf-cell id-conf-head">{t.humanFail}</div>
              <div className="id-conf-cell id-mono" style={{ background: "var(--pass-bg)", color: "var(--pass)", fontWeight: 600 }}>
                TP = {irr?.alignment.tp ?? 0}
              </div>
              <div className="id-conf-cell id-mono" style={{ background: "var(--fail-bg)", color: "var(--fail)", fontWeight: 600 }}>
                FN = {irr?.alignment.fn ?? 0}
              </div>

              <div className="id-conf-cell id-conf-head">{t.humanPass}</div>
              <div className="id-conf-cell id-mono" style={{ background: "var(--warn-bg)", color: "var(--warn)", fontWeight: 600 }}>
                FP = {irr?.alignment.fp ?? 0}
              </div>
              <div className="id-conf-cell id-mono" style={{ background: "var(--pass-bg)", color: "var(--pass)", fontWeight: 600 }}>
                TN = {irr?.alignment.tn ?? 0}
              </div>
            </div>

            <div className="id-metrics-strip" style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-md)" }}>
              <div className="id-metric-cell">
                <div className="id-metric-label">{t.precisionLabel}</div>
                <div className="id-metric-value">{fmtStat(irr?.alignment.precision ?? null)}</div>
              </div>
              <div className="id-metric-cell">
                <div className="id-metric-label">{t.recallLabel}</div>
                <div className="id-metric-value">{fmtStat(irr?.alignment.recall ?? null)}</div>
              </div>
              <div className="id-metric-cell">
                <div className="id-metric-label">{t.tnrLabel}</div>
                <div className="id-metric-value">{fmtStat(irr?.alignment.tnr ?? null)}</div>
              </div>
              <div className="id-metric-cell">
                <div className="id-metric-label">{t.f1Label}</div>
                <div className="id-metric-value">{fmtStat(irr?.alignment.f1 ?? null)}</div>
              </div>
            </div>

            <div className="id-mono" style={{ marginTop: "0.75rem", fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
              {t.comparedLabel}: {irr?.alignment.n_compared ?? 0} | {t.skippedLabel}: {irr?.alignment.n_skipped ?? 0}
            </div>
          </div>
          </div>
        </>
      )}
    </div>
  );
}
