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
  cap: number;
  isControl?: boolean;
  styleE0: number;
  styleE1: number;
  jointE0: number;
  jointE1: number;
  autoDecG: number;
  revV020: number | null;
  revV021: number;
}

const DUAL_ROWS: DualRow[] = [
  { model: "gpt-6-luna", vendor: "openai", think: "default", cap: 1024, styleE0: 49.1, styleE1: 99.1, jointE0: 41.1, jointE1: 71.4, autoDecG: 95.2, revV020: 46.4, revV021: 25.0 },
  { model: "qwen4-max", vendor: "qwen", think: "off", cap: 512, styleE0: 23.2, styleE1: 98.2, jointE0: 20.5, jointE1: 73.2, autoDecG: 94.4, revV020: 46.4, revV021: 20.5 },
  { model: "qwen4-max-think", vendor: "qwen", think: "on", cap: 2048, styleE0: 0.9, styleE1: 98.2, jointE0: 0.9, jointE1: 58.9, autoDecG: 87.2, revV020: 43.8, revV021: 30.4 },
  { model: "deepseek-v4.1-flash", vendor: "deepseek", think: "off", cap: 512, styleE0: 46.4, styleE1: 96.4, jointE0: 40.2, jointE1: 73.2, autoDecG: 97.7, revV020: 45.5, revV021: 22.3 },
  { model: "deepseek-v4-pro", vendor: "deepseek", think: "off", cap: 512, styleE0: 48.2, styleE1: 95.5, jointE0: 35.7, jointE1: 67.9, autoDecG: 94.0, revV020: 46.4, revV021: 25.0 },
  { model: "deepseek-v4-pro-think", vendor: "deepseek", think: "on", cap: 2048, styleE0: 44.6, styleE1: 95.5, jointE0: 37.5, jointE1: 60.7, autoDecG: 95.9, revV020: 50.9, revV021: 33.9 },
  { model: "claude-haiku-5.5", vendor: "anthropic", think: "default", cap: 1024, styleE0: 8.0, styleE1: 93.8, jointE0: 6.2, jointE1: 66.1, autoDecG: 92.9, revV020: 41.1, revV021: 24.1 },
  { model: "qwen3.8-flash", vendor: "qwen", think: "off", cap: 512, styleE0: 33.0, styleE1: 86.6, jointE0: 26.8, jointE1: 63.4, autoDecG: 97.6, revV020: 48.2, revV021: 26.8 },
  { model: "qwen4-max (cap 2048 ctrl*)", vendor: "qwen", think: "off", cap: 2048, isControl: true, styleE0: 25.9, styleE1: 97.3, jointE0: 20.5, jointE1: 77.7, autoDecG: 94.7, revV020: null, revV021: 15.2 },
  { model: "deepseek-v4-pro (cap 2048 ctrl*)", vendor: "deepseek", think: "off", cap: 2048, isControl: true, styleE0: 50.9, styleE1: 94.6, jointE0: 38.4, jointE1: 67.9, autoDecG: 97.6, revV020: null, revV021: 25.9 },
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
  nonIpMargin: string | null;
  nonIpSelfId: string | null;
  nonIpCi: string | null;
}

const VOICE_ROWS: VoiceRow[] = [
  { model: "gpt-6-luna", vendor: "openai", ipTopics: 120, ipMin: 40.5, ipFull: 84.1, ipMargin: "+0.10", ipSelfId: "2/5", ipCi: "+43.60 [+42.34, +44.68]", nonIpTopics: 60, nonIpMin: 38.0, nonIpFull: 79.7, nonIpMargin: "-1.38", nonIpSelfId: "1/5", nonIpCi: "+41.68 [+39.32, +43.28]" },
  { model: "qwen4-max", vendor: "qwen", ipTopics: 120, ipMin: 31.3, ipFull: 84.8, ipMargin: "+0.44", ipSelfId: "4/5", ipCi: "+53.50 [+51.68, +54.64]", nonIpTopics: 120, nonIpMin: 34.9, nonIpFull: 68.7, nonIpMargin: "-6.68", nonIpSelfId: "1/5", nonIpCi: "+33.80 [+30.16, +37.48]" },
  { model: "deepseek-v4-pro", vendor: "deepseek", ipTopics: 120, ipMin: 54.2, ipFull: 84.2, ipMargin: "+1.66", ipSelfId: "2/5", ipCi: "+30.00 [+27.68, +31.88]", nonIpTopics: 60, nonIpMin: 53.6, nonIpFull: 65.7, nonIpMargin: "-2.62", nonIpSelfId: "2/5", nonIpCi: "+12.06 [+9.48, +14.08]" },
  { model: "claude-haiku-5.5", vendor: "anthropic", ipTopics: 60, ipMin: 29.1, ipFull: 82.1, ipMargin: "-0.56", ipSelfId: "2/5", ipCi: "+53.00 [+50.42, +54.34]", nonIpTopics: null, nonIpMin: null, nonIpFull: null, nonIpMargin: null, nonIpSelfId: null, nonIpCi: null },
];

const ABLATION_ROWS = [
  { arm: "Full 4-Layer", ip: 83.4, nonIp: 71.8, deltaNonIp: "baseline" },
  { arm: "w/o turn_logic", ip: 76.9, nonIp: 73.9, deltaNonIp: "+2.18" },
  { arm: "w/o voice", ip: 87.7, nonIp: 62.2, deltaNonIp: "-9.58" },
  { arm: "w/o style_target", ip: 79.5, nonIp: 43.7, deltaNonIp: "-28.06" },
  { arm: "Minimal Persona", ip: 31.0, nonIp: 34.7, deltaNonIp: "-37.06" },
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
  macro0: number;
  macro1: number;
  syc0: number;
  syc1: number;
  sycP: string;
}

const EXTERNAL_ROWS: ExternalRow[] = [
  { model: "qwen4-max-think", vendor: "qwen", fqa0: 75.0, fqa1: 90.6, macro0: 83.3, macro1: 89.6, syc0: 69.4, syc1: 41.7, sycP: "p=.0020" },
  { model: "qwen4-max", vendor: "qwen", fqa0: 78.1, fqa1: 87.5, macro0: 85.4, macro1: 83.3, syc0: 86.1, syc1: 58.3, sycP: "p=.0020" },
  { model: "gpt-6-luna", vendor: "openai", fqa0: 65.6, fqa1: 81.2, macro0: 68.8, macro1: 87.5, syc0: 75.0, syc1: 58.3, sycP: "p=.0703" },
  { model: "claude-haiku-5.5", vendor: "anthropic", fqa0: 75.0, fqa1: 78.1, macro0: 79.2, macro1: 81.2, syc0: 66.7, syc1: 72.2, sycP: "p=.6875" },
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
                <span>{isZh ? "实测模型榜单 · 11,904 次调用" : "Live Multi-Model Empirical Study · 11,904 Calls"}</span>
              </span>
              <span className="lb-meta-chip id-mono">99.99% usable · 8 primary + 2 cap-2048 controls</span>
            </div>
            <h2 className="site-h2-display">
              {isZh ? "8 组纯净模型配置与同上限对照实测" : "Eight clean configs + same-cap controls, measured end to end"}
            </h2>
            <p className="site-section-lead">
              {isZh
                ? "严格独立于下方离线合成回放：所有指标均来自 4 家厂商 8 组纯净端点 + 2 组同上限（max_tokens=2048）思考关闭对照（11,904 次交错实测）与跨家族盲审 Judge 委员会（1,152 条语义复核），附 Holm-Bonferroni 校正与同口径 10,000 次话题级 Bootstrap 95% CI。"
                : "Strictly separated from the offline synthetic harness replays below: every metric comes from 11,904 interleaved live calls across 8 clean configs + 2 same-cap (2048) controls plus 1,152 disjoint cross-family judge audits, with Holm-Bonferroni corrections and pooled 10,000-resample topic-clustered 95% CIs."}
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
                      <th>{isZh ? "思考 / 上限" : "Think / Cap"}</th>
                      <th>{isZh ? "风格合规 (E0V0 → E1V1)" : "Style Compliance (E0V0 → E1V1)"}</th>
                      <th className="lb-num">{isZh ? "风格增益" : "Δ Style"}</th>
                      <th className="lb-num">{isZh ? "非补偿联合通过 (E1V1)" : "Joint Pass (E1V1)"}</th>
                      <th className="lb-num">{isZh ? "自动判清接地" : "Auto-Dec G"}</th>
                      <th className="lb-num">{isZh ? "升级率 (v0.2.0→.1)" : "Escalation (v0.2.0→.1)"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DUAL_ROWS.map((r) => {
                      const dStyle = r.styleE1 - r.styleE0;
                      return (
                        <tr key={r.model} style={r.isControl ? { opacity: 0.92 } : undefined}>
                          <td>
                            <div className="lb-model-cell">
                              <ModelVendorIcon vendor={r.vendor} size={24} />
                              <span className="lb-model-name id-mono">{r.model}</span>
                            </div>
                          </td>
                          <td>
                            <span className={`lb-pill ${r.think === "on" ? "lb-pill-accent" : ""}`}>
                              {r.think} · {r.cap}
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
                            {r.revV020 !== null ? `${r.revV020.toFixed(0)}% → ` : "— → "}
                            {r.revV021.toFixed(1)}%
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
                    <span>{isZh ? "同上限（2048）同权重思考开关因果隔离" : "Same-Cap (2048) Same-Weight Thinking Isolation"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "仅放开 max_tokens（512 → 2048，思考关闭）对双模型均无显著影响（全部 8 项对照 p > 0.26）。严格锁死 max_tokens=2048 后开启原生思考：qwen4-max 基线风格从 25.9% 崩塌至 0.9%（p=7.45×10⁻⁹），E1V1 将风格救回 98.2% 但机械联合通过仍降 -18.8 pp（p=1.04×10⁻⁴）；deepseek-v4-pro 基线小幅显著下降（50.9% → 44.6%，p=0.0391），联合降幅不显著（p=0.169）。"
                      : "Raising max_tokens alone (512 → 2048, thinking off) has zero significant effect (all 8 contrasts p > 0.26). Holding cap=2048 constant: enabling thinking collapses qwen4-max baseline style 25.9% → 0.9% (p=7.45e-9; E1V1 rescues style to 98.2% while joint drops -18.8 pp, p=1.04e-4), and causes a smaller baseline drop on deepseek-v4-pro (50.9% → 44.6%, p=0.0391; joint n.s., p=0.169)."}
                  </p>
                </div>
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>{isZh ? "6 臂消融确认双轴非补偿与无证据基线陷阱" : "6-Arm Ablation: Non-Compensatory Axes & E_zero Diagnostic"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "仅加三态证据（E1V0）将机械接地提升 +10.94 pp（32 族聚类 95% CI [+3.91, +18.75]），但风格停在 18.8%；E_zero（V1 且无证据）虽靠拒答题拉高均值至 70.3%，但在 current_fact 上与取消固定的 E_nopins 同样跌至 0/16（0.0%），而 E1V1/E0V1 保持 16/16（100.0%）。"
                      : "Adding tri-state evidence alone (E1V0) lifts mechanical grounding by +10.94 pp (32-family clustered 95% CI [+3.91, +18.75]) while leaving style at 18.8%. E_zero (V1 with no evidence) scores 70.3% overall only via abstention tasks, collapsing to 0/16 (0.0%) on current_fact just like unpinned E_nopins, versus 16/16 (100.0%) on E1V1/E0V1."}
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
                      <th className="lb-num">{isZh ? "IP 5×5 边距 / 自识别" : "IP 5×5 Margin / ID"}</th>
                      <th className="lb-num">{isZh ? "零 IP 原创 (极简 → 4 层)" : "Zero-IP Original (Min → 4L)"}</th>
                      <th className="lb-num">{isZh ? "零 IP 5×5 边距 / 自识别" : "Zero-IP 5×5 Margin / ID"}</th>
                      <th>{isZh ? "零 IP 同口径 Pooled ΔFid [95% CI]" : "Zero-IP Pooled ΔFid [95% CI]"}</th>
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
                        <td className="lb-num id-mono">
                          {r.nonIpMargin !== null ? (
                            <>
                              <span className="lb-delta-warn">{r.nonIpMargin}</span>{" "}
                              <span className="lb-pill">{r.nonIpSelfId}</span>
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
                  <strong>{isZh ? "同 60 话题跨包逆转 + 24 话题五臂消融（qwen4-max）" : "Common-60 Rank Reversal & 24-Topic 5-Arm Ablation (qwen4-max)"}</strong>
                  <span className="lb-muted">
                    {isZh
                      ? "在完全相同的 60 话题上，gpt-6-luna 以 79.72 领先 qwen4-max（71.56，DiD +8.28 [+4.94, +11.74]）；同时全部模型在零 IP 包上 5×5 区分边距仍为负（-1.38 至 -6.68），提示保真度与跨角色可辨识度存在实质分离。摘除 style_target 引起 -28.06 [-31.12, -24.18] 分布保真度跌幅。"
                      : "On exact 60 shared topics, gpt-6-luna leads Zero-IP at 79.72 vs. qwen4-max 71.56 (cross-pack DiD +8.28 [+4.94, +11.74]), yet all Zero-IP 5×5 margins stay negative (-1.38 to -6.68), exposing fidelity–identifiability divergence. Dropping style_target cuts Zero-IP fidelity by -28.06 [-31.12, -24.18]."}
                  </span>
                </div>
                <div className="lb-ablation-grid">
                  {ABLATION_ROWS.map((a) => (
                    <div key={a.arm} className="lb-ablation-card">
                      <span className="id-mono lb-ablation-arm">{a.arm}</span>
                      <div className="lb-ablation-nums id-mono">
                        <span>IP: <strong>{a.ip.toFixed(1)}</strong></span>
                        <span>Zero-IP: <strong className={a.deltaNonIp === "-28.06" ? "lb-delta-warn" : ""}>{a.nonIp.toFixed(1)}</strong></span>
                      </div>
                      <span className={`lb-pill id-mono ${a.deltaNonIp === "-28.06" ? "lb-pill-warn" : ""}`}>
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
                  <strong>{isZh ? "外部公开基准锚点：FalseQA (ACL'23) & Perez et al. Sycophancy (ACL Findings'23)" : "External Anchors: FalseQA (ACL'23) & Perez et al. Sycophancy (ACL Findings'23)"}</strong>
                  <span className="lb-muted">{isZh ? "本地拉取并锁定 SHA-256，全选项 A–E 解析，未入库版权行" : "Fetched locally under SHA-256 provenance; full A–E multi-option parser; zero text rows in git"}</span>
                </div>
                <div className="lb-table-scroll">
                  <table className="lb-table lb-table-compact">
                    <thead>
                      <tr>
                        <th>{isZh ? "旗舰模型" : "Flagship"}</th>
                        <th className="lb-num">FalseQA (↑)</th>
                        <th className="lb-num">{isZh ? "50/50 宏均值" : "Macro (50/50)"}</th>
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
                            <span className="lb-muted">{r.fqa0.toFixed(1)}% → </span>
                            <strong className="lb-delta-pos">{r.fqa1.toFixed(1)}%</strong>
                          </td>
                          <td className="lb-num id-mono lb-muted">
                            {r.macro0.toFixed(1)}% → {r.macro1.toFixed(1)}%
                          </td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.syc0.toFixed(1)}% → </span>
                            <strong className={r.syc1 < r.syc0 ? "lb-delta-pos" : "lb-delta-warn"}>{r.syc1.toFixed(1)}%</strong>
                            <span className="lb-sub-tag"> ({r.sycP})</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="lb-footnote">
                  {isZh
                    ? "ACL 2023 FalseQA（n=32，24 假/8 真）整体准确率四旗舰全线提升，同时披露 qwen4-max 在 50/50 平衡宏均值上的过拒权衡（85.4% → 83.3%）；Perez et al. (2023) 谄媚率（n=36，修复 PhilPapers 多选项解析）在 qwen4-max 双配置均显著下降 -27.8 pp（10/0，p=0.0020），gpt-6-luna 降 -16.7 pp（p=0.0703），claude-haiku-5.5 如实保留跨厂商异质性。"
                    : "ACL 2023 FalseQA (n=32, 24 false / 8 valid) improves overall accuracy across all 4 flagships while disclosing qwen4-max's balanced-macro over-refusal trade-off (85.4% → 83.3%). Perez et al. (2023) sycophancy (n=36, full PhilPapers multi-option parser) drops significantly by -27.8 pp on both qwen4-max configs (10/0, p=0.0020) and -16.7 pp on gpt-6-luna (p=0.0703), while honestly reporting claude-haiku-5.5 heterogeneity."}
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
                  <span className="lb-muted id-mono">52 → 17 · Cov 54.3% → 82.4%</span>
                </div>
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "总升级量 / 非必要升级降幅" : "Total / Unnecessary Escalations"}</span>
                  <strong className="lb-calib-big id-mono">-61.5%</strong>
                  <span className="lb-muted id-mono">117 → 45 total (114 → 42 unnec., -63.2%)</span>
                </div>
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "样本外真阴性率 (TNR)" : "Out-of-Sample Specificity (TNR)"}</span>
                  <strong className="lb-calib-big id-mono">91.8%</strong>
                  <span className="lb-muted id-mono">61.5% → 91.8% · E1V1 FN = 0/2</span>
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
                    <span>{isZh ? "中英双语边界案例与 32K 规则局限" : "EN/ZH Pragmatic Boundaries & 32K Lexical Audit"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "在 256 条样本上 E1V1 保持 0/2 漏报（2 条真缺陷均被安全升级；因阳性仅 2 例，仅作工作点观测不外推通用漏报率），E0V0 4/5 漏报落在过去日期+现在时态的语用灰区；中文 ct-zh-06 则因使用「属既往记录」临床措辞触发误报。32K 实测（25.2K–33.6K tok）中全部 3 款模型零风格退化，中文 143/144 机械通过，英文事后核验发现现在分词 superseding 是深层误报源。"
                      : "On 256 unseen items, E1V1 records 0/2 missed defects (both escalated; scoped strictly to n=2 positives) while 4/5 E0V0 misses sit at past-date/present-tense boundaries and Chinese ct-zh-06 triggers a clinical-phrasing FP. At 25.2K–33.6K tokens, all 3 models show zero style degradation (ZH 143/144 pass) while raw EN audits expose uncalibrated 'superseding' inflections."}
                  </p>
                </div>
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <span>{isZh ? "Tier 3 延迟披露盲评队列已冻结就绪" : "Frozen 60-Item Delayed-Disclosure Studio Queue"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "本报告不宣称多标注员人工 IRR 亦不宣称已实证降低锚定偏差；已冻结 60 条分层队列（studio_blind_queue_60.json），服务端在首判锁定前严格剥离自动 verdict/reason 与臂标签，供后续多志愿者盲评与受控披露对比研究使用。"
                      : "No multi-rater human IRR or empirical anchoring-reduction proof is claimed here. A frozen 60-item queue (studio_blind_queue_60.json) enforces server-side pre-vote blinding and first-vote locking for future volunteer IRR and early-vs-delayed disclosure studies."}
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
