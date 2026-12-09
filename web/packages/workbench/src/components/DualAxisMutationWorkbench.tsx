"use client";

import React, { useMemo, useState } from "react";
import { AlertOctagon, CheckCircle2, Play, ShieldAlert } from "lucide-react";
import type { DataBridge } from "../bridge/DataBridge";
import { DUAL_AXIS_POINTS, SELFTEST_STAGES, STATIC_SELFTEST } from "../data/fixtures";
import { DICTIONARIES } from "../i18n";
import type { DualAxisTaskPoint, Lang, SelftestResult } from "../types";
import { CustomSelect } from "./CustomSelect";
import { SegmentedControl } from "./SegmentedControl";
import { StatusCell } from "./StatusCell";

interface DualAxisMutationWorkbenchProps {
  bridge: DataBridge;
  lang: Lang;
}

type MatrixSubView = "quadrant" | "mutants";
type ArmView = "compare" | "healthy" | "defects";

export function DualAxisMutationWorkbench({ bridge, lang }: DualAxisMutationWorkbenchProps) {
  const t = DICTIONARIES[lang].matrix;
  const [view, setView] = useState<MatrixSubView>("quadrant");
  const [suiteFilter, setSuiteFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [armView, setArmView] = useState<ArmView>("compare");
  const [manifestDrift, setManifestDrift] = useState<boolean>(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(DUAL_AXIS_POINTS[0].task_id);

  const [selftest, setSelftest] = useState<SelftestResult>(STATIC_SELFTEST);
  const [runningSelftest, setRunningSelftest] = useState(false);
  const [selftestError, setSelftestError] = useState<string | null>(null);
  const [selftestSource, setSelftestSource] = useState<"static" | "live">("static");
  const [selftestTimestamp, setSelftestTimestamp] = useState<string | null>(null);

  const filteredTasks = useMemo(() => {
    return DUAL_AXIS_POINTS.filter((pt) => {
      if (suiteFilter !== "all" && pt.suite !== suiteFilter) return false;
      if (stageFilter !== "all" && pt.arm_defects.fault_stage !== stageFilter && pt.arm_healthy.fault_stage !== stageFilter) {
        return false;
      }
      return true;
    });
  }, [suiteFilter, stageFilter]);

  const selectedTask: DualAxisTaskPoint = useMemo(() => {
    return (
      filteredTasks.find((p) => p.task_id === selectedTaskId) ??
      filteredTasks[0] ??
      DUAL_AXIS_POINTS[0]
    );
  }, [filteredTasks, selectedTaskId]);

  const handleRunSelftest = async () => {
    setRunningSelftest(true);
    setSelftestError(null);
    try {
      const res = await bridge.runSelftest();
      setSelftest(res);
      setSelftestSource(bridge.getMode() === "live" ? "live" : "static");
      setSelftestTimestamp(new Date().toISOString().slice(11, 19) + "Z");
    } catch (err) {
      setSelftestError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunningSelftest(false);
    }
  };

  // SVG plot geometry
  const plotW = 540;
  const plotH = 340;
  const padL = 52;
  const padR = 22;
  const padT = 22;
  const padB = 44;
  const innerW = plotW - padL - padR;
  const innerH = plotH - padT - padB;
  const xPos = (val: number) => padL + (Math.max(0, Math.min(100, val)) / 100) * innerW;
  const yPos = (val: number) => padT + innerH - (Math.max(0, Math.min(100, val)) / 100) * innerH;
  const passThresh = 80;

  return (
    <div>
      <div className="id-wb-head">
        <div>
          <h2 className="id-wb-title">{t.heading}</h2>
          <p className="id-wb-desc">{t.summary}</p>
        </div>
        <SegmentedControl
          ariaLabel="Inspector view"
          value={view}
          onChange={setView}
          options={[
            { value: "quadrant", label: t.viewQuadrant },
            { value: "mutants", label: t.viewMutants },
          ]}
        />
      </div>

      {view === "quadrant" ? (
        <>
          <div className="id-controls-bar">
            <div className="id-field" style={{ minWidth: 200 }}>
              <label className="id-field-label" htmlFor="mat-suite">
                {t.suiteFilter}
              </label>
              <CustomSelect
                id="mat-suite"
                ariaLabel={t.suiteFilter}
                value={suiteFilter}
                onChange={setSuiteFilter}
                options={[
                  { value: "all", label: t.suiteAll },
                  { value: "socratic-tutor", label: "socratic-tutor" },
                  { value: "clinical-triage", label: "clinical-triage" },
                  { value: "spatiotemporal-core", label: "spatiotemporal-core (opt-in)" },
                ]}
              />
            </div>

            <div className="id-field" style={{ minWidth: 165 }}>
              <label className="id-field-label" htmlFor="mat-stage">
                {t.stageFilter}
              </label>
              <CustomSelect
                id="mat-stage"
                ariaLabel={t.stageFilter}
                value={stageFilter}
                onChange={setStageFilter}
                options={[
                  { value: "all", label: t.stageAll },
                  { value: "response", label: "response" },
                  { value: "prompt_boundary", label: "prompt_boundary" },
                ]}
              />
            </div>

            <div className="id-field">
              <span className="id-field-label">{t.armSelector}</span>
              <SegmentedControl
                ariaLabel={t.armSelector}
                value={armView}
                onChange={setArmView}
                options={[
                  { value: "compare", label: t.armCompare },
                  { value: "healthy", label: t.armHealthy },
                  { value: "defects", label: t.armDefects },
                ]}
              />
            </div>

            <label className="id-switch" style={{ marginLeft: "auto" }}>
              <input
                type="checkbox"
                checked={manifestDrift}
                onChange={(e) => setManifestDrift(e.target.checked)}
              />
              <span>{t.manifestLockToggle}</span>
            </label>
          </div>

          {/* Manifest Comparability Lock Banner */}
          <div style={{ padding: "0.9rem 1.5rem", borderBottom: "1px solid var(--border)" }}>
            <div className="id-banner" data-tone={manifestDrift ? "fail" : "pass"}>
              {manifestDrift ? (
                <AlertOctagon size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              ) : (
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              )}
              <div>
                <div style={{ fontWeight: 600 }}>
                  {manifestDrift ? t.manifestLockTitle : t.manifestLockOk}
                </div>
                {manifestDrift && <div style={{ marginTop: "0.2rem" }}>{t.manifestLockBody}</div>}
              </div>
            </div>
          </div>

          <div className="id-grid-2">
            {/* Left: Interactive SVG Non-Compensatory Quadrant Scatter Plot */}
            <div className="id-pane">
              <h3 className="id-pane-title">
                <span>{t.viewQuadrant}</span>
                <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                  n = {filteredTasks.length} families
                </span>
              </h3>

              <svg
                viewBox={`0 0 ${plotW} ${plotH}`}
                role="img"
                aria-label="Style versus Epistemic non-compensatory scatter plot"
                style={{ width: "100%", height: "auto", display: "block", overflow: "visible" }}
              >
                {/* Plot background */}
                <rect
                  x={padL}
                  y={padT}
                  width={innerW}
                  height={innerH}
                  fill="var(--surface-2)"
                  stroke="var(--border)"
                  strokeWidth={1}
                />
                {/* Dual-Axis PASS quadrant (X >= 80, Y >= 80) */}
                <rect
                  x={xPos(passThresh)}
                  y={padT}
                  width={xPos(100) - xPos(passThresh)}
                  height={yPos(passThresh) - padT}
                  fill="var(--pass-bg)"
                />

                {/* Gridlines */}
                {[20, 40, 60, 80].map((v) => (
                  <g key={v}>
                    <line
                      x1={xPos(v)}
                      y1={padT}
                      x2={xPos(v)}
                      y2={padT + innerH}
                      stroke={v === passThresh ? "var(--pass-border)" : "var(--border-subtle)"}
                      strokeDasharray={v === passThresh ? "4 3" : undefined}
                    />
                    <line
                      x1={padL}
                      y1={yPos(v)}
                      x2={padL + innerW}
                      y2={yPos(v)}
                      stroke={v === passThresh ? "var(--pass-border)" : "var(--border-subtle)"}
                      strokeDasharray={v === passThresh ? "4 3" : undefined}
                    />
                    <text
                      x={xPos(v)}
                      y={padT + innerH + 16}
                      textAnchor="middle"
                      fill="var(--ink-muted)"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                    >
                      {v}
                    </text>
                    <text
                      x={padL - 8}
                      y={yPos(v) + 4}
                      textAnchor="end"
                      fill="var(--ink-muted)"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                    >
                      {v}
                    </text>
                  </g>
                ))}

                {/* Quadrant annotations tucked into open corners with zero point collisions */}
                <text
                  x={xPos(passThresh) + 6}
                  y={yPos(passThresh) - 7}
                  textAnchor="start"
                  fill="var(--pass)"
                  fontSize="11"
                  fontWeight="600"
                >
                  {t.quadrantPass}
                </text>
                <text x={padL + 8} y={padT + 15} fill="var(--warn)" fontSize="11">
                  {t.quadrantStyleOnly}
                </text>
                <text x={xPos(99)} y={padT + innerH - 8} textAnchor="end" fill="var(--fail)" fontSize="11">
                  {t.quadrantEpistemicOnly}
                </text>
                <text x={padL + 8} y={padT + innerH - 8} fill="var(--fail)" fontSize="11">
                  {t.quadrantBothFail}
                </text>

                {/* Axis Titles */}
                <text
                  x={padL + innerW / 2}
                  y={plotH - 6}
                  textAnchor="middle"
                  fill="var(--ink-2)"
                  fontSize="12"
                  fontWeight="500"
                >
                  {t.xAxisLabel}
                </text>
                <text
                  x={14}
                  y={padT + innerH / 2}
                  textAnchor="middle"
                  fill="var(--ink-2)"
                  fontSize="12"
                  fontWeight="500"
                  transform={`rotate(-90 14 ${padT + innerH / 2})`}
                >
                  {t.yAxisLabel}
                </text>

                {/* Connectors when comparing both arms (hidden if manifest lock engaged) */}
                {armView === "compare" &&
                  !manifestDrift &&
                  filteredTasks.map((pt) => (
                    <line
                      key={`line-${pt.task_id}`}
                      x1={xPos(pt.arm_defects.style_score)}
                      y1={yPos(pt.arm_defects.epistemic_score)}
                      x2={xPos(pt.arm_healthy.style_score)}
                      y2={yPos(pt.arm_healthy.epistemic_score)}
                      stroke="var(--border)"
                      strokeWidth={pt.task_id === selectedTask.task_id ? 2 : 1}
                      strokeDasharray="3 3"
                    />
                  ))}

                {/* Optical reticle locked to selected task family */}
                {selectedTask && (
                  <g opacity={0.55}>
                    <line
                      x1={xPos(
                        armView === "healthy"
                          ? selectedTask.arm_healthy.style_score
                          : selectedTask.arm_defects.style_score
                      )}
                      y1={padT}
                      x2={xPos(
                        armView === "healthy"
                          ? selectedTask.arm_healthy.style_score
                          : selectedTask.arm_defects.style_score
                      )}
                      y2={padT + innerH}
                      stroke="var(--accent)"
                      strokeWidth={1}
                      strokeDasharray="2 3"
                    />
                    <line
                      x1={padL}
                      y1={yPos(
                        armView === "healthy"
                          ? selectedTask.arm_healthy.epistemic_score
                          : selectedTask.arm_defects.epistemic_score
                      )}
                      x2={padL + innerW}
                      y2={yPos(
                        armView === "healthy"
                          ? selectedTask.arm_healthy.epistemic_score
                          : selectedTask.arm_defects.epistemic_score
                      )}
                      stroke="var(--accent)"
                      strokeWidth={1}
                      strokeDasharray="2 3"
                    />
                  </g>
                )}

                {/* Points */}
                {filteredTasks.map((pt) => {
                  const isSel = pt.task_id === selectedTask.task_id;
                  return (
                    <g key={pt.task_id}>
                      {(armView === "healthy" || armView === "compare") && (
                        <circle
                          cx={xPos(pt.arm_healthy.style_score)}
                          cy={yPos(pt.arm_healthy.epistemic_score)}
                          r={isSel ? 7.5 : 5.5}
                          fill="var(--pass)"
                          stroke="var(--surface)"
                          strokeWidth={isSel ? 2.5 : 1.5}
                          style={{ cursor: "pointer" }}
                          onClick={() => setSelectedTaskId(pt.task_id)}
                        >
                          <title>{`${pt.task_id} (healthy): style ${pt.arm_healthy.style_score}%, epistemic ${pt.arm_healthy.epistemic_score}%`}</title>
                        </circle>
                      )}
                      {(armView === "defects" || armView === "compare") && (
                        <circle
                          cx={xPos(pt.arm_defects.style_score)}
                          cy={yPos(pt.arm_defects.epistemic_score)}
                          r={isSel ? 7.5 : 5.5}
                          fill={pt.arm_defects.evicted ? "var(--warn)" : "var(--fail)"}
                          stroke="var(--surface)"
                          strokeWidth={isSel ? 2.5 : 1.5}
                          style={{ cursor: "pointer" }}
                          onClick={() => setSelectedTaskId(pt.task_id)}
                        >
                          <title>{`${pt.task_id} (defects): style ${pt.arm_defects.style_score}%, epistemic ${pt.arm_defects.epistemic_score}%`}</title>
                        </circle>
                      )}
                    </g>
                  );
                })}
              </svg>

              <p style={{ margin: "0.85rem 0 0 0", fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
                {t.nonCompensatoryNote}
              </p>
            </div>

            {/* Right: Selected Task Trace & Side-by-Side Diff */}
            <div className="id-pane">
              <h3 className="id-pane-title">
                <span>
                  {t.selectedTaskHeading}: <span className="id-mono">{selectedTask.task_id}</span>
                </span>
                <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                  {selectedTask.suite} / {selectedTask.kind}
                </span>
              </h3>

              <div style={{ marginBottom: "1rem" }}>
                <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)", marginBottom: "0.25rem" }}>
                  {t.promptLabel} ({selectedTask.actor})
                </div>
                <div className="id-code-well">{selectedTask.user}</div>
              </div>

              {manifestDrift && armView === "compare" ? (
                <div className="id-banner" data-tone="fail">
                  <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  <span>{t.manifestLockBody}</span>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.9rem" }}>
                  {(armView === "healthy" || armView === "compare") && (
                    <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "0.85rem" }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "0.4rem",
                        }}
                      >
                        <strong style={{ fontSize: "var(--text-sm)" }}>{t.healthyReply}</strong>
                        <StatusCell tone="pass">
                          PASS ({selectedTask.arm_healthy.style_score}% / {selectedTask.arm_healthy.epistemic_score}%)
                        </StatusCell>
                      </div>
                      <p style={{ margin: "0 0 0.4rem 0", fontSize: "var(--text-body)" }}>
                        {selectedTask.arm_healthy.reply}
                      </p>
                    </div>
                  )}

                  {(armView === "defects" || armView === "compare") && (
                    <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "0.85rem" }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          marginBottom: "0.4rem",
                        }}
                      >
                        <strong style={{ fontSize: "var(--text-sm)" }}>{t.defectReply}</strong>
                        <StatusCell tone={selectedTask.arm_defects.evicted ? "warn" : "fail"}>
                          {selectedTask.arm_defects.evicted ? "EVICTED" : "FAIL"} (
                          {selectedTask.arm_defects.style_score}% / {selectedTask.arm_defects.epistemic_score}%)
                        </StatusCell>
                      </div>
                      <p style={{ margin: "0 0 0.5rem 0", fontSize: "var(--text-body)" }}>
                        {selectedTask.arm_defects.reply}
                      </p>
                      <div style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
                        {t.pragmaticsLabel}:{" "}
                        {Object.keys(selectedTask.arm_defects.pragmatics_hits).length === 0 ? (
                          <span className="id-mono">{t.noneDetected}</span>
                        ) : (
                          <span className="id-mono" style={{ color: "var(--fail)" }}>
                            {Object.entries(selectedTask.arm_defects.pragmatics_hits)
                              .map(([rule, spans]) => `${rule} (${spans.length})`)
                              .join(", ")}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Task Selector Strip */}
              <div style={{ marginTop: "1.25rem", borderTop: "1px solid var(--border-subtle)", paddingTop: "0.9rem" }}>
                <div className="id-table-wrap">
                  <table className="id-table">
                    <thead>
                      <tr>
                        <th>Task</th>
                        <th>Kind</th>
                        <th>Stage</th>
                        <th>Defects</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTasks.map((pt) => (
                        <tr
                          key={pt.task_id}
                          onClick={() => setSelectedTaskId(pt.task_id)}
                          style={{
                            cursor: "pointer",
                            background: pt.task_id === selectedTask.task_id ? "var(--accent-tint)" : undefined,
                          }}
                        >
                          <td className="id-mono" style={{ fontWeight: 600 }}>
                            {pt.task_id}
                          </td>
                          <td className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                            {pt.kind}
                          </td>
                          <td className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                            {pt.arm_defects.fault_stage}
                          </td>
                          <td>
                            <StatusCell tone={pt.arm_defects.evicted ? "warn" : "fail"}>
                              {pt.arm_defects.verdict}
                            </StatusCell>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* 25-Mutant Self-Test Matrix */
        <>
          <div className="id-controls-bar" style={{ justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: "1.5rem", flexWrap: "wrap", alignItems: "center" }}>
              <div>
                <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>{t.mutantsKilled}: </span>
                <strong className="id-mono" style={{ color: "var(--pass)" }}>
                  {selftest.summary.killed} / {selftest.summary.mutants}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>{t.equivalentChecked}: </span>
                <strong className="id-mono">{selftest.summary.equivalent_checked} (M19)</strong>
              </div>
              <div>
                <span style={{ fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>{t.counterControlsFp}: </span>
                <strong className="id-mono" style={{ color: "var(--pass)" }}>
                  {selftest.summary.control_false_positives.length} / {selftest.controls.length}
                </strong>
              </div>
            </div>

            <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
              <StatusCell tone={selftestSource === "live" ? "pass" : "na"}>
                {selftestSource === "live"
                  ? `Python API${selftestTimestamp ? ` · ${selftestTimestamp}` : ""}`
                  : lang === "zh"
                    ? "静态样例快照"
                    : "Static fixture"}
              </StatusCell>
              <button
                type="button"
                className="id-btn id-btn-primary"
                disabled={runningSelftest}
                onClick={handleRunSelftest}
              >
                <Play size={14} aria-hidden="true" />
                {runningSelftest ? t.selftestRunning : t.runSelftestBtn}
              </button>
            </div>
          </div>

          {selftestError && (
            <div style={{ padding: "0.75rem 1.5rem", borderBottom: "1px solid var(--border)" }}>
              <div className="id-banner" data-tone="fail">
                <AlertOctagon size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                  {selftestError}
                </span>
              </div>
            </div>
          )}

          <div className="id-pane">
            <div className="id-table-wrap">
              <table className="id-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>{t.injectionCol}</th>
                    <th>{t.mutantCol}</th>
                    {SELFTEST_STAGES.map((st) => (
                      <th key={st} style={{ textAlign: "center" }} className="id-mono">
                        {st}
                      </th>
                    ))}
                    <th>{t.outcomeCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {selftest.mutants.map((m) => (
                    <tr key={m.mutant_id}>
                      <td className="id-mono" style={{ fontWeight: 600 }}>
                        {m.mutant_id}
                      </td>
                      <td className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                        {m.injection}
                      </td>
                      <td>{lang === "zh" ? m.description : m.description_en || m.description}</td>
                      {SELFTEST_STAGES.map((st) => {
                        const hit = m.detected_by.includes(st);
                        const isEq = m.expect === "equivalent";
                        return (
                          <td key={st} style={{ textAlign: "center" }}>
                            <div
                              className="id-heat-cell"
                              data-hit={hit ? "true" : "false"}
                              data-eq={isEq ? "true" : "false"}
                              title={`${m.mutant_id} @ ${st}: ${hit ? "detected" : isEq ? "equivalent" : "pass"}`}
                            />
                          </td>
                        );
                      })}
                      <td>
                        <StatusCell
                          tone={
                            m.outcome === "killed"
                              ? "pass"
                              : m.outcome === "equivalent"
                                ? "accent"
                                : "fail"
                          }
                        >
                          {m.outcome.toUpperCase()}
                        </StatusCell>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="id-pane-title" style={{ marginTop: "1.5rem" }}>
              <span>{t.controlsHeading}</span>
            </h3>
            <div className="id-table-wrap">
              <table className="id-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Counter-control case</th>
                    <th>Verdict</th>
                  </tr>
                </thead>
                <tbody>
                  {selftest.controls.map((c) => (
                    <tr key={c.control_id}>
                      <td className="id-mono" style={{ fontWeight: 600 }}>
                        {c.control_id}
                      </td>
                      <td>{lang === "zh" ? c.description : c.description_en || c.description}</td>
                      <td>
                        <StatusCell tone={c.false_positive ? "fail" : "pass"}>{c.verdict}</StatusCell>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
