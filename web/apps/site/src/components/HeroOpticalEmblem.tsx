"use client";

import React from "react";

export function HeroOpticalEmblem() {
  return (
    <div className="hero-emblem-stage">
      <svg
        viewBox="0 0 380 340"
        role="img"
        aria-label="idiolect optical verification reticle and layered contract planes"
        className="hero-emblem-svg"
      >
        <defs>
          <linearGradient id="id-icon-wave" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="35%" stopColor="#2563EB" />
            <stop offset="68%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#22C3F1" />
          </linearGradient>

          <radialGradient id="id-lens-tint" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.09" />
            <stop offset="70%" stopColor="#2563EB" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Subtle outer floating optical calibration rings (no pedestal/box) */}
        <circle
          cx="235"
          cy="170"
          r="138"
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        <circle
          cx="235"
          cy="170"
          r="108"
          fill="none"
          stroke="var(--border)"
          strokeWidth="1"
        />

        {/* Minimal corner registration marks (+) */}
        <g stroke="var(--ink-muted)" strokeWidth="1.2" opacity="0.6">
          <path d="M 16 28 H 26 M 21 23 V 33" />
          <path d="M 354 28 H 364 M 359 23 V 33" />
          <path d="M 16 312 H 26 M 21 307 V 317" />
          <path d="M 354 312 H 364 M 359 307 V 317" />
        </g>

        {/* Exact assets/icon.png geometry floating freely (scaled to 0.375) */}
        <g transform="translate(4, -17.5) scale(0.375)">
          {/* Subtle inner lens fill */}
          <circle cx="618" cy="500" r="190" fill="url(#id-lens-tint)" />
          <line
            x1="436"
            y1="500"
            x2="800"
            y2="500"
            stroke="var(--border)"
            strokeWidth="2.5"
            strokeDasharray="6 8"
          />

          {/* Bold cobalt-to-cyan acoustic waveform (drawn beneath the white ring & lancet tip) */}
          <path
            d="M 426 500 L 478 500 C 494 500 502 444 520 444 C 538 444 548 576 566 576 C 584 576 598 384 616 384 C 634 384 648 584 666 584 C 684 584 696 446 714 446 C 730 446 738 500 756 500 L 814 500"
            fill="none"
            stroke="url(#id-icon-wave)"
            strokeWidth="32"
            strokeLinecap="butt"
            strokeLinejoin="round"
          />

          {/* Bold optical reticle ring */}
          <circle
            cx="618"
            cy="500"
            r="204"
            fill="none"
            stroke="var(--ink)"
            strokeWidth="34"
          />

          {/* Three thick flat-ended contract bands converging into concave inner lancet tip */}
          <path
            d="M 106 394 L 316 394 C 368 394 398 416 424 468 L 434 486 L 392 486 C 370 452 346 442 308 442 L 106 442 Z"
            fill="var(--ink)"
          />
          <path
            d="M 106 606 L 316 606 C 368 606 398 584 424 532 L 434 514 L 392 514 C 370 548 346 558 308 558 L 106 558 Z"
            fill="var(--ink)"
          />
          {/* Center band + sharp concave spear-tip piercing into the waveform inside the ring */}
          <path
            d="M 106 476 L 424 476 Q 444 494 478 500 Q 444 506 424 524 L 106 524 Z"
            fill="var(--ink)"
          />

          {/* Square flat-ended cardinal crosshairs (top, bottom, right) */}
          <rect x="601" y="220" width="34" height="126" fill="var(--ink)" />
          <rect x="601" y="654" width="34" height="126" fill="var(--ink)" />
          <rect x="806" y="483" width="90" height="34" fill="var(--ink)" />
        </g>
      </svg>
    </div>
  );
}
