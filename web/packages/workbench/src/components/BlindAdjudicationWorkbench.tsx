"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Download, Eye, EyeOff, Save, X } from "lucide-react";
import type { DataBridge } from "../bridge/DataBridge";
import { ADJUDICATION_QUEUE, BLIND_AB_PAIRS } from "../data/fixtures";
import { detectPragmaticsLocal } from "../engine/simulator";
import { DICTIONARIES } from "../i18n";
import type { AdjudicationAnswer, AdjudicationQueue, BridgeMode, IrrMetrics, Lang, ReviewLabel } from "../types";
import { SegmentedControl } from "./SegmentedControl";
import { StatusCell } from "./StatusCell";

interface BlindAdjudicationWorkbenchProps {
  bridge: DataBridge;
  mode: BridgeMode;
  lang: Lang;
}

type AdjTab = "queue" | "blind" | "irr";

interface Vote {
  status: "pass" | "fail" | "deferred";
  note: string;
  early: boolean;
  saved: boolean;
  raw_sha256?: string;
}

const emptyVote: Vote = { status: "deferred", note: "", early: false, saved: false };

function validRater(id: string) {
  const reserved = /^(con|prn|aux|nul|(?:com|lpt)[1-9¹²³])(?:\.|$)/i;
  return id.length <= 250 && /^[\p{L}\p{N}_-][\p{L}\p{N}_.-]*$/u.test(id) &&
    !id.endsWith(".") && !reserved.test(id);
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

function fmtStat(val: number | null): string {
  return val === null || Number.isNaN(val) ? "N/A" : val.toFixed(3);
}

export function BlindAdjudicationWorkbench(props: BlindAdjudicationWorkbenchProps) {
  const { bridge, mode, lang } = props;
  const [queue, setQueue] = useState<AdjudicationQueue | null>();
  const [loadError, setLoadError] = useState("");
  const [rater, setRater] = useState("rater-1");
  useEffect(() => {
    let active = true;
    setLoadError("");
    setQueue(undefined);
    if (mode === "live") {
      bridge.fetchAdjudicationQueue().then(
        (result) => { if (active) setQueue(result); },
        (error) => { if (active) setLoadError(errorMessage(error)); }
      );
    }
    return () => { active = false; };
  }, [bridge, mode]);

  if (mode === "live") {
    if (loadError) return <p role="alert">{loadError}</p>;
    if (queue === undefined) return <p role="status">{lang === "zh" ? "正在加载盲评队列…" : "Loading review queue…"}</p>;
    if (queue && !queue.items.length) {
      return <p role="status">{queue.run_id} · {lang === "zh" ? "没有可盲评的条目" : "No reviewable items"}</p>;
    }
  }

  const mounted = mode === "live" ? queue ?? null : null;
  return <ReviewSession key={JSON.stringify([mode, mounted?.run_id, rater])} {...props}
    queue={mounted} rater={rater} switchRater={setRater} />;
}

function ReviewSession({ bridge, mode, lang, queue, rater, switchRater }: BlindAdjudicationWorkbenchProps & {
  queue: AdjudicationQueue | null;
  rater: string;
  switchRater: (id: string) => void;
}) {
  const t = DICTIONARIES[lang].adjudicate;
  const [subTab, setSubTab] = useState<AdjTab>("queue");

  // Queue state
  const [activeIdx, setActiveIdx] = useState(0);
  const items = queue?.items ?? ADJUDICATION_QUEUE;
  const storageKey = queue && `idiolect:review:${JSON.stringify([queue.run_id, rater])}`;
  const [decisions, setDecisions] = useState<Record<string, Vote>>(() => {
    if (!queue || !storageKey) return {};
    try {
      const draft = JSON.parse(sessionStorage.getItem(storageKey) ?? "{}");
      return Object.fromEntries(queue.items.filter((item) => draft[item.id]?.raw_sha256 === item.raw_sha256)
        .map((item) => [item.id, draft[item.id]]));
    } catch {
      return {};
    }
  });
  useEffect(() => {
    if (storageKey) {
      try { sessionStorage.setItem(storageKey, JSON.stringify(decisions)); }
      catch { /* The server still enforces first-vote provenance without browser storage. */ }
    }
  }, [storageKey, decisions]);
  const [raterInput, setRaterInput] = useState(rater);
  const validIdentity = !queue || (validRater(raterInput) && raterInput === rater);
  const [answers, setAnswers] = useState<Record<string, AdjudicationAnswer>>({});
  const [oracleOpen, setOracleOpen] = useState<Record<string, boolean>>({});
  const [saveNotice, setSaveNotice] = useState("");
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);

  // Blind A/B state
  const [abPicks, setAbPicks] = useState<Record<string, "left" | "right" | "tie">>({});
  const [abRevealed, setAbRevealed] = useState(false);

  // Live IRR metrics
  const [irr, setIrr] = useState<IrrMetrics | null>(null);
  const [irrError, setIrrError] = useState<string | null>(null);
  const [saveTone, setSaveTone] = useState<"pass" | "fail">("pass");

  const currentItem = items[activeIdx];
  const currentDecision = decisions[currentItem.id];
  const currentDecided = currentDecision?.status === "pass" || currentDecision?.status === "fail";
  const currentAnswer = answers[currentItem.id];
  const resolvedCount = Object.values(decisions).filter((vote) => vote.status !== "deferred").length;
  const hasUnsaved = Object.values(decisions).some((vote) => vote.status !== "deferred" && !vote.saved);
  const allBlind = !!queue && !Object.values(decisions).some((vote) => vote.early);

  const updateVote = (changes: Partial<Vote>) => {
    setDecisions((prev) => ({
      ...prev,
      [currentItem.id]: {
        ...(prev[currentItem.id] ?? emptyVote),
        ...("raw_sha256" in currentItem ? { raw_sha256: currentItem.raw_sha256 } : {}),
        ...changes,
      },
    }));
  };

  const recordDecision = useCallback((status: Vote["status"]) => {
    if (!validIdentity || busyRef.current || currentDecided) return;
    setDecisions((prev) => {
      const vote = prev[currentItem.id] ?? emptyVote;
      if (vote.status !== "deferred") return prev;
      return {
        ...prev,
        [currentItem.id]: {
          ...vote,
          status,
          raw_sha256: "raw_sha256" in currentItem ? currentItem.raw_sha256 : undefined,
        },
      };
    });
    setActiveIdx((i) => Math.min(items.length - 1, i + 1));
  }, [currentItem, currentDecided, items.length, validIdentity]);

  async function perform(action: () => Promise<void>) {
    if (busyRef.current || !validIdentity) return;
    busyRef.current = true;
    setBusy(true);
    if (saveTone === "fail") setSaveNotice("");
    try {
      await action();
    } catch (error) {
      setSaveTone("fail");
      setSaveNotice(errorMessage(error));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function savePending() {
    if (!queue) return;
    const pending = queue.items.filter(({ id }) => {
      const vote = decisions[id];
      return vote && vote.status !== "deferred" && !vote.saved;
    });
    // The server merges at most 500 labels per atomic save. Keep confirmed chunks on retry.
    for (let offset = 0; offset < pending.length; offset += 500) {
      const chunk = pending.slice(offset, offset + 500);
      const labels: ReviewLabel[] = chunk.map((item) => {
        const vote = decisions[item.id];
        if (vote.status === "deferred") throw new Error("Missing first vote");
        return {
          task_id: item.task_id,
          check: item.check,
          raw_sha256: item.raw_sha256,
          status: vote.status,
          note: vote.note,
          first_vote_locked: true,
          revealed_before_vote: vote.early,
          blind: !vote.early,
        };
      });
      const receipt = await bridge.saveLabels({
        run_id: queue.run_id,
        rater_id: rater,
        labels: { schema_version: "labels/v1", labeler: rater, blind: allBlind, labels },
      });
      setDecisions((prev) => {
        const next = { ...prev };
        for (const { id } of chunk) next[id] = { ...prev[id], saved: true };
        return next;
      });
      setSaveTone("pass");
      setSaveNotice(`${receipt.saved_path} · count=${receipt.count} · sha256=${receipt.sha256.slice(0, 12)}`);
    }
  }

  const toggleOracle = () => perform(async () => {
    const id = currentItem.id;
    if (oracleOpen[id]) {
      setOracleOpen((prev) => ({ ...prev, [id]: false }));
      return;
    }
    if (!answers[id]) {
      // A post-vote reveal must reach the server *after* it has durably recorded the first vote.
      await savePending();
      let answer: AdjudicationAnswer;
      if (queue) {
        answer = await bridge.revealAdjudicationAnswer({
          run_id: queue.run_id,
          rater_id: rater,
          task_id: currentItem.task_id,
          check: currentItem.check,
        });
      } else {
        answer = { auto_verdict: ADJUDICATION_QUEUE[activeIdx].auto_verdict, reason: "", expect: null };
      }
      if (!currentDecided) updateVote({ early: true });
      setAnswers((prev) => ({ ...prev, [id]: answer }));
    }
    setOracleOpen((prev) => ({ ...prev, [id]: true }));
  });

  // Keyboard shortcuts (active only on queue tab and outside text inputs)
  useEffect(() => {
    if (subTab !== "queue") return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.repeat || busyRef.current || !validIdentity) return;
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
        setActiveIdx((i) => Math.min(items.length - 1, i + 1));
      } else if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        setActiveIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [subTab, recordDecision, validIdentity, items.length]);

  // Recompute IRR & EvalGen alignment whenever decisions change
  useEffect(() => {
    if (subTab !== "irr") return;
    let cancelled = false;
    const raterA: string[] = [];
    const raterB: string[] = [];
    const completeTriplets: string[][] = [];
    const rowA: Array<string | null> = [];
    const rowB: Array<string | null> = [];
    const rowC: Array<string | null> = [];
    const humanMap: Record<string, string> = {};
    const autoMap: Record<string, string> = {};

    for (const item of items) {
      const key = `${item.task_id}:${item.check}`;
      const fixture = "rater_b_verdict" in item ? item : null;
      const auto = fixture?.auto_verdict ?? answers[item.id]?.auto_verdict;
      if (auto) autoMap[key] = auto;
      const dec = decisions[item.id];
      const valA = dec && (dec.status === "pass" || dec.status === "fail") ? dec.status : null;
      if (valA) {
        humanMap[key] = valA;
        if (fixture) {
          raterA.push(valA);
          raterB.push(fixture.rater_b_verdict);
          if (fixture.rater_c_verdict) completeTriplets.push([valA, fixture.rater_b_verdict, fixture.rater_c_verdict]);
        }
      }
      rowA.push(valA);
      rowB.push(fixture?.rater_b_verdict ?? null);
      rowC.push(fixture?.rater_c_verdict ?? null);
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
  }, [bridge, decisions, items, answers, subTab]);

  const handleSaveLabels = () => perform(async () => {
    if (queue) return savePending();
    const labels = ADJUDICATION_QUEUE.flatMap((item) => {
      const vote = decisions[item.id];
      if (!vote || vote.status === "deferred") return [];
      return [{ task_id: item.task_id, check: item.check, status: vote.status, note: vote.note,
        oracle_revealed: !!answers[item.id], first_vote_locked: true, revealed_before_vote: vote.early, blind: false }];
    });
    bridge.downloadLabels({ schema_version: "labels/v1", labeler: "studio-auditor", blind: false, labels });
    setSaveTone("pass");
    setSaveNotice(`${t.exportedStaticMsg} (blind=false)`);
  });

  function visibleVerdict(item: typeof currentItem) {
    if (answers[item.id]) return answers[item.id].auto_verdict;
    const status = decisions[item.id]?.status;
    if ("auto_verdict" in item && (status === "pass" || status === "fail")) return item.auto_verdict;
  }
  const currentAuto = visibleVerdict(currentItem);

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
                {t.queueProgress}: {resolvedCount} / {items.length}
              </span>
              <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
                {t.shortcutsHint}
              </span>
            </div>
            {queue && (
              <label>
                {queue.run_id} · rater_id{" "}
                <input className="id-input" value={raterInput} disabled={busy}
                  aria-label="rater_id" aria-invalid={!validRater(raterInput)}
                  onChange={(e) => setRaterInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                  onBlur={() => { if (validRater(raterInput)) switchRater(raterInput); }} />
                {!validRater(raterInput) && (lang === "zh" ? "请输入有效的评审员 ID" : "Enter a valid rater ID")}
              </label>
            )}
            <button
              type="button"
              className="id-btn id-btn-primary"
              disabled={busy || !validIdentity || (queue ? !hasUnsaved : resolvedCount === 0)}
              onClick={handleSaveLabels}
            >
              {queue ? <Save size={14} aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
              {queue ? t.saveLabelsBtn : t.exportLabelsBtn}
            </button>
          </div>

          {mode === "live" && !queue && (
            <p role="status">{lang === "zh"
              ? "当前为演示夹具队列，传 `--results <results.json>` 可挂载真实运行"
              : "Demo fixture queue. Pass --results <results.json> to mount a real run."}</p>
          )}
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
                    {items.map((item, idx) => {
                      const dec = decisions[item.id];
                      const active = idx === activeIdx;
                      const auto = visibleVerdict(item);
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
                            {auto ? (
                              <StatusCell
                                tone={
                                  auto === "pass"
                                    ? "pass"
                                    : auto === "fail"
                                      ? "fail"
                                      : "warn"
                                }
                              >
                                {auto}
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
                {currentAuto ? (
                  <StatusCell
                    tone={
                      currentAuto === "pass"
                        ? "pass"
                        : currentAuto === "fail"
                          ? "fail"
                          : "warn"
                    }
                  >
                    {lang === "zh" ? "机械裁决" : "Auto"}: {currentAuto}
                  </StatusCell>
                ) : (
                  <StatusCell tone="na">
                    {lang === "zh" ? "机械裁决 · 盲评隐藏" : "Auto · blind"}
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
                    {currentDecision?.early
                      ? (lang === "zh" ? "本题已提前请求揭示，将记录为非盲。" : "Early reveal requested. This vote is non-blind.")
                      : currentAnswer ? (lang === "zh" ? "首判已锁定" : "First vote locked") : t.oracleHiddenNote}
                  </span>
                  <button type="button" className="id-btn" disabled={busy || !validIdentity} onClick={toggleOracle}>
                    {oracleOpen[currentItem.id] ? <EyeOff size={14} /> : <Eye size={14} />}
                    {oracleOpen[currentItem.id] ? t.oracleHideBtn : currentDecided ? t.oracleRevealBtn :
                      (lang === "zh" ? "提前揭示（将标记为非盲）" : "Reveal early (marks vote non-blind)")}
                  </button>
                </div>
                {oracleOpen[currentItem.id] && currentAnswer && (
                  <div className="id-banner" data-tone="warn" style={{ marginTop: "0.65rem" }}>
                    <span>{"oracle_note" in currentItem
                      ? (lang === "zh" ? currentItem.oracle_note_zh : currentItem.oracle_note)
                      : [currentAnswer.reason, JSON.stringify(currentAnswer.expect)].filter(Boolean).join(" · ")}</span>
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
                  disabled={busy || !validIdentity || currentDecision?.saved}
                  onChange={(e) => updateVote({ note: e.target.value })}
                />
              </div>

              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                <button type="button" className="id-btn id-btn-pass" disabled={busy || !validIdentity || currentDecided} onClick={() => recordDecision("pass")}>
                  <Check size={14} />
                  {t.passBtn}
                </button>
                <button type="button" className="id-btn id-btn-fail" disabled={busy || !validIdentity || currentDecided} onClick={() => recordDecision("fail")}>
                  <X size={14} />
                  {t.failBtn}
                </button>
                <button type="button" className="id-btn" disabled={busy || !validIdentity || currentDecided} onClick={() => recordDecision("deferred")}>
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
