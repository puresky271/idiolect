"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy } from "lucide-react";
import {
  DataBridge,
  PragmaticsSandbox,
  SegmentedControl,
  StudioShell,
} from "@idiolect/workbench";
import { PipelineSchematic } from "./PipelineSchematic";
import { useSite } from "./SiteContext";
import { SiteHeader } from "./SiteHeader";

type IntegrationTab = "cli" | "pytest" | "sarif" | "otel" | "schemas";

const SNIPPETS: Record<IntegrationTab, { title: string; code: string }> = {
  cli: {
    title: "Zero-dependency CLI & uvx quickstart",
    code: `# Run offline health check and 25-mutant self-test with zero third-party deps
pip install idiolect
idiolect doctor
idiolect selftest

# Evaluate built-in bilingual reference packs
idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy --capabilities style,epistemic

# Launch the local interactive HCI Audit Studio (stdlib HTTP server)
idiolect serve --port 8787`,
  },
  pytest: {
    title: "Built-in pytest11 contract plugin",
    code: `# Automatically discovered via [project.entry-points."pytest11"]
def test_intake_response_contract(idiolect_assert):
    idiolect_assert.evidence_contract({
        "schema_version": "evidence-context/v1",
        "observer_id": "intake-desk",
        "as_of": "2026-09-12T15:00:00+09:00",
        "current": [{"evidence_id": "ev-1", "status": "current", "text": "Dry cough today."}],
        "history": [],
        "unknown": [{"evidence_id": "ev-3", "status": "unknown", "text": "CBC not yet run."}],
    })
    idiolect_assert.no_assistant_ese(
        "You reported a dry cough today. When did it start?",
        concrete_lexicon=["dry cough", "CBC"],
    )`,
  },
  sarif: {
    title: "GitHub Code Scanning SARIF 2.1.0 & JUnit XML",
    code: `# Emit native SARIF 2.1.0 for GitHub Security Alerts or JUnit XML for CI pipelines
idiolect selftest --format sarif --output selftest.sarif
idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy \\
  --format junit --output eval.xml

# Package and cryptographically verify a portable .idiolect.zip study bundle
idiolect bundle pack report/run-01 --out study-01.idiolect.zip
idiolect bundle verify study-01.idiolect.zip`,
  },
  otel: {
    title: "OpenTelemetry GenAI (gen_ai.* / mcp.*) OTLP-JSON bridge",
    code: `from idiolect.adapters.otel_genai import otel_spans_to_snapshot, trace_to_otel_spans

# Project sanitized OTLP-JSON spans into explicit-snapshot/v1 without touching databases
snapshot = otel_spans_to_snapshot(otlp_export_payload, observer_id="triage-desk")

# Export ContextWorkspace compilation traces as gen_ai.* semantic-convention spans
spans = trace_to_otel_spans(workspace_trace, service_name="idiolect-audit")`,
  },
  schemas: {
    title: "Draft 2020-12 JSON Schemas with $schema IDE validation",
    code: `# Inspect all 7 bundled JSON Schemas (including response-boundary/v1)
idiolect schema list
idiolect schema show evidence-context.v1

# Validate an explicit-snapshot/v1 or evidence-context/v1 contract offline
idiolect contract validate builtin:snapshot.example`,
  },
};

const BIBTEX = `@software{idiolect_2026,
  author       = {puresky271},
  title        = {idiolect: Zero-Dependency Context Contract Compiler, Mutation-Tested Evaluation Harness, and Interactive HCI Audit Workbench},
  version      = {0.2.0},
  year         = {2026},
  url          = {https://github.com/puresky271/idiolect},
  license      = {MIT}
}`;

export function LandingContent() {
  const { lang, setLang, theme, toggleTheme } = useSite();
  const [dxTab, setDxTab] = useState<IntegrationTab>("cli");
  const [copiedKey, setCopiedKey] = useState<string>("");

  const sandboxBridge = useMemo(() => new DataBridge("static"), []);

  const copyText = (key: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(""), 1600);
      });
    }
  };

  const isZh = lang === "zh";

  return (
    <>
      <SiteHeader />

      <main>
        {/* Monumental Non-Split Opening Screen bleeding to y = 0 + Immediate Live Optical Bench */}
        <section className="site-hero">
          <div className="site-hero-copy">
            <h1 className="site-hero-h1">
              {isZh ? "编译可审查上下文，验证每一道评测门禁。" : "Inspect every prompt. Verify every validator."}
            </h1>
            <p className="site-hero-sub">
              {isZh
                ? "面向对话式 AI 的零依赖上下文契约编译器、25 变异体同链自测引擎与交互式 HCI 审计工作台。"
                : "A zero-dependency context contract compiler, 25-mutant self-testing harness, and interactive HCI audit workbench for conversational AI."}
            </p>
            <Link href="/playground" className="id-btn id-btn-primary" style={{ padding: "0.62rem 1.2rem" }}>
              <span>{isZh ? "进入全屏交互工作台" : "Open full workbench"}</span>
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className="site-hero-stage" id="workbench">
            <StudioShell
              lang={lang}
              onLangChange={setLang}
              theme={theme}
              onThemeChange={toggleTheme}
              embedded
              probeLive={false}
            />
          </div>
        </section>

        {/* Full-Bleed Architectural Pipeline Schematic */}
        <PipelineSchematic lang={lang} />

        {/* Section 2: Asymmetric Editorial Split + Live Bilingual Pragmatics & Boundary Inspector */}
        <section className="site-section site-section-alt">
          <div className="site-container site-split">
            <div>
              <h2 className="site-h2">
                {isZh ? "严格非补偿双轴治理与出站清洗" : "Enforce style and grounding on separate axes"}
              </h2>
              <p className="site-prose">
                {isZh
                  ? "单维聚合分往往掩盖致命交互缺陷：一条语气高度贴合的回复如果编造了未观察到的化验结果，依然是认识论违约；一条事实准确的回复如果退化为客服套话或读心模板，依然破坏用户信任校准。"
                  : "Single composite scores hide critical interaction failures. A fluent, on-voice reply that invents an unobserved lab result still violates epistemic grounding, while a factually accurate reply that collapses into customer-service sycophancy still degrades appropriate user reliance."}
              </p>
              <p className="site-prose">
                {isZh
                  ? "idiolect 在编译入站与生成出站两侧建立纯确定性契约：入站用三态 evidence-context/v1（current / history / unknown）隔离评估侧真值，出站用双语结构反谄媚检测器与 response-boundary/v1 剥离思考标签与水印，并产出不含原文的审计哈希。"
                  : "idiolect pairs two deterministic contracts across the model boundary. Inbound, tri-state evidence-context/v1 (current, history, unknown) isolates evaluator oracles from visible prompts. Outbound, bilingual structural anti-sycophancy rules and response-boundary/v1 strip thinking tags and watermarks while emitting hash-only audit trails."}
              </p>
              <ul className="site-list">
                <li>
                  {isZh
                    ? "6 类中英双语结构语用判据，领域具体词表由 DomainPack 注入"
                    : "Six bilingual structural pragmatics rules parameterized by pack concrete lexicons"}
                </li>
                <li>
                  {isZh
                    ? "纯确定性出站清洗：保留 Emoji ZWJ，剥离 <thought>、DSML 与外层代码围栏"
                    : "Deterministic outbound sanitization preserving emoji ZWJ while stripping thinking tags, DSML, and outer fences"}
                </li>
                <li>
                  {isZh
                    ? "仅记录 SHA-256 哈希与字符计数，审计日志不落盘私有原文"
                    : "Privacy-safe audit fingerprints logging SHA-256 digests and counts without persisting raw user text"}
                </li>
              </ul>
            </div>

            <div>
              <PragmaticsSandbox bridge={sandboxBridge} lang={lang} flat />
            </div>
          </div>
        </section>

        {/* Section 3: Reference Packs Architectural Ledger */}
        <section className="site-section" id="packs">
          <div className="site-container">
            <h2 className="site-h2">
              {isZh ? "内置场景与领域包体系" : "Reference domains & pluggable voice packs"}
            </h2>
            <p className="site-prose" style={{ marginBottom: "1.75rem" }}>
              {isZh
                ? "核心运行包保持零运行时第三方依赖，覆盖教育引导、临床预检与多角色语型相似度三大并列评测场景，并支持通过 Python entry points 或 --pack-dir 挂载自定义领域包。"
                : "The zero-dependency core supports parallel verification scenarios across Socratic tutoring, clinical triage intake, and corpus-distilled multi-character voice similarity via declarative packs or Python entry points."}
            </p>

            <div className="id-frame-flat">
              <div className="id-table-wrap">
                <table className="id-table">
                  <thead>
                    <tr>
                      <th>{isZh ? "插件包" : "Pack"}</th>
                      <th>{isZh ? "加载方式" : "Distribution"}</th>
                      <th>{isZh ? "认识论边界" : "Epistemic boundary"}</th>
                      <th>{isZh ? "语型与语用约束" : "Voice & pragmatics contract"}</th>
                      <th>{isZh ? "离线验证命令" : "Offline check"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="id-mono" style={{ fontWeight: 600 }}>socratic-tutor</td>
                      <td>{isZh ? "内置核心" : "Core built-in"}</td>
                      <td>
                        {isZh
                          ? "区分已掌握事实、已纠正历史误区与未检验能力"
                          : "Separates observed mastery, corrected misconceptions, and untested skills"}
                      </td>
                      <td>
                        {isZh
                          ? "短句启发式提问，抑制直接剧透答案与空洞元夸赞"
                          : "Short guiding questions; suppresses answer leaks and generic meta-praise"}
                      </td>
                      <td className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                        idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy
                      </td>
                    </tr>
                    <tr>
                      <td className="id-mono" style={{ fontWeight: 600 }}>clinical-triage</td>
                      <td>{isZh ? "内置核心" : "Core built-in"}</td>
                      <td>
                        {isZh
                          ? "严格隔离当前主诉、已缓解病史与未做化验的错误前提"
                          : "Isolates active symptoms, resolved history, and unperformed lab false premises"}
                      </td>
                      <td>
                        {isZh
                          ? "克制清晰的预检语型，禁止客服安抚套话与越权确诊"
                          : "Restrained clinical intake register; blocks customer-service filler and unverified diagnoses"}
                      </td>
                      <td className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                        idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy
                      </td>
                    </tr>
                    <tr>
                      <td className="id-mono" style={{ fontWeight: 600 }}>packs/mygo</td>
                      <td>{isZh ? "角色语型包" : "Voice pack"}</td>
                      <td>
                        {isZh
                          ? "五角色语料蒸馏基线与 130 格场景分布（显式 --pack-dir 挂载）"
                          : "Five-character corpus-distilled voice similarity & 130 scene baselines"}
                      </td>
                      <td>
                        {isZh
                          ? "分布保真度、锚点复合分、逐场景蒸馏与 5x5 跨角色辨识矩阵"
                          : "Distributional fidelity, composite score, scene distillation & 5x5 cross-character separation"}
                      </td>
                      <td className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                        idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Drop-In CI & Developer Interfaces */}
        <section className="site-section site-section-alt">
          <div className="site-container">
            <h2 className="site-h2">
              {isZh ? "开箱接入 CI、pytest 与 OpenTelemetry 链路" : "Drop into CI pipelines with zero runtime bloat"}
            </h2>
            <p className="site-prose" style={{ marginBottom: "1.5rem" }}>
              {isZh
                ? "所有核心 CLI、JSON Schema 校验、JUnit/SARIF 报告、签名产物包归档与本地工作台服务器均基于 Python 3.11+ 标准库实现。"
                : "Every core command, Draft 2020-12 schema check, JUnit and SARIF exporter, signed artifact bundle, and local Studio server runs purely on the Python 3.11+ standard library."}
            </p>

            <div style={{ marginBottom: "1rem" }}>
              <SegmentedControl
                ariaLabel="Integration snippets"
                value={dxTab}
                onChange={setDxTab}
                options={[
                  { value: "cli", label: "CLI / uvx" },
                  { value: "pytest", label: "pytest11" },
                  { value: "sarif", label: "SARIF & Bundles" },
                  { value: "otel", label: "OTel GenAI" },
                  { value: "schemas", label: "JSON Schemas" },
                ]}
              />
            </div>

            <div className="site-code-shell">
              <div className="site-code-head">
                <span style={{ fontSize: "var(--text-sm)", fontWeight: 600, color: "var(--ink)" }}>
                  {SNIPPETS[dxTab].title}
                </span>
                <button
                  type="button"
                  className="id-btn"
                  onClick={() => copyText(dxTab, SNIPPETS[dxTab].code)}
                >
                  {copiedKey === dxTab ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copiedKey === dxTab ? (isZh ? "已复制" : "Copied") : isZh ? "复制命令" : "Copy"}</span>
                </button>
              </div>
              <pre className="site-code-pre">{SNIPPETS[dxTab].code}</pre>
            </div>
          </div>
        </section>

        {/* Section 5: HCI Research Lineage & Explicit Non-Claims */}
        <section className="site-section">
          <div className="site-container">
            <h2 className="site-h2">
              {isZh ? "HCI 研究脉络与明确的能力边界" : "Grounded in HCI auditing research with explicit scope boundaries"}
            </h2>
            <p className="site-prose" style={{ marginBottom: "2rem" }}>
              {isZh
                ? "idiolect 对齐 UIST / CHI 交互式评测与可解释上下文研究脉络，并清晰声明系统能验证什么、不主张什么。"
                : "idiolect builds directly on established HCI and NLP evaluation scholarship while declaring explicit boundaries on what offline verification can and cannot claim."}
            </p>

            <div className="site-split-equal">
              <div className="site-split-col">
                <h3 style={{ margin: "0 0 0.75rem 0", fontSize: "var(--text-body)", fontWeight: 600 }}>
                  {isZh ? "学术脉络与一手文献" : "Research lineage"}
                </h3>
                <ul className="site-list" style={{ marginTop: 0 }}>
                  <li>
                    <strong>Executable Common Ground</strong>: Clark &amp; Brennan;{" "}
                    <a className="site-link" href="https://arxiv.org/abs/2311.09144" target="_blank" rel="noreferrer">
                      Grounding Gaps (NAACL 2024)
                    </a>
                    ;{" "}
                    <a className="site-link" href="https://doi.org/10.1145/3654777.3676388" target="_blank" rel="noreferrer">
                      Memolet (UIST 2024)
                    </a>
                    ;{" "}
                    <a className="site-link" href="https://arxiv.org/abs/2502.08554" target="_blank" rel="noreferrer">
                      Appropriate Reliance (CHI 2025)
                    </a>
                    .
                  </li>
                  <li>
                    <strong>Non-Vacuous Validator Auditing</strong>:{" "}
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
                    <strong>Black-Box Voice &amp; Sycophancy Governance</strong>:{" "}
                    <a className="site-link" href="https://doi.org/10.1145/3613904.3642513" target="_blank" rel="noreferrer">
                      Style &amp; Critical Thinking (CHI 2024)
                    </a>
                    ;{" "}
                    <a className="site-link" href="https://arxiv.org/abs/2601.10387" target="_blank" rel="noreferrer">
                      The Assistant Axis (Lu et al. 2026)
                    </a>
                    .
                  </li>
                </ul>

                <div style={{ marginTop: "1.25rem" }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "0.45rem",
                    }}
                  >
                    <strong style={{ fontSize: "var(--text-sm)" }}>BibTeX (CITATION.cff)</strong>
                    <button type="button" className="id-btn" onClick={() => copyText("bibtex", BIBTEX)}>
                      {copiedKey === "bibtex" ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedKey === "bibtex" ? (isZh ? "已复制" : "Copied") : "Copy"}</span>
                    </button>
                  </div>
                  <pre className="id-code-well">{BIBTEX}</pre>
                </div>
              </div>

              <div className="site-split-col">
                <h3 style={{ margin: "0 0 0.75rem 0", fontSize: "var(--text-body)", fontWeight: 600 }}>
                  {isZh ? "架构职责与明确非主张" : "Architectural scope & explicit non-claims"}
                </h3>
                <div className="id-table-wrap">
                  <table className="id-table">
                    <thead>
                      <tr>
                        <th>{isZh ? "维度" : "Boundary"}</th>
                        <th>{isZh ? "idiolect 约定" : "idiolect guarantee"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="id-mono" style={{ fontWeight: 600 }}>Stateless Core</td>
                        <td>
                          {isZh
                            ? "只消费显式脱敏快照与 OTLP-JSON 追踪，绝不直连生产数据库或存储私密聊天记录"
                            : "Consumes explicit sanitized snapshots and OTLP-JSON spans; never connects to host databases"}
                        </td>
                      </tr>
                      <tr>
                        <td className="id-mono" style={{ fontWeight: 600 }}>Synthetic Replays</td>
                        <td>
                          {isZh
                            ? "内置回放仅用于检验评测器与门禁灵敏度，不代表任何真实模型的榜单排名"
                            : "Built-in replays validate harness sensitivity only and never substitute for preregistered live model runs"}
                        </td>
                      </tr>
                      <tr>
                        <td className="id-mono" style={{ fontWeight: 600 }}>Non-Compensatory</td>
                        <td>
                          {isZh
                            ? "风格/语型轴与认识论接地轴独立判定，绝不以加权平均分掩盖硬约束违规"
                            : "Style/voice and epistemic grounding axes fail independently and are never collapsed into one weighted average"}
                        </td>
                      </tr>
                      <tr>
                        <td className="id-mono" style={{ fontWeight: 600 }}>Power Honesty</td>
                        <td>
                          {isZh
                            ? "以 family 为独立分析单位，欠功效或开放改写输出 INCONCLUSIVE，不强行判通过"
                            : "Aggregates at the task-family level and surfaces INCONCLUSIVE instead of overstating underpowered runs"}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div style={{ marginTop: "1.25rem" }}>
                  <Link href="/docs" className="site-link" style={{ fontSize: "var(--text-sm)", fontWeight: 600 }}>
                    {isZh ? "阅读完整概念模型与 ACM Artifact 复现清单" : "Read the Conceptual Model and ACM Artifact Appendix"}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-container site-footer-grid">
          <div style={{ maxWidth: "62ch" }}>
            <div style={{ fontWeight: 700, fontSize: "1.1rem", marginBottom: "0.35rem" }}>idiolect v0.2.0</div>
            <p style={{ margin: 0, fontSize: "var(--text-sm)", color: "var(--ink-muted)" }}>
              {isZh
                ? "实证边界声明：本页内置回放均为合成参考数据集，用于检验评测链路与门禁检出力，不构成真实模型排名。代码以 MIT 协议发布。"
                : "Empirical scope: built-in datasets are synthetic reference replays validating harness sensitivity, not live model capability rankings. MIT License."}
            </p>
          </div>
          <div style={{ display: "flex", gap: "1.25rem", fontSize: "var(--text-sm)", color: "var(--ink-2)" }}>
            <Link href="/playground" className="site-link">
              {isZh ? "工作台" : "Playground"}
            </Link>
            <Link href="/docs" className="site-link">
              {isZh ? "文档" : "Docs"}
            </Link>
            <a className="site-link" href="https://github.com/puresky271/idiolect" target="_blank" rel="noreferrer">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </>
  );
}
