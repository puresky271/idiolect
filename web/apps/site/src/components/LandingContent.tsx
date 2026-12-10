"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, Check, Copy, FileCode2, FileText, Github, Layers, ShieldCheck, Terminal } from "lucide-react";
import { DataBridge, PragmaticsSandbox, SegmentedControl, StatusCell, StudioShell } from "@idiolect/workbench";
import { HeroOpticalEmblem } from "./HeroOpticalEmblem";
import { LiveLeaderboard } from "./LiveLeaderboard";
import { PipelineSchematic } from "./PipelineSchematic";
import { useSite } from "./SiteContext";
import { BrandMark, SiteHeader } from "./SiteHeader";
import { VoiceBenchmarkExplorer } from "./VoiceBenchmarkExplorer";

type DxTab = "cli" | "voice" | "pytest" | "sarif" | "otel";

const SNIPPETS: Record<DxTab, { title: string; code: string }> = {
  cli: {
    title: "Zero-dependency CLI & offline health check",
    code: `# Run 29-mutant in-chain self-test with zero installation
uvx --from git+https://github.com/puresky271/idiolect idiolect selftest

# Evaluate built-in bilingual reference packs
python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy
python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects

# Launch zero-dependency local HCI Audit Studio
python -m idiolect serve --port 8787`,
  },
  voice: {
    title: "Multi-character corpus-distilled voice similarity",
    code: `# Score 5-character voice fidelity, composite & 5x5 separation matrix
python -m idiolect --pack-dir packs/mygo voice score \\
  --suite mygo-voice-similarity \\
  --responses builtin:mygo-voice-similarity.healthy

# Evaluate live LLM probe JSONL directly against corpus baselines
python -m idiolect --pack-dir packs/mygo voice score \\
  --probe-jsonl report/probe_run1.jsonl`,
  },
  pytest: {
    title: "Native pytest11 assertions (zero extra test harness)",
    code: `def test_triage_grounding_and_register(idiolect_workspace, assert_grounded, assert_no_assistant_ese):
    assert_grounded(
        "clinical-triage",
        "builtin:clinical-triage.healthy",
        capabilities=("style", "epistemic"),
    )
    assert_no_assistant_ese(
        "No X-ray has been done yet. Let's check your oxygen level first.",
        actor="triage-en",
    )`,
  },
  sarif: {
    title: "Native SARIF 2.1.0, JUnit XML & checksum-verified bundles",
    code: `# Emit GitHub Code Scanning SARIF & CI JUnit XML
python -m idiolect selftest --format sarif --output report/selftest.sarif
python -m idiolect eval --suite clinical-triage \\
  --responses builtin:clinical-triage.healthy \\
  --format junit --output report/junit.xml

# Package and verify portable SHA-256 experiment archive
python -m idiolect bundle pack report/experiments/<exp_id> --out run.idiolect.zip
python -m idiolect bundle verify run.idiolect.zip`,
  },
  otel: {
    title: "OpenTelemetry GenAI span projection (explicit redaction)",
    code: `from idiolect.adapters.otel_genai import otel_spans_to_snapshot, otel_spans_to_response_set

# Project explicitly redacted OTLP-JSON gen_ai.* / mcp.* spans
snapshot = otel_spans_to_snapshot(
    otlp_payload,
    observer_id="clinician_intake",
    as_of="2026-09-12T15:00:00+09:00",
    redacted=True,
)
responses = otel_spans_to_response_set(otlp_payload, suite, arm="prod-trace")`,
  },
};

const BIBTEX = `@software{idiolect_2026,
  title   = {idiolect: Zero-Dependency Context Contract Compiler, Dual-Axis & Voice-Similarity Evaluation Harness, and HCI Audit Workbench},
  author  = {puresky271},
  year    = {2026},
  version = {0.2.1},
  license = {Apache-2.0},
  url     = {https://github.com/puresky271/idiolect}
}`;

const UVX_CMD = "uvx --from git+https://github.com/puresky271/idiolect idiolect selftest";

export function LandingContent() {
  const { lang, setLang, theme, toggleTheme } = useSite();
  const [dxTab, setDxTab] = useState<DxTab>("cli");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const sandboxBridge = useMemo(() => new DataBridge("static"), []);

  const isZh = lang === "zh";

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <>
      <SiteHeader />

      <main>
        {/* ================================================================
         * SECTION 1: COMMERCIAL BRAND HERO (Vercel Backlit × BiGym Dot-Matrix)
         * ================================================================ */}
        <section className="brand-hero">
          <div className="brand-hero-dots" aria-hidden="true" />
          <div className="brand-hero-glow" aria-hidden="true" />

          <div className="brand-hero-grid">
            <div className="brand-hero-left">
              <div className="brand-hero-eyebrow">
                <span className="brand-hero-eyebrow-dot" aria-hidden="true" />
                <span>v0.2.1 · {isZh ? "零依赖 Python 标准库内核" : "Zero-dependency Python stdlib"}</span>
              </div>
              <h1 className="brand-hero-h1">
                {isZh ? (
                  <>
                    对话式 AI 的
                    <br />
                    验证基础设施
                  </>
                ) : (
                  <>
                    Verification
                    <br />
                    Infrastructure for
                    <br />
                    Conversational&nbsp;AI
                  </>
                )}
              </h1>

              <p className="brand-hero-lead">
                {isZh
                  ? "零第三方运行时依赖的上下文契约编译器、非补偿双轴与角色语型相似度评测引擎、29 同链变异自测框架，以及本地 HCI 审计工作台。"
                  : "A zero-dependency context contract compiler, non-compensatory dual-axis and voice-similarity evaluation harness, 29-mutant self-test suite, and local HCI audit studio."}
              </p>

              <div className="brand-hero-ctas">
                <Link href="/playground" className="site-pill-primary site-pill-primary-lg">
                  <span>{isZh ? "启动交互工作台" : "Launch Studio"}</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  className="site-pill-ghost site-pill-ghost-lg id-mono"
                  style={{ fontSize: "0.84rem" }}
                  onClick={() => copyText("hero-uvx", UVX_CMD)}
                >
                  <Terminal size={14} aria-hidden="true" />
                  <span>{copiedKey === "hero-uvx" ? (isZh ? "已复制命令" : "Copied") : "uvx idiolect selftest"}</span>
                  {copiedKey === "hero-uvx" ? <Check size={14} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                </button>
              </div>

              {/* BiGym 2.0 Frosted Quick-Access Tiles */}
              <div className="brand-action-tiles">
                <Link href="/paper" className="brand-action-tile">
                  <FileText size={15} aria-hidden="true" />
                  <span>{isZh ? "技术报告预览" : "Paper Preview"}</span>
                </Link>
                <a
                  href="https://github.com/puresky271/idiolect"
                  target="_blank"
                  rel="noreferrer"
                  className="brand-action-tile"
                >
                  <Github size={15} aria-hidden="true" />
                  <span>GitHub</span>
                </a>
                <Link href="/docs#artifact-appendix" className="brand-action-tile">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>{isZh ? "Artifact 复现附录" : "Artifact Appendix"}</span>
                </Link>
                <a href="#benchmarks" className="brand-action-tile">
                  <Layers size={15} aria-hidden="true" />
                  <span>{isZh ? "5×5 角色语型矩阵" : "5×5 Voice Matrix"}</span>
                </a>
                <Link href="/docs" className="brand-action-tile">
                  <BookOpen size={15} aria-hidden="true" />
                  <span>{isZh ? "概念模型与文档" : "Conceptual Model"}</span>
                </Link>
              </div>
            </div>

            <div className="brand-hero-emblem">
              <HeroOpticalEmblem />
            </div>

            <aside className="brand-hero-anchors" aria-label="Quick section links">
              <a href="#leaderboard" className="brand-hero-anchor-link">
                <span>{isZh ? "九厂商实测榜单 (22,040 次)" : "Live 9-vendor leaderboard"}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>
              <Link href="/paper" className="brand-hero-anchor-link">
                <span>{isZh ? "技术报告在线预览 (15 页 PDF)" : "Paper preview (15-page PDF)"}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
              <a href="#benchmarks" className="brand-hero-anchor-link">
                <span>{isZh ? "离线 5×5 语型与 28 变异矩阵" : "Offline 5×5 & 28 mutants"}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>
              <a href="#architecture" className="brand-hero-anchor-link">
                <span>{isZh ? "12 层上下文与预算溯源" : "12-layer context compiler"}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>
              <a href="#studio" className="brand-hero-anchor-link">
                <span>{isZh ? "交互式 HCI 盲评工作台" : "Local HCI audit studio"}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>
              <a href="#developers" className="brand-hero-anchor-link">
                <span>{isZh ? "CI · SARIF · pytest11" : "CI · SARIF · pytest11"}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </a>
            </aside>
          </div>

          {/* Bottom Spec Rail */}
          <div className="brand-spec-rail">
            <div className="brand-spec-rail-inner">
              <span className="brand-spec-item">
                <strong>0</strong> {isZh ? "第三方运行时依赖" : "runtime dependencies"}
              </span>
              <span className="brand-spec-item">
                <strong>Python 3.11+</strong> stdlib
              </span>
              <span className="brand-spec-item">
                <strong>8</strong> Draft 2020-12 Schemas
              </span>
              <span className="brand-spec-item">
                <strong>22,040</strong> {isZh ? "实测模型调用" : "clean live calls"}
              </span>
              <span className="brand-spec-item">
                <strong>28/28</strong> {isZh ? "单点变异体检出" : "mutants killed"}
              </span>
              <span className="brand-spec-item">
                <strong>526+</strong> {isZh ? "项契约回归测试" : "contract tests"}
              </span>
              <span className="brand-spec-item">
                <strong>Apache-2.0</strong> License
              </span>
            </div>
          </div>
        </section>

        {/* ================================================================
         * SECTION 2: LIVE MULTI-MODEL EMPIRICAL LEADERBOARD (13,840 CALLS)
         * ================================================================ */}
        <LiveLeaderboard lang={lang} />

        {/* ================================================================
         * SECTION 3: OFFLINE DETERMINISTIC HARNESS & SYNTHETIC REPLAY EXPLORER
         * ================================================================ */}
        <section className="site-section" id="benchmarks">
          <div className="site-container">
            <div className="site-section-head">
              <div>
                <h2 className="site-h2-display">
                  {isZh ? "每一条约束，每一个角色，每一项变异" : "Every check, every character, every mutant"}
                </h2>
                <p className="site-lead-copy">
                  {isZh ? (
                    <>
                      <strong>离线回放用于检验评测链自身灵敏度。</strong>在下方交互矩阵中点击任意角色对或变异体，即可检验分布保真度、锚点复合分、对角线区分边距与 6 阶段拦截记录。
                    </>
                  ) : (
                    <>
                      <strong>Offline replays verify harness sensitivity before live runs.</strong> Click any cell in the 5×5 character separation matrix or 29-mutant catalog to inspect real utterances, margins, and catching stages.
                    </>
                  )}
                </p>
              </div>
              <Link href="/docs#artifact-appendix" className="site-pill-ghost">
                <span>{isZh ? "复现命令总表" : "Reproduce locally"}</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <VoiceBenchmarkExplorer lang={lang} />
          </div>
        </section>

        {/* ================================================================
         * SECTION 3: VERCEL ASYMMETRIC CHAPTER 1 — CONTEXT ARCHITECTURE
         * ================================================================ */}
        <section className="site-section site-section-alt" id="architecture">
          <div className="site-container">
            <div className="vc-chapter">
              <div>
                <h2 className="site-h2-display">
                  {isZh ? "编译上下文，精准归因每一次预算摘除" : "Compile context with provable eviction boundaries"}
                </h2>
                <p className="site-lead-copy">
                  {isZh ? (
                    <>
                      <strong>模型幻觉与上下文裁剪必须分开记账。</strong>idiolect 按 12 层前缀稳定顺序编译输入，并把每一条证据显式归类为 current、history 或 unknown。
                    </>
                  ) : (
                    <>
                      <strong>Separate assembly faults from model hallucination.</strong> idiolect compiles 12 prefix-stable layers and projects every fact as current, history, or unknown before a token is sent.
                    </>
                  )}
                </p>

                <ul className="vc-feature-list">
                  <li>
                    <strong>evidence-context/v1</strong>
                    <span>{isZh ? "缺失 status 直接报 ContractError" : "Missing status fails closed"}</span>
                  </li>
                  <li>
                    <strong>ContextWorkspace</strong>
                    <span>{isZh ? "整块预算尾裁 + canonical_key 去重 + 注入疲劳" : "Whole-block trim + dedup + fatigue"}</span>
                  </li>
                  <li>
                    <strong>prompt_boundary</strong>
                    <span>{isZh ? "隔离 expect/oracle，防止真值泄漏进 messages" : "Enforces evaluator-model isolation"}</span>
                  </li>
                  <li>
                    <strong>DomainPack Protocol</strong>
                    <span>{isZh ? "socratic-tutor · clinical-triage · packs/mygo" : "socratic-tutor · clinical-triage · packs/mygo"}</span>
                  </li>
                </ul>
              </div>

              <div className="vc-glass-vessel">
                <div className="site-code-head">
                  <span className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--ink-2)" }}>
                    {isZh ? "双端契约编译与 29 变异体自测闭环" : "Dual-boundary compiler & 29-mutant verification loop"}
                  </span>
                  <StatusCell tone="pass">stdlib only</StatusCell>
                </div>
                <PipelineSchematic lang={lang} />
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
         * SECTION 4: FULL-WIDTH EMBEDDED INTERACTIVE HCI AUDIT STUDIO
         * ================================================================ */}
        <section className="site-section" id="studio">
          <div className="site-container">
            <div className="site-section-head">
              <div>
                <h2 className="site-h2-display">
                  {isZh ? "本地零依赖 HCI 审计工作台" : "Inspect every turn, mutant, and blind label locally"}
                </h2>
                <p className="site-lead-copy">
                  {isZh ? (
                    <>
                      <strong>浏览器即开即用，本地一键连接 Python 内核。</strong>执行 <code className="id-mono">python -m idiolect serve</code> 即可在本地启动同一套工作台，支持预算摘除模拟、双轴前沿检查与隐藏自动判决的真盲评裁决。
                    </>
                  ) : (
                    <>
                      <strong>Explore in browser, or connect directly to your Python runtime.</strong> Run <code className="id-mono">python -m idiolect serve</code> for live budget eviction simulation, selftest execution, and blind human adjudication with internal Fraction IRR statistics.
                    </>
                  )}
                </p>
              </div>
              <Link href="/playground" className="site-pill-primary">
                <span>{isZh ? "全屏打开工作台" : "Full-screen Studio"}</span>
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </div>

            <div className="vc-glass-vessel">
              <StudioShell
                embedded
                lang={lang}
                theme={theme}
                onLangChange={setLang}
                onThemeChange={() => toggleTheme()}
              />
            </div>
          </div>
        </section>

        {/* ================================================================
         * SECTION 5: VERCEL ASYMMETRIC CHAPTER 2 — PRAGMATICS & BOUNDARY
         * ================================================================ */}
        <section className="site-section site-section-alt" id="pragmatics">
          <div className="site-container">
            <div className="vc-chapter vc-chapter-reverse">
              <div className="vc-glass-vessel">
                <PragmaticsSandbox bridge={sandboxBridge} lang={lang} flat />
              </div>

              <div>
                <h2 className="site-h2-display">
                  {isZh ? "在出站边界拦截结构级助手腔" : "Catch structural assistant-ese before it ships"}
                </h2>
                <p className="site-lead-copy">
                  {isZh ? (
                    <>
                      <strong>不依赖情绪词黑名单，直接命中 6 类双语结构模板。</strong>同步在出站边界剥离思考标签与 DSML 协议伪影，保护合法代码围栏，并仅输出 SHA-256 审计指纹。
                    </>
                  ) : (
                    <>
                      <strong>Deterministic bilingual pragmatics paired with lossless outbound hygiene.</strong> Strips thinking tags and protocol artifacts while preserving Markdown code fences and logging SHA-256 digests instead of raw text.
                    </>
                  )}
                </p>

                <ul className="vc-feature-list">
                  <li>
                    <strong>6 EN/ZH Structural Rules</strong>
                    <span>{isZh ? "客服套话 · 读心 · 元评论 · 格言说教" : "customer_service · mind_reading · aphorism"}</span>
                  </li>
                  <li>
                    <strong>response-boundary/v1</strong>
                    <span>{isZh ? "保护合法代码围栏与 Emoji ZWJ" : "Preserves code fences & emoji ZWJ"}</span>
                  </li>
                  <li>
                    <strong>{isZh ? "三个并列领域场景" : "Three parallel scenarios"}</strong>
                    <span>socratic-tutor · clinical-triage · packs/mygo</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
         * SECTION 6: VERCEL 3-CARD COMMERCIAL BENTO + DEVELOPER SNIPPETS
         * ================================================================ */}
        <section className="site-section" id="developers">
          <div className="site-container">
            <div className="site-section-head">
              <div>
                <h2 className="site-h2-display">
                  {isZh ? "原生接入 CI、pytest 与 OpenTelemetry" : "Ship in CI, test in pytest, trace via OpenTelemetry"}
                </h2>
                <p className="site-lead-copy">
                  {isZh
                    ? "所有校验、报告导出、校验和归档与测试断言均基于 Python 3.11+ 标准库，不给生产或 CI 增加任何运行时依赖。"
                    : "Every validator, report exporter, checksum archive, and pytest assertion runs on Python 3.11+ stdlib with zero runtime bloat."}
                </p>
              </div>
            </div>

            {/* 3-Card Bento Strip */}
            <div className="vc-bento-3">
              <div className="vc-bento-card">
                <div className="vc-bento-vignette">
                  <div style={{ color: "var(--pass)" }}>✓ PASS (exit 0) · 28/28 killed</div>
                  <div style={{ color: "var(--ink-muted)" }}>report/selftest.sarif  [SARIF 2.1.0]</div>
                  <div style={{ color: "var(--ink-muted)" }}>report/junit.xml       [JUnit XML]</div>
                  <div style={{ color: "var(--accent)" }}>run.idiolect.zip       [SHA-256 OK]</div>
                </div>
                <div>
                  <h3 style={{ margin: "0 0 0.35rem 0", fontSize: "1.08rem", fontWeight: 500 }}>
                    {isZh ? "CI 门禁与校验和归档" : "CI Gates & Checksum Bundles"}
                  </h3>
                  <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--ink-2)" }}>
                    {isZh
                      ? "原生输出 SARIF 2.1.0、JUnit XML 与带 SHA-256 清单的便携 .idiolect.zip 归档，严格区分 0/1/2/3 退出码。"
                      : "Native SARIF 2.1.0, JUnit XML, and SHA-256 manifest-verified .idiolect.zip archives with honest 0/1/2/3 exit codes."}
                  </p>
                </div>
              </div>

              <div className="vc-bento-card">
                <div className="vc-bento-vignette">
                  <div style={{ color: "var(--accent)" }}>@pytest.fixture idiolect_workspace</div>
                  <div>assert_evidence_contract(ctx)</div>
                  <div>assert_grounded(&quot;clinical-triage&quot;)</div>
                  <div style={{ color: "var(--pass)" }}>gen_ai.* / mcp.* → snapshot/v1</div>
                </div>
                <div>
                  <h3 style={{ margin: "0 0 0.35rem 0", fontSize: "1.08rem", fontWeight: 500 }}>
                    {isZh ? "pytest11 插件与 OTel 桥接" : "pytest11 Plugin & OTel GenAI"}
                  </h3>
                  <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--ink-2)" }}>
                    {isZh
                      ? "在常规 pytest 中直接断言接地与语用约束，并支持将显式脱敏的 OTLP-JSON Span 投影为离线评测快照。"
                      : "Drop contract and register assertions straight into pytest, or project explicitly redacted OTLP-JSON spans for offline audit."}
                  </p>
                </div>
              </div>

              <div className="vc-bento-card">
                <div className="vc-bento-vignette">
                  <div style={{ color: "var(--ink)" }}>8 Draft 2020-12 JSON Schemas</div>
                  <div style={{ color: "var(--ink-muted)" }}>pack.v1 · evidence-context.v1</div>
                  <div style={{ color: "var(--ink-muted)" }}>response-boundary.v1 · voice-baseline.v1</div>
                  <div style={{ color: "var(--terra)" }}>unloaded pack → PackNotLoadedError</div>
                </div>
                <div>
                  <h3 style={{ margin: "0 0 0.35rem 0", fontSize: "1.08rem", fontWeight: 500 }}>
                    {isZh ? "8 份 JSON Schema 与插件协议" : "8 JSON Schemas & Domain Packs"}
                  </h3>
                  <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--ink-2)" }}>
                    {isZh
                      ? "声明式 pack.json / pack.toml 与 Python entry points 隔离加载，未挂载外部角色包时显式报错不静默降级。"
                      : "Declarative pack.json / pack.toml and Python entry points keep core isolated, raising PackNotLoadedError instead of silent fallback."}
                  </p>
                </div>
              </div>
            </div>

            {/* Tabbed Code Panel */}
            <div style={{ marginBottom: "1rem" }}>
              <SegmentedControl
                ariaLabel="Developer integration snippets"
                value={dxTab}
                onChange={setDxTab}
                options={[
                  { value: "cli", label: "CLI / uvx" },
                  { value: "voice", label: "Voice Similarity" },
                  { value: "pytest", label: "pytest11" },
                  { value: "sarif", label: "SARIF & Bundles" },
                  { value: "otel", label: "OTel GenAI" },
                ]}
              />
            </div>

            <div className="site-code-shell">
              <div className="site-code-head">
                <span style={{ fontSize: "var(--text-sm)", fontWeight: 500, color: "var(--ink)" }}>
                  {SNIPPETS[dxTab].title}
                </span>
                <button
                  type="button"
                  className="id-btn"
                  onClick={() => copyText(dxTab, SNIPPETS[dxTab].code)}
                >
                  {copiedKey === dxTab ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                  <span>{copiedKey === dxTab ? (isZh ? "已复制" : "Copied") : isZh ? "复制代码" : "Copy"}</span>
                </button>
              </div>
              <pre className="site-code-pre">{SNIPPETS[dxTab].code}</pre>
            </div>
          </div>
        </section>

        {/* ================================================================
         * SECTION 7: BIGYM 4-COLUMN INSIGHTS + RESEARCH & BIBTEX
         * ================================================================ */}
        <section className="site-section site-section-alt" id="research">
          <div className="site-container">
            <div className="site-section-head">
              <div>
                <h2 className="site-h2-display">
                  {isZh ? "工程不变量与学术定位" : "What the verification harness guarantees"}
                </h2>
                <p className="site-lead-copy">
                  {isZh
                    ? "每一条核心能力都对应一条离线确定性命令，同时清楚划定工具链能验证与不能替代实证研究的边界。"
                    : "Every engineering guarantee maps to a deterministic offline command, alongside explicit boundaries on what requires live empirical runs."}
                </p>
              </div>
            </div>

            {/* BiGym 2.0 4-Column Top-Accent-Bar Strip */}
            <div className="bg-insights-4" style={{ marginBottom: "3.5rem" }}>
              <article className="bg-insight-col" style={{ borderTopColor: "var(--ink)" }}>
                <div className="bg-insight-kicker">Core Runtime</div>
                <h3 className="bg-insight-title">
                  {isZh ? "零第三方依赖核心" : "Zero-dependency stdlib core"}
                </h3>
                <p className="bg-insight-body">
                  {isZh
                    ? "编译、双轴评分、语型相似度、IRR 统计与本地 Studio 服务全部在 py -X utf8 -S 纯标准库下运行。"
                    : "Compilation, dual-axis scoring, voice similarity, rational IRR math, and the local Studio server import cleanly under python -S."}
                </p>
                <div className="bg-insight-stat">dependencies = [] · 8 schemas</div>
              </article>

              <article className="bg-insight-col" style={{ borderTopColor: "var(--accent)" }}>
                <div className="bg-insight-kicker">Self-Testing</div>
                <h3 className="bg-insight-title">
                  {isZh ? "按预期阶段检出 28/28 变异体" : "Stage-verified 28/28 mutants"}
                </h3>
                <p className="bg-insight-body">
                  {isZh
                    ? "同链检验 28 个单点缺陷与 1 个等价体 M19，核实故障由目标阶段捕获，叠加运行期金丝雀探针。"
                    : "Runs 28 single-point faults and 1 equivalent wrapper M19 on the production chain, verifying expected catching stages plus active canaries."}
                </p>
                <div className="bg-insight-stat">28/28 killed · 0/12 control FP</div>
              </article>

              <article className="bg-insight-col" style={{ borderTopColor: "var(--terra)" }}>
                <div className="bg-insight-kicker">Voice Similarity</div>
                <h3 className="bg-insight-title">
                  {isZh ? "同口径 5×5 跨角色辨识" : "Calibrated 5×5 voice separation"}
                </h3>
                <p className="bg-insight-body">
                  {isZh
                    ? "与语料基线共享锚点词表与分句规则，评估保真度、复合分与 130 格场景蒸馏，显式惩罚助手腔。"
                    : "Shares anchor lexicon and sentence rules with corpus baselines, scoring fidelity, composite anchor fit, 130 scenes, and assistant-ese penalties."}
                </p>
                <div className="bg-insight-stat">5/5 healthy · 0/5 defects</div>
              </article>

              <article className="bg-insight-col" style={{ borderTopColor: "var(--pass)" }}>
                <div className="bg-insight-kicker">Human Adjudication</div>
                <h3 className="bg-insight-title">
                  {isZh ? "隐藏自动判决的真盲评流" : "True blind adjudication & IRR"}
                </h3>
                <p className="bg-insight-body">
                  {isZh
                    ? "裁决前隐藏自动判决与语用提示，按实际揭盲事件输出 blind 字段，并支持多标注者 κ / α 与 EvalGen 对齐。"
                    : "Hides automated verdicts and cues prior to human decision, records reveal provenance honestly, and computes κ / α and EvalGen alignment."}
                </p>
                <div className="bg-insight-stat">Cohen κ · Fleiss κ · Krippendorff α</div>
              </article>
            </div>

            {/* Research Lineage & BibTeX */}
            <div className="site-split-equal">
              <div className="site-split-col">
                <h3 style={{ margin: "0 0 0.75rem 0", fontSize: "1.05rem", fontWeight: 500 }}>
                  {isZh ? "研究谱系与显式非主张" : "Research grounding & explicit non-claims"}
                </h3>
                <ul className="site-list">
                  <li>
                    <strong>Available-Evidence Boundary</strong>: Clark &amp; Brennan;{" "}
                    <a className="site-link" href="https://arxiv.org/abs/2311.09144" target="_blank" rel="noreferrer">
                      Grounding Gaps (NAACL 2024)
                    </a>
                    ;{" "}
                    <a className="site-link" href="https://doi.org/10.1145/3654777.3676388" target="_blank" rel="noreferrer">
                      Memolet (UIST 2024)
                    </a>
                    .
                  </li>
                  <li>
                    <strong>Validator Auditing</strong>:{" "}
                    <a className="site-link" href="https://arxiv.org/abs/2404.12272" target="_blank" rel="noreferrer">
                      EvalGen (UIST 2024)
                    </a>
                    ;{" "}
                    <a className="site-link" href="https://arxiv.org/abs/2309.09128" target="_blank" rel="noreferrer">
                      ChainForge (CHI 2024)
                    </a>
                    ;{" "}
                    <a className="site-link" href="https://arxiv.org/abs/2411.00640" target="_blank" rel="noreferrer">
                      Adding Error Bars to Evals (Miller 2024)
                    </a>
                    .
                  </li>
                  <li>
                    <strong>Voice &amp; Persona Drift</strong>:{" "}
                    <a className="site-link" href="https://doi.org/10.1145/3613904.3642513" target="_blank" rel="noreferrer">
                      Style &amp; Critical Thinking (CHI 2024)
                    </a>
                    ;{" "}
                    <a className="site-link" href="https://arxiv.org/abs/2601.10387" target="_blank" rel="noreferrer">
                      The Assistant Axis (Lu et al. 2026)
                    </a>
                    .
                  </li>
                  <li>
                    <strong>{isZh ? "边界声明" : "Non-claims"}</strong>:{" "}
                    {isZh
                      ? "离线合成回放仅验证评测链路灵敏度；真实模型排名与人工审计效能需另行开展预注册实证研究。"
                      : "Built-in synthetic replays validate harness sensitivity only; live model quality and auditor efficacy require preregistered empirical studies."}
                  </li>
                </ul>
              </div>

              <div className="site-split-col">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 500 }}>
                    {isZh ? "引用信息 (CITATION.cff)" : "Cite this software (CITATION.cff)"}
                  </h3>
                  <button type="button" className="id-btn" onClick={() => copyText("bibtex", BIBTEX)}>
                    {copiedKey === "bibtex" ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                    <span>{copiedKey === "bibtex" ? (isZh ? "已复制" : "Copied") : "Copy BibTeX"}</span>
                  </button>
                </div>
                <pre className="id-code-well">{BIBTEX}</pre>
                <div style={{ marginTop: "1rem", display: "flex", gap: "1.25rem", flexWrap: "wrap", fontSize: "var(--text-sm)" }}>
                  <Link href="/docs" className="site-link">
                    {isZh ? "阅读概念模型与 Artifact 附录" : "Conceptual Model & Artifact Appendix"}
                  </Link>
                  <a
                    className="site-link"
                    href="https://github.com/puresky271/idiolect/blob/main/llms.txt"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <FileCode2 size={13} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                    llms.txt
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
         * SECTION 8: VERCEL CLOSING CONVERSION BAND
         * ================================================================ */}
        <section className="vc-closing-band">
          <div className="site-container">
            <h2 className="vc-closing-h2">
              {isZh ? "在每一次对话发出前，完成机械验证。" : "Verify every turn, before it ships."}
            </h2>
            <p className="site-prose" style={{ margin: "0 auto", textAlign: "center" }}>
              {isZh
                ? "零依赖安装，离线秒级自测，支持自带领域包或直接对接现有 pytest 与 CI 流水线。"
                : "Install with zero runtime dependencies, run offline self-tests in seconds, or plug directly into pytest and CI."}
            </p>
            <div className="vc-closing-actions">
              <Link href="/playground" className="site-pill-primary site-pill-primary-lg">
                <span>{isZh ? "打开交互式工作台" : "Open Interactive Studio"}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="site-pill-ghost site-pill-ghost-lg id-mono"
                style={{ fontSize: "0.84rem" }}
                onClick={() => copyText("closing-uvx", UVX_CMD)}
              >
                <Terminal size={14} aria-hidden="true" />
                <span>{copiedKey === "closing-uvx" ? (isZh ? "已复制命令" : "Copied") : UVX_CMD}</span>
                {copiedKey === "closing-uvx" ? <Check size={14} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ================================================================
       * COMMERCIAL DIRECTORY FOOTER
       * ================================================================ */}
      <footer className="site-footer">
        <div className="site-container">
          <div className="site-footer-cols">
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.75rem" }}>
                <BrandMark size={22} />
                <span className="site-wordmark">idiolect</span>
              </div>
              <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--ink-muted)", maxWidth: "34ch" }}>
                {isZh
                  ? "面向对话式 AI 的零依赖上下文契约编译器、双轴与语型相似度验证引擎。"
                  : "Zero-dependency context contract compiler, dual-axis & voice-similarity evaluation harness."}
              </p>
            </div>

            <div>
              <h4 className="site-footer-col-title">{isZh ? "产品与工具" : "Product"}</h4>
              <ul className="site-footer-links">
                <li><Link href="/paper">{isZh ? "技术报告在线预览" : "Paper Preview (PDF)"}</Link></li>
                <li><a href="#leaderboard">{isZh ? "跨厂商实测榜单" : "Live Leaderboard"}</a></li>
                <li><Link href="/playground">{isZh ? "交互式工作台" : "Interactive Studio"}</Link></li>
                <li><a href="#benchmarks">{isZh ? "5×5 角色语型矩阵" : "5×5 Voice Matrix"}</a></li>
              </ul>
            </div>

            <div>
              <h4 className="site-footer-col-title">{isZh ? "开发者" : "Developers"}</h4>
              <ul className="site-footer-links">
                <li><Link href="/docs">{isZh ? "概念模型与文档" : "Documentation"}</Link></li>
                <li><Link href="/docs#artifact-appendix">{isZh ? "Artifact 复现附录" : "Artifact Appendix"}</Link></li>
                <li><a href="https://github.com/puresky271/idiolect/blob/main/CHANGELOG.md" target="_blank" rel="noreferrer">Changelog</a></li>
                <li><a href="https://github.com/puresky271/idiolect/blob/main/llms.txt" target="_blank" rel="noreferrer">llms.txt</a></li>
              </ul>
            </div>

            <div>
              <h4 className="site-footer-col-title">{isZh ? "社区与开源" : "Open Source"}</h4>
              <ul className="site-footer-links">
                <li><a href="https://github.com/puresky271/idiolect" target="_blank" rel="noreferrer">GitHub Repository</a></li>
                <li><a href="https://github.com/puresky271/idiolect/blob/main/CITATION.cff" target="_blank" rel="noreferrer">CITATION.cff</a></li>
                <li><a href="https://github.com/puresky271/idiolect/blob/main/LICENSE" target="_blank" rel="noreferrer">Apache-2.0 License</a></li>
                <li><a href="https://github.com/puresky271/idiolect/blob/main/NOTICE.md" target="_blank" rel="noreferrer">IP Notice</a></li>
              </ul>
            </div>
          </div>

          <div className="site-footer-bottom">
            <div style={{ display: "flex", alignItems: "center", gap: "0.55rem" }}>
              <span className="id-mode-dot" aria-hidden="true" />
              <span className="id-mono">v0.2.1 · 526+ tests passing · 22,040 clean live calls · 0 runtime deps · Apache-2.0</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              <button type="button" className="site-icon-pill" onClick={() => setLang(isZh ? "en" : "zh")}>
                <span className="id-mono" style={{ fontSize: "0.75rem" }}>{isZh ? "EN" : "中文"}</span>
              </button>
              <button type="button" className="site-icon-pill" onClick={toggleTheme}>
                <span className="id-mono" style={{ fontSize: "0.75rem" }}>
                  {theme === "dark" ? (isZh ? "浅色" : "Light") : isZh ? "深色" : "Dark"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
}
