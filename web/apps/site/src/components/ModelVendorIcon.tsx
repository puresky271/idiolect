"use client";

import React from "react";

export type VendorId = "openai" | "anthropic" | "qwen" | "deepseek";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

const VENDOR_META: Record<
  VendorId,
  { label: string; icon: string; monoInvert?: boolean }
> = {
  openai: {
    label: "OpenAI",
    icon: "/models/icons/openai.svg",
    monoInvert: true,
  },
  anthropic: {
    label: "Anthropic",
    icon: "/models/icons/anthropic.svg",
  },
  qwen: {
    label: "Qwen",
    icon: "/models/icons/qwen.svg",
  },
  deepseek: {
    label: "DeepSeek",
    icon: "/models/icons/deepseek.svg",
  },
};

export function ModelVendorIcon({
  vendor,
  size = 24,
}: {
  vendor: VendorId;
  size?: number;
}) {
  const meta = VENDOR_META[vendor];
  return (
    <span
      className="lb-vendor-icon"
      style={{ width: size, height: size }}
      title={meta.label}
      aria-hidden="true"
    >
      <img
        src={`${BASE_PATH}${meta.icon}`}
        alt=""
        width={size}
        height={size}
        decoding="async"
        className={meta.monoInvert ? "lb-icon-mono" : undefined}
      />
    </span>
  );
}
