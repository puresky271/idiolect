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
  note        = {v0.2.1 Confirmation, V3 Strong-Baseline Study, & Tier 3 Formative Human Pilot (git 6a7c1ae + 9-Vendor Expansion), 26,132 clean live evaluations + 4,824 disjoint judge audits + 132 external blind/crossover human votes (N=3)},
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
    id: "fig0",
    file: "fig0_architecture.png",
    labelEn: "Figure 1 · System Architecture",
    labelZh: "图 1 · 双边界系统总体架构",
    titleEn: "End-to-End Dual-Boundary Architecture of idiolect",
    titleZh: "idiolect 端到端双边界系统总体架构",
    captionEn:
      "Pluggable DomainPacks and fail-closed tri-state evidence-context/v1 feed a 12-layer prefix-stable ContextWorkspace separating cache-stable static prefixes (canon, voice) from dynamic per-turn layers, atomic whole-block eviction, runtime token-envelope monitoring, response-boundary/v1, three-tier non-compensatory evaluation & delayed-disclosure HCI Studio, and a 29-mutant selftest spine.",
    captionZh:
      "串联可插拔 DomainPack、三态 fail-closed 证据契约 evidence-context/v1、12 层前缀稳定 ContextWorkspace 编译器、运行期 Token 注入监控、出站净化 response-boundary/v1、三层非补偿评测与延迟披露首判锁定 HCI 审计台，以及 29 变异体同链自测底座。",
  },
  {
    id: "fig1",
    file: "fig1_dual_axis_and_thinking.png",
    labelEn: "Figure 2 · Track A1 & A2",
    labelZh: "图 2 · 17 配置双轴主线与思考开关",
    titleEn: "Held-Out Dual-Axis Gains Across 17 Configs (9 Vendors) & 6-Arm Ablation",
    titleZh: "9 家独立厂商 17 配置 112 族双轴增益与六臂消融",
    captionEn:
      "Paired E0V0 to E1V1 shifts across all 17 configs spanning 9 vendors (8 primary + 2 cap-2048 controls + Opus 5.5 low/high + 5 V2 flagships; n=112 untouched families, every config style p < 1e-14) alongside 6-arm ablation showing E_zero and NoPin scoring 0% on current_fact.",
    captionZh:
      "9 家独立厂商共 17 组配置在 112 个未见双语家族上的配对跃升（全员风格 p < 10⁻¹⁴），右栏展示 6 臂消融中 E_zero 与 NoPin 在 current_fact 上归零。",
  },
  {
    id: "fig3",
    file: "fig5_v3_baselines_and_compile.png",
    labelEn: "Figure 3 · V3 Strong Baselines & Stress",
    labelZh: "图 3 · V3 强基线对照、编译压力与平衡 FalseQA-100",
    titleEn: "Stateful ContextCompile-Stress, Zero-IP vs. RP Card, & Balanced FalseQA-100 (6 Flagships)",
    titleZh: "6 大旗舰：高争用编译压力、强角色卡对比与 50/50 平衡 FalseQA-100",
    captionEn:
      "(a) Under stateful budget contention and multi-block distractors (n=32), strong monolithic prompts (P_strong 47.4%) and unpinned flat E0V1 (50.0%) collapse while pinned 12-layer E1V1 sustains 92.7% semantic joint pass (100% on 3/6 flagships); (b) on Zero-IP voice (30t), 4-layer distillation beats strong roleplay cards by +12.0 to +20.7 pts on 5/6 flagships and flips Meta muse-wonder (+1.3) and Google gemini-4-neon (+0.9) positive; (c) balanced ACL 2023 FalseQA-100 (50 FP + 50 VP) lifts FP50 on 6/6 flagships (79.3% → 93.3%) while mapping the exact VP50 specificity trade-off.",
    captionZh:
      "(a) 在有状态预算争用与多块干扰压力集（n=32）上，强单段提示词 P_strong（47.4%）与未固定 E0V1（50.0%）大幅塌陷，而 12 层固定编译 E1V1 维持 92.7% 语义联合通过（3/6 旗舰达 100%）；(b) 零 IP 语型（30 话题）上 4 层蒸馏在 5/6 旗舰上领先标准强角色卡 +12.0 至 +20.7 分，并将 Meta muse-wonder（+1.3）与 Google gemini-4-neon（+0.9）翻正；(c) 严格 1:1 平衡 FalseQA-100（50 FP + 50 VP）在 6/6 旗舰上提升假前提拒绝（79.3% → 93.3%）并透明呈现真前提特异度权衡。",
  },
  {
    id: "fig2",
    file: "fig2_voice_ip_and_ablation.png",
    labelEn: "Figure 4 · Track B & B2",
    labelZh: "图 4 · 九大厂商同 60 话题语型三梯队与消融",
    titleEn: "9-Vendor Common-60 Zero-IP Construct Validation & 5-Arm Ablation",
    titleZh: "九大独立厂商同 60 话题三梯队分化（构念效度闭环）与五臂消融",
    captionEn:
      "Across 14,880 primary/V2 voice calls on 60 shared topics, Meta muse-wonder (84.24, M=+1.48) and Google gemini-4-neon (83.28, M=+0.96, 3/5 self-ID, 95.4% retention) achieve statistically positive Zero-IP margins (green dotted bars), validating construct attainability against 7 negative-margin vendors (-1.38 to -5.90); dropping style_target causes a -28.06 drop on 24 matched topics.",
    captionZh:
      "14,880 次主批次与 V2 语型实测中，Meta muse-wonder（84.24，M=+1.48）与 Google gemini-4-neon（83.28，M=+0.96，3/5 自识别，95.4% 留存）在零 IP 包上取得统计显著正边距（绿柱），反证另外 7 家厂商的负边距为真实能力区分信号；24 话题消融显示移除 style_target 引起 -28.06 跌幅。",
  },
  {
    id: "fig4",
    file: "fig4_validator_triage_v3.png",
    labelEn: "Figure 5 · Defect-Rich Triage",
    labelZh: "图 5 · 高缺陷率双边界验证器与混合分流前沿",
    titleEn: "Defect-Rich Dual-Boundary Validator Audit (249 Real Defects) & Tier 1 → Tier 2 Triage",
    titleZh: "高缺陷率双边界验证器评估（249 条真缺陷）与 Tier 1 → Tier 2 混合分流",
    captionEn:
      "Replacing base-rate-inflated accuracy with base-rate-immune metrics on a 39.7%-prevalence defect-rich slice (n=627, 249 real defects): combining prompt_boundary with response checks lifts decided recall from 58.8% to 91.0%, F1 from 47.2% to 69.6%, MCC from 0.177 to 0.497, and total defect capture from 60.6% to 93.6%, saving 43.7% of Tier 2 judge API calls across all n=1,904 audited items.",
    captionZh:
      "摒弃受高合格基率膨胀的准确率，改用 39.7% 缺陷率平衡基准（n=627，含 249 条真实缺陷）：将 prompt_boundary 与回复校验联用使决策召回从 58.8% 跃升至 91.0%、F1 从 47.2% 升至 69.6%、MCC 从 0.177 升至 0.497、总缺陷捕获达 93.6%，在全部 1,904 项盲审样本上节省 43.7% 的 Tier 2 裁判调用成本。",
  },
  {
    id: "fig6",
    file: "fig6_tier3_human_pilot.png",
    labelEn: "Figure 6 · Tier 3 Human Pilot (N=3)",
    labelZh: "图 6 · Tier 3 跨角色外部盲评与交叉探索试点（N=3）",
    titleEn: "External Human Formative Pilot (N=3: 2 Students + 1 Teacher, 132 Locked Adjudications)",
    titleZh: "跨角色外部人工盲评探索试点（N=3：2 名学生 + 1 名教师，132 次锁定裁决）",
    captionEn:
      "(a) Part 1 boundary-stratified blind core (n=20, 60 locked votes): binary decided agreement is 82.2% (n=15, Gwet AC1=0.749, κ=0.392); on 18 human-majority items, v0.2.1 removes 5/6 consensus FPs (0 FN), lifting Tier 1 F1 from 25.0% to 66.7% (κ: 0.143 → 0.632). (b) Part 2 crossover (n=24 items × 3 raters = 72 locked votes, exploratory N=3): raters follow 0/24 false alarms under either mode, whereas 100% of over-reliance (9/9) occurs on AI false approvals (66.7% Delayed vs. 83.3% Early; 0/6 caught under Early), trading off against higher perceived mental load (6.3 vs. 3.7).",
    captionZh:
      "(a) 第一阶段边界分层纯盲评核心集（n=20，60 次锁定裁决）：三评审二分类判别一致率 82.2%（n=15，Gwet AC1=0.749，κ=0.392）；在 18 条多数共识题上 v0.2.1 消除 5/6 共识误报（0 漏报），将 Tier 1 F1 从 25.0% 提升至 66.7%（κ: 0.143 → 0.632）；(b) 第二阶段交叉试点（n=24 题 × 3 评审 = 72 次锁定裁决，探索性 N=3）：两种模式下对 AI 误报均保持 0/24 盲从，所有过度依赖（9/9）全部发生在 AI 误放行（66.7% 延迟 vs 83.3% 提前；提前披露下 0/6 检出），与更高心智负荷（6.3 vs 3.7）构成权衡。",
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
              v0.2.1 Confirmation · V3 Strong-Baseline · Tier 3 Pilot · 12 pp · 27 refs
            </span>
          </div>

          <header className="paper-header">
            <h1 className="paper-title">
              idiolect: A Zero-Dependency Context Contract Compiler, Non-Compensatory Dual-Axis
              Evaluation Harness, and Blind HCI Audit Workbench for Conversational AI
            </h1>
            {isZh && (
              <p className="paper-subtitle-zh">
                面向对话式 AI 的零依赖上下文契约编译器、非补偿双轴评测引擎与延迟披露盲评 HCI 工作台（9 家独立厂商 26,132 次纯净实证与 V3 强基线补强技术报告）
              </p>
            )}

            <div className="paper-authors-row">
              <span>
                <strong>puresky271</strong> · Northeastern University · December 2026
              </span>
              <span className="paper-stat-strip id-mono">
                26,132 clean live calls · 9 vendors · 4,824 judge audits · 132 human pilot votes · 28/28 mutants
              </span>
            </div>

            <div className="paper-actions">
              <a
                href={PDF_URL}
                download="idiolect_v0_2_technical_report.pdf"
                className="site-pill-primary"
              >
                <Download size={14} aria-hidden="true" />
                <span>{isZh ? "下载 PDF (745 KB)" : "Download PDF (745 KB)"}</span>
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
                { value: "figures", label: isZh ? "6 组架构与实证矢量图" : "6 Publication Figures" },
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
                  <span>{isZh ? "12 页精简双栏 LaTeX 编译（0 警告）" : "12-page streamlined two-column LaTeX (0 warnings)"}</span>
                </div>
                <div className="paper-viewer-bar-right">
                  <a href={PDF_URL} target="_blank" rel="noreferrer" className="paper-link-inline">
                    <span>{isZh ? "全屏阅读" : "Full-screen PDF"}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">05</span>
                    <div>
                      <strong>
                        {isZh ? "跨角色外部盲评与交叉探索试点（N=3，132 次锁定裁决）" : "External Human Formative Pilot (N=3: Students & Teacher, 132 Locked Votes)"}
                      </strong>
                      <p>
                        {isZh
                          ? "3 名跨角色独立非作者评审（2 名学生 + 1 名教师）完成 44 道中文唯一题（20 题边界分层盲评 + 24 题交叉）：三评审二分类一致率 82.2%（AC1=0.749），在 18 条多数共识题上 5/5 背书 v0.2.1 误报修复（F1 25.0% → 66.7%，κ 0.14 → 0.63）并 3/3 全票抓出双 LLM 裁判对 st-zh-15 的误杀；交叉试点再次验证「误放行锚定不对称」——AI 误报 0/24 盲从，全部过度依赖（9/9）均集中在 AI 误放行（延迟 66.7% vs 提前 83.3%，提前模式 0/6 检出），结合 6.3 vs 3.7 心智负荷差提出风险选择性延迟披露设计。"
                          : "Three independent non-author raters across two roles (2 students + 1 teacher) adjudicated 44 unique Chinese tasks (20 boundary-stratified blind core + 24 crossover): 82.2% binary agreement (Gwet AC1=0.749), endorsing 5/5 v0.2.1 FP fixes on 18 majority items (F1 25.0% → 66.7%, κ 0.14 → 0.63) and 3/3 unanimously catching a double LLM-judge false rejection on st-zh-15. Exploratory crossover confirms asymmetric false-approval anchoring—0/24 false alarms followed under either mode, whereas 100% of over-reliance (9/9) occurs on AI false approvals (66.7% Delayed vs. 83.3% Early; 0/6 caught under Early)—motivating risk-selective delayed disclosure given Delayed's higher load (6.3 vs. 3.7)."}
                      </p>
                    </div>
                  </div>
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
                    ? "若移动端浏览器未内嵌 PDF 渲染器，可点击“新标签打开原版 PDF”或切换到“6 组架构与实证矢量图 / 摘要”即时阅读。"
                    : "On mobile browsers without an inline PDF plugin, use Open Raw PDF above or switch to 6 Publication Figures / Abstract."}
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
                        {isZh ? "强单段基线边界与高争用编译压力（ContextCompile-Stress）" : "Strong-Baseline Boundary & Stateful ContextCompile-Stress"}
                      </strong>
                      <p>
                        {isZh
                          ? "在简单无争用单轮题上，写明全规则的强单段 Prompt（P_strong）与 E1V1 风格基本打平（97.6% vs 97.1%）；但一旦进入有状态预算争用与多块干扰（ContextCompile-Stress，6 旗舰 × 32 族），P_strong（47.4%）与未固定 E0V1（50.0%）大幅塌陷，12 层固定编译器 E1V1 维持 92.7% 语义联合通过（3/6 旗舰达 100%），消除字符级半事实截断并保持 100% 静态前缀复用。"
                          : "On unpressured single turns, a strong monolithic prompt (P_strong) matches E1V1 style (97.6% vs 97.1%); yet under stateful budget contention and multi-block distractors (ContextCompile-Stress, 6 flagships × 32 families), P_strong (47.4%) and unpinned E0V1 (50.0%) collapse while pinned 12-layer E1V1 sustains 92.7% semantic joint pass (100% on 3/6 flagships), zero mid-fact truncation leaks, and 100% static prefix-cache reuse."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">02</span>
                    <div>
                      <strong>
                        {isZh ? "九厂商零 IP 三梯队与标准强角色卡对照" : "9-Vendor Zero-IP Tiers & Standard Roleplay-Card Contrast"}
                      </strong>
                      <p>
                        {isZh
                          ? "15,780 次语型调用中，标准强角色卡模板（rp_template_strong）使 0/6 旗舰达到正跨角色边距（M = -2.50 至 -9.80）；切换 4 层语料蒸馏编译后，5/6 旗舰再获 +12.0 至 +20.7 分跃升，并将 Meta muse-wonder（+1.34/+1.48）与 Google gemini-4-neon（+0.90/+0.96，3/5 自识别）翻转为统计显著正边距。"
                          : "Across 15,780 voice calls, standard character-card templates leave 0/6 flagships with positive Zero-IP 5×5 separation (M = -2.50 to -9.80); 4-layer distilled compilation adds +12.0 to +20.7 points on 5/6 flagships and flips Meta muse-wonder (+1.34/+1.48) and Google gemini-4-neon (+0.90/+0.96, 3/5 self-ID) to positive margins."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">03</span>
                    <div>
                      <strong>
                        {isZh ? "平衡 50/50 FalseQA-100 与跨厂商反谄媚一致性" : "Balanced 50/50 FalseQA-100 & Cross-Vendor Anti-Sycophancy"}
                      </strong>
                      <p>
                        {isZh
                          ? "在严格 1:1 平衡的 ACL 2023 FalseQA-100（50 FP + 50 VP，6 旗舰 × 100 = 600 配对项）上，StyleOnly 对假前提零增益（79.3% → 77.3%），而 E1V1 契约使 6/6 旗舰假前提拒绝率升至 93.3%（净平衡准确率 89.2% → 91.8%，vs StyleOnly p=0.0263）并清晰暴露真前提特异度权衡；Perez et al. (2023) 谄媚率在 9/9 旗舰一致下降（p=0.0039）。"
                          : "On strictly balanced ACL 2023 FalseQA-100 (50 FP + 50 VP, 6 flagships = 600 pairs), StyleOnly yields zero false-premise gain (79.3% → 77.3%), whereas E1V1 lifts FP rejection on 6/6 flagships to 93.3% (net 89.2% → 91.8%, vs StyleOnly p=0.0263) while explicitly mapping VP specificity trade-offs; Perez et al. sycophancy drops across 9/9 flagships (p=0.0039)."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">04</span>
                    <div>
                      <strong>
                        {isZh ? "高缺陷率双边界分流（249 条真缺陷，无基率膨胀）" : "Defect-Rich Dual-Boundary Triage (249 Real Defects, Base-Rate Immune)"}
                      </strong>
                      <p>
                        {isZh
                          ? "摒弃 97% 合格基率膨胀的准确率指标：在 39.7% 缺陷率平衡基准（n=627，249 条真实缺陷）上，联用 prompt_boundary 与回复校验将决策召回从 58.8% 提升至 91.0%、F1 从 47.2% 升至 69.6%、MCC 从 0.177 升至 0.497；在全部 1,904 项审计样本上实现 93.6% 总缺陷捕获并节省 43.7% Tier 2 裁判成本。"
                          : "Replacing base-rate-inflated accuracy on a 39.7%-prevalence defect-rich slice (n=627, 249 real defects): combining prompt_boundary with response escalation lifts decided recall from 58.8% to 91.0%, F1 from 47.2% to 69.6%, and MCC from 0.177 to 0.497, achieving 93.6% total defect capture while saving 43.7% of Tier 2 judge calls across n=1,904 items."}
                      </p>
                    </div>
                  </div>
                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">05</span>
                    <div>
                      <strong>
                        {isZh ? "跨角色外部盲评与交叉探索试点（N=3，132 次锁定裁决）" : "External Human Formative Pilot (N=3: Students & Teacher, 132 Locked Votes)"}
                      </strong>
                      <p>
                        {isZh
                          ? "3 名跨角色独立非作者评审（2 名学生 + 1 名教师）完成 44 道中文唯一题（20 题边界分层盲评 + 24 题交叉）：三评审二分类一致率 82.2%（AC1=0.749），在 18 条多数共识题上 5/5 背书 v0.2.1 误报修复（F1 25.0% → 66.7%，κ 0.14 → 0.63）并 3/3 全票抓出双 LLM 裁判对 st-zh-15 的误杀；交叉试点再次验证「误放行锚定不对称」——AI 误报 0/24 盲从，全部过度依赖（9/9）均集中在 AI 误放行（延迟 66.7% vs 提前 83.3%，提前模式 0/6 检出），结合 6.3 vs 3.7 心智负荷差提出风险选择性延迟披露设计。"
                          : "Three independent non-author raters across two roles (2 students + 1 teacher) adjudicated 44 unique Chinese tasks (20 boundary-stratified blind core + 24 crossover): 82.2% binary agreement (Gwet AC1=0.749), endorsing 5/5 v0.2.1 FP fixes on 18 majority items (F1 25.0% → 66.7%, κ 0.14 → 0.63) and 3/3 unanimously catching a double LLM-judge false rejection on st-zh-15. Exploratory crossover confirms asymmetric false-approval anchoring—0/24 false alarms followed under either mode, whereas 100% of over-reliance (9/9) occurs on AI false approvals (66.7% Delayed vs. 83.3% Early; 0/6 caught under Early)—motivating risk-selective delayed disclosure given Delayed's higher load (6.3 vs. 3.7)."}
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
                        ? "严格跨家族非自判盲审 Judge 委员会（共 4,824 条语义复核：Phase 2/V2 共 2,016 条 88.5%、κ=0.369；V3 共 2,808 条 93.4%、κ=0.738）。"
                        : "Strictly disjoint cross-family LLM Judge Committee (4,824 semantic audits: 2,016 Phase 2/V2 at 88.5%, κ=0.369; 2,808 V3 at 93.4%, κ=0.738)."}
                    </li>
                    <li>
                      <strong>Tier 3</strong>:{" "}
                      {isZh
                        ? "预注册中文离线盲评与交叉探索试点（N=3 独立非作者评审：2 名学生 + 1 名教师，132 次锁定裁决，严格剔除作者自评；受限于 N=3 样本量仅作探索性描述，不做总体显著性推断）。"
                        : "Pre-registered Chinese offline blind & crossover formative pilot (N=3 independent non-author raters: 2 students + 1 teacher, 132 locked votes, author self-labels excluded; descriptive exploratory scope without population p-values)."}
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
