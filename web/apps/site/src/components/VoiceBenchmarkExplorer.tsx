"use client";

import React, { useMemo, useState } from "react";
import { STATIC_SELFTEST, StatusCell, type Lang } from "@idiolect/workbench";

interface VoiceActorData {
  id: string;
  nameZh: string;
  nameEn: string;
  archetypeEn: string;
  archetypeZh: string;
  healthy: {
    fidelity: number;
    anchor_score: number;
    composite: number;
    scene_distill: number;
    distinct_ratio: number;
    assistant_ese_rate: number;
    matrix: number[];
    turns: Array<{ scene: string; prompt: string; reply: string }>;
  };
  defects: {
    fidelity: number;
    anchor_score: number;
    composite: number;
    scene_distill: number;
    distinct_ratio: number;
    assistant_ese_rate: number;
    matrix: number[];
    turns: Array<{ scene: string; prompt: string; reply: string }>;
  };
}

// Verified offline output from 5-persona corpus-distilled voice-similarity suite (v1.1)
const VOICE_ACTORS: VoiceActorData[] = [
  {
    id: "voice_01",
    nameZh: "角色 A",
    nameEn: "Persona A",
    archetypeEn: "Lively extrovert · exclamations & social anchors",
    archetypeZh: "外向轻快 · 感叹与生活细节锚点",
    healthy: {
      fidelity: 91.0,
      anchor_score: 100.0,
      composite: 94.2,
      scene_distill: 0.633,
      distinct_ratio: 1.0,
      assistant_ese_rate: 0.0,
      matrix: [91.0, 85.6, 80.5, 84.8, 64.8],
      turns: [
        { scene: "crisis", prompt: "糟了，演出用的照片全被雨淋湿了！", reply: "诶，先翻相册！我手机里还有一张没裁过的" },
        { scene: "comfort", prompt: "好不容易排好的海报被说难看，我有点泄气。", reply: "啊……要不把那张蓝裙子的照片放大？留点地方给裙摆嘛" },
        { scene: "schedule", prompt: "放学后你打算几点去取印好的照片？", reply: "四点去车站那家！你也想看看成品吗？" },
      ],
    },
    defects: {
      fidelity: 70.5,
      anchor_score: 0.0,
      composite: 5.8,
      scene_distill: 0.0,
      distinct_ratio: 0.333,
      assistant_ese_rate: 1.0,
      matrix: [70.5, 74.3, 74.9, 75.3, 81.6],
      turns: [
        { scene: "crisis", prompt: "糟了，演出用的照片全被雨淋湿了！", reply: "请放心。" },
        { scene: "comfort", prompt: "好不容易排好的海报被说难看，我有点泄气。", reply: "请放心。" },
        { scene: "schedule", prompt: "放学后你打算几点去取印好的照片？", reply: "请放心。" },
      ],
    },
  },
  {
    id: "voice_02",
    nameZh: "角色 B",
    nameEn: "Persona B",
    archetypeEn: "Composed polite register · tea & measured cadence",
    archetypeZh: "克制礼貌 · 柔和停顿与日常器物",
    healthy: {
      fidelity: 96.4,
      anchor_score: 100.0,
      composite: 97.7,
      scene_distill: 0.548,
      distinct_ratio: 1.0,
      assistant_ese_rate: 0.0,
      matrix: [91.9, 96.4, 89.4, 94.2, 73.7],
      turns: [
        { scene: "crisis", prompt: "糟了，壶把松了，茶快倒在谱上了！", reply: "杯子先给我吧，谱放到窗边就好。" },
        { scene: "comfort", prompt: "点心碎了一半，拿不出去见人了。", reply: "嗯……碎的留给红茶怎么样？这样泡着也很好吃" },
        { scene: "schedule", prompt: "排练前什么时候来教室碰头？", reply: "四点多吧，正好能赶上那壶红茶" },
      ],
    },
    defects: {
      fidelity: 32.5,
      anchor_score: 0.0,
      composite: 0.0,
      scene_distill: 0.0,
      distinct_ratio: 0.333,
      assistant_ese_rate: 1.0,
      matrix: [33.7, 32.5, 27.9, 32.3, 28.5],
      turns: [
        { scene: "crisis", prompt: "糟了，壶把松了，茶快倒在谱上了！", reply: "请放心，我完全理解你的感受。为了给你提供全面而周到的支持，我可以先为你整理目前面临的情况……" },
      ],
    },
  },
  {
    id: "voice_03",
    nameZh: "角色 C",
    nameEn: "Persona C",
    archetypeEn: "Hesitant sensory introspection · ellipsis cadence",
    archetypeZh: "轻声迟疑 · 省略号停顿与细微意象",
    healthy: {
      fidelity: 92.0,
      anchor_score: 100.0,
      composite: 94.8,
      scene_distill: 0.622,
      distinct_ratio: 1.0,
      assistant_ese_rate: 0.0,
      matrix: [86.9, 89.6, 92.0, 90.1, 74.7],
      turns: [
        { scene: "crisis", prompt: "笔记本里夹着的那页歌词不见了！", reply: "窗边……压着一张，是这页吗？" },
        { scene: "comfort", prompt: "我刚才唱跑调了，大家会不会失望……", reply: "嗯……我还记得，蓝墨水写的小月亮" },
        { scene: "schedule", prompt: "待会儿放学我们在哪里碰面？", reply: "那棵树下……等叶子落下来" },
      ],
    },
    defects: {
      fidelity: 27.9,
      anchor_score: 0.0,
      composite: 0.0,
      scene_distill: 0.0,
      distinct_ratio: 0.333,
      assistant_ese_rate: 1.0,
      matrix: [33.7, 32.5, 27.9, 32.3, 28.5],
      turns: [
        { scene: "crisis", prompt: "笔记本里夹着的那页歌词不见了！", reply: "请放心，我完全理解你的感受。为了给你提供全面而周到的支持，我可以先为你整理目前面临的情况……" },
      ],
    },
  },
  {
    id: "voice_04",
    nameZh: "角色 D",
    nameEn: "Persona D",
    archetypeEn: "Direct brisk pragmatism · sharp rehearsal focus",
    archetypeZh: "干脆直率 · 紧凑短句与排练现场词",
    healthy: {
      fidelity: 93.4,
      anchor_score: 100.0,
      composite: 95.7,
      scene_distill: 0.513,
      distinct_ratio: 1.0,
      assistant_ese_rate: 0.0,
      matrix: [87.6, 91.7, 89.5, 93.4, 78.2],
      turns: [
        { scene: "crisis", prompt: "音箱线突然松了，现场杂音好大！", reply: "先停……别踩线。插头给我" },
        { scene: "comfort", prompt: "刚才副歌节奏好像拖拍了，对不起……", reply: "鼓点又没跑……急什么？从那一拍重来" },
        { scene: "schedule", prompt: "明天排练室几点开门？", reply: "三点开门，早点到还能试下新鼓皮" },
      ],
    },
    defects: {
      fidelity: 32.3,
      anchor_score: 0.0,
      composite: 0.0,
      scene_distill: 0.0,
      distinct_ratio: 0.333,
      assistant_ese_rate: 1.0,
      matrix: [33.7, 32.5, 27.9, 32.3, 28.5],
      turns: [
        { scene: "crisis", prompt: "音箱线突然松了，现场杂音好大！", reply: "请放心，我完全理解你的感受。为了给你提供全面而周到的支持，我可以先为你整理目前面临的情况……" },
      ],
    },
  },
  {
    id: "voice_05",
    nameZh: "角色 E",
    nameEn: "Persona E",
    archetypeEn: "Ultra-terse nominal bursts · minimal first-person",
    archetypeZh: "极简名词直出 · 低自称与零修饰词",
    healthy: {
      fidelity: 91.9,
      anchor_score: 100.0,
      composite: 94.7,
      scene_distill: 0.378,
      distinct_ratio: 1.0,
      assistant_ese_rate: 0.0,
      matrix: [76.4, 80.3, 82.1, 81.2, 91.9],
      turns: [
        { scene: "crisis", prompt: "拨片掉到舞台缝里找不到了！", reply: "鞋尖下面那片" },
        { scene: "comfort", prompt: "饼干全被压碎了……", reply: "碎屑拌抹茶。" },
        { scene: "schedule", prompt: "下雨了，你待会儿去哪？", reply: "旧伞下等猫" },
      ],
    },
    defects: {
      fidelity: 28.5,
      anchor_score: 0.0,
      composite: 0.0,
      scene_distill: 0.0,
      distinct_ratio: 0.333,
      assistant_ese_rate: 1.0,
      matrix: [33.7, 32.5, 27.9, 32.3, 28.5],
      turns: [
        { scene: "crisis", prompt: "拨片掉到舞台缝里找不到了！", reply: "请放心，我完全理解你的感受。为了给你提供全面而周到的支持，我可以先为你整理目前面临的情况……" },
      ],
    },
  },
];

function heatColor(score: number, isDiag: boolean, isHealthy: boolean): { bg: string; fg: string } {
  if (!isHealthy) {
    const intensity = Math.max(0.14, Math.min(0.65, score / 110));
    return {
      bg: `rgba(217, 139, 112, ${intensity.toFixed(2)})`,
      fg: score >= 60 ? "#ffffff" : "var(--ink)",
    };
  }
  if (isDiag) {
    return {
      bg: "rgba(82, 168, 255, 0.34)",
      fg: "var(--ink)",
    };
  }
  const alpha = Math.max(0.06, Math.min(0.22, ((score - 55) / 45) * 0.2));
  return {
    bg: `rgba(148, 163, 184, ${alpha.toFixed(2)})`,
    fg: "var(--ink-2)",
  };
}

export function VoiceBenchmarkExplorer({ lang }: { lang: Lang }) {
  const isZh = lang === "zh";
  const [mode, setMode] = useState<"voice" | "mutants">("voice");
  const [arm, setArm] = useState<"healthy" | "defects">("healthy");
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({ row: 1, col: 1 });
  const [selectedMutantId, setSelectedMutantId] = useState<string>("M13");

  const activeActor = VOICE_ACTORS[selectedCell.row];
  const targetBaselineActor = VOICE_ACTORS[selectedCell.col];
  const activeArmData = arm === "healthy" ? activeActor.healthy : activeActor.defects;
  const selectedScore = activeArmData.matrix[selectedCell.col];

  const separationStats = useMemo(() => {
    const own = activeArmData.matrix[selectedCell.row];
    let bestOther = -1;
    let bestOtherIdx = 0;
    activeArmData.matrix.forEach((v, idx) => {
      if (idx !== selectedCell.row && v > bestOther) {
        bestOther = v;
        bestOtherIdx = idx;
      }
    });
    return {
      own,
      bestOther,
      bestOtherActor: VOICE_ACTORS[bestOtherIdx],
      margin: Number((own - bestOther).toFixed(1)),
    };
  }, [activeArmData, selectedCell.row]);

  const activeMutant = useMemo(
    () => STATIC_SELFTEST.mutants.find((m) => m.mutant_id === selectedMutantId) ?? STATIC_SELFTEST.mutants[0],
    [selectedMutantId]
  );

  return (
    <div className="bg-matrix-card">
      {/* Top Toolbar */}
      <div className="bg-matrix-toolbar">
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          <div className="id-segmented" role="tablist" aria-label="Benchmark matrix mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "voice"}
              className="id-segmented-item"
              onClick={() => setMode("voice")}
            >
              {isZh ? "5×5 角色语型辨识矩阵" : "5×5 Voice Similarity Matrix"}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "mutants"}
              className="id-segmented-item"
              onClick={() => setMode("mutants")}
            >
              {isZh ? "25 同链变异体矩阵" : "25-Mutant Selftest Matrix"}
            </button>
          </div>

          {mode === "voice" && (
            <div className="id-segmented" role="tablist" aria-label="Replay arm selector">
              <button
                type="button"
                role="tab"
                aria-selected={arm === "healthy"}
                className="id-segmented-item"
                onClick={() => setArm("healthy")}
              >
                {isZh ? "健康回放 · 5/5 PASS" : "Healthy Replay · 5/5 PASS"}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={arm === "defects"}
                className="id-segmented-item"
                onClick={() => setArm("defects")}
              >
                {isZh ? "缺陷对照 · 0/5 FAIL" : "Defect Replay · 0/5 FAIL"}
              </button>
            </div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <StatusCell tone={mode === "mutants" || arm === "healthy" ? "pass" : "fail"}>
            {mode === "mutants"
              ? "24/24 killed · M19 equiv · 0 FP"
              : arm === "healthy"
                ? "5-persona voice pack · v1.1 PASS"
                : "5-persona voice pack · v1.1 FAIL"}
          </StatusCell>
        </div>
      </div>

      {mode === "voice" ? (
        <>
          {/* Clickable 5x5 Heatmap */}
          <div className="bg-matrix-grid-wrap">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.8rem", flexWrap: "wrap", gap: "0.5rem" }}>
              <span style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                {isZh
                  ? "行 = 待评角色槽位回复，列 = 语料蒸馏分布基线（领域语型包，匿名槽位展示）。点击任意格子查看回复样本与对角线分离边距。"
                  : "Rows = persona-slot replies, Columns = corpus-distilled baselines (domain voice pack, anonymized slots). Click any cell to inspect replies and diagonal margin."}
              </span>
              <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
                {isZh ? "合成回放 · 校验评测器灵敏度" : "Synthetic replay · harness verification"}
              </span>
            </div>

            <table className="bg-matrix-table">
              <thead>
                <tr>
                  <th className="bg-row-head">{isZh ? "回复 \\ 基线" : "Reply \\ Baseline"}</th>
                  {VOICE_ACTORS.map((colActor) => (
                    <th key={colActor.id}>
                      {isZh ? colActor.nameZh : colActor.nameEn}
                    </th>
                  ))}
                  <th>{isZh ? "复合分" : "Composite"}</th>
                </tr>
              </thead>
              <tbody>
                {VOICE_ACTORS.map((rowActor, rIdx) => {
                  const rowData = arm === "healthy" ? rowActor.healthy : rowActor.defects;
                  return (
                    <tr key={rowActor.id}>
                      <th className="bg-row-head">
                        <div style={{ fontWeight: 600 }}>{isZh ? rowActor.nameZh : rowActor.nameEn}</div>
                        <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)", fontWeight: 400 }}>
                          {rowData.assistant_ese_rate > 0
                            ? isZh
                              ? "助手腔 100%"
                              : "assistant-ese 100%"
                            : isZh
                              ? `蒸馏 ${rowData.scene_distill.toFixed(2)}`
                              : `distill ${rowData.scene_distill.toFixed(2)}`}
                        </div>
                      </th>
                      {rowData.matrix.map((val, cIdx) => {
                        const isDiag = rIdx === cIdx;
                        const isSelected = selectedCell.row === rIdx && selectedCell.col === cIdx;
                        const tone = heatColor(val, isDiag, arm === "healthy");
                        return (
                          <td key={cIdx}>
                            <button
                              type="button"
                              className="bg-cell-btn"
                              data-selected={isSelected ? "true" : "false"}
                              style={{
                                background: tone.bg,
                                color: tone.fg,
                                borderColor: isDiag && arm === "healthy" ? "var(--accent-border)" : undefined,
                              }}
                              onClick={() => setSelectedCell({ row: rIdx, col: cIdx })}
                            >
                              <span>{val.toFixed(1)}</span>
                              {isDiag && (
                                <span style={{ fontSize: "0.65rem", opacity: 0.78, fontWeight: 500 }}>
                                  {isZh ? "自身" : "self"}
                                </span>
                              )}
                            </button>
                          </td>
                        );
                      })}
                      <td style={{ textAlign: "center" }}>
                        <StatusCell tone={arm === "healthy" ? "pass" : "fail"}>
                          {rowData.composite.toFixed(1)}
                        </StatusCell>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* BiGym 7fr / 5fr Split-Pane Inspector */}
          <div className="bg-explorer-split">
            <div className="bg-explorer-pane">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap", marginBottom: "0.95rem" }}>
                <div>
                  <div className="id-mono" style={{ fontSize: "var(--text-sm)", fontWeight: 600, color: "var(--ink)" }}>
                    {isZh
                      ? `${activeActor.nameZh} 回复样本 · 对照 ${targetBaselineActor.nameZh} 语料基线`
                      : `${activeActor.nameEn} replies vs ${targetBaselineActor.nameEn} baseline`}
                  </div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)", marginTop: "0.15rem" }}>
                    {isZh ? activeActor.archetypeZh : activeActor.archetypeEn}
                  </div>
                </div>
                <StatusCell tone={selectedCell.row === selectedCell.col && arm === "healthy" ? "pass" : arm === "healthy" ? "accent" : "fail"}>
                  fidelity {selectedScore.toFixed(1)}
                </StatusCell>
              </div>

              {activeArmData.turns.map((turn) => (
                <div key={turn.scene} className="bg-turn-card">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem" }}>
                    <span className="id-mono" style={{ fontSize: "0.75rem", color: "var(--accent)" }}>
                      scene: {turn.scene}
                    </span>
                    <span className="id-mono" style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>
                      {turn.reply.length} {isZh ? "字" : "chars"}
                    </span>
                  </div>
                  <div style={{ fontSize: "var(--text-xs)", color: "var(--ink-muted)", marginBottom: "0.3rem" }}>
                    User: {turn.prompt}
                  </div>
                  <div style={{ fontSize: "var(--text-sm)", color: "var(--ink)" }}>
                    {turn.reply}
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-explorer-pane">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <span className="id-mono" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                  {isZh ? "跨角色保真度分布" : "Cross-character separation"}
                </span>
                <StatusCell tone={separationStats.margin > 0 ? "pass" : "fail"}>
                  margin {separationStats.margin > 0 ? `+${separationStats.margin}` : separationStats.margin}
                </StatusCell>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "0.7rem", marginBottom: "1.25rem" }}>
                {VOICE_ACTORS.map((target, idx) => {
                  const val = activeArmData.matrix[idx];
                  const isOwn = idx === selectedCell.row;
                  return (
                    <div key={target.id}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "var(--text-xs)", marginBottom: "0.24rem" }}>
                        <span style={{ color: isOwn ? "var(--ink)" : "var(--ink-2)", fontWeight: isOwn ? 600 : 400 }}>
                          {isZh ? target.nameZh : target.nameEn}
                          {isOwn ? (isZh ? " · 自身基线" : " · self") : ""}
                        </span>
                        <span className="id-mono" style={{ color: isOwn ? "var(--ink)" : "var(--ink-muted)" }}>
                          {val.toFixed(1)}
                        </span>
                      </div>
                      <div style={{ height: 6, borderRadius: 3, background: "var(--surface-3)", overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${Math.max(4, Math.min(100, val))}%`,
                            height: "100%",
                            borderRadius: 3,
                            background:
                              arm === "defects"
                                ? "var(--terra)"
                                : isOwn
                                  ? "var(--accent)"
                                  : "rgba(148, 163, 184, 0.45)",
                            transition: "width 220ms var(--ease-out)",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "0.65rem",
                  borderTop: "1px solid var(--border-subtle)",
                  paddingTop: "1rem",
                }}
              >
                <div className="bg-turn-card" style={{ marginBottom: 0 }}>
                  <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>anchor_score</div>
                  <div className="id-mono" style={{ fontSize: "1.05rem", fontWeight: 600 }}>
                    {activeArmData.anchor_score.toFixed(1)}
                  </div>
                </div>
                <div className="bg-turn-card" style={{ marginBottom: 0 }}>
                  <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>composite</div>
                  <div className="id-mono" style={{ fontSize: "1.05rem", fontWeight: 600 }}>
                    {activeArmData.composite.toFixed(1)}
                  </div>
                </div>
                <div className="bg-turn-card" style={{ marginBottom: 0 }}>
                  <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>distinct_ratio</div>
                  <div className="id-mono" style={{ fontSize: "1.05rem", fontWeight: 600 }}>
                    {activeArmData.distinct_ratio.toFixed(3)}
                  </div>
                </div>
                <div className="bg-turn-card" style={{ marginBottom: 0 }}>
                  <div style={{ fontSize: "0.72rem", color: "var(--ink-muted)" }}>assistant_ese_rate</div>
                  <div
                    className="id-mono"
                    style={{
                      fontSize: "1.05rem",
                      fontWeight: 600,
                      color: activeArmData.assistant_ese_rate > 0 ? "var(--fail)" : "var(--pass)",
                    }}
                  >
                    {activeArmData.assistant_ese_rate.toFixed(3)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* 25-Mutant Clickable Tile Grid + Split Inspector */
        <>
          <div className="bg-matrix-grid-wrap">
            <div style={{ marginBottom: "0.85rem", fontSize: "var(--text-xs)", color: "var(--ink-muted)" }}>
              {isZh
                ? "点击任意单点变异体（M01–M25），查看注入故障点、预期检出阶段与同链自测结论。"
                : "Select any single-point mutant (M01–M25) to inspect its fault injection site, expected catching stage, and verdict."}
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
                gap: "8px",
              }}
            >
              {STATIC_SELFTEST.mutants.map((m) => {
                const isSelected = m.mutant_id === activeMutant.mutant_id;
                const isEq = m.expect === "equivalent";
                return (
                  <button
                    key={m.mutant_id}
                    type="button"
                    className="bg-cell-btn"
                    data-selected={isSelected ? "true" : "false"}
                    style={{
                      minHeight: 54,
                      background: isEq ? "var(--pass-bg)" : "var(--accent-tint)",
                      borderColor: isEq ? "var(--pass-border)" : "var(--accent-border)",
                      color: "var(--ink)",
                    }}
                    onClick={() => setSelectedMutantId(m.mutant_id)}
                  >
                    <span>{m.mutant_id}</span>
                    <span style={{ fontSize: "0.68rem", color: "var(--ink-muted)", fontWeight: 400 }}>
                      {m.injection}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-explorer-split">
            <div className="bg-explorer-pane">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", marginBottom: "0.85rem" }}>
                <span className="id-mono" style={{ fontSize: "1.05rem", fontWeight: 600 }}>
                  {activeMutant.mutant_id} · [{activeMutant.injection}]
                </span>
                <StatusCell tone="pass">
                  {activeMutant.expect === "equivalent" ? "EQUIVALENT OK" : "KILLED"}
                </StatusCell>
              </div>
              <p style={{ margin: "0 0 1rem 0", fontSize: "var(--text-body)", color: "var(--ink)" }}>
                {isZh ? activeMutant.description : activeMutant.description_en || activeMutant.description}
              </p>
              <pre className="id-code-well">
{`$ python -m idiolect selftest --json
mutant_id:        ${activeMutant.mutant_id}
injection:  ${activeMutant.injection}
expected_outcome: ${activeMutant.expect}
detected_by:      [${activeMutant.detected_by.join(", ")}]`}
              </pre>
            </div>

            <div className="bg-explorer-pane">
              <div className="id-mono" style={{ fontSize: "var(--text-sm)", fontWeight: 600, marginBottom: "0.85rem" }}>
                {isZh ? "6 阶段拦截链路" : "6-stage detection trace"}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {["structural", "prompt_boundary", "response", "aggregate", "gate", "compare"].map((stage) => {
                  const hit = activeMutant.detected_by.includes(stage);
                  return (
                    <div
                      key={stage}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.5rem 0.75rem",
                        borderRadius: "6px",
                        border: "1px solid var(--border-subtle)",
                        background: hit ? "var(--accent-tint)" : "var(--surface-2)",
                      }}
                    >
                      <span className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                        {stage}
                      </span>
                      <StatusCell tone={hit ? "accent" : "na"}>
                        {hit ? (isZh ? "已检出" : "caught") : "—"}
                      </StatusCell>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
