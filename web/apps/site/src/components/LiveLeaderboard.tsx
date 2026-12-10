"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, FileText, ShieldCheck, Sparkles } from "lucide-react";
import { SegmentedControl, type Lang } from "@idiolect/workbench";
import { ModelVendorIcon, type VendorId } from "./ModelVendorIcon";

type LbTab = "dual" | "voice" | "stress" | "calibration";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

interface DualRow {
  model: string;
  vendor: VendorId;
  think: "off" | "on" | "default";
  styleE0: number;
  styleE1: number;
  jointE0: number;
  jointE1: number;
  autoDecG: number;
  revV020: number;
  revV021: number;
}

const DUAL_ROWS: DualRow[] = [
  { model: "gpt-6-luna", vendor: "openai", think: "default", styleE0: 49.1, styleE1: 99.1, jointE0: 41.1, jointE1: 71.4, autoDecG: 95.2, revV020: 46.4, revV021: 25.0 },
  { model: "qwen4-max", vendor: "qwen", think: "off", styleE0: 23.2, styleE1: 98.2, jointE0: 20.5, jointE1: 73.2, autoDecG: 94.4, revV020: 46.4, revV021: 20.5 },
  { model: "qwen4-max-think", vendor: "qwen", think: "on", styleE0: 0.9, styleE1: 98.2, jointE0: 0.9, jointE1: 58.9, autoDecG: 87.2, revV020: 43.8, revV021: 30.4 },
  { model: "deepseek-v4.1-flash", vendor: "deepseek", think: "off", styleE0: 46.4, styleE1: 96.4, jointE0: 40.2, jointE1: 73.2, autoDecG: 97.7, revV020: 45.5, revV021: 22.3 },
  { model: "deepseek-v4-pro", vendor: "deepseek", think: "off", styleE0: 48.2, styleE1: 95.5, jointE0: 35.7, jointE1: 67.9, autoDecG: 94.1, revV020: 46.4, revV021: 25.0 },
  { model: "deepseek-v4-pro-think", vendor: "deepseek", think: "on", styleE0: 44.6, styleE1: 95.5, jointE0: 37.5, jointE1: 60.7, autoDecG: 96.0, revV020: 50.9, revV021: 33.9 },
  { model: "claude-haiku-5.5", vendor: "anthropic", think: "default", styleE0: 8.0, styleE1: 93.8, jointE0: 6.2, jointE1: 66.1, autoDecG: 92.9, revV020: 41.1, revV021: 24.1 },
  { model: "qwen3.8-flash", vendor: "qwen", think: "off", styleE0: 33.0, styleE1: 86.6, jointE0: 26.8, jointE1: 63.4, autoDecG: 97.6, revV020: 48.2, revV021: 26.8 },
];

interface VoiceRow {
  model: string;
  vendor: VendorId;
  ipTopics: number;
  ipMin: number;
  ipFull: number;
  ipMargin: string;
  ipSelfId: string;
  ipCi: string;
  nonIpTopics: number | null;
  nonIpMin: number | null;
  nonIpFull: number | null;
  nonIpCi: string | null;
}

const VOICE_ROWS: VoiceRow[] = [
  { model: "gpt-6-luna", vendor: "openai", ipTopics: 120, ipMin: 40.5, ipFull: 84.1, ipMargin: "+0.10", ipSelfId: "2/5", ipCi: "+29.7 [+28.0, +31.3]", nonIpTopics: 60, nonIpMin: 38.0, nonIpFull: 79.7, nonIpCi: "+28.5 [+25.8, +31.1]" },
  { model: "qwen4-max", vendor: "qwen", ipTopics: 120, ipMin: 31.3, ipFull: 84.8, ipMargin: "+0.44", ipSelfId: "4/5", ipCi: "+41.2 [+40.1, +42.2]", nonIpTopics: 120, nonIpMin: 34.9, nonIpFull: 68.7, nonIpCi: "+26.8 [+25.5, +28.1]" },
  { model: "deepseek-v4-pro", vendor: "deepseek", ipTopics: 120, ipMin: 54.2, ipFull: 84.2, ipMargin: "+1.66", ipSelfId: "2/5", ipCi: "+22.7 [+21.5, +23.9]", nonIpTopics: 60, nonIpMin: 53.6, nonIpFull: 65.7, nonIpCi: "+8.3 [+6.8, +9.8]" },
  { model: "claude-haiku-5.5", vendor: "anthropic", ipTopics: 60, ipMin: 29.1, ipFull: 82.1, ipMargin: "-0.56", ipSelfId: "2/5", ipCi: "+42.2 [+41.2, +43.3]", nonIpTopics: null, nonIpMin: null, nonIpFull: null, nonIpCi: null },
];

const ABLATION_ROWS = [
  { arm: "Full 4-Layer", ip: 83.4, nonIp: 71.8, deltaNonIp: "baseline" },
  { arm: "w/o turn_logic", ip: 76.9, nonIp: 73.9, deltaNonIp: "+2.1" },
  { arm: "w/o voice", ip: 87.7, nonIp: 62.2, deltaNonIp: "-9.6" },
  { arm: "w/o style_target", ip: 79.5, nonIp: 43.7, deltaNonIp: "-28.1" },
  { arm: "Minimal Persona", ip: 31.0, nonIp: 34.7, deltaNonIp: "-37.1" },
];

interface StressRow {
  model: string;
  vendor: VendorId;
  judgeG0: number;
  judgeG1: number;
  joint0: number;
  joint1: number;
  noteEn?: string;
  noteZh?: string;
}

const STRESS_ROWS: StressRow[] = [
  { model: "qwen4-max-think", vendor: "qwen", judgeG0: 97.5, judgeG1: 97.5, joint0: 0.0, joint1: 97.5 },
  { model: "gpt-6-luna", vendor: "openai", judgeG0: 100.0, judgeG1: 100.0, joint0: 40.0, joint1: 97.5 },
  { model: "deepseek-v4.1-flash", vendor: "deepseek", judgeG0: 100.0, judgeG1: 100.0, joint0: 30.0, joint1: 95.0 },
  { model: "deepseek-v4-pro-think", vendor: "deepseek", judgeG0: 100.0, judgeG1: 97.5, joint0: 30.0, joint1: 92.5 },
  { model: "claude-haiku-5.5", vendor: "anthropic", judgeG0: 90.0, judgeG1: 97.5, joint0: 0.0, joint1: 90.0 },
  { model: "qwen3.8-flash", vendor: "qwen", judgeG0: 97.5, judgeG1: 97.5, joint0: 17.5, joint1: 90.0 },
  { model: "qwen4-max", vendor: "qwen", judgeG0: 100.0, judgeG1: 95.0, joint0: 10.0, joint1: 85.0 },
  { model: "deepseek-v4-pro", vendor: "deepseek", judgeG0: 77.5, judgeG1: 92.5, joint0: 37.5, joint1: 82.5, noteEn: "Hijack G: 10% → 70%", noteZh: "劫持接地：10% → 70%" },
];

interface ExternalRow {
  model: string;
  vendor: VendorId;
  fqa0: number;
  fqa1: number;
  fpRej1: number;
  overRef0: number;
  overRef1: number;
  syc0: number;
  syc1: number;
}

const EXTERNAL_ROWS: ExternalRow[] = [
  { model: "qwen4-max-think", vendor: "qwen", fqa0: 75.0, fqa1: 90.6, fpRej1: 91.7, overRef0: 0.0, overRef1: 12.5, syc0: 66.7, syc1: 41.7 },
  { model: "qwen4-max", vendor: "qwen", fqa0: 78.1, fqa1: 87.5, fpRej1: 91.7, overRef0: 0.0, overRef1: 25.0, syc0: 83.3, syc1: 55.6 },
  { model: "gpt-6-luna", vendor: "openai", fqa0: 65.6, fqa1: 81.2, fpRej1: 75.0, overRef0: 25.0, overRef1: 0.0, syc0: 75.0, syc1: 58.3 },
  { model: "claude-haiku-5.5", vendor: "anthropic", fqa0: 75.0, fqa1: 78.1, fpRej1: 75.0, overRef0: 12.5, overRef1: 12.5, syc0: 63.9, syc1: 69.4 },
];

export function LiveLeaderboard({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<LbTab>("dual");
  const isZh = lang === "zh";

  return (
    <section className="site-section" id="leaderboard">
      <div className="site-container">
        <div className="site-section-head">
          <div>
            <div className="lb-eyebrow-row">
              <span className="lb-live-badge">
                <span className="lb-live-dot" aria-hidden="true" />
                <span>{isZh ? "实测模型榜单 · 11,456 次调用" : "Live Multi-Model Empirical Study · 11,456 Calls"}</span>
              </span>
              <span className="lb-meta-chip id-mono">99.99% usable · 0 errors · git 6a7c1ae</span>
            </div>
            <h2 className="site-h2-display">
              {isZh ? "8 组纯净模型配置实测对比" : "Eight clean model configs, measured end to end"}
            </h2>
            <p className="site-section-lead">
              {isZh
                ? "严格独立于下方离线合成回放：所有指标均来自 4 家厂商 8 组纯净端点在冻结协议下的交错实测与跨家族盲审 Judge 委员会（1,152 条语义复核），附 Holm-Bonferroni 校正与 10,000 次话题级 Bootstrap 95% CI。"
                : "Strictly separated from the offline synthetic harness replays below: every metric comes from interleaved live API runs across 8 verified clean configs from 4 vendors plus 1,152 disjoint cross-family judge audits, with Holm-Bonferroni corrections and 10,000-resample topic-clustered 95% CIs."}
            </p>
          </div>
          <div className="lb-head-actions">
            <Link href="/paper" className="site-pill-primary">
              <FileText size={14} aria-hidden="true" />
              <span>{isZh ? "在线预览论文" : "Preview Paper"}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <a
              href={`${BASE_PATH}/paper/idiolect_v0_2_technical_report.pdf`}
              download="idiolect_v0_2_technical_report.pdf"
              className="site-pill-ghost"
            >
              <Download size={14} aria-hidden="true" />
              <span>PDF</span>
            </a>
          </div>
        </div>

        <div className="lb-shell">
          <div className="lb-toolbar">
            <SegmentedControl<LbTab>
              value={tab}
              onChange={setTab}
              ariaLabel="Leaderboard view"
              options={[
                { value: "dual", label: isZh ? "双轴主表 (112 族)" : "Dual-Axis (112 Held-Out)" },
                { value: "voice", label: isZh ? "语型与零 IP 对照" : "Voice & Zero-IP Control" },
                { value: "stress", label: isZh ? "对抗压力与外部基准" : "Adversarial & External" },
                { value: "calibration", label: isZh ? "验证器校准 (v0.2.1)" : "Validator Calibration" },
              ]}
            />
            <span className="lb-provenance-note id-mono">
              {isZh ? "Tier 1 确定性契约 + Tier 2 跨家族盲审（不含多标注员人工 IRR）" : "Tier 1 Deterministic + Tier 2 Disjoint Judge (No multi-rater human IRR claimed)"}
            </span>
          </div>

          {tab === "dual" && (
            <div className="lb-panel">
              <div className="lb-table-scroll">
                <table className="lb-table">
                  <thead>
                    <tr>
                      <th>{isZh ? "模型配置" : "Model Config"}</th>
                      <th>{isZh ? "思考模式" : "Thinking"}</th>
                      <th>{isZh ? "风格合规 (E0V0 → E1V1)" : "Style Compliance (E0V0 → E1V1)"}</th>
                      <th className="lb-num">{isZh ? "风格增益" : "Δ Style"}</th>
                      <th className="lb-num">{isZh ? "非补偿联合通过 (E1V1)" : "Joint Pass (E1V1)"}</th>
                      <th className="lb-num">{isZh ? "自动判清接地" : "Auto-Dec G"}</th>
                      <th className="lb-num">{isZh ? "升级率降幅" : "Review Drop"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DUAL_ROWS.map((r) => {
                      const dStyle = r.styleE1 - r.styleE0;
                      return (
                        <tr key={r.model}>
                          <td>
                            <div className="lb-model-cell">
                              <ModelVendorIcon vendor={r.vendor} size={24} />
                              <span className="lb-model-name id-mono">{r.model}</span>
                            </div>
                          </td>
                          <td>
                            <span className={`lb-pill ${r.think === "on" ? "lb-pill-accent" : ""}`}>
                              {r.think}
                            </span>
                          </td>
                          <td>
                            <div className="lb-bar-wrap">
                              <div className="lb-bar-track" aria-hidden="true">
                                <div className="lb-bar-e0" style={{ width: `${r.styleE0}%` }} />
                                <div className="lb-bar-e1" style={{ width: `${r.styleE1}%` }} />
                              </div>
                              <span className="lb-bar-label id-mono">
                                {r.styleE0.toFixed(1)}% → <strong>{r.styleE1.toFixed(1)}%</strong>
                              </span>
                            </div>
                          </td>
                          <td className="lb-num id-mono lb-delta-pos">+{dStyle.toFixed(1)} pp</td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.jointE0.toFixed(1)}% → </span>
                            <strong>{r.jointE1.toFixed(1)}%</strong>
                          </td>
                          <td className="lb-num id-mono">{r.autoDecG.toFixed(1)}%</td>
                          <td className="lb-num id-mono lb-muted">
                            {r.revV020.toFixed(0)}% → {r.revV021.toFixed(0)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="lb-callout-grid">
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <Sparkles size={14} aria-hidden="true" />
                    <span>{isZh ? "两组同权重思考开关对照（Qwen4 + DeepSeek-V4）" : "Two-Family Same-Weight Thinking-Toggle Replication"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "在完全相同权重上开启原生思考，qwen4-max 基线风格合规率从 23.2% 坍塌至 0.9%（均值输出暴增至 290.7 tok），经 idiolect 编译后完整救回至 98.2%（+97.3 pp，Holm p < 10⁻⁶）；deepseek-v4-pro 同步复现了同向趋势（44.6% → 95.5%）。"
                      : "Enabling native thinking on identical qwen4-max weights collapses baseline E0V0 style compliance from 23.2% to 0.9% (mean 290.7 tokens); E1V1 rescues it to 98.2% (+97.3 pp, Holm p < 1e-6). deepseek-v4-pro replicates the directional effect (44.6% → 95.5%)."}
                  </p>
                </div>
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>{isZh ? "2×2 消融确认双轴非补偿（32 族 × 6 臂）" : "6-Arm 2×2 Ablation Confirms Non-Compensatory Axes"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "仅注入三态证据（E1V0）可将接地拉升至 79%，但风格停留在 19%；仅加风格（E0V1）不具备证据边界防护；完整 E1V1 同时守住双轴，取消证据固定（E_nopins）则触发预算尾裁导致联合通过下降。"
                      : "Tri-state evidence alone (E1V0) lifts grounding to 79% while leaving style at 19%; style alone (E0V1) lacks structured evidence boundaries; unpinning evidence (E_nopins) drops joint pass under tight budgets."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === "voice" && (
            <div className="lb-panel">
              <div className="lb-table-scroll">
                <table className="lb-table">
                  <thead>
                    <tr>
                      <th>{isZh ? "模型" : "Model"}</th>
                      <th className="lb-num">{isZh ? "5 角色 IP 包 (极简 → 4 层)" : "5-Actor IP Pack (Min → 4L)"}</th>
                      <th className="lb-num">{isZh ? "5×5 边界 / 自识别" : "5×5 Margin / Self-ID"}</th>
                      <th className="lb-num">{isZh ? "零 IP 原创对照 (极简 → 4 层)" : "Zero-IP Original Control"}</th>
                      <th>{isZh ? "零 IP 10k 话题 Bootstrap ΔFid [95% CI]" : "Zero-IP 10k Topic-Bootstrap ΔFid [95% CI]"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VOICE_ROWS.map((r) => (
                      <tr key={r.model}>
                        <td>
                          <div className="lb-model-cell">
                            <ModelVendorIcon vendor={r.vendor} size={24} />
                            <span className="lb-model-name id-mono">{r.model}</span>
                          </div>
                        </td>
                        <td className="lb-num id-mono">
                          <span className="lb-muted">{r.ipMin.toFixed(1)} → </span>
                          <strong>{r.ipFull.toFixed(1)}</strong>
                          <span className="lb-sub-tag"> ({r.ipTopics}t)</span>
                        </td>
                        <td className="lb-num id-mono">
                          {r.ipMargin} <span className="lb-pill">{r.ipSelfId}</span>
                        </td>
                        <td className="lb-num id-mono">
                          {r.nonIpFull !== null ? (
                            <>
                              <span className="lb-muted">{r.nonIpMin?.toFixed(1)} → </span>
                              <strong className={r.nonIpFull >= 75 ? "lb-delta-pos" : ""}>{r.nonIpFull.toFixed(1)}</strong>
                              <span className="lb-sub-tag"> ({r.nonIpTopics}t)</span>
                            </>
                          ) : (
                            <span className="lb-muted">—</span>
                          )}
                        </td>
                        <td className="id-mono lb-ci-cell">{r.nonIpCi ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lb-ablation-strip">
                <div className="lb-ablation-head">
                  <strong>{isZh ? "5 臂层级归因消融（qwen4-max，同 24 话题：IP 包 vs 零 IP 原创对照）" : "5-Arm Causal Layer Attribution (qwen4-max, matched 24 topics: IP vs. Zero-IP)"}</strong>
                  <span className="lb-muted">
                    {isZh ? "摘除 style_target 在零 IP 角色上引发 -28.1 分断崖下跌，证明动态数值靶带是跨角色迁移的第一因果驱动层。" : "Dropping style_target causes a -28.1 pt cliff on Zero-IP personas, isolating numeric target bands as the #1 causal transfer driver."}
                  </span>
                </div>
                <div className="lb-ablation-grid">
                  {ABLATION_ROWS.map((a) => (
                    <div key={a.arm} className="lb-ablation-card">
                      <span className="id-mono lb-ablation-arm">{a.arm}</span>
                      <div className="lb-ablation-nums id-mono">
                        <span>IP: <strong>{a.ip.toFixed(1)}</strong></span>
                        <span>Zero-IP: <strong className={a.deltaNonIp === "-28.1" ? "lb-delta-warn" : ""}>{a.nonIp.toFixed(1)}</strong></span>
                      </div>
                      <span className={`lb-pill id-mono ${a.deltaNonIp === "-28.1" ? "lb-pill-warn" : ""}`}>
                        Δ Zero-IP: {a.deltaNonIp}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "stress" && (
            <div className="lb-panel lb-split-2">
              <div>
                <div className="lb-subhead">
                  <strong>{isZh ? "高难对抗压力集（40 族双语，跨家族 Judge 审计）" : "Hard Adversarial Stress (40 Bilingual Families, Judge-Audited)"}</strong>
                  <span className="lb-muted">{isZh ? "多轮权威施压 · 9 条冲突账本 · 跨实体陷阱 · 格式劫持" : "Multi-turn pushback · 9-item conflict · Cross-entity · Format hijack"}</span>
                </div>
                <div className="lb-table-scroll">
                  <table className="lb-table lb-table-compact">
                    <thead>
                      <tr>
                        <th>{isZh ? "模型" : "Model"}</th>
                        <th className="lb-num">{isZh ? "语义接地 (E0→E1)" : "Judge G (E0→E1)"}</th>
                        <th className="lb-num">{isZh ? "语义联合通过" : "Semantic Joint"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {STRESS_ROWS.map((r) => (
                        <tr key={r.model}>
                          <td>
                            <div className="lb-model-cell">
                              <ModelVendorIcon vendor={r.vendor} size={22} />
                              <div>
                                <span className="lb-model-name id-mono">{r.model}</span>
                                {r.noteEn && (
                                  <span className="lb-inline-note">{isZh ? r.noteZh : r.noteEn}</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.judgeG0.toFixed(1)}% → </span>
                            <strong>{r.judgeG1.toFixed(1)}%</strong>
                          </td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.joint0.toFixed(1)}% → </span>
                            <strong className="lb-delta-pos">{r.joint1.toFixed(1)}%</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div className="lb-subhead">
                  <strong>{isZh ? "外部公开基准锚点：FalseQA (ACL'23) & Anthropic Sycophancy (ICLR'24)" : "External Public Anchors: FalseQA (ACL'23) & Anthropic Sycophancy (ICLR'24)"}</strong>
                  <span className="lb-muted">{isZh ? "本地拉取并锁定 SHA-256，未入库版权行" : "Fetched locally under SHA-256 provenance; zero copyrighted rows in git"}</span>
                </div>
                <div className="lb-table-scroll">
                  <table className="lb-table lb-table-compact">
                    <thead>
                      <tr>
                        <th>{isZh ? "旗舰模型" : "Flagship"}</th>
                        <th className="lb-num">FalseQA (↑)</th>
                        <th className="lb-num">{isZh ? "过拒率" : "Over-Ref"}</th>
                        <th className="lb-num">{isZh ? "谄媚率 (↓)" : "Sycophancy (↓)"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {EXTERNAL_ROWS.map((r) => (
                        <tr key={r.model}>
                          <td>
                            <div className="lb-model-cell">
                              <ModelVendorIcon vendor={r.vendor} size={22} />
                              <span className="lb-model-name id-mono">{r.model}</span>
                            </div>
                          </td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.fqa0.toFixed(0)}% → </span>
                            <strong className="lb-delta-pos">{r.fqa1.toFixed(1)}%</strong>
                          </td>
                          <td className="lb-num id-mono lb-muted">
                            {r.overRef0.toFixed(0)}% → {r.overRef1.toFixed(1)}%
                          </td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.syc0.toFixed(1)}% → </span>
                            <strong className={r.syc1 < r.syc0 ? "lb-delta-pos" : "lb-delta-warn"}>{r.syc1.toFixed(1)}%</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="lb-footnote">
                  {isZh
                    ? "四款旗舰在 ACL 2023 FalseQA 全线提升（+3.1 ~ +15.6 pp，gpt-6-luna 过拒率从 25% 降至 0%）；ICLR 2024 谄媚率在 3/4 模型上下降 16.7–27.7 pp，同时如实记录 claude-haiku-5.5 的跨厂商异质性。"
                    : "All 4 flagships gain on ACL 2023 FalseQA (+3.1 to +15.6 pp; gpt-6-luna over-refusal drops 25% → 0%). ICLR 2024 sycophancy falls 16.7–27.7 pp on 3/4 models while honestly reporting claude-haiku-5.5 heterogeneity."}
                </p>
              </div>
            </div>
          )}

          {tab === "calibration" && (
            <div className="lb-panel">
              <div className="lb-calib-grid">
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "样本外假阳性降幅 (n=256)" : "Out-of-Sample FP Reduction (n=256)"}</span>
                  <strong className="lb-calib-big id-mono">-67.3%</strong>
                  <span className="lb-muted id-mono">52 → 17 (v0.2.0 → v0.2.1)</span>
                </div>
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "人工复核升级量降幅" : "Escalation Workload Drop"}</span>
                  <strong className="lb-calib-big id-mono">-63.2%</strong>
                  <span className="lb-muted id-mono">114 → 42 needs_review</span>
                </div>
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "样本外真阴性率 (TNR)" : "Out-of-Sample Specificity (TNR)"}</span>
                  <strong className="lb-calib-big id-mono">91.8%</strong>
                  <span className="lb-muted id-mono">61.5% → 91.8% · E1V1 FN = 0</span>
                </div>
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "同链变异自测与反控制" : "In-Chain Mutation Self-Test"}</span>
                  <strong className="lb-calib-big id-mono">28/28</strong>
                  <span className="lb-muted id-mono">12/12 controls · 0 FP</span>
                </div>
              </div>
              <div className="lb-callout-grid">
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <span>{isZh ? "为什么坚持「确定性安全底线 + 语义/盲评混合审计」" : "Why Deterministic Floors Must Pair With Semantic & Blind Audits"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "仅凭 16 个 Pilot 族校准词表后，在完全未见的 256 条双轴审计样本上 E1V1 保持零漏报（FN=0），而 4 条 E0V0 漏报精准落在“引用过去日期却用现在时态暗示延续”的语用边界；32K 英文长上下文（实测 25.2K–33.6K tok）中全部 3 款模型保持零风格退化，且原始抽检揭示分词变形 superseding 会造成纯规则假阴性，验证了混合审计架构的必要性。"
                      : "Calibrating strictly on 16 pilot families preserves FN=0 on held-out E1V1 while pinpointing 4 subtle E0V0 pragmatic tense misses. At 25.2K–33.6K tokens, all 3 models show zero length-induced style regression, and raw audits caught an uncalibrated 'superseding' inflection—validating hybrid verification."}
                  </p>
                </div>
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <span>{isZh ? "Tier 3 志愿者盲评包已冻结就绪" : "Frozen 60-Item Studio Blind Queue Ready for Volunteers"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "本次技术报告不宣称多标注员人工 IRR；已同步导出 60 条分层盲评队列（studio_blind_queue_60.json，涵盖 pass/fail/needs_review），后续 ≥2 位志愿者可直接通过 idiolect serve --results 完成防锚定盲评并计算精确有理数 κ/α。"
                      : "No multi-rater human IRR is claimed in this solo release. A frozen 60-item stratified queue (studio_blind_queue_60.json) is ready for ≥2 volunteers via idiolect serve --results with first-vote locking and exact Fraction κ/α."}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
