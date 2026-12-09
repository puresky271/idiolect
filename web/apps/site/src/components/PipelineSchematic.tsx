"use client";

import React from "react";
import type { Lang } from "@idiolect/workbench";

export function PipelineSchematic({ lang }: { lang: Lang }) {
  const isZh = lang === "zh";

  return (
    <div className="site-schematic-box">
      <div className="site-container">
        <svg
          viewBox="0 0 1240 232"
          role="img"
          aria-label={
            isZh
              ? "idiolect 双端契约编译与 25 变异体自测架构图"
              : "idiolect dual-boundary compiler and 25-mutant self-test architecture schematic"
          }
          style={{ width: "100%", minWidth: 820, height: "auto", display: "block" }}
        >
          <defs>
            <marker
              id="id-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink-muted)" />
            </marker>
            <marker
              id="id-arrow-accent"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)" />
            </marker>
          </defs>

          {/* Box 1: Inbound Evidence Contract */}
          <rect x="8" y="18" width="256" height="120" rx="3" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />
          <line x1="8" y1="48" x2="264" y2="48" stroke="var(--border-subtle)" />
          <text x="22" y="37" fill="var(--accent)" fontSize="11.5" fontWeight="600" fontFamily="var(--font-mono)">
            evidence-context/v1
          </text>
          <text x="22" y="72" fill="var(--ink)" fontSize="13.5" fontWeight="600" fontFamily="var(--font-sans)">
            {isZh ? "三态认识论投影" : "Tri-state epistemic contract"}
          </text>
          <text x="22" y="94" fill="var(--ink-muted)" fontSize="11" fontFamily="var(--font-mono)">
            current | history | unknown
          </text>
          <text x="22" y="117" fill="var(--ink-2)" fontSize="12" fontFamily="var(--font-sans)">
            {isZh ? "缺失 status 硬报错，隔离真值" : "Missing status fails closed"}
          </text>

          {/* Arrow 1 -> 2 */}
          <line x1="264" y1="78" x2="310" y2="78" stroke="var(--ink-muted)" strokeWidth="1.4" markerEnd="url(#id-arrow)" />

          {/* Box 2: 12-Layer ContextWorkspace Compiler */}
          <rect x="314" y="18" width="280" height="120" rx="3" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />
          <line x1="314" y1="48" x2="594" y2="48" stroke="var(--border-subtle)" />
          <text x="328" y="37" fill="var(--accent)" fontSize="11.5" fontWeight="600" fontFamily="var(--font-mono)">
            ContextWorkspace
          </text>
          <text x="328" y="72" fill="var(--ink)" fontSize="13.5" fontWeight="600" fontFamily="var(--font-sans)">
            {isZh ? "12 层前缀稳定编译器" : "12-layer prefix-stable compiler"}
          </text>
          <text x="328" y="94" fill="var(--ink-muted)" fontSize="11" fontFamily="var(--font-mono)">
            canonical_key + Injection Fatigue
          </text>
          <text x="328" y="117" fill="var(--ink-2)" fontSize="12" fontFamily="var(--font-sans)">
            {isZh ? "整块预算尾裁 + 装配故障溯源" : "Whole-block tail trim + trace"}
          </text>

          {/* Arrow 2 -> 3 (Firewall) */}
          <line x1="594" y1="78" x2="640" y2="78" stroke="var(--ink-muted)" strokeWidth="1.4" markerEnd="url(#id-arrow)" />

          {/* Box 3: Outbound Boundary & Bilingual Pragmatics */}
          <rect x="644" y="18" width="268" height="120" rx="3" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.2" />
          <line x1="644" y1="48" x2="912" y2="48" stroke="var(--border-subtle)" />
          <text x="658" y="37" fill="var(--accent)" fontSize="11.5" fontWeight="600" fontFamily="var(--font-mono)">
            response-boundary/v1
          </text>
          <text x="658" y="72" fill="var(--ink)" fontSize="13.5" fontWeight="600" fontFamily="var(--font-sans)">
            {isZh ? "出站清洗与双语反谄媚" : "Sanitizer & anti-sycophancy"}
          </text>
          <text x="658" y="94" fill="var(--ink-muted)" fontSize="11" fontFamily="var(--font-mono)">
            6 EN/ZH rules + SHA-256 audit
          </text>
          <text x="658" y="117" fill="var(--ink-2)" fontSize="12" fontFamily="var(--font-sans)">
            {isZh ? "剥离思考标签与水印，无损切分" : "Strips leaks without raw logging"}
          </text>

          {/* Arrow 3 -> 4 */}
          <line x1="912" y1="78" x2="958" y2="78" stroke="var(--ink-muted)" strokeWidth="1.4" markerEnd="url(#id-arrow)" />

          {/* Box 4: Non-Compensatory Dual-Axis Gate */}
          <rect x="962" y="18" width="270" height="120" rx="3" fill="var(--surface)" stroke="var(--pass-border)" strokeWidth="1.4" />
          <line x1="962" y1="48" x2="1232" y2="48" stroke="var(--border-subtle)" />
          <text x="976" y="37" fill="var(--pass)" fontSize="11.5" fontWeight="600" fontFamily="var(--font-mono)">
            Dual-Axis Gate &amp; Voice
          </text>
          <text x="976" y="72" fill="var(--ink)" fontSize="13.5" fontWeight="600" fontFamily="var(--font-sans)">
            {isZh ? "双轴裁决、语型相似度与盲评" : "Dual-axis, voice fidelity & IRR"}
          </text>
          <text x="976" y="94" fill="var(--ink-muted)" fontSize="11" fontFamily="var(--font-mono)">
            Style x Epistemic | Voice | SARIF
          </text>
          <text x="976" y="117" fill="var(--ink-2)" fontSize="12" fontFamily="var(--font-sans)">
            {isZh ? "开放改写升级 needs_review 人工裁决" : "Escalates paraphrases to review"}
          </text>

          {/* Bottom Feedback Loop: 25-Mutant In-Chain Verification */}
          <path
            d="M 1097 138 L 1097 194 L 136 194 L 136 144"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.4"
            strokeDasharray="5 4"
            markerEnd="url(#id-arrow-accent)"
          />
          <line x1="454" y1="194" x2="454" y2="144" stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="4 4" markerEnd="url(#id-arrow-accent)" />
          <line x1="778" y1="194" x2="778" y2="144" stroke="var(--accent)" strokeWidth="1.2" strokeDasharray="4 4" markerEnd="url(#id-arrow-accent)" />

          <rect x="240" y="176" width="760" height="36" rx="3" fill="var(--surface)" stroke="var(--accent-border)" strokeWidth="1.2" />
          <text x="620" y="199" textAnchor="middle" fill="var(--ink)" fontSize="11.5" fontWeight="600" fontFamily="var(--font-mono)">
            {isZh
              ? "idiolect selftest: 25 同链单点变异体 (24/24 检出) + M19 等价体 + C01..C09 反控制"
              : "idiolect selftest: 25 in-chain mutants (24/24 killed) + M19 equivalent + C01..C09 controls"}
          </text>
        </svg>
      </div>
    </div>
  );
}
