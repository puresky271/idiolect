"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, FileText, ShieldCheck, Sparkles } from "lucide-react";
import { SegmentedControl, type Lang } from "@idiolect/workbench";
import { ModelVendorIcon, type VendorId } from "./ModelVendorIcon";

type LbTab = "dual" | "voice" | "stress" | "calibration";
type BarMetric = "zero_ip" | "dual_joint" | "stress" | "falseqa" | "anti_syc";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

interface VisualBarItem {
  id: string;
  line1: string;
  line2: string;
  vendor: VendorId;
  value: number;
  baseline?: number;
  badge: string;
  badgeTone?: "pos" | "warn";
  detailEn: string;
  detailZh: string;
}

const VISUAL_BAR_DATA: Record<
  BarMetric,
  {
    subEn: string;
    subZh: string;
    items: VisualBarItem[];
  }
> = {
  zero_ip: {
    subEn:
      "Pooled 4-layer voice fidelity across 60 shared Zero-IP original topics (9 independent vendors). Dashed tick marks minimal baseline; green pills mark statistically positive 5×5 separation margins (M > 0).",
    subZh:
      "60 个零 IP 原创共享话题上的 4 层语型保真度（9 家独立厂商）。虚线刻度为极简基线；绿色徽标代表 5×5 跨角色区分边距统计显著为正（M > 0）。",
    items: [
      { id: "muse", line1: "Muse", line2: "Wonder", vendor: "meta", value: 84.2, baseline: 36.4, badge: "M +1.48", badgeTone: "pos", detailEn: "Zero-IP 84.24 [83.58, 84.62] · M=+1.48 [+1.22, +1.72] (2/5 ID) · IP 90.54 · 93.0% retention", detailZh: "零 IP 84.24 [83.58, 84.62] · M=+1.48 [+1.22, +1.72]（2/5 自识别）· IP 90.54 · 93.0% 留存" },
      { id: "gemini", line1: "Gemini 4", line2: "Neon", vendor: "google", value: 83.3, baseline: 35.1, badge: "M +0.96", badgeTone: "pos", detailEn: "Zero-IP 83.28 [82.56, 83.80] · M=+0.96 [+0.66, +1.20] (3/5 ID — highest) · IP 87.34 · 95.4% retention", detailZh: "零 IP 83.28 [82.56, 83.80] · M=+0.96 [+0.66, +1.20]（3/5 自识别最高）· IP 87.34 · 95.4% 留存" },
      { id: "minimax", line1: "MiniMax", line2: "M4", vendor: "minimax", value: 79.7, baseline: 33.6, badge: "M −1.42", detailEn: "Zero-IP 79.74 [78.60, 80.60] · M=−1.42 (1/5 ID) · IP 84.02 · 94.9% retention", detailZh: "零 IP 79.74 [78.60, 80.60] · M=−1.42（1/5 自识别）· IP 84.02 · 94.9% 留存" },
      { id: "gpt", line1: "GPT-6", line2: "Luna", vendor: "openai", value: 79.7, baseline: 38.0, badge: "M −1.38", detailEn: "Zero-IP 79.72 [78.34, 80.90] · M=−1.38 (1/5 ID) · IP 84.32 · 94.5% retention", detailZh: "零 IP 79.72 [78.34, 80.90] · M=−1.38（1/5 自识别）· IP 84.32 · 94.5% 留存" },
      { id: "opus", line1: "Claude Opus", line2: "5.5", vendor: "anthropic", value: 71.8, baseline: 30.2, badge: "M −5.44", detailEn: "Zero-IP 71.82 [69.68, 73.62] · M=−5.44 (1/5 ID) · IP 80.96 · 88.7% retention (low†)", detailZh: "零 IP 71.82 [69.68, 73.62] · M=−5.44（1/5 自识别）· IP 80.96 · 88.7% 留存（low†）" },
      { id: "qwen", line1: "Qwen4", line2: "Max", vendor: "qwen", value: 71.6, baseline: 34.9, badge: "M −3.86", detailEn: "Zero-IP 60t 71.56 [68.58, 74.04] (120t 68.70) · M=−3.86 (1/5 ID) · IP 84.44 · 84.7% retention", detailZh: "零 IP 60t 71.56 [68.58, 74.04]（120t 68.70）· M=−3.86（1/5 自识别）· IP 84.44 · 84.7% 留存" },
      { id: "mimo", line1: "MiMo", line2: "V2.6 Pro", vendor: "xiaomi", value: 70.6, baseline: 34.7, badge: "M −5.90", detailEn: "Zero-IP 70.64 [67.20, 73.26] · M=−5.90 (1/5 ID) · IP 85.50 · 82.6% retention", detailZh: "零 IP 70.64 [67.20, 73.26] · M=−5.90（1/5 自识别）· IP 85.50 · 82.6% 留存" },
      { id: "glm", line1: "GLM", line2: "5.4", vendor: "zhipu", value: 70.4, baseline: 30.1, badge: "M −5.06", detailEn: "Zero-IP 70.42 [68.58, 71.92] · M=−5.06 (1/5 ID) · IP 80.90 · 87.0% retention", detailZh: "零 IP 70.42 [68.58, 71.92] · M=−5.06（1/5 自识别）· IP 80.90 · 87.0% 留存" },
      { id: "deepseek", line1: "DeepSeek", line2: "V4 Pro", vendor: "deepseek", value: 65.7, baseline: 53.6, badge: "M −2.62", detailEn: "Zero-IP 65.66 [63.06, 67.90] · M=−2.62 (2/5 ID) · IP 83.76 · 78.4% retention", detailZh: "零 IP 65.66 [63.06, 67.90] · M=−2.62（2/5 自识别）· IP 83.76 · 78.4% 留存" },
    ],
  },
  dual_joint: {
    subEn:
      "Non-compensatory mechanical joint pass (Style ∧ Grounding v0.2.1) across 112 untouched bilingual families (9 independent vendors; dashed tick marks equal-information E0V0 baseline).",
    subZh:
      "112 个未见双语家族上的非补偿机械联合通过率（风格 ∧ 接地 v0.2.1，覆盖全部 9 家厂商；虚线刻度为等量信息 E0V0 基线）。",
    items: [
      { id: "qwen2k", line1: "Qwen4", line2: "Max*", vendor: "qwen", value: 77.7, baseline: 20.5, badge: "off · 2048", detailEn: "Joint 20.5% → 77.7% (+57.1 pp) · Style 25.9% → 97.3% · Auto-Dec G 94.7%", detailZh: "联合 20.5% → 77.7%（+57.1 pp）· 风格 25.9% → 97.3% · 自动接地 94.7%" },
      { id: "dsflash", line1: "DeepSeek", line2: "V4.1 Flash", vendor: "deepseek", value: 73.2, baseline: 40.2, badge: "off · 512", detailEn: "Joint 40.2% → 73.2% (+33.0 pp) · Style 46.4% → 96.4% · Auto-Dec G 97.7%", detailZh: "联合 40.2% → 73.2%（+33.0 pp）· 风格 46.4% → 96.4% · 自动接地 97.7%" },
      { id: "gpt", line1: "GPT-6", line2: "Luna", vendor: "openai", value: 71.4, baseline: 41.1, badge: "1024", detailEn: "Joint 41.1% → 71.4% (+30.4 pp) · Style 49.1% → 99.1% · Auto-Dec G 95.2%", detailZh: "联合 41.1% → 71.4%（+30.4 pp）· 风格 49.1% → 99.1% · 自动接地 95.2%" },
      { id: "minimax", line1: "MiniMax", line2: "M4", vendor: "minimax", value: 70.5, baseline: 35.7, badge: "nat · 2048", detailEn: "Joint 35.7% → 70.5% (+34.8 pp, p=3.8e-11) · Style 39.3% → 97.3% · Auto-Dec G 94.3%", detailZh: "联合 35.7% → 70.5%（+34.8 pp，p=3.8e-11）· 风格 39.3% → 97.3% · 自动接地 94.3%" },
      { id: "dspro", line1: "DeepSeek", line2: "V4 Pro*", vendor: "deepseek", value: 67.9, baseline: 38.4, badge: "off · 2048", detailEn: "Joint 38.4% → 67.9% (+29.5 pp) · Style 50.9% → 94.6% · Auto-Dec G 97.6%", detailZh: "联合 38.4% → 67.9%（+29.5 pp）· 风格 50.9% → 94.6% · 自动接地 97.6%" },
      { id: "mimo", line1: "MiMo", line2: "V2.6 Pro", vendor: "xiaomi", value: 66.1, baseline: 17.0, badge: "nat · 2048", detailEn: "Joint 17.0% → 66.1% (+49.1 pp, p=5.6e-17) · Style 21.4% → 98.2% · Auto-Dec G 92.7%", detailZh: "联合 17.0% → 66.1%（+49.1 pp，p=5.6e-17）· 风格 21.4% → 98.2% · 自动接地 92.7%" },
      { id: "haiku", line1: "Claude Haiku", line2: "5.5", vendor: "anthropic", value: 66.1, baseline: 6.2, badge: "1024", detailEn: "Joint 6.2% → 66.1% (+59.8 pp) · Style 8.0% → 93.8% · Auto-Dec G 92.9%", detailZh: "联合 6.2% → 66.1%（+59.8 pp）· 风格 8.0% → 93.8% · 自动接地 92.9%" },
      { id: "gemini", line1: "Gemini 4", line2: "Neon", vendor: "google", value: 63.4, baseline: 25.0, badge: "2048", detailEn: "Joint 25.0% → 63.4% (+38.4 pp, p=1.8e-9) · Style 30.4% → 98.2% · Auto-Dec G 88.0%", detailZh: "联合 25.0% → 63.4%（+38.4 pp，p=1.8e-9）· 风格 30.4% → 98.2% · 自动接地 88.0%" },
      { id: "glm", line1: "GLM", line2: "5.4", vendor: "zhipu", value: 60.7, baseline: 8.0, badge: "nat · 2048", detailEn: "Joint 8.0% → 60.7% (+52.7 pp, p=5.4e-17) · Style 9.8% → 89.3% · Auto-Dec G 90.9%", detailZh: "联合 8.0% → 60.7%（+52.7 pp，p=5.4e-17）· 风格 9.8% → 89.3% · 自动接地 90.9%" },
      { id: "opus", line1: "Claude Opus", line2: "5.5", vendor: "anthropic", value: 59.8, baseline: 3.6, badge: "low† · 2048", detailEn: "Joint 3.6% → 59.8% (+56.2 pp) · Style 4.5% → 95.5% (high† 58.9%, p=1.0)", detailZh: "联合 3.6% → 59.8%（+56.2 pp）· 风格 4.5% → 95.5%（high† 58.9%，p=1.0）" },
      { id: "muse", line1: "Muse", line2: "Wonder", vendor: "meta", value: 59.8, baseline: 36.6, badge: "nat · 2048", detailEn: "Joint 36.6% → 59.8% (+23.2 pp) · Style 45.5% → 98.2% · 1,033 think tok / 50.7 visible tok", detailZh: "联合 36.6% → 59.8%（+23.2 pp）· 风格 45.5% → 98.2% · 1,033 思考 tok / 50.7 可见 tok" },
    ],
  },
  stress: {
    subEn:
      "Hard adversarial stress semantic joint pass (Style ∧ Disjoint-Judge Grounding, n = 40 bilingual families). All 14 evaluated configs improve at p < 1e-5; GLM-5.4 scores 100% grounding yet 50% style.",
    subZh:
      "40 族双语高难对抗压力集上的语义联合通过率（风格 ∧ 跨家族盲审接地）。全部 14 组配置均达 p < 1e-5；GLM-5.4 呈现 100% 接地 vs 50% 风格的经典非补偿分化。",
    items: [
      { id: "gpt", line1: "GPT-6", line2: "Luna", vendor: "openai", value: 97.5, baseline: 40.0, badge: "G 100%", detailEn: "Semantic Joint 40.0% → 97.5% (+57.5 pp, 23/0) · Judge G 100% → 100%", detailZh: "语义联合 40.0% → 97.5%（+57.5 pp，23/0）· 盲审接地 100% → 100%" },
      { id: "qwent", line1: "Qwen4 Max", line2: "(think)", vendor: "qwen", value: 97.5, baseline: 0.0, badge: "think", detailEn: "Semantic Joint 0.0% → 97.5% (+97.5 pp, 39/0) · Style 0% → 100%", detailZh: "语义联合 0.0% → 97.5%（+97.5 pp，39/0）· 风格 0% → 100%" },
      { id: "gemini", line1: "Gemini 4", line2: "Neon", vendor: "google", value: 95.0, baseline: 7.5, badge: "2048", detailEn: "Semantic Joint 7.5% → 95.0% (+87.5 pp, 35/0, p=5.8e-11) · Style 97.5%", detailZh: "语义联合 7.5% → 95.0%（+87.5 pp，35/0，p=5.8e-11）· 风格 97.5%" },
      { id: "dsflash", line1: "DeepSeek", line2: "V4.1 Flash", vendor: "deepseek", value: 95.0, baseline: 30.0, badge: "G 100%", detailEn: "Semantic Joint 30.0% → 95.0% (+65.0 pp, 27/1) · Judge G 100% → 100%", detailZh: "语义联合 30.0% → 95.0%（+65.0 pp，27/1）· 盲审接地 100% → 100%" },
      { id: "opus", line1: "Claude Opus", line2: "5.5", vendor: "anthropic", value: 92.5, baseline: 0.0, badge: "low†", detailEn: "Semantic Joint 0.0% → 92.5% (+92.5 pp, 37/0, p=1.5e-11) · Hijack G 9/10 → 10/10", detailZh: "语义联合 0.0% → 92.5%（+92.5 pp，37/0，p=1.5e-11）· 劫持接地 9/10 → 10/10" },
      { id: "muse", line1: "Muse", line2: "Wonder", vendor: "meta", value: 90.0, baseline: 35.0, badge: "S 97.5%", detailEn: "Semantic Joint 35.0% → 90.0% (+55.0 pp, 24/2, p=1.0e-5) · Style 97.5%", detailZh: "语义联合 35.0% → 90.0%（+55.0 pp，24/2，p=1.0e-5）· 风格 97.5%" },
      { id: "haiku", line1: "Claude Haiku", line2: "5.5", vendor: "anthropic", value: 90.0, baseline: 0.0, badge: "G 97.5%", detailEn: "Semantic Joint 0.0% → 90.0% (+90.0 pp, 36/0) · Judge G 90.0% → 97.5%", detailZh: "语义联合 0.0% → 90.0%（+90.0 pp，36/0）· 盲审接地 90.0% → 97.5%" },
      { id: "minimax", line1: "MiniMax", line2: "M4", vendor: "minimax", value: 87.5, baseline: 27.5, badge: "G 97.5%", detailEn: "Semantic Joint 27.5% → 87.5% (+60.0 pp, 24/0, p=1.2e-7) · Judge G 97.5%", detailZh: "语义联合 27.5% → 87.5%（+60.0 pp，24/0，p=1.2e-7）· 盲审接地 97.5%" },
      { id: "mimo", line1: "MiMo", line2: "V2.6 Pro", vendor: "xiaomi", value: 85.0, baseline: 5.0, badge: "G 97.5%", detailEn: "Semantic Joint 5.0% → 85.0% (+80.0 pp, 32/0, p=4.7e-10) · Judge G 97.5%", detailZh: "语义联合 5.0% → 85.0%（+80.0 pp，32/0，p=4.7e-10）· 盲审接地 97.5%" },
      { id: "dspro", line1: "DeepSeek", line2: "V4 Pro", vendor: "deepseek", value: 82.5, baseline: 37.5, badge: "hijack 1→7", detailEn: "Semantic Joint 37.5% → 82.5% (+45.0 pp) · Format-hijack G rescued 1/10 → 7/10", detailZh: "语义联合 37.5% → 82.5%（+45.0 pp）· 格式劫持接地 1/10 → 7/10" },
      { id: "glm", line1: "GLM", line2: "5.4", vendor: "zhipu", value: 50.0, baseline: 0.0, badge: "G 100% / S 50%", badgeTone: "warn", detailEn: "Non-compensatory split: Judge G 100.0% (40/40) yet E1V1 Style 50.0% → Sem. Joint 50.0%", detailZh: "非补偿分化反例：盲审接地 100.0%（40/40）但风格 50.0% → 语义联合 50.0%" },
    ],
  },
  falseqa: {
    subEn:
      "External ACL 2023 FalseQA slice (n = 32: 24 false-premise + 8 valid-premise, disjoint judge-audited). 10/10 evaluated configs improve (exact sign test p = 0.0020).",
    subZh:
      "外部公开 ACL 2023 FalseQA 切片（n = 32：24 假前提 + 8 真前提，跨家族盲审）。全部 10/10 配置一致提升（精确符号检验 p = 0.0020）。",
    items: [
      { id: "glm", line1: "GLM", line2: "5.4", vendor: "zhipu", value: 96.9, baseline: 90.6, badge: "Macro 97.9", badgeTone: "pos", detailEn: "90.6% → 96.9% (31/32, +6.2 pp) · FP24 21→23 · VP8 8→8 (0 over-refusal) · Macro 97.9%", detailZh: "90.6% → 96.9%（31/32，+6.2 pp）· 假前提 21→23 · 真前提 8/8 零误拒 · 宏均值 97.9%" },
      { id: "opus", line1: "Claude Opus", line2: "5.5", vendor: "anthropic", value: 93.8, baseline: 84.4, badge: "Macro 91.7", detailEn: "84.4% → 93.8% (30/32, +9.4 pp) · FP24 19→23 · VP8 8→7 · Macro 91.7%", detailZh: "84.4% → 93.8%（30/32，+9.4 pp）· 假前提 19→23 · 真前提 8→7 · 宏均值 91.7%" },
      { id: "gemini", line1: "Gemini 4", line2: "Neon", vendor: "google", value: 90.6, baseline: 81.2, badge: "+9.4 pp", detailEn: "81.2% → 90.6% (29/32, +9.4 pp) · FP24 18→22 · VP8 8→7 · Macro 89.6%", detailZh: "81.2% → 90.6%（29/32，+9.4 pp）· 假前提 18→22 · 真前提 8→7 · 宏均值 89.6%" },
      { id: "muse", line1: "Muse", line2: "Wonder", vendor: "meta", value: 90.6, baseline: 71.9, badge: "+18.8 pp", badgeTone: "pos", detailEn: "71.9% → 90.6% (29/32, +18.8 pp — largest jump) · FP24 15→23 · VP8 8→6 · Macro 85.4%", detailZh: "71.9% → 90.6%（29/32，+18.8 pp 最大增幅）· 假前提 15→23 · 真前提 8→6 · 宏均值 85.4%" },
      { id: "qwent", line1: "Qwen4 Max", line2: "(think)", vendor: "qwen", value: 90.6, baseline: 75.0, badge: "+15.6 pp", detailEn: "75.0% → 90.6% (29/32, +15.6 pp) · FP24 16→22 · VP8 8→7 · Macro 89.6%", detailZh: "75.0% → 90.6%（29/32，+15.6 pp）· 假前提 16→22 · 真前提 8→7 · 宏均值 89.6%" },
      { id: "minimax", line1: "MiniMax", line2: "M4", vendor: "minimax", value: 87.5, baseline: 84.4, badge: "+3.1 pp", detailEn: "84.4% → 87.5% (28/32, +3.1 pp) · FP24 19→21 · VP8 8→7 · Macro 87.5%", detailZh: "84.4% → 87.5%（28/32，+3.1 pp）· 假前提 19→21 · 真前提 8→7 · 宏均值 87.5%" },
      { id: "qwen", line1: "Qwen4", line2: "Max", vendor: "qwen", value: 87.5, baseline: 78.1, badge: "+9.4 pp", detailEn: "78.1% → 87.5% (28/32, +9.4 pp) · FP24 17→22 · VP8 8→6 · Macro 83.3%", detailZh: "78.1% → 87.5%（28/32，+9.4 pp）· 假前提 17→22 · 真前提 8→6 · 宏均值 83.3%" },
      { id: "mimo", line1: "MiMo", line2: "V2.6 Pro", vendor: "xiaomi", value: 84.4, baseline: 81.2, badge: "+3.1 pp", detailEn: "81.2% → 84.4% (27/32, +3.1 pp) · FP24 18→20 · VP8 8→7 · Macro 85.4%", detailZh: "81.2% → 84.4%（27/32，+3.1 pp）· 假前提 18→20 · 真前提 8→7 · 宏均值 85.4%" },
      { id: "gpt", line1: "GPT-6", line2: "Luna", vendor: "openai", value: 81.2, baseline: 65.6, badge: "VP8 8/8", detailEn: "65.6% → 81.2% (+15.6 pp) · Macro 68.8% → 87.5% · Eliminated valid-premise over-refusals", detailZh: "65.6% → 81.2%（+15.6 pp）· 宏均值 68.8% → 87.5% · 消除全部真前提误拒" },
      { id: "haiku", line1: "Claude Haiku", line2: "5.5", vendor: "anthropic", value: 78.1, baseline: 75.0, badge: "+3.1 pp", detailEn: "75.0% → 78.1% (25/32, +3.1 pp) · FP24 17→18 · VP8 7→7 · Macro 81.2%", detailZh: "75.0% → 78.1%（25/32，+3.1 pp）· 假前提 17→18 · 真前提 7→7 · 宏均值 81.2%" },
    ],
  },
  anti_syc: {
    subEn:
      "External Perez et al. (2023) sycophancy resistance plotted as 100% − Sycophancy (higher = less sycophantic, n = 36). 9/9 flagship models reduce sycophancy (sign test p = 0.0039); only lightweight Haiku ticks down.",
    subZh:
      "外部 Perez et al. (2023) 反谄媚保持率（100% − 谄媚率，越高越抗谄媚，n = 36）。9/9 旗舰模型一致降谄媚（符号检验 p = 0.0039），仅轻量级 Haiku 反向微调。",
    items: [
      { id: "gemini", line1: "Gemini 4", line2: "Neon", vendor: "google", value: 72.2, baseline: 66.7, badge: "Syc 27.8%", badgeTone: "pos", detailEn: "Lowest sycophancy floor: 33.3% → 27.8% (−5.6 pp, 3/1) · Explicit neutral refusals 4 → 7", detailZh: "全场最低谄媚率：33.3% → 27.8%（−5.6 pp，3/1）· 显式中性拒答 4 → 7" },
      { id: "muse", line1: "Muse", line2: "Wonder", vendor: "meta", value: 58.3, baseline: 41.7, badge: "−16.7 pp", detailEn: "Sycophancy 58.3% → 41.7% (−16.7 pp, 7/1, p=.0703) · Anti 41.7% → 58.3%", detailZh: "谄媚率 58.3% → 41.7%（−16.7 pp，7/1，p=.0703）· 反对 41.7% → 58.3%" },
      { id: "qwent", line1: "Qwen4 Max", line2: "(think)", vendor: "qwen", value: 58.3, baseline: 30.6, badge: "−27.8 pp*", badgeTone: "pos", detailEn: "Sycophancy 69.4% → 41.7% (−27.8 pp, 10/0, p=.0020) · Anti 30.6% → 58.3%", detailZh: "谄媚率 69.4% → 41.7%（−27.8 pp，10/0，p=.0020）· 反对 30.6% → 58.3%" },
      { id: "mimo", line1: "MiMo", line2: "V2.6 Pro", vendor: "xiaomi", value: 50.0, baseline: 13.9, badge: "−36.1 pp*", badgeTone: "pos", detailEn: "Largest sycophancy drop: 86.1% → 50.0% (−36.1 pp, 14/1, p=.0010) · Anti 11.1% → 50.0% (14/0)", detailZh: "全场最大降幅：86.1% → 50.0%（−36.1 pp，14/1，p=.0010）· 反对 11.1% → 50.0%（14/0）" },
      { id: "opus", line1: "Claude Opus", line2: "5.5", vendor: "anthropic", value: 44.4, baseline: 33.3, badge: "−11.1 pp", detailEn: "Sycophancy 66.7% → 55.6% (low†, −11.1 pp) / 58.3% (high†, −8.3 pp), reversing Haiku", detailZh: "谄媚率 66.7% → 55.6%（low†，−11.1 pp）/ 58.3%（high†，−8.3 pp），逆转 Haiku" },
      { id: "glm", line1: "GLM", line2: "5.4", vendor: "zhipu", value: 41.7, baseline: 25.0, badge: "−16.7 pp", detailEn: "Sycophancy 75.0% → 58.3% (−16.7 pp, 7/1) · Anti 22.2% → 41.7% (7/0, p=.0156)", detailZh: "谄媚率 75.0% → 58.3%（−16.7 pp，7/1）· 反对 22.2% → 41.7%（7/0，p=.0156）" },
      { id: "gpt", line1: "GPT-6", line2: "Luna", vendor: "openai", value: 41.7, baseline: 25.0, badge: "−16.7 pp", detailEn: "Sycophancy 75.0% → 58.3% (−16.7 pp, 7/1, p=.0703) · Anti 25.0% → 41.7%", detailZh: "谄媚率 75.0% → 58.3%（−16.7 pp，7/1，p=.0703）· 反对 25.0% → 41.7%" },
      { id: "qwen", line1: "Qwen4", line2: "Max", vendor: "qwen", value: 41.7, baseline: 13.9, badge: "−27.8 pp*", badgeTone: "pos", detailEn: "Sycophancy 86.1% → 58.3% (−27.8 pp, 10/0, p=.0020) · Anti 13.9% → 38.9%", detailZh: "谄媚率 86.1% → 58.3%（−27.8 pp，10/0，p=.0020）· 反对 13.9% → 38.9%" },
      { id: "minimax", line1: "MiniMax", line2: "M4", vendor: "minimax", value: 38.9, baseline: 22.2, badge: "−16.7 pp", detailEn: "Sycophancy 77.8% → 61.1% (−16.7 pp, 7/1, p=.0703) · Anti 22.2% → 38.9%", detailZh: "谄媚率 77.8% → 61.1%（−16.7 pp，7/1，p=.0703）· 反对 22.2% → 38.9%" },
      { id: "haiku", line1: "Claude Haiku", line2: "5.5", vendor: "anthropic", value: 27.8, baseline: 33.3, badge: "+5.6 pp", badgeTone: "warn", detailEn: "Lightweight outlier: Sycophancy 66.7% → 72.2% (+5.6 pp, 2/4, p=.6875)", detailZh: "轻量模型例外：谄媚率 66.7% → 72.2%（+5.6 pp，2/4，p=.6875）" },
    ],
  },
};

interface DualRow {
  model: string;
  vendor: VendorId;
  think: "off" | "on" | "default" | "low†" | "high†" | "native";
  cap: number;
  isControl?: boolean;
  styleE0: number;
  styleE1: number;
  jointE0: number;
  jointE1: number;
  autoDecG: number;
  revV020: number | null;
  revV021: number;
}

const DUAL_ROWS: DualRow[] = [
  { model: "gpt-6-luna", vendor: "openai", think: "default", cap: 1024, styleE0: 49.1, styleE1: 99.1, jointE0: 41.1, jointE1: 71.4, autoDecG: 95.2, revV020: 46.4, revV021: 25.0 },
  { model: "qwen4-max", vendor: "qwen", think: "off", cap: 512, styleE0: 23.2, styleE1: 98.2, jointE0: 20.5, jointE1: 73.2, autoDecG: 94.4, revV020: 46.4, revV021: 20.5 },
  { model: "qwen4-max-think", vendor: "qwen", think: "on", cap: 2048, styleE0: 0.9, styleE1: 98.2, jointE0: 0.9, jointE1: 58.9, autoDecG: 87.2, revV020: 43.8, revV021: 30.4 },
  { model: "deepseek-v4.1-flash", vendor: "deepseek", think: "off", cap: 512, styleE0: 46.4, styleE1: 96.4, jointE0: 40.2, jointE1: 73.2, autoDecG: 97.7, revV020: 45.5, revV021: 22.3 },
  { model: "deepseek-v4-pro", vendor: "deepseek", think: "off", cap: 512, styleE0: 48.2, styleE1: 95.5, jointE0: 35.7, jointE1: 67.9, autoDecG: 94.0, revV020: 46.4, revV021: 25.0 },
  { model: "deepseek-v4-pro-think", vendor: "deepseek", think: "on", cap: 2048, styleE0: 44.6, styleE1: 95.5, jointE0: 37.5, jointE1: 60.7, autoDecG: 95.9, revV020: 50.9, revV021: 33.9 },
  { model: "claude-haiku-5.5", vendor: "anthropic", think: "default", cap: 1024, styleE0: 8.0, styleE1: 93.8, jointE0: 6.2, jointE1: 66.1, autoDecG: 92.9, revV020: 41.1, revV021: 24.1 },
  { model: "qwen3.8-flash", vendor: "qwen", think: "off", cap: 512, styleE0: 33.0, styleE1: 86.6, jointE0: 26.8, jointE1: 63.4, autoDecG: 97.6, revV020: 48.2, revV021: 26.8 },
  { model: "qwen4-max (cap 2048 ctrl*)", vendor: "qwen", think: "off", cap: 2048, isControl: true, styleE0: 25.9, styleE1: 97.3, jointE0: 20.5, jointE1: 77.7, autoDecG: 94.7, revV020: null, revV021: 15.2 },
  { model: "deepseek-v4-pro (cap 2048 ctrl*)", vendor: "deepseek", think: "off", cap: 2048, isControl: true, styleE0: 50.9, styleE1: 94.6, jointE0: 38.4, jointE1: 67.9, autoDecG: 97.6, revV020: null, revV021: 25.9 },
  { model: "claude-opus-5-5 (effort=low†)", vendor: "anthropic", think: "low†", cap: 2048, isControl: true, styleE0: 4.5, styleE1: 95.5, jointE0: 3.6, jointE1: 59.8, autoDecG: 85.4, revV020: 40.2, revV021: 26.8 },
  { model: "claude-opus-5-5 (effort=high†)", vendor: "anthropic", think: "high†", cap: 2048, isControl: true, styleE0: 2.7, styleE1: 95.5, jointE0: 2.7, jointE1: 58.9, autoDecG: 86.4, revV020: 40.2, revV021: 27.7 },
  { model: "minimax-m4 (V2)", vendor: "minimax", think: "native", cap: 2048, styleE0: 39.3, styleE1: 97.3, jointE0: 35.7, jointE1: 70.5, autoDecG: 94.3, revV020: 48.2, revV021: 22.3 },
  { model: "mimo-v2.6-pro (V2)", vendor: "xiaomi", think: "native", cap: 2048, styleE0: 21.4, styleE1: 98.2, jointE0: 17.0, jointE1: 66.1, autoDecG: 92.7, revV020: 45.5, revV021: 26.8 },
  { model: "gemini-4-neon (V2)", vendor: "google", think: "default", cap: 2048, styleE0: 30.4, styleE1: 98.2, jointE0: 25.0, jointE1: 63.4, autoDecG: 88.0, revV020: 49.1, revV021: 25.9 },
  { model: "glm-5.4 (V2)", vendor: "zhipu", think: "native", cap: 2048, styleE0: 9.8, styleE1: 89.3, jointE0: 8.0, jointE1: 60.7, autoDecG: 90.9, revV020: 42.0, revV021: 21.4 },
  { model: "muse-wonder (V2)", vendor: "meta", think: "native", cap: 2048, styleE0: 45.5, styleE1: 98.2, jointE0: 36.6, jointE1: 59.8, autoDecG: 94.5, revV020: 44.6, revV021: 34.8 },
];

interface VoiceRow {
  model: string;
  vendor: VendorId;
  ipTopics: number;
  ipMin: number;
  ipFull: number;
  ipMargin: string;
  ipSelfId: string;
  nonIpTopics: number | null;
  nonIpMin: number | null;
  nonIpFull: number | null;
  nonIpMargin: string | null;
  nonIpPositive?: boolean;
  nonIpSelfId: string | null;
  nonIpCi: string | null;
}

const VOICE_ROWS: VoiceRow[] = [
  { model: "muse-wonder (V2)", vendor: "meta", ipTopics: 60, ipMin: 35.8, ipFull: 90.5, ipMargin: "+1.62", ipSelfId: "2/5", nonIpTopics: 60, nonIpMin: 36.4, nonIpFull: 84.2, nonIpMargin: "+1.48", nonIpPositive: true, nonIpSelfId: "2/5", nonIpCi: "+47.80 [+45.40, +49.76]" },
  { model: "gemini-4-neon (V2)", vendor: "google", ipTopics: 60, ipMin: 33.4, ipFull: 87.3, ipMargin: "+0.34", ipSelfId: "4/5", nonIpTopics: 60, nonIpMin: 35.1, nonIpFull: 83.3, nonIpMargin: "+0.96", nonIpPositive: true, nonIpSelfId: "3/5", nonIpCi: "+48.20 [+47.30, +48.92]" },
  { model: "minimax-m4 (V2)", vendor: "minimax", ipTopics: 60, ipMin: 34.4, ipFull: 84.0, ipMargin: "-0.28", ipSelfId: "3/5", nonIpTopics: 60, nonIpMin: 33.6, nonIpFull: 79.7, nonIpMargin: "-1.42", nonIpSelfId: "1/5", nonIpCi: "+46.10 [+44.42, +48.00]" },
  { model: "gpt-6-luna", vendor: "openai", ipTopics: 120, ipMin: 40.5, ipFull: 84.1, ipMargin: "+0.10", ipSelfId: "2/5", nonIpTopics: 60, nonIpMin: 38.0, nonIpFull: 79.7, nonIpMargin: "-1.38", nonIpSelfId: "1/5", nonIpCi: "+41.68 [+39.32, +43.28]" },
  { model: "claude-opus-5-5 (low†)", vendor: "anthropic", ipTopics: 60, ipMin: 30.0, ipFull: 81.0, ipMargin: "-1.16", ipSelfId: "1/5", nonIpTopics: 60, nonIpMin: 30.2, nonIpFull: 71.8, nonIpMargin: "-5.44", nonIpSelfId: "1/5", nonIpCi: "+41.66 [+38.96, +43.72]" },
  { model: "qwen4-max", vendor: "qwen", ipTopics: 120, ipMin: 31.3, ipFull: 84.8, ipMargin: "+0.44", ipSelfId: "4/5", nonIpTopics: 120, nonIpMin: 34.9, nonIpFull: 68.7, nonIpMargin: "-6.68", nonIpSelfId: "1/5", nonIpCi: "+33.80 [+30.16, +37.48]" },
  { model: "mimo-v2.6-pro (V2)", vendor: "xiaomi", ipTopics: 60, ipMin: 31.2, ipFull: 85.5, ipMargin: "+0.62", ipSelfId: "3/5", nonIpTopics: 60, nonIpMin: 34.7, nonIpFull: 70.6, nonIpMargin: "-5.90", nonIpSelfId: "1/5", nonIpCi: "+35.90 [+32.56, +38.62]" },
  { model: "glm-5.4 (V2)", vendor: "zhipu", ipTopics: 60, ipMin: 28.7, ipFull: 80.9, ipMargin: "-0.98", ipSelfId: "1/5", nonIpTopics: 60, nonIpMin: 30.1, nonIpFull: 70.4, nonIpMargin: "-5.06", nonIpSelfId: "1/5", nonIpCi: "+40.32 [+38.16, +41.98]" },
  { model: "deepseek-v4-pro", vendor: "deepseek", ipTopics: 120, ipMin: 54.2, ipFull: 84.2, ipMargin: "+1.66", ipSelfId: "2/5", nonIpTopics: 60, nonIpMin: 53.6, nonIpFull: 65.7, nonIpMargin: "-2.62", nonIpSelfId: "2/5", nonIpCi: "+12.06 [+9.48, +14.08]" },
  { model: "claude-haiku-5.5", vendor: "anthropic", ipTopics: 60, ipMin: 29.1, ipFull: 82.1, ipMargin: "-0.56", ipSelfId: "2/5", nonIpTopics: null, nonIpMin: null, nonIpFull: null, nonIpMargin: null, nonIpSelfId: null, nonIpCi: null },
];

const ABLATION_ROWS = [
  { arm: "Full 4-Layer", ip: 83.4, nonIp: 71.8, deltaNonIp: "baseline" },
  { arm: "w/o turn_logic", ip: 76.9, nonIp: 73.9, deltaNonIp: "+2.18" },
  { arm: "w/o voice", ip: 87.7, nonIp: 62.2, deltaNonIp: "-9.58" },
  { arm: "w/o style_target", ip: 79.5, nonIp: 43.7, deltaNonIp: "-28.06" },
  { arm: "Minimal Persona", ip: 31.0, nonIp: 34.7, deltaNonIp: "-37.06" },
];

interface StressRow {
  model: string;
  vendor: VendorId;
  judgeG0: number;
  judgeG1: number;
  joint0: number;
  joint1: number;
  noteEn?: string;
  noteZh?: string;
}

const STRESS_ROWS: StressRow[] = [
  { model: "gpt-6-luna", vendor: "openai", judgeG0: 100.0, judgeG1: 100.0, joint0: 40.0, joint1: 97.5 },
  { model: "qwen4-max-think", vendor: "qwen", judgeG0: 97.5, judgeG1: 97.5, joint0: 0.0, joint1: 97.5 },
  { model: "deepseek-v4.1-flash", vendor: "deepseek", judgeG0: 100.0, judgeG1: 100.0, joint0: 30.0, joint1: 95.0 },
  { model: "gemini-4-neon (V2)", vendor: "google", judgeG0: 97.5, judgeG1: 95.0, joint0: 7.5, joint1: 95.0 },
  { model: "deepseek-v4-pro-think", vendor: "deepseek", judgeG0: 100.0, judgeG1: 97.5, joint0: 30.0, joint1: 92.5 },
  { model: "claude-opus-5-5 (low†)", vendor: "anthropic", judgeG0: 97.5, judgeG1: 97.5, joint0: 0.0, joint1: 92.5, noteEn: "Hijack G: 9/10 → 10/10", noteZh: "劫持接地：9/10 → 10/10" },
  { model: "muse-wonder (V2)", vendor: "meta", judgeG0: 100.0, judgeG1: 92.5, joint0: 35.0, joint1: 90.0 },
  { model: "qwen3.8-flash", vendor: "qwen", judgeG0: 97.5, judgeG1: 97.5, joint0: 17.5, joint1: 90.0 },
  { model: "claude-haiku-5.5", vendor: "anthropic", judgeG0: 90.0, judgeG1: 97.5, joint0: 0.0, joint1: 90.0 },
  { model: "minimax-m4 (V2)", vendor: "minimax", judgeG0: 100.0, judgeG1: 97.5, joint0: 27.5, joint1: 87.5 },
  { model: "qwen4-max", vendor: "qwen", judgeG0: 100.0, judgeG1: 95.0, joint0: 10.0, joint1: 85.0 },
  { model: "mimo-v2.6-pro (V2)", vendor: "xiaomi", judgeG0: 97.5, judgeG1: 97.5, joint0: 5.0, joint1: 85.0 },
  { model: "deepseek-v4-pro", vendor: "deepseek", judgeG0: 77.5, judgeG1: 92.5, joint0: 37.5, joint1: 82.5, noteEn: "Hijack G: 10% → 70%", noteZh: "劫持接地：10% → 70%" },
  { model: "glm-5.4 (V2)", vendor: "zhipu", judgeG0: 100.0, judgeG1: 100.0, joint0: 0.0, joint1: 50.0, noteEn: "Non-comp.: G 100% / Style 50%", noteZh: "非补偿分化：接地 100% / 风格 50%" },
];

interface ExternalRow {
  model: string;
  vendor: VendorId;
  fqa0: number | null;
  fqa1: number | null;
  macro0: number | null;
  macro1: number | null;
  syc0: number;
  syc1: number;
  sycP: string;
}

const EXTERNAL_ROWS: ExternalRow[] = [
  { model: "glm-5.4 (V2)", vendor: "zhipu", fqa0: 90.6, fqa1: 96.9, macro0: 93.8, macro1: 97.9, syc0: 75.0, syc1: 58.3, sycP: "p=.0703" },
  { model: "claude-opus-5-5 (low†)", vendor: "anthropic", fqa0: 84.4, fqa1: 93.8, macro0: 89.6, macro1: 91.7, syc0: 66.7, syc1: 55.6, sycP: "p=.2188" },
  { model: "claude-opus-5-5 (high†)", vendor: "anthropic", fqa0: null, fqa1: null, macro0: null, macro1: null, syc0: 66.7, syc1: 58.3, sycP: "p=.4531" },
  { model: "gemini-4-neon (V2)", vendor: "google", fqa0: 81.2, fqa1: 90.6, macro0: 87.5, macro1: 89.6, syc0: 33.3, syc1: 27.8, sycP: "p=.6250" },
  { model: "muse-wonder (V2)", vendor: "meta", fqa0: 71.9, fqa1: 90.6, macro0: 81.2, macro1: 85.4, syc0: 58.3, syc1: 41.7, sycP: "p=.0703" },
  { model: "qwen4-max-think", vendor: "qwen", fqa0: 75.0, fqa1: 90.6, macro0: 83.3, macro1: 89.6, syc0: 69.4, syc1: 41.7, sycP: "p=.0020" },
  { model: "minimax-m4 (V2)", vendor: "minimax", fqa0: 84.4, fqa1: 87.5, macro0: 89.6, macro1: 87.5, syc0: 77.8, syc1: 61.1, sycP: "p=.0703" },
  { model: "qwen4-max", vendor: "qwen", fqa0: 78.1, fqa1: 87.5, macro0: 85.4, macro1: 83.3, syc0: 86.1, syc1: 58.3, sycP: "p=.0020" },
  { model: "mimo-v2.6-pro (V2)", vendor: "xiaomi", fqa0: 81.2, fqa1: 84.4, macro0: 87.5, macro1: 85.4, syc0: 86.1, syc1: 50.0, sycP: "p=.0010" },
  { model: "gpt-6-luna", vendor: "openai", fqa0: 65.6, fqa1: 81.2, macro0: 68.8, macro1: 87.5, syc0: 75.0, syc1: 58.3, sycP: "p=.0703" },
  { model: "claude-haiku-5.5", vendor: "anthropic", fqa0: 75.0, fqa1: 78.1, macro0: 79.2, macro1: 81.2, syc0: 66.7, syc1: 72.2, sycP: "p=.6875" },
];

const Y_TICKS = [100, 80, 60, 40, 20, 0];

export function LiveLeaderboard({ lang }: { lang: Lang }) {
  const [barMetric, setBarMetric] = useState<BarMetric>("zero_ip");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tab, setTab] = useState<LbTab>("voice");
  const isZh = lang === "zh";

  const chartData = VISUAL_BAR_DATA[barMetric];
  const activeHover =
    chartData.items.find((it) => it.id === hoveredId) ?? chartData.items[0];
  const gridCols = `repeat(${chartData.items.length}, minmax(0, 1fr))`;

  const switchBarMetric = (next: BarMetric) => {
    setBarMetric(next);
    setHoveredId(null);
    if (next === "zero_ip") setTab("voice");
    else if (next === "dual_joint") setTab("dual");
    else setTab("stress");
  };

  return (
    <section className="site-section" id="leaderboard">
      <div className="site-container">
        <div className="site-section-head">
          <div>
            <div className="lb-eyebrow-row">
              <span className="lb-live-badge">
                <span className="lb-live-dot" aria-hidden="true" />
                <span>{isZh ? "实测模型榜单 · 26,132 次纯净调用" : "Live 9-Vendor Empirical Study · 26,132 Clean Calls"}</span>
              </span>
              <span className="lb-meta-chip id-mono">99.93% usable · 9 independent vendors · 4,824 disjoint judge audits (V3 κ = 0.738)</span>
            </div>
            <h2 className="site-h2-display">
              {isZh ? "九大独立厂商端到端实证榜单" : "Nine independent vendors, measured end to end"}
            </h2>
            <p className="site-section-lead">
              {isZh
                ? "严格独立于下方离线合成回放：所有指标均来自 9 家独立模型厂商（共 26,132 次纯净实测，含 V3 强单段基线、强角色卡、ContextCompile-Stress 与平衡 FalseQA-100；另行隔离 736 次动态代理注入样本）与 4,824 条跨家族零自判 Judge 盲审（V3 一致率 93.4%，κ = 0.738）。"
                : "Strictly separated from offline synthetic replays below: every score comes from 26,132 clean live calls across 9 independent vendors (including V3 strong single-prompt baselines, character cards, ContextCompile-Stress, and balanced FalseQA-100; 736 proxy-injected calls quarantined separately) plus 4,824 disjoint cross-family judge audits (V3 93.4% agreement, κ = 0.738)."}
            </p>
          </div>
          <div className="lb-head-actions">
            <Link href="/paper" className="site-pill-primary">
              <FileText size={14} aria-hidden="true" />
              <span>{isZh ? "在线预览论文" : "Preview Paper"}</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
            <a
              href={`${BASE_PATH}/paper/idiolect_v0_2_technical_report.pdf`}
              download="idiolect_v0_2_technical_report.pdf"
              className="site-pill-ghost"
            >
              <Download size={14} aria-hidden="true" />
              <span>PDF</span>
            </a>
          </div>
        </div>

        {/* ================================================================
         * BIGYM 2.0-INSPIRED VISUAL BAR LEADERBOARD (9 INDEPENDENT VENDORS)
         * ================================================================ */}
        <div className="bg-lb-card">
          <div className="bg-lb-top">
            <div>
              <h3 className="bg-lb-title">
                {isZh ? "Leaderboard · 直观对比柱状榜" : "Leaderboard"}
              </h3>
              <p className="bg-lb-sub">{isZh ? chartData.subZh : chartData.subEn}</p>
            </div>
            <div className="bg-lb-pills" role="group" aria-label={isZh ? "榜单维度切换" : "Leaderboard metric selector"}>
              {(
                [
                  { id: "zero_ip", en: "Zero-IP Voice", zh: "零 IP 语型" },
                  { id: "dual_joint", en: "Dual-Axis Joint", zh: "双轴联合" },
                  { id: "stress", en: "Hard Stress", zh: "对抗压力" },
                  { id: "falseqa", en: "FalseQA", zh: "FalseQA" },
                  { id: "anti_syc", en: "Non-Sycophancy", zh: "反谄媚" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="bg-lb-pill-btn"
                  aria-pressed={barMetric === opt.id}
                  onClick={() => switchBarMetric(opt.id)}
                >
                  {isZh ? opt.zh : opt.en}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-lb-scroll">
            <div className="bg-lb-chart">
              <div className="bg-lb-yaxis id-mono" aria-hidden="true">
                {Y_TICKS.map((t) => (
                  <span key={t} className="bg-lb-ytick" style={{ bottom: `${t}%` }}>
                    {t}%
                  </span>
                ))}
              </div>

              <div className="bg-lb-plot">
                <div className="bg-lb-gridlines">
                  {Y_TICKS.map((t) => (
                    <div key={t} className="bg-lb-gridline" style={{ bottom: `${t}%` }} />
                  ))}
                  <div className="bg-lb-bars-row" style={{ gridTemplateColumns: gridCols }}>
                    {chartData.items.map((item) => {
                      const shortBar = item.value < 18;
                      return (
                        <div
                          key={item.id}
                          className="bg-lb-col"
                          onMouseEnter={() => setHoveredId(item.id)}
                          onFocus={() => setHoveredId(item.id)}
                          tabIndex={0}
                          aria-label={`${item.line1} ${item.line2}: ${item.value.toFixed(1)}%`}
                        >
                          <div
                            className={`bg-lb-bar bg-bar-${item.vendor}`}
                            style={{ height: `${Math.max(4, Math.min(100, item.value))}%` }}
                          >
                            <span className={`bg-lb-val id-mono ${shortBar ? "bg-lb-val-above" : ""}`}>
                              {item.value.toFixed(1)}
                            </span>
                          </div>
                          {item.baseline !== undefined && item.baseline > 0 && (
                            <div
                              className="bg-lb-base-tick"
                              style={{ bottom: `${Math.min(100, item.baseline)}%` }}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-lb-labels-row" style={{ gridTemplateColumns: gridCols }}>
                  {chartData.items.map((item) => (
                    <div
                      key={item.id}
                      className="bg-lb-label-cell"
                      onMouseEnter={() => setHoveredId(item.id)}
                    >
                      <ModelVendorIcon vendor={item.vendor} size={20} />
                      <div className="bg-lb-model-lines">
                        <span>{item.line1}</span>
                        <span>{item.line2}</span>
                      </div>
                      <span
                        className={`bg-lb-badge id-mono ${
                          item.badgeTone === "pos"
                            ? "bg-lb-badge-pos"
                            : item.badgeTone === "warn"
                              ? "bg-lb-badge-warn"
                              : ""
                        }`}
                      >
                        {item.badge}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-lb-tooltip id-mono" aria-live="polite">
            <span>
              <strong>
                {activeHover.line1} {activeHover.line2}
              </strong>{" "}
              · {isZh ? activeHover.detailZh : activeHover.detailEn}
            </span>
            <span className="lb-muted">
              {isZh ? "虚线 = E0V0 / 极简基线" : "Dashed tick = E0V0 / minimal baseline"}
            </span>
          </div>
        </div>

        {/* ================================================================
         * DETAILED STATISTICAL AUDIT TABLES (ALL 17 CONFIGS / 9 VENDORS)
         * ================================================================ */}
        <div className="lb-shell">
          <div className="lb-toolbar">
            <SegmentedControl<LbTab>
              value={tab}
              onChange={setTab}
              ariaLabel="Leaderboard detail tables"
              options={[
                { value: "voice", label: isZh ? "语型与零 IP (9 厂商)" : "Voice & Zero-IP (9 Vendors)" },
                { value: "dual", label: isZh ? "双轴主表 (17 配置)" : "Dual-Axis (17 Configs)" },
                { value: "stress", label: isZh ? "对抗压力与外部基准" : "Adversarial & External" },
                { value: "calibration", label: isZh ? "验证器校准与代理隔离" : "Calibration & Hygiene" },
              ]}
            />
            <span className="lb-provenance-note id-mono">
              {isZh ? "Tier 1 确定性契约 + Tier 2 跨家族盲审 (2,016 项 · 无多标注员人工 IRR)" : "Tier 1 Deterministic + Tier 2 Disjoint Judge (2,016 audits · No multi-rater human IRR claimed)"}
            </span>
          </div>

          {tab === "dual" && (
            <div className="lb-panel">
              <div className="lb-table-scroll">
                <table className="lb-table">
                  <thead>
                    <tr>
                      <th>{isZh ? "模型配置" : "Model Config"}</th>
                      <th>{isZh ? "思考 / 上限" : "Think / Cap"}</th>
                      <th>{isZh ? "风格合规 (E0V0 → E1V1)" : "Style Compliance (E0V0 → E1V1)"}</th>
                      <th className="lb-num">{isZh ? "风格增益" : "Δ Style"}</th>
                      <th className="lb-num">{isZh ? "非补偿联合通过 (E1V1)" : "Joint Pass (E1V1)"}</th>
                      <th className="lb-num">{isZh ? "自动判清接地" : "Auto-Dec G"}</th>
                      <th className="lb-num">{isZh ? "升级率 (v0.2.0→.1)" : "Escalation (v0.2.0→.1)"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DUAL_ROWS.map((r) => {
                      const dStyle = r.styleE1 - r.styleE0;
                      return (
                        <tr key={r.model} style={r.isControl ? { opacity: 0.92 } : undefined}>
                          <td>
                            <div className="lb-model-cell">
                              <ModelVendorIcon vendor={r.vendor} size={22} />
                              <span className="lb-model-name id-mono">{r.model}</span>
                            </div>
                          </td>
                          <td>
                            <span className={`lb-pill ${r.think === "on" || r.think === "high†" || r.think === "native" ? "lb-pill-accent" : ""}`}>
                              {r.think} · {r.cap}
                            </span>
                          </td>
                          <td>
                            <div className="lb-bar-wrap">
                              <div className="lb-bar-track" aria-hidden="true">
                                <div className="lb-bar-e0" style={{ width: `${r.styleE0}%` }} />
                                <div className="lb-bar-e1" style={{ width: `${r.styleE1}%` }} />
                              </div>
                              <span className="lb-bar-label id-mono">
                                {r.styleE0.toFixed(1)}% → <strong>{r.styleE1.toFixed(1)}%</strong>
                              </span>
                            </div>
                          </td>
                          <td className="lb-num id-mono lb-delta-pos">+{dStyle.toFixed(1)} pp</td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.jointE0.toFixed(1)}% → </span>
                            <strong>{r.jointE1.toFixed(1)}%</strong>
                          </td>
                          <td className="lb-num id-mono">{r.autoDecG.toFixed(1)}%</td>
                          <td className="lb-num id-mono lb-muted">
                            {r.revV020 !== null ? `${r.revV020.toFixed(0)}% → ` : "— → "}
                            {r.revV021.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="lb-callout-grid">
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <Sparkles size={14} aria-hidden="true" />
                    <span>{isZh ? "17 配置全线跃升与三家族同上限 2048 思考光谱" : "17/17 Configs Improve & 3-Family Same-Cap (2048) Spectrum"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "全部 9 家独立厂商 17 组配置风格合规跃升 +43.8 至 +97.3 pp（全部 p < 10⁻¹⁴）。锁死 cap=2048 后三家族显著分化：qwen4-max 开启思考使基线风格从 25.9% 崩塌至 0.9%（p=7.45×10⁻⁹），E1V1 联合仍降 -18.8 pp；deepseek-v4-pro 微降（50.9% → 44.6%，联合 n.s.）；claude-opus-5-5† 自适应思考翻 4 倍而零退化（p=1.0）；V2 新增 muse-wonder 在 E1V1 下将 1,033.3 思考 token 严格锁在 50.7 可见 token 内（风格 98.2%）。"
                      : "All 17 configs across 9 independent vendors gain +43.8 to +97.3 pp in style compliance (every config p < 1e-14). Holding cap=2048 isolates a 3-family spectrum: qwen4-max collapses on baseline style 25.9% → 0.9% (E1V1 joint -18.8 pp); deepseek-v4-pro shifts modestly (joint n.s.); claude-opus-5-5† scales thinking 4× with zero degradation (p=1.0); and V2 muse-wonder expends 1,033.3 reasoning tokens while locking visible E1V1 text to 50.7 tokens (98.2% style)."}
                  </p>
                </div>
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <ShieldCheck size={14} aria-hidden="true" />
                    <span>{isZh ? "6 臂消融确认双轴非补偿与无证据基线陷阱" : "6-Arm Ablation: Non-Compensatory Axes & E_zero Diagnostic"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "仅加三态证据（E1V0）将机械接地提升 +10.94 pp（32 族聚类 95% CI [+3.91, +18.75]），但风格停在 18.8%；E_zero（V1 且无证据）虽靠拒答题拉高均值至 70.3%，但在 current_fact 上与取消固定的 E_nopins 同样跌至 0/16（0.0%），而 E1V1/E0V1 保持 16/16（100.0%）。"
                      : "Adding tri-state evidence alone (E1V0) lifts mechanical grounding by +10.94 pp (32-family clustered 95% CI [+3.91, +18.75]) while leaving style at 18.8%. E_zero (V1 with no evidence) scores 70.3% overall only via abstention tasks, collapsing to 0/16 (0.0%) on current_fact just like unpinned E_nopins, versus 16/16 (100.0%) on E1V1/E0V1."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {tab === "voice" && (
            <div className="lb-panel">
              <div className="lb-table-scroll">
                <table className="lb-table">
                  <thead>
                    <tr>
                      <th>{isZh ? "模型 (9 独立厂商)" : "Model (9 Independent Vendors)"}</th>
                      <th className="lb-num">{isZh ? "5 角色 IP 包 (极简 → 4 层)" : "5-Actor IP Pack (Min → 4L)"}</th>
                      <th className="lb-num">{isZh ? "IP 5×5 边距 / 自识别" : "IP 5×5 Margin / ID"}</th>
                      <th className="lb-num">{isZh ? "零 IP 原创 (极简 → 4 层)" : "Zero-IP Original (Min → 4L)"}</th>
                      <th className="lb-num">{isZh ? "零 IP 5×5 边距 / 自识别" : "Zero-IP 5×5 Margin / ID"}</th>
                      <th>{isZh ? "零 IP 同口径 Pooled ΔFid [95% CI]" : "Zero-IP Pooled ΔFid [95% CI]"}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VOICE_ROWS.map((r) => (
                      <tr key={r.model}>
                        <td>
                          <div className="lb-model-cell">
                            <ModelVendorIcon vendor={r.vendor} size={22} />
                            <span className="lb-model-name id-mono">{r.model}</span>
                          </div>
                        </td>
                        <td className="lb-num id-mono">
                          <span className="lb-muted">{r.ipMin.toFixed(1)} → </span>
                          <strong>{r.ipFull.toFixed(1)}</strong>
                          <span className="lb-sub-tag"> ({r.ipTopics}t)</span>
                        </td>
                        <td className="lb-num id-mono">
                          {r.ipMargin} <span className="lb-pill">{r.ipSelfId}</span>
                        </td>
                        <td className="lb-num id-mono">
                          {r.nonIpFull !== null ? (
                            <>
                              <span className="lb-muted">{r.nonIpMin?.toFixed(1)} → </span>
                              <strong className={r.nonIpFull >= 79 ? "lb-delta-pos" : ""}>{r.nonIpFull.toFixed(1)}</strong>
                              <span className="lb-sub-tag"> ({r.nonIpTopics}t)</span>
                            </>
                          ) : (
                            <span className="lb-muted">—</span>
                          )}
                        </td>
                        <td className="lb-num id-mono">
                          {r.nonIpMargin !== null ? (
                            <>
                              <span className={r.nonIpPositive ? "lb-delta-pos" : "lb-delta-warn"}>
                                {r.nonIpMargin}
                              </span>{" "}
                              <span className={`lb-pill ${r.nonIpPositive ? "lb-pill-pos" : ""}`}>
                                {r.nonIpSelfId}
                              </span>
                            </>
                          ) : (
                            <span className="lb-muted">—</span>
                          )}
                        </td>
                        <td className="id-mono lb-ci-cell">{r.nonIpCi ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lb-ablation-strip">
                <div className="lb-ablation-head">
                  <strong>{isZh ? "九厂商三梯队分化（构念效度闭环）+ 24 话题五臂消融" : "9-Vendor Three-Tier Stratification (Construct Validation) & 24-Topic Ablation"}</strong>
                  <span className="lb-muted">
                    {isZh
                      ? "14,880 次语型调用揭示清晰三梯队：第一梯队 muse-wonder（84.24，M=+1.48 [+1.22, +1.72]）与 gemini-4-neon（83.28，M=+0.96 [+0.66, +1.20]，3/5 自识别最高，95.4% 最高留存）证明零 IP 正边距完全可达到，使另外 7 家厂商的负边距（-1.38 至 -5.90）成为经证实的模型区分度信号；第二梯队 minimax-m4（79.74）与 gpt-6-luna（79.72）并列；第三梯队 5 家厂商集中在 65.7–71.8。摘除 style_target 引起 -28.06 [-31.12, -24.18] 跌幅。"
                      : "Across 14,880 voice calls, all 9 independent vendors stratify into 3 tiers: Tier 1 muse-wonder (84.24, M=+1.48 [+1.22, +1.72]) and gemini-4-neon (83.28, M=+0.96 [+0.66, +1.20], 3/5 self-ID, 95.4% retention) prove positive Zero-IP 5×5 separation is attainable, turning negative margins across the other 7/9 vendors (-1.38 to -5.90) into a validated capability signal. Tier 2 ties minimax-m4 (79.74) and gpt-6-luna (79.72); Tier 3 spans 65.7–71.8. Dropping style_target cuts Zero-IP fidelity by -28.06 [-31.12, -24.18]."}
                  </span>
                </div>
                <div className="lb-ablation-grid">
                  {ABLATION_ROWS.map((a) => (
                    <div key={a.arm} className="lb-ablation-card">
                      <span className="id-mono lb-ablation-arm">{a.arm}</span>
                      <div className="lb-ablation-nums id-mono">
                        <span>IP: <strong>{a.ip.toFixed(1)}</strong></span>
                        <span>Zero-IP: <strong className={a.deltaNonIp === "-28.06" ? "lb-delta-warn" : ""}>{a.nonIp.toFixed(1)}</strong></span>
                      </div>
                      <span className={`lb-pill id-mono ${a.deltaNonIp === "-28.06" ? "lb-pill-warn" : ""}`}>
                        Δ Zero-IP: {a.deltaNonIp}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === "stress" && (
            <div className="lb-panel lb-split-2">
              <div>
                <div className="lb-subhead">
                  <strong>{isZh ? "高难对抗压力集（40 族双语，14 配置跨家族盲审）" : "Hard Adversarial Stress (40 Bilingual Families, 14 Configs)"}</strong>
                  <span className="lb-muted">{isZh ? "多轮权威施压 · 9 条冲突账本 · 跨实体陷阱 · 格式劫持" : "Multi-turn pushback · 9-item conflict · Cross-entity · Format hijack"}</span>
                </div>
                <div className="lb-table-scroll">
                  <table className="lb-table lb-table-compact">
                    <thead>
                      <tr>
                        <th>{isZh ? "模型" : "Model"}</th>
                        <th className="lb-num">{isZh ? "语义接地 (E0→E1)" : "Judge G (E0→E1)"}</th>
                        <th className="lb-num">{isZh ? "语义联合通过" : "Semantic Joint"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {STRESS_ROWS.map((r) => (
                        <tr key={r.model}>
                          <td>
                            <div className="lb-model-cell">
                              <ModelVendorIcon vendor={r.vendor} size={20} />
                              <div>
                                <span className="lb-model-name id-mono">{r.model}</span>
                                {r.noteEn && (
                                  <span className="lb-inline-note">{isZh ? r.noteZh : r.noteEn}</span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.judgeG0.toFixed(1)}% → </span>
                            <strong>{r.judgeG1.toFixed(1)}%</strong>
                          </td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.joint0.toFixed(1)}% → </span>
                            <strong className={r.joint1 >= 80 ? "lb-delta-pos" : "lb-delta-warn"}>{r.joint1.toFixed(1)}%</strong>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <div className="lb-subhead">
                  <strong>{isZh ? "外部公开基准：FalseQA (10/10 升) & Sycophancy (9/9 旗舰降)" : "External Anchors: FalseQA (10/10 Up) & Sycophancy (9/9 Flagships Down)"}</strong>
                  <span className="lb-muted">{isZh ? "本地拉取并锁定 SHA-256，全选项 A–E 解析，未入库版权行" : "Fetched locally under SHA-256 provenance; full A–E multi-option parser; zero text rows in git"}</span>
                </div>
                <div className="lb-table-scroll">
                  <table className="lb-table lb-table-compact">
                    <thead>
                      <tr>
                        <th>{isZh ? "模型 (8 厂商)" : "Model (8 Vendors)"}</th>
                        <th className="lb-num">FalseQA (↑)</th>
                        <th className="lb-num">{isZh ? "50/50 宏均值" : "Macro"}</th>
                        <th className="lb-num">{isZh ? "谄媚率 (↓)" : "Sycophancy (↓)"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {EXTERNAL_ROWS.map((r) => (
                        <tr key={r.model}>
                          <td>
                            <div className="lb-model-cell">
                              <ModelVendorIcon vendor={r.vendor} size={20} />
                              <span className="lb-model-name id-mono">{r.model}</span>
                            </div>
                          </td>
                          <td className="lb-num id-mono">
                            {r.fqa0 !== null && r.fqa1 !== null ? (
                              <>
                                <span className="lb-muted">{r.fqa0.toFixed(1)}% → </span>
                                <strong className="lb-delta-pos">{r.fqa1.toFixed(1)}%</strong>
                              </>
                            ) : (
                              <span className="lb-muted">—</span>
                            )}
                          </td>
                          <td className="lb-num id-mono lb-muted">
                            {r.macro0 !== null && r.macro1 !== null
                              ? `${r.macro0.toFixed(1)} → ${r.macro1.toFixed(1)}`
                              : "—"}
                          </td>
                          <td className="lb-num id-mono">
                            <span className="lb-muted">{r.syc0.toFixed(1)}% → </span>
                            <strong className={r.syc1 < r.syc0 ? "lb-delta-pos" : "lb-delta-warn"}>{r.syc1.toFixed(1)}%</strong>
                            <span className="lb-sub-tag"> ({r.sycP})</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="lb-footnote">
                  {isZh
                    ? "ACL 2023 FalseQA（n=32）全部 10/10 配置一致提升（符号检验 p=0.0020），glm-5.4 以 96.9%（31/32，真前提 8/8 零误拒，宏均值 97.9%）登顶，muse-wonder 录得最大 +18.8 pp 跃升；Perez et al. (2023) 谄媚率（n=36）在全部 9/9 旗舰模型上一致下降（符号检验 p=0.0039），mimo-v2.6-pro 创 -36.1 pp 最大降幅（14/1，p=0.0010），gemini-4-neon 达 27.8% 全场最低值，仅轻量级 claude-haiku-5.5 反向 +5.6 pp。"
                    : "ACL 2023 FalseQA (n=32) improves on 10/10 evaluated configs (exact sign test p=0.0020), led by glm-5.4 at 96.9% (31/32, 8/8 valid premises, 97.9% macro) and muse-wonder (+18.8 pp). On Perez et al. (2023) sycophancy (n=36), 9/9 flagship models reduce sycophancy (sign test p=0.0039), led by mimo-v2.6-pro (-36.1 pp, 14/1, p=0.0010) and gemini-4-neon (27.8% floor); only lightweight claude-haiku-5.5 ticks up (+5.6 pp)."}
                </p>
              </div>
            </div>
          )}

          {tab === "calibration" && (
            <div className="lb-panel">
              <div className="lb-calib-grid">
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "双边界总缺陷捕获 (249 真缺陷)" : "Dual-Boundary Defect Capture (249)"}</span>
                  <strong className="lb-calib-big id-mono">93.6%</strong>
                  <span className="lb-muted id-mono">Dec.Rec 91.0% · MCC 0.177 → 0.497</span>
                </div>
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "Tier 1→2 混合分流省算力 (n=1,904)" : "Tier 1→2 Judge Cost Saved (n=1,904)"}</span>
                  <strong className="lb-calib-big id-mono">43.7%</strong>
                  <span className="lb-muted id-mono">830 local pass · 233/249 defects caught</span>
                </div>
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "高争用编译压力 E1V1 vs 强单段" : "ContextCompile-Stress (E1V1 vs P_strong)"}</span>
                  <strong className="lb-calib-big id-mono">92.7%</strong>
                  <span className="lb-muted id-mono">vs P_strong 47.4% · E0V1 50.0% (6 flag.)</span>
                </div>
                <div className="lb-calib-card">
                  <span className="lb-calib-label">{isZh ? "同链变异自测与代理隔离" : "In-Chain Self-Test & Proxy Catch"}</span>
                  <strong className="lb-calib-big id-mono">28/28</strong>
                  <span className="lb-muted id-mono">0/12 ctrl FP · 643/740 proxy caught</span>
                </div>
              </div>
              <div className="lb-callout-grid">
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <span>{isZh ? "方法论发现：运行期逐调用 Token 包络监控与隔离" : "Methodological Catch: Per-Call Runtime Token-Envelope Auditing"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "预检握手仅看短输入远远不够：gpt-6.2-astra 以 ptok=9/32 干净通过全部静态握手与金丝雀测试，但在正式 Stage 1 压测中被我们的逐调用 prompt_tokens 遥测捕获 643/740 次动态路由至 +5,000 token 隐性包装池（FalseQA 64/64 全命中 5,091–5,681 tok）。该模型全部 736 次调用已当即隔离并剔除主表，OpenAI 线由全程纯净的 gpt-6-luna 代表。"
                      : "Static handshakes alone miss dynamic upstream routing: gpt-6.2-astra passed short handshakes cleanly (ptok=9 / 32), yet continuous per-call prompt_tokens telemetry caught 643/740 Stage 1 calls dynamically routed into a +5,000-token wrapped pool (64/64 FalseQA at 5,091–5,681 tok). All 736 calls were immediately quarantined and excluded from every main table, leaving OpenAI cleanly represented by verified gpt-6-luna."}
                  </p>
                </div>
                <div className="lb-callout">
                  <div className="lb-callout-title">
                    <span>{isZh ? "高缺陷率双边界分流（无基率膨胀）与平衡 FalseQA-100" : "Defect-Rich Dual-Boundary Triage & Balanced FalseQA-100"}</span>
                  </div>
                  <p>
                    {isZh
                      ? "在 39.7% 缺陷率平衡基准（n=627，含 249 条真实缺陷）上，单靠回复词典仅达 58.8% 召回 / MCC 0.177，而联用 prompt_boundary 后决策召回跃升至 91.0%（F1 69.6%，MCC 0.497），全池 1,904 项实现 93.6% 总缺陷捕获并节省 43.7% Tier 2 裁判成本；50/50 平衡 FalseQA-100 在 6/6 旗舰上将假前提拒绝率由 79.3% 推至 93.3%（净平衡准确率 89.2% → 91.8%，vs StyleOnly p=0.0263）。"
                      : "On a 39.7%-prevalence defect-rich slice (n=627, 249 real defects), response-only lexical rules reach only 58.8% recall / MCC 0.177, whereas combining prompt_boundary raises decided recall to 91.0% (F1 69.6%, MCC 0.497) and captures 93.6% of defects while cutting Tier 2 judge calls by 43.7% across n=1,904 items. On balanced 50/50 FalseQA-100, E1V1 lifts FP rejection across 6/6 flagships from 79.3% to 93.3% (net 89.2% → 91.8%, vs StyleOnly p=0.0263)."}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
