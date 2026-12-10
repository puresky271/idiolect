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
  note        = {v0.2.1 Confirmation Study (git 6a7c1ae + 9-Vendor V2 Expansion), 22,040 clean live evaluations across 9 independent vendors + 2,016 disjoint judge audits},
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
    labelZh: "图 1 · 17 配置双轴主线与思考开关",
    titleEn: "Held-Out Dual-Axis Gains Across 17 Configs (9 Vendors) & 6-Arm Ablation",
    titleZh: "9 家独立厂商 17 配置 112 族双轴增益与六臂消融",
    captionEn:
      "Paired E0V0 to E1V1 shifts across all 17 configs spanning 9 vendors (8 primary + 2 cap-2048 controls + Opus 5.5 low/high + 5 V2 flagships; n=112 untouched families, every config style p < 1e-14) alongside 6-arm ablation showing E_zero and NoPin scoring 0% on current_fact.",
    captionZh:
      "9 家独立厂商共 17 组配置（8 主配置 + 2 同上限对照 + Opus 5.5 + 5 家 V2 新厂商）在 112 个未见双语家族上的配对跃升（全员风格 p < 10⁻¹⁴），右栏展示 6 臂消融中 E_zero 与 NoPin 在 current_fact 上归零。",
  },
  {
    id: "fig2",
    file: "fig2_voice_ip_and_ablation.png",
    labelEn: "Figure 2 · Track B & B2",
    labelZh: "图 2 · 九大厂商同 60 话题语型三梯队与消融",
    titleEn: "9-Vendor Common-60 Zero-IP Construct Validation & 5-Arm Ablation",
    titleZh: "九大独立厂商同 60 话题三梯队分化（构念效度闭环）与五臂消融",
    captionEn:
      "Across 14,880 live voice calls on 60 shared topics, muse-wonder (84.24, M=+1.48) and gemini-4-neon (83.28, M=+0.96, 3/5 self-ID, 95.4% retention) achieve statistically positive Zero-IP margins (green dotted bars), validating construct attainability against 7 negative-margin vendors (-1.38 to -5.90); dropping style_target causes a -28.06 drop on 24 matched topics.",
    captionZh:
      "14,880 次语型实测中，muse-wonder（84.24，M=+1.48）与 gemini-4-neon（83.28，M=+0.96，3/5 自识别，95.4% 留存）在零 IP 包上取得统计显著正边距（绿柱），反证另外 7 家厂商的负边距为真实能力区分度信号；24 话题消融显示移除 style_target 引起 -28.06 跌幅。",
  },
  {
    id: "fig3",
    file: "fig3_stress_and_external.png",
    labelEn: "Figure 3 · Track C1 & C2",
    labelZh: "图 3 · 14 配置对抗硬压力与 10 配置外部基准",
    titleEn: "Hard Adversarial Stress (14 Configs) & External Shifts (10 Configs, 8 Vendors)",
    titleZh: "14 配置双语对抗压力与 8 厂商 FalseQA / Sycophancy 外部交叉验证",
    captionEn:
      "Disjoint judge audits on 40 adversarial families across 14 configs (all p < 1e-5; glm-5.4 shows 100% grounding vs 50% style), paired with ACL 2023 FalseQA (10/10 improve, sign test p=0.0020; glm-5.4 leads at 96.9% / 97.9% macro) and Perez et al. (2023) Sycophancy (9/9 flagships reduce, p=0.0039; mimo-v2.6-pro -36.1 pp, gemini-4-neon 27.8%).",
    captionZh:
      "14 组配置在 40 族双语对抗硬压力集的跨家族盲审（glm-5.4 呈现 100% 接地 vs 50% 风格非补偿分化），叠加 ACL 2023 FalseQA（10/10 提升，p=0.0020；glm-5.4 达 96.9% / 97.9% 宏均值）与 Perez et al. 谄媚率（9/9 旗舰下降，p=0.0039；mimo-v2.6-pro 降 -36.1 pp）。",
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
              v0.2.1 Confirmation Study + 9-Vendor V2 · git 6a7c1ae · 15 pp · 27 refs
            </span>
          </div>

          <header className="paper-header">
            <h1 className="paper-title">
              idiolect: A Zero-Dependency Context Contract Compiler, Non-Compensatory Dual-Axis
              Evaluation Harness, and Blind HCI Audit Workbench for Conversational AI
            </h1>
            {isZh && (
              <p className="paper-subtitle-zh">
                面向对话式 AI 的零依赖上下文契约编译器、非补偿双轴评测引擎与延迟披露盲评 HCI 工作台（9 家独立厂商 22,040 次纯净实证技术报告）
              </p>
            )}

            <div className="paper-authors-row">
              <span>
                <strong>puresky271</strong> · Northeastern University · December 2026
              </span>
              <span className="paper-stat-strip id-mono">
                22,040 clean live calls · 9 vendors · 2,016 disjoint judge audits · 28/28 mutants killed
              </span>
            </div>

            <div className="paper-actions">
              <a
                href={PDF_URL}
                download="idiolect_v0_2_technical_report.pdf"
                className="site-pill-primary"
              >
                <Download size={14} aria-hidden="true" />
                <span>{isZh ? "下载 PDF (734 KB)" : "Download PDF (734 KB)"}</span>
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
                  <span>{isZh ? "15 页双栏 LaTeX 编译（0 警告）" : "15-page two-column LaTeX (0 warnings)"}</span>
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
                        {isZh ? "9 厂商 17 配置双轴主线、同上限光谱与运行期代理隔离" : "17-Config Dual-Axis Gains, Same-Cap Spectrum & Runtime Proxy Catch"}
                      </strong>
                      <p>
                        {isZh
                          ? "112 个未见双语家族上全部 17 组配置风格合规提升 +43.8 至 +97.3 pp（每项 p < 1e-14）；锁死 max_tokens=2048 揭示 Qwen 崩塌、DeepSeek 微降、Opus 零退化三家族光谱，而逐调用 prompt_tokens 遥测在运行期捕获 gpt-6.2-astra 动态注入 +5,000 token（643/740 次）并即时隔离。"
                          : "Compiled dual-axis contracts lift held-out style compliance by +43.8 to +97.3 pp across all 17 configs spanning 9 vendors (every config p < 1e-14, n=112). Holding cap=2048 isolates a 3-family reasoning spectrum (Qwen collapse, DeepSeek modest shift, Opus zero drop), while runtime prompt_tokens telemetry catches hidden +5,000-token dynamic proxy routing on gpt-6.2-astra (643/740 calls quarantined)."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">02</span>
                    <div>
                      <strong>
                        {isZh ? "九大独立厂商同 60 话题三梯队与零 IP 正边距构念验证" : "9-Vendor Common-60 Three-Tier Hierarchy & Positive-Margin Construct Validation"}
                      </strong>
                      <p>
                        {isZh
                          ? "14,880 次语型实测显示：muse-wonder（84.24，M=+1.48）与 gemini-4-neon（83.28，M=+0.96，3/5 自识别最高，95.4% 最高留存）证明零 IP 正边距完全可达，从而将另外 7 家厂商的负边距（-1.38 至 -5.90）转化为经验证的模型能力区分信号；24 话题消融显示移除 style_target 引起 -28.06 跌幅。"
                          : "Across 14,880 live voice calls on 60 shared topics, muse-wonder (84.24, M=+1.48) and gemini-4-neon (83.28, M=+0.96, 3/5 self-ID, 95.4% retention) prove positive Zero-IP 5×5 separation is attainable, validating negative margins across the remaining 7/9 vendors (-1.38 to -5.90) as a genuine differentiation signal; ablating style_target drops fidelity by -28.06."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">03</span>
                    <div>
                      <strong>
                        {isZh ? "14 配置对抗硬压力与 8 厂商公开外部基准显著一致性" : "14-Config Adversarial Stress & Universal External Sign-Test Transfer"}
                      </strong>
                      <p>
                        {isZh
                          ? "ACL 2023 FalseQA 10/10 配置一致提升（符号检验 p=0.0020，glm-5.4 达 96.9% / 宏均值 97.9%）；Perez et al. (2023) Sycophancy 9/9 旗舰一致下降（p=0.0039，mimo-v2.6-pro 降 -36.1 pp，gemini-4-neon 达 27.8%）；14 配置硬压力全部 p < 1e-5（glm-5.4 呈现 100% 接地 / 50% 风格非补偿反例）。"
                          : "ACL 2023 FalseQA improves across 10/10 evaluated configs (exact sign test p=0.0020; glm-5.4 reaches 96.9% / 97.9% macro), Perez et al. (2023) sycophancy drops across 9/9 flagships (p=0.0039; mimo-v2.6-pro -36.1 pp, gemini-4-neon 27.8% floor), and all 14 hard-stress configs gain significantly (with glm-5.4 exhibiting a textbook 100% grounding / 50% style split)."}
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
                        ? "严格跨家族非自判盲审 Judge 委员会（2,016 条语义复核：主批次 1,152 条 85.4% + Opus 144 条 91.0% + V2 五厂商 720 条 92.9%，合并一致率 88.5%，κ=0.369，234 条平局仲裁）。"
                        : "Strictly disjoint cross-family LLM Judge Committee (2,016 semantic audits: 1,152 primary 85.4% + 144 Opus 91.0% + 720 V2 five-vendor 92.9%; 88.5% combined agreement, κ=0.369, 234 ties resolved)."}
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
