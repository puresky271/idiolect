"use client";

import React from "react";
import Link from "next/link";
import { useSite } from "../../components/SiteContext";
import { SiteHeader } from "../../components/SiteHeader";

const ARTIFACT_CLAIMS = [
  {
    claim_en: "Zero third-party runtime dependencies in self-contained stdlib core",
    claim_zh: "核心运行时零第三方依赖（纯 Python 3.11+ 标准库）",
    cmd: 'python -S -c "import idiolect, idiolect.evals, idiolect.workspace, idiolect.locales, idiolect.studio_server"',
    expected: "Exit 0, empty stderr",
  },
  {
    claim_en: "Bundled Draft 2020-12 JSON Schemas ($schema support)",
    claim_zh: "随包发布的 Draft 2020-12 JSON Schema 体系",
    cmd: "python -m idiolect schema list",
    expected: "Lists all *.schema.json files",
  },
  {
    claim_en: "In-chain mutation self-test (24/24 killed, 1 equivalent, 0 counter-control FP)",
    claim_zh: "同链变异自测（24/24 检出、1 等价体、0 反控制误报）",
    cmd: "python -m idiolect selftest",
    expected: "Exit 0, 24/24 killed, 0 FP",
  },
  {
    claim_en: "Dual-axis epistemic & register evaluation passes healthy replays and fails defects",
    claim_zh: "双轴认识论与语域评测通过健康回放并阻断缺陷对照",
    cmd: "python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy --capabilities style,epistemic --no-save",
    expected: "PASS (exit 0); defects -> FAIL (exit 1)",
  },
  {
    claim_en: "Multi-character corpus-distilled voice similarity & 5x5 separation matrix",
    claim_zh: "多角色语料蒸馏语气相似度与 5x5 跨角色辨识矩阵",
    cmd: "python -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy",
    expected: "PASS (exit 0), 5/5 self-identified",
  },
  {
    claim_en: "Exact multi-rater IRR & EvalGen validator alignment",
    claim_zh: "多标注者一致性（κ / α）与 EvalGen 验证器对齐",
    cmd: "python -m idiolect review irr --help",
    expected: "Cohen's kappa, Fleiss' kappa, Krippendorff's alpha",
  },
  {
    claim_en: "Zero-dependency local HCI Audit Studio server",
    claim_zh: "零依赖本地 HCI 审计工作台服务",
    cmd: "python -m idiolect serve --port 8787 --no-browser",
    expected: "Serves bundled studio_dist + /api/* REST endpoints",
  },
];

export default function DocsPage() {
  const { lang } = useSite();
  const isZh = lang === "zh";

  return (
    <>
      <SiteHeader solid />
      <main className="docs-shell">
        <aside className="docs-toc" aria-label="Documentation navigation">
          <a href="#conceptual-model" className="docs-toc-link">
            {isZh ? "概念模型与 HCI 定位" : "Conceptual model"}
          </a>
          <a href="#quickstart" className="docs-toc-link">
            {isZh ? "快速上手与 CLI" : "Quickstart & CLI"}
          </a>
          <a href="#artifact-appendix" className="docs-toc-link">
            {isZh ? "ACM Artifact 复现清单" : "ACM Artifact appendix"}
          </a>
          <a href="#pack-protocol" className="docs-toc-link">
            {isZh ? "DomainPack 插件协议" : "DomainPack protocol"}
          </a>
          <Link href="/paper" className="docs-toc-link" style={{ color: "var(--accent)", fontWeight: 600 }}>
            {isZh ? "技术报告在线预览 (PDF)" : "Preview technical report"}
          </Link>
          <Link href="/playground" className="docs-toc-link" style={{ color: "var(--accent)", fontWeight: 600 }}>
            {isZh ? "打开在线工作台" : "Open live playground"}
          </Link>
        </aside>

        <article className="docs-article">
          <section id="conceptual-model">
            <h1 style={{ margin: "0 0 0.85rem 0", fontSize: "2.2rem", letterSpacing: "-0.03em", lineHeight: 1.15 }}>
              {isZh ? "概念模型与工程复现手册" : "Conceptual Model & Artifact Guide"}
            </h1>
            <p className="site-prose">
              {isZh
                ? "idiolect 把对话式 AI 的上下文装配与行为评测定义为可审查、可验证的交互系统问题。整套架构围绕四项机械契约展开：可执行共同基础（Executable Common Ground）、同链变异非空洞自测、风格/语型与认识论非补偿双轴，以及可溯源人工盲评裁决。"
                : "idiolect treats conversational AI context compilation and behavioral evaluation as an inspectable verification problem. Its architecture rests on four mechanical guarantees: executable common ground, in-chain mutation non-vacuity, non-compensatory dual-axis and voice auditing, and traceable blind human adjudication."}
            </p>
            <ul className="site-list">
              <li>
                <strong>{isZh ? "三态认识论契约" : "Tri-state epistemic typing"}</strong>:{" "}
                {isZh
                  ? "每条证据必须显式声明 current、history 或 unknown；缺失 status 直接抛 ContractError，绝不静默补成 current。"
                  : "Every evidence item declares current, history, or unknown. Missing status fails closed with ContractError and never defaults to current."}
              </li>
              <li>
                <strong>{isZh ? "预算摘除归因" : "Budget-eviction attribution"}</strong>:{" "}
                {isZh
                  ? "ContextWorkspace 按 12 层固定前缀顺序编译，预算紧张时整块尾裁非 pinned 层并写入 trace；证据层被摘除时，prompt_boundary 将其单独归因为装配故障。"
                  : "ContextWorkspace compiles 12 prefix-stable layers, tail-trims whole unpinned blocks under budget limits, and attributes evicted evidence to an assembly fault instead of misreporting model hallucination."}
              </li>
              <li>
                <strong>{isZh ? "注入饱和冷却" : "Injection Fatigue cooldown"}</strong>:{" "}
                {isZh
                  ? "同一事实连续多轮注入且未被对话消费时按指数衰减并在阈值处冷却，同时保留 topic_reopen 与 explicit_recall 显式豁免，全量记入 fact_trace。"
                  : "Repeatedly injected but unconsumed facts decay exponentially and cool down automatically while preserving explicit topic_reopen and explicit_recall exemptions in fact_trace."}
              </li>
            </ul>
          </section>

          <section id="quickstart">
            <h2 className="site-h2">{isZh ? "快速上手与统一 CLI" : "Quickstart & unified CLI"}</h2>
            <p className="site-prose">
              {isZh
                ? "在 Python 3.11+ 环境下零依赖安装即可运行核心自检、离线双轴评测与本地交互工作台（Windows 建议使用 py -X utf8）："
                : "Install on Python 3.11+ with zero third-party runtime dependencies to run self-tests, dual-axis evaluations, and the local interactive Studio:"}
            </p>
            <pre className="id-code-well">{`pip install .
python -m idiolect doctor
python -m idiolect selftest
python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy
python -m idiolect serve --port 8787`}</pre>
          </section>

          <section id="artifact-appendix">
            <h2 className="site-h2">{isZh ? "ACM Artifact 离线复现表" : "ACM Artifact Claim-to-Command Table"}</h2>
            <p className="site-prose" style={{ marginBottom: "1rem" }}>
              {isZh
                ? "下表每一条核心声明均对应一条离线、确定性、零 API Key 的可执行命令（默认评测时钟钉死在 2026-09-12T15:00:00+09:00）："
                : "Each core claim maps to an offline, deterministic, zero-API-key command using the pinned mock clock (2026-09-12T15:00:00+09:00):"}
            </p>
            <div className="id-frame">
              <div className="id-table-wrap">
                <table className="id-table">
                  <thead>
                    <tr>
                      <th>{isZh ? "声明" : "Claim"}</th>
                      <th>{isZh ? "离线验证命令" : "Verification command"}</th>
                      <th>{isZh ? "预期结果" : "Expected outcome"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ARTIFACT_CLAIMS.map((row) => (
                      <tr key={row.cmd}>
                        <td>{isZh ? row.claim_zh : row.claim_en}</td>
                        <td className="id-mono" style={{ fontSize: "var(--text-xs)" }}>
                          {row.cmd}
                        </td>
                        <td className="id-mono" style={{ fontSize: "var(--text-xs)", color: "var(--pass)" }}>
                          {row.expected}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section id="pack-protocol">
            <h2 className="site-h2">{isZh ? "DomainPack 插件扩展协议" : "DomainPack plugin protocol"}</h2>
            <p className="site-prose">
              {isZh
                ? "业务领域可编写声明式 pack.json（符合 pack.v1.schema.json）或独立 Python 包，通过 [project.entry-points.\"idiolect.packs\"] 注册，无需修改任何核心源码即可接入上下文编译、语用白名单与双轴评测。"
                : "Custom domains can ship a declarative pack.json (validated against pack.v1.schema.json) or an installable Python package exporting [project.entry-points.\"idiolect.packs\"], plugging directly into context compilation, pragmatics lexicons, and dual-axis scoring without touching core source."}
            </p>
            <pre className="id-code-well">{`[project.entry-points."idiolect.packs"]
my-domain = "my_domain_pack:PACK"

# Or mount a local pack directory directly at CLI invocation
python -m idiolect --pack-dir packs/mygo doctor --with-mygo --fast`}</pre>
          </section>
        </article>
      </main>
    </>
  );
}
