"use client";

import React from "react";
import type { Lang } from "@idiolect/workbench";

export function PipelineSchematic({ lang }: { lang: Lang }) {
  const isZh = lang === "zh";

  return (
    <div className="site-schematic-box">
      <svg
        viewBox="0 0 640 374"
        role="img"
        aria-label={
          isZh
            ? "idiolect 双端契约编译与 25 变异体自测架构图"
            : "idiolect dual-boundary compiler and 25-mutant self-test architecture schematic"
        }
        style={{ width: "100%", height: "auto", display: "block" }}
      >
        <defs>
          <marker
            id="id-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--ink-muted)" />
          </marker>
          <marker
            id="id-arrow-accent"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5.5"
            markerHeight="5.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)" />
          </marker>
        </defs>

        {/* Stage 01: Inbound Evidence Contract */}
        <rect
          x="16"
          y="16"
          width="282"
          height="112"
          rx="8"
          fill="var(--surface-2)"
          stroke="var(--border)"
          strokeWidth="1"
        />
        <line x1="16" y1="45" x2="298" y2="45" stroke="var(--border-subtle)" />
        <text
          x="30"
          y="34"
          fill="var(--accent)"
          fontSize="11"
          fontWeight="600"
          fontFamily="var(--font-mono)"
        >
          01 · evidence-context/v1
        </text>
        <text
          x="30"
          y="69"
          fill="var(--ink)"
          fontSize="13.5"
          fontWeight="600"
          fontFamily="var(--font-sans)"
        >
          {isZh ? "三态认识论投影" : "Tri-state epistemic contract"}
        </text>
        <text
          x="30"
          y="90"
          fill="var(--ink-muted)"
          fontSize="10.5"
          fontFamily="var(--font-mono)"
        >
          current | history | unknown
        </text>
        <text
          x="30"
          y="112"
          fill="var(--ink-2)"
          fontSize="11.5"
          fontFamily="var(--font-sans)"
        >
          {isZh ? "缺失 status 硬报错，隔离真值" : "Missing status fails closed"}
        </text>

        {/* Connector 01 -> 02 */}
        <line
          x1="298"
          y1="72"
          x2="337"
          y2="72"
          stroke="var(--ink-muted)"
          strokeWidth="1.25"
          markerEnd="url(#id-arrow)"
        />

        {/* Stage 02: 12-Layer ContextWorkspace Compiler */}
        <rect
          x="342"
          y="16"
          width="282"
          height="112"
          rx="8"
          fill="var(--surface-2)"
          stroke="var(--border)"
          strokeWidth="1"
        />
        <line x1="342" y1="45" x2="624" y2="45" stroke="var(--border-subtle)" />
        <text
          x="356"
          y="34"
          fill="var(--accent)"
          fontSize="11"
          fontWeight="600"
          fontFamily="var(--font-mono)"
        >
          02 · ContextWorkspace
        </text>
        <text
          x="356"
          y="69"
          fill="var(--ink)"
          fontSize="13.5"
          fontWeight="600"
          fontFamily="var(--font-sans)"
        >
          {isZh ? "12 层前缀稳定编译器" : "12-layer prefix-stable compiler"}
        </text>
        <text
          x="356"
          y="90"
          fill="var(--ink-muted)"
          fontSize="10.5"
          fontFamily="var(--font-mono)"
        >
          canonical_key + Injection Fatigue
        </text>
        <text
          x="356"
          y="112"
          fill="var(--ink-2)"
          fontSize="11.5"
          fontFamily="var(--font-sans)"
        >
          {isZh ? "整块预算尾裁 + 装配故障溯源" : "Whole-block tail trim + trace"}
        </text>

        {/* Orthogonal stepped bus: Stage 02 -> Stage 03 */}
        <path
          d="M 483 128 L 483 148 L 157 148 L 157 165"
          fill="none"
          stroke="var(--ink-muted)"
          strokeWidth="1.25"
          markerEnd="url(#id-arrow)"
        />

        {/* Stage 03: Outbound Boundary & Bilingual Pragmatics */}
        <rect
          x="16"
          y="170"
          width="282"
          height="112"
          rx="8"
          fill="var(--surface-2)"
          stroke="var(--border)"
          strokeWidth="1"
        />
        <line x1="16" y1="199" x2="298" y2="199" stroke="var(--border-subtle)" />
        <text
          x="30"
          y="188"
          fill="var(--accent)"
          fontSize="11"
          fontWeight="600"
          fontFamily="var(--font-mono)"
        >
          03 · response-boundary/v1
        </text>
        <text
          x="30"
          y="223"
          fill="var(--ink)"
          fontSize="13.5"
          fontWeight="600"
          fontFamily="var(--font-sans)"
        >
          {isZh ? "出站清洗与双语反谄媚" : "Sanitizer & anti-sycophancy"}
        </text>
        <text
          x="30"
          y="244"
          fill="var(--ink-muted)"
          fontSize="10.5"
          fontFamily="var(--font-mono)"
        >
          6 EN/ZH rules + SHA-256 audit
        </text>
        <text
          x="30"
          y="266"
          fill="var(--ink-2)"
          fontSize="11.5"
          fontFamily="var(--font-sans)"
        >
          {isZh ? "剥离思考标签与水印，无损切分" : "Strips leaks without raw logging"}
        </text>

        {/* Connector 03 -> 04 */}
        <line
          x1="298"
          y1="226"
          x2="337"
          y2="226"
          stroke="var(--ink-muted)"
          strokeWidth="1.25"
          markerEnd="url(#id-arrow)"
        />

        {/* Stage 04: Non-Compensatory Dual-Axis Gate & Voice */}
        <rect
          x="342"
          y="170"
          width="282"
          height="112"
          rx="8"
          fill="var(--surface-2)"
          stroke="var(--pass-border)"
          strokeWidth="1.25"
        />
        <line x1="342" y1="199" x2="624" y2="199" stroke="var(--border-subtle)" />
        <text
          x="356"
          y="188"
          fill="var(--pass)"
          fontSize="11"
          fontWeight="600"
          fontFamily="var(--font-mono)"
        >
          04 · Dual-Axis Gate &amp; Voice
        </text>
        <text
          x="356"
          y="223"
          fill="var(--ink)"
          fontSize="13.5"
          fontWeight="600"
          fontFamily="var(--font-sans)"
        >
          {isZh ? "双轴裁决、语型相似度与盲评" : "Dual-axis, voice fidelity & IRR"}
        </text>
        <text
          x="356"
          y="244"
          fill="var(--ink-muted)"
          fontSize="10.5"
          fontFamily="var(--font-mono)"
        >
          Style x Epistemic | Voice | SARIF
        </text>
        <text
          x="356"
          y="266"
          fill="var(--ink-2)"
          fontSize="11.5"
          fontFamily="var(--font-sans)"
        >
          {isZh ? "开放改写升级 needs_review 人工裁决" : "Escalates paraphrases to review"}
        </text>

        {/* Selftest verification probes feeding stages 03 & 04 (and wrapping to top) */}
        <line
          x1="157"
          y1="316"
          x2="157"
          y2="287"
          stroke="var(--accent)"
          strokeWidth="1.2"
          strokeDasharray="4 3"
          markerEnd="url(#id-arrow-accent)"
        />
        <line
          x1="483"
          y1="316"
          x2="483"
          y2="287"
          stroke="var(--accent)"
          strokeWidth="1.2"
          strokeDasharray="4 3"
          markerEnd="url(#id-arrow-accent)"
        />

        {/* Bottom 25-Mutant Verification Bus */}
        <rect
          x="16"
          y="316"
          width="608"
          height="42"
          rx="8"
          fill="var(--surface-2)"
          stroke="var(--accent-border)"
          strokeWidth="1.15"
        />
        <text
          x="320"
          y="341"
          textAnchor="middle"
          fill="var(--ink)"
          fontSize="11"
          fontWeight="600"
          fontFamily="var(--font-mono)"
        >
          {isZh
            ? "idiolect selftest · 25 同链变异体 (24/24 检出) · M19 等价体 · C01..C09 反控制"
            : "idiolect selftest · 25 in-chain mutants (24/24 killed) · M19 equiv · C01..C09"}
        </text>
      </svg>
    </div>
  );
}
