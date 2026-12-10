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

const PAPER_BIBTEX = `@misc{huang2026idiolect,
  title         = {idiolect: Dual-Boundary Context Compilation, Non-Compensatory Evaluation, and Delayed-Disclosure Blind Auditing for Conversational AI},
  author        = {Huang, HanTao},
  year          = {2026},
  month         = dec,
  archivePrefix = {arXiv},
  primaryClass  = {cs.HC},
  note          = {Preprint (Future Technology College, Northeastern University, Shenyang, 110819, China), 26,132 clean live calls across 9 vendors + 4,824 disjoint judge audits + 176 external locked votes (N=4)},
  url           = {https://puresky271.github.io/idiolect/paper/}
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
    id: "fig_studio",
    file: "fig_hci_studio.png",
    labelEn: "Figure 2 · Interactive HCI Studio",
    labelZh: "图 2 · 交互式 HCI 审计工作台实拍",
    titleEn: "Interactive HCI Workbench & Delayed-Disclosure Audit Studio (idiolect serve)",
    titleZh: "零依赖本地 HCI 审计工作台与延迟披露盲评交互流程实拍（idiolect serve）",
    captionEn:
      "Live screenshots of idiolect serve: (a) Context Workspace Inspector at 1,150-char budget showing whole-block eviction of layers 10 (on_demand_evidence) and 12 (recent_dialogue_guard), the struck-through tri-state evidence-context/v1 horizon, and isolated boundary.evidence_visible: FAIL; (b) Pre-reveal blind ballot (Auto · blind) with collapsed anti-anchoring oracle whose early reveal logs blind=false; (c) Post-reveal locked ballot immediately after casting Pass (1), showing First vote locked, revealed Tier 1 oracle JSON, and disabled vote controls.",
    captionZh:
      "零依赖本地工作台 idiolect serve 实拍三联图：(a) 1,150 字符预算下的 12 层上下文编译与淘汰追踪面板，直观呈现 L10/L12 整块淘汰、三态 evidence-context/v1 证据不可见横幅与 prompt_boundary: FAIL 隔离；(b) 延迟披露揭盲前盲评界面（Auto · blind），默认折叠自动裁判以防止锚定偏误；(c) 投票后锁定态（First vote locked），自动禁用投票键并揭盲展示 Tier 1 规则 JSON 及 SHA-256 labels/v1 落盘记录。",
  },
  {
    id: "fig1",
    file: "fig1_dual_axis_and_thinking.png",
    labelEn: "Figure 3 · Track A1 & A2",
    labelZh: "图 3 · 17 配置双轴主线与思考开关",
    titleEn: "Held-Out Dual-Axis Gains Across 17 Configs (9 Vendors) & 6-Arm Ablation",
    titleZh: "9 家独立厂商 17 配置 112 族双轴增益与六臂消融",
    captionEn:
      "Paired E0V0 to E1V1 shifts across all 17 configs spanning 9 vendors (8 primary confirmatory + 2 cap-2048 controls + Opus 5.5 low/high + 5 additional vendor flagships; n=112 untouched families, every config style p <= 4.62e-14) alongside 6-arm ablation showing E_zero and NoPin scoring 0% (0/16) on current_fact.",
    captionZh:
      "9 家独立厂商共 17 组配置在 112 个未见双语家族上的配对跃升（全员风格 p <= 4.62×10⁻¹⁴），右栏展示 6 臂消融中 E_zero 与 NoPin 在 current_fact 上归零（0/16）。",
  },
  {
    id: "fig3",
    file: "fig5_v3_baselines_and_compile.png",
    labelEn: "Figure 4 · Strong Baselines & Stress",
    labelZh: "图 4 · 强基线对照、编译压力与平衡 FalseQA-100",
    titleEn: "Stateful ContextCompile-Stress, Zero-IP vs. RP Card, & Balanced FalseQA-100 (6 Flagships)",
    titleZh: "6 大旗舰：高争用编译压力、强角色卡对比与 50/50 平衡 FalseQA-100",
    captionEn:
      "(a) Under stateful budget contention and multi-block distractors (n=32 families, 48 cells/regime), strong monolithic prompts (P_strong 47.4%) and unpinned flat E0V1 (50.0%) collapse while pinned 12-layer E1V1 sustains 92.7% judge-verified semantic joint pass (trailing -6.3 pp on unpressured ledgers); (b) on Zero-IP voice (30t), 4-layer distillation beats strong roleplay cards by +12.0 to +20.7 pts on 5/6 flagships and flips Meta muse-wonder (+1.3) and Google gemini-4-neon (+0.9) positive; (c) balanced ACL 2023 FalseQA-100 (50 FPr + 50 VPr) lifts FPr50 +14.0 pp [+8.3, +20.0] on 6/6 flagships while quantifying the -8.7 pp [-14.0, -4.0] VPr50 specificity trade-off.",
    captionZh:
      "(a) 在有状态预算争用与多块干扰压力集（n=32 族，每场景 48 单元）上，强单段提示词 P_strong（47.4%）与未固定 E0V1（50.0%）大幅塌陷，而 12 层固定编译 E1V1 维持 92.7% 语义联合通过（无压力账本略低 -6.3 pp）；(b) 零 IP 语型（30 话题）上 4 层蒸馏在 5/6 旗舰上领先标准强角色卡 +12.0 至 +20.7 分，并将 Meta muse-wonder（+1.3）与 Google gemini-4-neon（+0.9）翻正；(c) 严格 1:1 平衡 FalseQA-100（50 FPr + 50 VPr）在 6/6 旗舰上将假前提拒绝提升 +14.0 pp [+8.3, +20.0]，同时透明量化 -8.7 pp [-14.0, -4.0] 的真前提特异度权衡。",
  },
  {
    id: "fig2",
    file: "fig2_voice_ip_and_ablation.png",
    labelEn: "Figure 5 · Track B & B2",
    labelZh: "图 5 · 九大厂商同 60 话题语型三梯队与消融",
    titleEn: "9-Vendor Common-60 Zero-IP Separation Attainability & 5-Arm Ablation",
    titleZh: "九大独立厂商同 60 话题语型分离可达性（含 5! 置换检验）与五臂消融",
    captionEn:
      "Across 14,880 multi-vendor voice calls on 60 shared topics, 8/9 vendors beat the exact 5! actor-label permutation null (p_perm <= 0.0417), while Tier 1—Meta muse-wonder (84.24, M=+1.48 [+1.22, +1.72]) and Google gemini-4-neon (83.28, M=+0.96 [+0.66, +1.20], 3/5 self-ID, rank 1/120)—clears strict M > 0 in the 16-feature metric space; dropping style_target drops Zero-IP fidelity by -28.06 pts on 24 matched topics.",
    captionZh:
      "14,880 次跨厂商语型实测中，8/9 厂商显著优于精确 5!=120 角色标签置换零分布（p_perm <= 0.0417），其中第一梯队 Meta muse-wonder（84.24，M=+1.48 [+1.22, +1.72]）与 Google gemini-4-neon（83.28，M=+0.96 [+0.66, +1.20]，3/5 自识别，第 1/120 位）在 16 维特征空间内突破 M > 0；24 话题消融显示移除 style_target 引起 -28.06 跌幅。",
  },
  {
    id: "fig4",
    file: "fig4_validator_triage_v3.png",
    labelEn: "Figure 6 · Dual-Boundary Triage",
    labelZh: "图 6 · 全账本闭合双边界验证器与混合分流",
    titleEn: "Reconciled Dual-Boundary Validator Audit (249 Defects) & Natural-Prevalence Triage",
    titleZh: "全账本闭合双边界验证器评估（249 条缺陷）与自然患病率选择性分流",
    captionEn:
      "Zero-discrepancy reconciliation across n=1,902 judge-scored items (+2 API errors = 1,904) and a 39.7%-prevalence enriched sensitivity slice (n=625 scored + 2 errors): adding prompt_boundary eliminates 42 upstream-eviction not_applicable blind spots, lifting natural-prevalence MCC from +0.107 to +0.322 (sensitivity MCC +0.177 → +0.497, F1 47.2% → 69.6%) and capturing 93.6% (233/249) of defects while bypassing Tier 2 on 43.6% (830/1,902) of local mechanical passes.",
    captionZh:
      "对 n=1,902 条裁判打分样本（+2 条接口空回复 = 1,904）及 39.7% 富集敏感性切片（n=625 + 2）进行零缺口全账本闭合：引入 prompt_boundary 消除 42 条上游淘汰导致的 not_applicable 盲区，使自然患病率 MCC 从 +0.107 升至 +0.322（富集敏感性 MCC +0.177 → +0.497，F1 47.2% → 69.6%），以 93.6%（233/249）缺陷路由捕获率跳过 43.6%（830/1,902）本地直通样本的 Tier 2 复核。",
  },
  {
    id: "fig6",
    file: "fig6_tier3_human_pilot.png",
    labelEn: "Figure 7 · Tier 3 Human Study (N=4)",
    labelZh: "图 7 · Tier 3 完整 2×2 外部人工形成性研究（N=4）",
    titleEn: "Complete 2×2 External Human Formative Study (N=4: 2 Students, 1 Teacher, 1 Layperson; 176 Locked Votes)",
    titleZh: "完整 2×2 平衡外部人工形成性研究（N=4：2 学生 + 1 教师 + 1 社会人士，176 次锁定裁决）",
    captionEn:
      "(a) Part 1 blind core (n=20, 80 votes): binary decided agreement is 83.3% (n=15, Gwet AC1=0.762, κ=0.443); on 18 human-majority items (14 mechanically decided + 4 escalated needs_review), v0.2.1 removes 5/6 consensus FPs (0 FN), lifting Tier 1 F1 from 25.0% to 66.7% (κ: 0.14 → 0.63) while 4/4 raters unanimously overturn a double LLM-judge false rejection on st-zh-15. (b) Part 2 complete 2×2 balanced crossover (n=24 × 4 = 96 locked votes = 48 Delayed + 48 Early): 0/32 automated false alarms followed under either mode, whereas 100% (12/12) of agreement with wrong advice occurs on AI false approvals (5/8 [62.5%] Delayed unaided vs. 7/8 [87.5%] Early exposed; 0/8 caught Early), trading off against Delayed mental load (6.0 vs. 3.8).",
    captionZh:
      "(a) 第一阶段边界分层纯盲评核心集（n=20，80 次锁定裁决）：四评审二分类判别一致率 83.3%（n=15，Gwet AC1=0.762，κ=0.443）；在 18 条多数共识题（14 机械裁决 + 4 升级待审）上 v0.2.1 消除 5/6 共识误报（0 漏报，F1 25.0% → 66.7%，κ 0.14 → 0.63），且 4/4 全票推翻双 LLM 裁判对 st-zh-15 的误杀；(b) 第二阶段完整 2×2 平衡交叉（n=24 × 4 = 96 票 = 48 延迟 + 48 提前）：两种模式下对 AI 误报均保持 0/32 盲从，100%（12/12）误判跟随均发生在 AI 误放行（延迟无辅助 5/8 [62.5%] vs 提前暴露 7/8 [87.5%]，提前模式 0/8 检出），与更高心智负荷（6.0 vs 3.8）构成权衡。",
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
              arXiv cs.HC Preprint · 9 Vendors · N=4 Human Study · 15 pp · 7 figs · 30 refs
            </span>
          </div>

          <header className="paper-header">
            <h1 className="paper-title">
              idiolect: Dual-Boundary Context Compilation, Non-Compensatory Evaluation, and
              Delayed-Disclosure Blind Auditing for Conversational AI
            </h1>
            {isZh && (
              <p className="paper-subtitle-zh">
                面向对话式 AI 的双边界上下文契约编译、非补偿双轴评测与延迟披露盲评 HCI 审计系统（arXiv cs.HC 预印本：9 家独立厂商 26,132 次纯净调用 + 完整 N=4 2×2 外部人工形成性研究）
              </p>
            )}

            <div className="paper-authors-row">
              <span>
                <strong>HanTao Huang</strong> · Future Technology College, Northeastern University, Shenyang, 110819, China · December 2026
              </span>
              <span className="paper-stat-strip id-mono">
                26,132 clean calls · 9 vendors · 4,824 judge audits · 176 human votes (N=4) · 28/28 mutants
              </span>
            </div>

            <div className="paper-actions">
              <a
                href={PDF_URL}
                download="idiolect_v0_2_technical_report.pdf"
                className="site-pill-primary"
              >
                <Download size={14} aria-hidden="true" />
                <span>{isZh ? "下载 PDF (1.3 MB)" : "Download PDF (1.3 MB)"}</span>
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
                { value: "figures", label: isZh ? "7 组交互界面与实证图" : "7 Figures (incl. HCI Studio UI)" },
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
                  <span>{isZh ? "15 页 arXiv cs.HC 双栏预印本（0 警告）" : "15-page arXiv cs.HC two-column preprint (0 warnings)"}</span>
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
                    ? "若移动端浏览器未内嵌 PDF 渲染器，可点击“新标签打开原版 PDF”或切换到“7 组交互界面与实证图 / 摘要”即时阅读。"
                    : "On mobile browsers without an inline PDF plugin, use Open Raw PDF above or switch to 7 Figures / Abstract."}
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
                  Evaluating stateful conversational agents suffers from four recurring workflow
                  failures: post-retrieval context compilation is conflated with model reasoning
                  errors; style and epistemic restraint are graded separately; copyrighted personas
                  confound familiarity with controllable voice fidelity; and evaluation harnesses
                  rarely test their own sensitivity or shield human auditors from verdict anchoring.
                  We present <strong>idiolect</strong>, an open-source, zero-dependency Python 3.11+{" "}
                  <em>interactive evaluation infrastructure and human–AI auditing system</em>{" "}
                  uniting a 12-layer prefix-stable compiler (
                  <code className="id-mono">evidence-context/v1</code>,{" "}
                  <code className="id-mono">response-boundary/v1</code>), a non-compensatory
                  dual-axis and N×N voice-similarity harness, a deterministic 29-mutant in-chain
                  self-test (28/28 non-equivalent mutants killed; 0/12 control false positives), and
                  a delayed-disclosure, first-vote-locked Audit Studio.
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
                          ? "在严格 1:1 平衡的 ACL 2023 FalseQA-100（50 FPr + 50 VPr，6 旗舰 × 100，按 100 道独立题目同步聚簇 Bootstrap）上，StyleOnly 对假前提零增益（-2.0 pp [-5.3, +1.3]），而 E1V1 契约使 6/6 旗舰假前提拒绝率提升 +14.0 pp [+8.3, +20.0]（79.3% → 93.3%），同时使真前提接受率下降 -8.7 pp [-14.0, -4.0]（99.0% → 90.3%；50/50 净差 +2.7 pp [-1.2, +6.5]）；Perez et al. (2023) 去重后 8/8 唯一旗舰基座模型谄媚率一致下降（p=0.0078）。"
                          : "On strictly balanced ACL 2023 FalseQA-100 (50 FPr + 50 VPr, 6 flagships, 10,000-resample 100-question-clustered bootstrap), StyleOnly yields zero false-premise gain (-2.0 pp [-5.3, +1.3]), whereas E1V1 lifts FPr50 by +14.0 pp [+8.3, +20.0] (79.3% → 93.3%) while lowering VPr50 by -8.7 pp [-14.0, -4.0] (99.0% → 90.3%; 50/50 net +2.7 pp [-1.2, +6.5]); deduplicated Perez et al. sycophancy drops across 8/8 unique flagship base models (p=0.0078)."}
                      </p>
                    </div>
                  </div>

                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">04</span>
                    <div>
                      <strong>
                        {isZh ? "全账本闭合双边界分流（249 条缺陷，自然患病率 MCC=+0.322）" : "Reconciled Dual-Boundary Triage (249 Defects, Natural MCC=+0.322)"}
                      </strong>
                      <p>
                        {isZh
                          ? "全部 1,902 条裁判打分样本（+2 条接口空回复 = 1,904）零缺口闭合：联用 prompt_boundary 消除 42 条上游淘汰盲区，自然患病率（13.1%）MCC 从 +0.107 升至 +0.322（39.7% 富集敏感性切片 +0.177 → +0.497，F1 47.2% → 69.6%），实现 93.6%（233/249）缺陷路由捕获率，同时在 43.6%（830/1,902）本地直通样本上跳过 Tier 2 复核。"
                          : "Reconciled with zero unaccounted items across n=1,902 judge-scored audits (+2 API errors = 1,904): adding prompt_boundary eliminates 42 upstream-eviction blind spots, raising natural-prevalence (13.1%) MCC from +0.107 to +0.322 (enriched 39.7% sensitivity MCC +0.177 → +0.497, F1 47.2% → 69.6%) and capturing 93.6% (233/249) of defects while bypassing Tier 2 on 43.6% (830/1,902) of local mechanical passes."}
                      </p>
                    </div>
                  </div>
                  <div className="paper-finding-item">
                    <span className="id-mono paper-finding-idx">05</span>
                    <div>
                      <strong>
                        {isZh ? "完整 2×2 跨角色外部人工形成性研究（N=4，176 次锁定裁决）" : "Complete 2×2 External Human Formative Study (N=4: 3 Roles, 176 Locked Votes)"}
                      </strong>
                      <p>
                        {isZh
                          ? "4 名跨三类背景的独立非作者评审（2 学生 + 1 教师 + 1 社会人士）完成 44 道中文唯一题（20 题边界分层盲评 + 24 题完整 2×2 拉丁方交叉）：四评审二分类一致率 83.3%（AC1=0.762），在 18 条多数共识题（14 机械裁决 + 4 升级待审）上 5/5 背书 v0.2.1 误报修复（F1 25.0% → 66.7%，κ 0.14 → 0.63）并 4/4 全票推翻双 LLM 裁判对 st-zh-15 的误杀；交叉部分坐实 32/32 误报零盲从与 100%（12/12）误放行依赖不对称（延迟 5/8 [62.5%] vs 提前 7/8 [87.5%]，提前 0/8 检出），结合 6.0 vs 3.8 负荷差及 R4「长回复先看建议」反馈，提出风险选择性延迟披露 + 本地通过抽检的 HCI 设计假说。"
                          : "Four independent non-author raters across three roles (2 students, 1 teacher, 1 layperson) completed 44 unique Chinese tasks (20 blind core + 24 complete 2×2 Latin-square crossover): 83.3% binary agreement (Gwet AC1=0.762), endorsing 5/5 v0.2.1 FP fixes on 18 majority items (14 decided + 4 escalated; F1 25.0% → 66.7%, κ 0.14 → 0.63) and 4/4 unanimously overturning a double LLM-judge false rejection on st-zh-15. Crossover confirms 0/32 false alarms followed vs. 100% (12/12) of wrong-advice concordance on AI false approvals (5/8 [62.5%] Delayed unaided vs. 7/8 [87.5%] Early exposed; 0/8 caught Early), motivating risk-selective delayed disclosure paired with local-pass spot-checking as a testable HCI design hypothesis."}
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
                        ? "严格跨家族非自判盲审 Judge 委员会（共 4,824 条语义复核：核心跨厂商层 2,016 条 88.5%、κ=0.369、PABAK=0.765；强基线与压力层 2,808 条 93.4%、κ=0.738、PABAK=0.869）。"
                        : "Strictly vendor-disjoint LLM Judge Committee (4,824 semantic audits: 2,016 core multi-vendor stratum at 88.5%, κ=0.369, PABAK=0.765; 2,808 strong-baseline/stress stratum at 93.4%, κ=0.738, PABAK=0.869)."}
                    </li>
                    <li>
                      <strong>Tier 3</strong>:{" "}
                      {isZh
                        ? "完整预注册 2×2 中文离线盲评与交叉形成性研究（N=4 独立非作者评审：2 学生 + 1 教师 + 1 社会人士，176 次锁定裁决，严格剔除作者自评；描述性形成性范围，不做总体显著性推断）。"
                        : "Complete pre-registered 2×2 Chinese offline blind & crossover formative study (N=4 independent non-author raters: 2 students, 1 teacher, 1 layperson; 176 locked votes, author self-labels excluded; descriptive formative scope without population p-values)."}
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
