"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Maximize2,
  ShieldCheck,
  X,
} from "lucide-react";
import { SegmentedControl } from "@idiolect/workbench";
import { useSite } from "../../components/SiteContext";
import { SiteHeader } from "../../components/SiteHeader";

type PaperTab = "pdf" | "figures" | "summary";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
const PDF_URL = `${BASE_PATH}/paper/idiolect_v0_2_technical_report.pdf`;

const PAPER_BIBTEX = `@techreport{puresky271_2026_idiolect_v02,
  title       = {idiolect: A Zero-Dependency Context Contract Compiler, Non-Compensatory Dual-Axis Evaluation Harness, and Blind HCI Audit Workbench for Conversational AI},
  author      = {puresky271},
  institution = {Northeastern University},
  year        = {2026},
  month       = dec,
  note        = {v0.2.1 Confirmation Study (git 6a7c1ae + V2 Anthropic Flagship), 13,840 live evaluations across 4 vendors + 1,296 disjoint judge audits},
  url         = {https://puresky271.github.io/idiolect/paper/}
}`;

interface FigureItem {
  id: string;
  file: string;
  labelEn: string;
  labelZh: string;
  titleEn: string;
  titleZh: string;
  captionEn: string;
  captionZh: string;
}

const FIGURES: FigureItem[] = [
  {
    id: "fig1",
    file: "fig1_dual_axis_and_thinking.png",
    labelEn: "Figure 1 · Track A1",
    labelZh: "图 1 · 双轴主线与思考开关",
    titleEn: "Held-Out Dual-Axis Gains, 3-Family Same-Cap 2048 Spectrum & 6-Arm Ablation",
    titleZh: "112 族双轴增益、三家族同上限 2048 思考光谱与六臂消融",
    captionEn:
      "Paired E0V0 to E1V1 shifts across 8 primary configs, 2 same-cap (2048) thinking-off controls, and V2 claude-opus-5-5 low/high (n=112 untouched families; qwen4-max 25.9% → 0.9%, deepseek-v4-pro 50.9% → 44.6%, opus-5-5 4× thinking with zero style/joint drop) alongside 6-arm ablation showing E_zero and NoPin scoring 0% on current_fact.",
    captionZh:
      "8 组主配置 + 2 组同上限（2048）对照 + V2 claude-opus-5-5（low/high）在 112 个未见双语家族上的配对变化（揭示 Qwen 崩塌、DeepSeek 微降、Opus 零退化的三家族光谱），右栏展示 6 臂消融中 E_zero 与 NoPin 在 current_fact 上归零。",
  },
  {
    id: "fig2",
    file: "fig2_voice_ip_and_ablation.png",
    labelEn: "Figure 2 · Track B & B2",
    labelZh: "图 2 · 四厂商同 60 话题语型对照与 24 话题消融",
    titleEn: "4-Vendor Common-60 Comparison, Universal Negative Zero-IP Margins & 5-Arm Ablation",
    titleZh: "四厂商同 60 话题跨包对照、全员零 IP 负边距披露与五臂消融",
    captionEn:
      "On exact 60 shared topics across 8,880 live calls, gpt-6-luna leads Zero-IP at 79.72 ahead of claude-opus-5-5 (71.82), qwen4-max (71.56), and deepseek-v4-pro (65.66), while ALL 4 vendor families retain negative Zero-IP 5×5 margins (-1.38 to -5.44); dropping style_target causes a -28.06 [-31.12, -24.18] drop on 24 matched topics.",
    captionZh:
      "8,880 次实测中，在完全相同的 60 话题上 gpt-6-luna（79.72）与 claude-opus-5-5（71.82）领跑零 IP 原创包，但四大厂商全员零 IP 5×5 区分边距仍为负值（-1.38 至 -5.44）；24 话题消融显示移除 style_target 引起 -28.06 [-31.12, -24.18] 跌幅。",
  },
  {
    id: "fig3",
    file: "fig3_stress_and_external.png",
    labelEn: "Figure 3 · Track C1 & C2",
    labelZh: "图 3 · 对抗硬压力与五旗舰外部公开基准",
    titleEn: "Hard Adversarial Stress, ACL 2023 FalseQA & Perez et al. Sycophancy (5 Flagships)",
    titleZh: "双语对抗硬压力测试、ACL 2023 FalseQA 与 Perez et al. 谄媚率基准（五旗舰）",
    captionEn:
      "Disjoint judge audits on 40 adversarial families across 9 configs plus ACL 2023 FalseQA (n=32; claude-opus-5-5 leads at 93.8% / 91.7% macro) and Perez et al. (2023) Sycophancy (n=36, full A–E parser; -27.8 pp p=0.0020 on qwen4-max and opus-5-5 reversing haiku's uptick).",
    captionZh:
      "9 组配置在 40 个双语对抗硬压力家族的跨家族盲审结果，叠加 ACL 2023 FalseQA（n=32，claude-opus-5-5 以 93.8% 登顶）与 Perez et al. (2023) Sycophancy（n=36，qwen4-max 显著降 -27.8 pp，opus-5-5 逆转 haiku 上行趋势）。",
  },
  {
    id: "fig4",
    file: "fig4_validator_calibration.png",
    labelEn: "Figure 4 · Track D",
    labelZh: "图 4 · 验证器样本外校准",
    titleEn: "Out-of-Sample Validator Calibration (v0.2.0 → v0.2.1)",
    titleZh: "确定性验证器样本外校准前沿（v0.2.0 → v0.2.1）",
    captionEn:
      "Strict 16-family pilot calibration on 256 unseen items cuts FP by 67.3% (52 → 17) and total escalations by 61.5% (117 → 45; unnecessary 114 → 42, -63.2%; 3/3 true defects preserved) while holding E1V1 FN = 0/2.",
    captionZh:
      "仅在 16 个 Pilot 家族上校准后，在 256 项未见样本上将误报压低 67.3%（52 → 17）、总升级量下降 61.5%（117 → 45，其中非必要升级 114 → 42 降 63.2%，3/3 真缺陷全部保留），E1V1 漏报 0/2。",
  },
];

export default function PaperPage() {
  const { lang } = useSite();
  const isZh = lang === "zh";
  const [tab, setTab] = useState<PaperTab>("pdf");
  const [copiedBib, setCopiedBib] = useState(false);
  const [lightbox, setLightbox] = useState<FigureItem | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const copyBibtex = async () => {
    try {
      await navigator.clipboard.writeText(PAPER_BIBTEX);
      setCopiedBib(true);
      setTimeout(() => setCopiedBib(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <>
      <SiteHeader solid />

      <main className="paper-page">
        <div className="site-container">
          <div className="paper-breadcrumb">
            <Link href="/" className="paper-back-link">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{isZh ? "返回首页" : "Back to overview"}</span>
            </Link>
            <span className="paper-meta-pill id-mono">
              v0.2.1 Confirmation Study + V2 · git 6a7c1ae · 14 pp · 27 refs
            </span>
          </div>

          <header className="paper-header">
            <h1 className="paper-title">
              idiolect: A Zero-Dependency Context Contract Compiler, Non-Compensatory Dual-Axis
              Evaluation Harness, and Blind HCI Audit Workbench for Conversational AI
            </h1>
            {isZh && (
              <p className="paper-subtitle-zh">
                面向对话式 AI 的零依赖上下文契约编译器、非补偿双轴评测引擎与延迟披露盲评 HCI 工作台（13,840 次跨厂商实证研究技术报告）
              </p>
            )}

            <div className="paper-authors-row">
              <span>
                <strong>puresky271</strong> · Northeastern University · December 2026
              </span>
              <span className="paper-stat-strip id-mono">
                13,840 live calls · 4 vendors · 1,296 disjoint judge audits · 28/28 mutants killed
              </span>
            </div>

            <div className="paper-actions">
              <a
                href={PDF_URL}
                download="idiolect_v0_2_technical_report.pdf"
                className="site-pill-primary"
              >
                <Download size={14} aria-hidden="true" />
                <span>{isZh ? "下载 PDF (732 KB)" : "Download PDF (732 KB)"}</span>
              </a>
              <a
                href={PDF_URL}
                target="_blank"
                rel="noreferrer"
                className="site-pill-ghost"
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>{isZh ? "新标签打开原版 PDF" : "Open Raw PDF"}</span>
              </a>
              <a
                href="https://github.com/puresky271/idiolect/tree/main/paper"
                target="_blank"
                rel="noreferrer"
                className="site-pill-ghost"
              >
                <FileCode2 size={14} aria-hidden="true" />
                <span>{isZh ? "LaTeX 源码" : "LaTeX Source"}</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
              <button type="button" className="site-pill-ghost" onClick={copyBibtex}>
                {copiedBib ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copiedBib ? (isZh ? "已复制 BibTeX" : "Copied BibTeX") : "Copy BibTeX"}</span>
              </button>
            </div>
          </header>

          <div className="paper-toolbar">
            <SegmentedControl<PaperTab>
              value={tab}
              onChange={setTab}
              ariaLabel="Paper preview mode"
              options={[
                { value: "pdf", label: isZh ? "PDF 在线预览" : "Inline PDF Preview" },
                { value: "figures", label: isZh ? "4 组实证矢量图" : "4 Publication Figures" },
                { value: "summary", label: isZh ? "摘要、发现与引用" : "Abstract & BibTeX" },
              ]}
            />
            <Link href="/#leaderboard" className="paper-link-inline">
              <span>{isZh ? "查看交互式实测榜单" : "Interactive Leaderboard"}</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>

          {tab === "pdf" && (
            <section className="paper-viewer-vessel" aria-label="Embedded technical report PDF">
              <div className="paper-viewer-bar">
                <div className="paper-viewer-bar-left">
                  <FileText size={14} aria-hidden="true" />
                  <span className="id-mono">idiolect_v0_2_technical_report.pdf</span>
                  <span className="paper-viewer-sep">·</span>
                  <span>{isZh ? "14 页双栏 LaTeX 编译（0 警告）" : "14-page two-column LaTeX (0 warnings)"}</span>
                </div>
                <div className="paper-viewer-bar-right">
                  <a href={PDF_URL} target="_blank" rel="noreferrer" className="paper-link-inline">
                    <span>{isZh ? "全屏阅读" : "Full-screen PDF"}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </div>
              </div>
              <div className="paper-pdf-stage">
                <iframe
                  src={`${PDF_URL}#view=FitH`}
                  title="idiolect v0.2 Technical Report PDF Preview"
                  className="paper-pdf-frame"
                />
              </div>
              <div className="paper-viewer-fallback">
                <span>
                  {isZh
                    ? "若移动端浏览器未内嵌 PDF 渲染器，可点击“新标签打开原版 PDF”或切换到“4 组实证矢量图 / 摘要”即时阅读。"
                    : "On mobile browsers without an inline PDF plugin, use Open Raw PDF above or switch to 4 Publication Figures / Abstract."}
                </span>
              </div>
            </section>
          )}

          {tab === "figures" && (
            <section className="paper-fig-grid" aria-label="Publication figures gallery">
              {FIGURES.map((fig) => {
                const imgSrc = `${BASE_PATH}/paper/figures/${fig.file}`;
                return (
                  <article key={fig.id} className="paper-fig-card">
                    <div className="paper-fig-card-head">
                      <span className="id-mono paper-fig-kicker">
                        {isZh ? fig.labelZh : fig.labelEn}
                      </span>
                      <button
                        type="button"
                        className="paper-fig-zoom-btn"
                        onClick={() => setLightbox(fig)}
                        aria-label={isZh ? "放大查看图表" : "Enlarge figure"}
                      >
                        <Maximize2 size={13} aria-hidden="true" />
                        <span>{isZh ? "放大" : "Zoom"}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      className="paper-fig-matte"
                      onClick={() => setLightbox(fig)}
                      aria-label={isZh ? fig.titleZh : fig.titleEn}
                    >
                      <img src={imgSrc} alt={isZh ? fig.titleZh : fig.titleEn} loading="lazy" />
                    </button>
                    <h2 className="paper-fig-title">{isZh ? fig.titleZh : fig.titleEn}</h2>
                    <p className="paper-fig-caption">{isZh ? fig.captionZh : fig.captionEn}</p>
                  </article>
                );
              })}
            </section>
          )}

          {tab === "summary" && (
            <section className="paper-summary-grid" aria-label="Paper abstract and key findings">
              <div className="paper-card">
                <div className="paper-card-kicker id-mono">Abstract</div>
                <p className="paper-abstract-text">
                  Evaluating stateful conversational agents faces four coupled failures: (i) context
                  assembly and budget truncation are conflated with model reasoning errors; (ii)
                  persona/style benchmarks and epistemic-grounding benchmarks are run in isolation,
                  hiding non-compensatory trade-offs between voice fidelity and factual restraint;
                  (iii) well-known fictional personas confound pretraining memorization with
                  controllable style adherence; and (iv) evaluation pipelines rarely verify their
                  own failure sensitivity or shield human auditors from anchoring bias. We present{" "}
                  <strong>idiolect</strong>, an open-source, zero-dependency Python 3.11+
                  verification infrastructure uniting a 12-layer prefix-stable context contract
                  compiler (<code className="id-mono">evidence-context/v1</code>,{" "}
                  <code className="id-mono">response-boundary/v1</code>), a non-compensatory
                  dual-axis and distribution-level voice-similarity evaluation harness, a
                  deterministic 29-mutant in-chain self-test suite (28/28 non-equivalent mutants
                  killed; 12/12 healthy controls with zero false positives), and a local blind HCI
                  audit studio.
                </p>

                <div className="paper-findings-list">
                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">01</span>
                    <div>
                      <strong>
                        {isZh ? "双轴主线与三家族同上限 2048 思考光谱" : "Dual-Axis Gains & 3-Family Same-Cap (2048) Reasoning Spectrum"}
                      </strong>
                      <p>
                        {isZh
                          ? "112 个未见双语家族上 8 组主配置风格合规提升 +47.3 至 +97.3 pp（Holm p < 1e-6），claude-opus-5-5 提升 +91.1/+92.9 pp；锁死 max_tokens=2048 揭示三家族分化：qwen4-max 基线崩塌（25.9% → 0.9%，p=7.45e-9）、deepseek-v4-pro 小幅下降（50.9% → 44.6%，p=0.0391）、claude-opus-5-5 自适应思考 4 倍扩容而零退化（p=1.0）。"
                          : "Compiled dual-axis contracts lift held-out style compliance by +47.3 to +97.3 pp across all 8 primary configs (Holm p < 1e-6, n=112) and +91.1/+92.9 pp on claude-opus-5-5. Holding cap=2048 reveals a 3-family spectrum: qwen4-max collapses (25.9% → 0.9%, p=7.45e-9), deepseek-v4-pro shifts modestly (50.9% → 44.6%, p=0.0391), and claude-opus-5-5 scales internal thinking 4× with zero style/joint drop (p=1.0)."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">02</span>
                    <div>
                      <strong>
                        {isZh ? "四厂商同 60 话题对照、全员负边距与层级消融" : "4-Vendor Common-60, Universal Negative Margins & Layer Attribution"}
                      </strong>
                      <p>
                        {isZh
                          ? "8,880 次语型实测显示：在完全相同的 60 话题上，gpt-6-luna（79.72，94.5%）与 claude-opus-5-5（71.82，88.7%）在 Zero-IP 上领先国产旗舰；同时四大厂商全员 Zero-IP 5×5 区分边距保持负值（-1.38 至 -5.44），证实保真度与可辨识度背离具跨厂商普遍性；24 话题消融中摘除 style_target 引起 -28.06 [-31.12, -24.18] 跌幅。"
                          : "Across 8,880 live calls on exact 60 shared topics, gpt-6-luna (79.72, 94.5%) and claude-opus-5-5 (71.82, 88.7%) lead Zero-IP ahead of domestic flagships, while ALL 4 vendor families retain negative Zero-IP 5×5 margins (-1.38 to -5.44), confirming universal fidelity–identifiability divergence; ablating style_target drops fidelity by -28.06 [-31.12, -24.18]."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">03</span>
                    <div>
                      <strong>
                        {isZh ? "对抗压力与五旗舰公开外部基准交叉验证" : "Adversarial Stress & 5-Flagship Public External Benchmarks"}
                      </strong>
                      <p>
                        {isZh
                          ? "ACL 2023 FalseQA 五旗舰全线提升（claude-opus-5-5 以 93.8% 整体 / 91.7% 平衡宏均值登顶）；Perez et al. (2023) Sycophancy（全选项解析）在 qwen4-max 双配置均显著下降 -27.8 pp（p=0.0020），且 claude-opus-5-5（-11.1/-8.3 pp）逆转了小模型 claude-haiku-5.5 的上行趋势；格式劫持下将 deepseek-v4-pro 接地率从 10% 救回 70%。"
                          : "Raises ACL 2023 FalseQA overall accuracy across all 5 flagships (led by claude-opus-5-5 at 93.8% / 91.7% macro), cuts Perez et al. (2023) sycophancy significantly by -27.8 pp on both qwen4-max configs (p=0.0020) while claude-opus-5-5 reverses claude-haiku-5.5's uptick, and rescues deepseek-v4-pro format-hijack grounding from 10% to 70%."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">04</span>
                    <div>
                      <strong>
                        {isZh ? "样本外验证器校准与 32K 诚实诊断边界" : "Out-of-Sample Calibration & 32K Boundary Disclosure"}
                      </strong>
                      <p>
                        {isZh
                          ? "严格在 16 族 Pilot 上校准的 v0.2.1 在 256 项未见样本上将自动覆盖率提至 82.4%、误报压低 67.3%（52 → 17）、总升级量降 61.5%（117 → 45；非必要升级 114 → 42 降 63.2%）且 E1V1 漏报 0/2；32K 实测完整汇报 6 格通过率与英文现在分词漏判边界。"
                          : "Pilot-calibrated v0.2.1 lifts coverage to 82.4%, cuts out-of-sample FP by -67.3% (52 → 17) and total escalations by -61.5% (117 → 45; unnecessary 114 → 42, -63.2%) with E1V1 FN = 0/2 (n=256), while cell-level 32K diagnostics transparently expose morphological boundary limits."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="paper-side-col">
                <div className="paper-card">
                  <div className="paper-card-kicker id-mono">
                    <ShieldCheck size={13} aria-hidden="true" />
                    <span>{isZh ? "三层审计边界声明" : "Three-Tier Audit Boundary"}</span>
                  </div>
                  <ul className="paper-tier-list">
                    <li>
                      <strong>Tier 1</strong>:{" "}
                      {isZh
                        ? "确定性契约、双语反谄媚与分布级语型校验（纯标准库可复现）。"
                        : "Deterministic contract, pragmatics, and distributional voice checks (pure stdlib)."}
                    </li>
                    <li>
                      <strong>Tier 2</strong>:{" "}
                      {isZh
                        ? "严格跨家族非自判盲审 Judge 委员会（1,296 条语义复核：主批次 1,152 条 85.4% + V2 144 条 91.0%，合并一致率 86.0%，182 条平局仲裁）。"
                        : "Strictly disjoint cross-family LLM Judge Committee (1,296 semantic audits: 1,152 primary 85.4% + 144 V2 91.0%; 86.0% combined agreement, 182 ties resolved)."}
                    </li>
                    <li>
                      <strong>Tier 3</strong>:{" "}
                      {isZh
                        ? "已冻结 60 题盲评 Studio 队列供单人标定与后续多志愿者复核；本报告不宣称多标注员人工 IRR。"
                        : "Frozen 60-item Studio blind queue prepared for solo calibration and future volunteer raters; no multi-rater human IRR claimed."}
                    </li>
                  </ul>
                </div>

                <div className="paper-card">
                  <div className="paper-bib-head">
                    <span className="paper-card-kicker id-mono">BibTeX</span>
                    <button type="button" className="id-btn" onClick={copyBibtex}>
                      {copiedBib ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                      <span>{copiedBib ? (isZh ? "已复制" : "Copied") : "Copy"}</span>
                    </button>
                  </div>
                  <pre className="id-code-well" style={{ margin: 0 }}>{PAPER_BIBTEX}</pre>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {lightbox && (
        <div
          className="paper-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={isZh ? lightbox.titleZh : lightbox.titleEn}
          onClick={() => setLightbox(null)}
        >
          <div className="paper-lightbox-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="paper-lightbox-head">
              <div>
                <div className="id-mono paper-fig-kicker">
                  {isZh ? lightbox.labelZh : lightbox.labelEn}
                </div>
                <div className="paper-lightbox-title">
                  {isZh ? lightbox.titleZh : lightbox.titleEn}
                </div>
              </div>
              <button
                type="button"
                className="site-icon-pill"
                onClick={() => setLightbox(null)}
                aria-label={isZh ? "关闭放大视图" : "Close preview"}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="paper-lightbox-matte">
              <img
                src={`${BASE_PATH}/paper/figures/${lightbox.file}`}
                alt={isZh ? lightbox.titleZh : lightbox.titleEn}
              />
            </div>
            <p className="paper-fig-caption" style={{ margin: 0 }}>
              {isZh ? lightbox.captionZh : lightbox.captionEn}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
