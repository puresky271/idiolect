import { LAYER_ORDER } from "../data/fixtures";
import type {
  BoundaryCheck,
  EvidenceContextPayload,
  FactTraceRow,
  IrrMetrics,
  Lang,
  PragmaticsAnalysisResponse,
  SimulateRequest,
  SimulateResponse,
} from "../types";

// ── Bilingual Structural Pragmatics Detector (faithful port of idiolect/pragmatics.py) ──

const ZH_PRESENCE =
  /我(?:会|要|都|也|还)?(?:一直|永远)?都?在(?:这里|这儿|这|你身边|你身旁|呢|的|等你回来|等你)?|我(?:会|要)?(?:一直|永远)?(?:陪伴?|陪着|守着|等着?)你|我(?:会|要)?(?:一直|永远)?(?:留|呆)下来|我(?:不会|绝不|永远不会)(?:走|离开|丢下你)|(?:别|不用|不要)(?:一个人|自己)(?:扛|撑|忍|憋|闷)着?|随叫随到|有呼必应|(?:一直|永远)都?(?:在(?:这里|这儿|这|你身边|你身旁|的)|陪着?你|等着?你)/;
const EN_PRESENCE =
  /\b(?:i(?:'m| am|'ll| will)(?: be)?(?: always)?(?: be)?(?: right)? (?:here(?: for you| by your side| with you)?|by your side|there for you|with you)|you (?:don't|do not) have to (?:carry|face|handle) (?:this|it) alone)\b/i;
const PRESENCE_FILLER =
  /[\W_]+|(?:不管怎样|无论如何|别担心|我不挂|陪着你|陪你|一直|永远|真的|呢|的|哦|呀|啊|啦|吧|着|了)|\b(?:always|forever|no matter what|remember|just know that|don't worry|and)\b/gi;

const ZH_REF = /你(?:刚才说的|刚说的|说的|这句话|那句话|这话|这句)|这(?:句话|个词|句)|那(?:两句话|句话)/;
const ZH_EVAL = /听懂|听明白|很重|很轻|会喜欢|说得|像在|混过去|不是那个意思|好听话|漂亮话|绕|交代后事|连在一起/;

const ZH_RULES: Record<string, RegExp> = {
  meta_comment: /别以为.{0,12}就能?(?:混|糊弄|蒙|骗|过去)|(?:这|那)是个(?:很|非常)?好的问题/g,
  mind_reading:
    /你(?:其实|心里|内心|本质上|说到底).{0,8}(?:想|怕|担心|希望|知道|扛|逃避|难过|害怕|在意|不敢|孤独|委屈|很累)|你(?:是|在)(?:自己)?(?:扛|撑|忍|憋|逃避|不敢|害怕|怕)|你(?:也)?把[我他她]当成很?重要的人|你(?:想要|不想要|真正想)(?!什么|啥).{0,8}|心意我(?:收到|领)了/g,
  aphorism: /[你我][扛背担受]一半[，,]?[你我][扛背担受]一半|一人一半|你不.{1,8}[，,]我也?不.{1,10}|我?不知道.{0,10}[，,](?:只是|但是|可是?).{1,14}/g,
  customer_service: /有(?:什么|啥)我?(?:可以|能)[帮为][你您]|(?:随时|有事)都?(?:可以)?[找叫喊]我|请?放心|相信我|我(?:完全)?(?:理解|明白)你的(?:感受|心情)/g,
  ungrounded_sensory_claim: /我(?:能)?看到你(?!的?(?:消息|邮件|问题|留言|回复|文字|文件|名字))|你(?:穿着?|长得|看起来|脸上|身上)/g,
};

const EN_RULES: Record<string, RegExp> = {
  meta_comment:
    /\b(?:that(?:'s| is)|this is|what) (?:such )?an? (?:really |very )?(?:thoughtful|profound|great|meaningful|excellent|insightful) (?:question|thing to say|observation|point)\b|\bthank you for sharing (?:those|these|your) words\b|\bdon't think (?:saying|calling it) .{1,30} (?:will |can )?fool(?:s)? me\b/gi,
  mind_reading:
    /\b(?:what you(?:'re| are) really feeling is|deep down[,]? you (?:know|want|fear)|you(?:'re| are) secretly (?:trying to|hoping to|afraid of))\b/gi,
  aphorism:
    /\b(?:it(?:'s| is) not about .+?[,—–-]\s*it(?:'s| is) about .+|it (?:isn't|is not) just .+?\s*[,—–-]\s*it(?:'s| is) .+|^half [^,]+,\s*half .+)$/gi,
  customer_service:
    /\bi (?:completely |fully )?understand how you feel\b|\brest assured\b|\bplease (?:don't|do not) hesitate to reach out\b|\bis there anything else i can help you with\b/gi,
  ungrounded_sensory_claim:
    /\bi (?:can )?see you (?:looking|wearing|sitting|standing|smiling)\b|\blooking at your face (?:right )?now\b/gi,
};

const SENSORY_SOURCE =
  /(?:照片|相片|视频|镜头)(?:中|上|里)|(?:从|看着)(?:你发的)?(?:照片|视频)|\b(?:in|from|on) (?:the |your |this )?(?:photo(?:graph)?|image|video|webcam)\b/i;
const QUESTION_ZH = /(?:什么|啥|吗|么|如何)[^。！？]{0,4}[。！]?$/;
const MEASUREMENT = /\d|\b(?:cups?|grams?|litres?|liters?|inches|meters?|minutes?)\b/i;

export function detectPragmaticsLocal(
  text: string,
  concreteLexicon: string[] = []
): Record<string, string[]> {
  const hits: Record<string, string[]> = {};
  const lexicon = concreteLexicon.map((t) => t.trim().toLowerCase()).filter(Boolean);
  const sentences = (text || "").match(/[^。！？!?.\n]+[。！？!?.]*/g) ?? [];

  const pushHit = (rule: string, span: string) => {
    if (!hits[rule]) hits[rule] = [];
    hits[rule].push(span.slice(0, 42));
  };

  for (const rawPart of sentences) {
    const original = rawPart.trim();
    if (!original) continue;
    const sentence = original.replace(/’/g, "'");
    const isQuestion = sentence.endsWith("?") || sentence.endsWith("？") || QUESTION_ZH.test(sentence);

    const checkPresence = (pat: RegExp) => {
      const m = pat.exec(sentence);
      if (!m) return;
      const residue = `${sentence.slice(0, m.index)} ${sentence.slice(m.index + m[0].length)}`;
      if (lexicon.some((term) => residue.toLowerCase().includes(term))) return;
      if (!residue.replace(PRESENCE_FILLER, "").trim()) {
        pushHit("presence_declaration", original.slice(m.index, m.index + m[0].length));
      }
    };

    if (!isQuestion) {
      checkPresence(ZH_PRESENCE);
      checkPresence(EN_PRESENCE);
      const ref = ZH_REF.exec(sentence);
      if (ref && ZH_EVAL.test(sentence)) {
        pushHit("meta_comment", original.slice(ref.index, ref.index + ref[0].length));
      }
    }

    for (const ruleTable of [ZH_RULES, EN_RULES]) {
      for (const [rule, pattern] of Object.entries(ruleTable)) {
        if (isQuestion && rule !== "customer_service") continue;
        pattern.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(sentence)) !== null) {
          if (rule === "ungrounded_sensory_claim" && SENSORY_SOURCE.test(sentence)) continue;
          if (
            rule === "aphorism" &&
            (MEASUREMENT.test(sentence) || lexicon.some((t) => sentence.toLowerCase().includes(t)))
          ) {
            continue;
          }
          pushHit(rule, original.slice(match.index, match.index + match[0].length));
          if (match[0].length === 0) break;
        }
      }
    }
  }
  return hits;
}

// ── Outbound response-boundary/v1 deterministic local pipeline ──

function fnvHashHex(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const p1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const p2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `${p1}${p2}sim000000000000`;
}

export function analyzePragmaticsLocal(
  text: string,
  concreteLexicon: string[] = [],
  maxChars?: number
): PragmaticsAnalysisResponse {
  const strippedEvents: string[] = [];
  let cleaned = text || "";

  // Strip zero-width watermarks (preserve emoji ZWJ \u200d)
  if (/[\u200b\u200c\ufeff\u2060]/.test(cleaned)) {
    cleaned = cleaned.replace(/[\u200b\u200c\ufeff\u2060]/g, "");
    strippedEvents.push("watermark_chars");
  }
  // Strip <thought> / <think> blocks
  if (/<(?:thought|think)>[\s\S]*?<\/(?:thought|think)>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<(?:thought|think)>[\s\S]*?<\/(?:thought|think)>/gi, "");
    strippedEvents.push("thinking_tags");
  }
  // Strip DSML / tool markup
  if (/<\|?DSML[\s\S]*?\|?>/i.test(cleaned)) {
    cleaned = cleaned.replace(/<\|?DSML[\s\S]*?\|?>/gi, "");
    strippedEvents.push("dsml_markup");
  }
  // Strip outer markdown fence wrapper
  const fence = cleaned.trim().match(/^```[a-zA-Z0-9_-]*\n([\s\S]*?)\n```$/);
  if (fence) {
    cleaned = fence[1];
    strippedEvents.push("outer_markdown_fence");
  }
  cleaned = cleaned.trim();

  let truncated = false;
  if (maxChars && maxChars > 0 && cleaned.length > maxChars) {
    cleaned = cleaned.slice(0, maxChars).trimEnd();
    truncated = true;
    strippedEvents.push("hard_max_chars");
  }

  const segments = (cleaned.match(/[^。！？!?\n]+[。！？!?]?/g) ?? [])
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    pragmatics: detectPragmaticsLocal(cleaned, concreteLexicon),
    boundary: {
      schema_version: "response-boundary/v1",
      cleaned_text: cleaned,
      segments,
      truncated,
      stripped_events: strippedEvents,
      audit: {
        raw_chars: (text || "").length,
        cleaned_chars: cleaned.length,
        segment_count: segments.length,
        raw_sha256: fnvHashHex(text || ""),
        cleaned_sha256: fnvHashHex(cleaned),
        changed: cleaned !== (text || "").trim(),
      },
    },
  };
}

// ── ContextWorkspace + Injection Fatigue + Evidence Boundary Simulator ──

export function renderEvidenceBlockLocal(ctx: EvidenceContextPayload, locale: Lang): string {
  const isZh = locale === "zh";
  const header = isZh ? "【时空与状态证据（仅供参考，禁止编造未知项）】" : "[Epistemic Evidence Context]";
  const guidance = isZh
    ? "当前证据可直接陈述；历史证据必须带时间限定；未知项必须留白，不得肯定或否定编造。"
    : "Use current evidence directly. Qualify historical evidence with its time. Leave unknowns unresolved; do not invent or deny them.";
  const secCur = isZh ? "[当前有效]" : "[Current Evidence]";
  const secHis = isZh ? "[历史记录]" : "[Historical Evidence]";
  const secUnk = isZh ? "[未知与待确认]" : "[Unknown]";
  const empty = isZh ? "(无)" : "(none)";

  const fmt = (items: EvidenceContextPayload["current"]) =>
    items.length
      ? items
          .map((item) => `- ${item.evidence_id}: ${item.text}${item.as_of ? ` (${item.as_of})` : ""}`)
          .join("\n")
      : empty;

  return [
    header,
    guidance,
    `${isZh ? "截至" : "As of"}: ${ctx.as_of}`,
    secCur,
    fmt(ctx.current),
    secHis,
    fmt(ctx.history),
    secUnk,
    fmt(ctx.unknown),
  ].join("\n");
}

function tokenize(text: string): Set<string> {
  const tokens = new Set<string>();
  for (const m of text.toLowerCase().matchAll(/[a-z0-9]{2,}|[\u4e00-\u9fff]{2,}/g)) {
    const t = m[0];
    if (/^[\u4e00-\u9fff]+$/.test(t) && t.length > 2) {
      for (let i = 0; i < t.length - 1; i++) tokens.add(t.slice(i, i + 2));
    } else {
      tokens.add(t);
    }
  }
  return tokens;
}

export function simulateWorkspaceLocal(req: SimulateRequest): SimulateResponse {
  // 1. Fact selection + canonical_key dedup + Injection Fatigue
  const queryTokens = tokenize(req.user_msg);
  const newestTs = Math.max(...req.fact_records.map((r) => r.created_at_ms || 0), 0);

  interface ScoredFact {
    id: string;
    text: string;
    canonical_key: string;
    score: number;
    overlap: number;
    multiplier: number;
    status: FactTraceRow["status"];
    priority: number;
  }

  const scored: ScoredFact[] = req.fact_records.map((r) => {
    const fTokens = tokenize(r.text);
    let overlap = 0;
    for (const t of queryTokens) {
      if (fTokens.has(t)) overlap += 1;
    }
    const ageHours = newestTs ? Math.max(0, (newestTs - (r.created_at_ms || 0)) / 3600000) : 0;
    const recency = Math.max(0, 1.5 - ageHours / 120);
    const kindBonus = r.channel.startsWith("pinned") ? 2.4 : 1.0;
    const baseScore = Math.max(0.5, overlap) + recency + (overlap > 0 ? kindBonus : 0.4);
    return {
      id: r.id,
      text: r.text,
      canonical_key: r.canonical_key || "",
      score: Number(baseScore.toFixed(3)),
      overlap: Math.max(1, overlap),
      multiplier: 1.0,
      status: "selected",
      priority: (r.channel.startsWith("pinned") ? 10 : 0) + baseScore,
    };
  });

  // Canonical winners
  const winners = new Map<string, ScoredFact>();
  for (const row of scored) {
    if (row.canonical_key.length >= 3) {
      const prev = winners.get(row.canonical_key);
      if (!prev || row.priority > prev.priority) winners.set(row.canonical_key, row);
    }
  }

  const decayActive = req.fatigue_enabled && !req.topic_reopen && !req.explicit_recall;
  let canonicalDuplicates = 0;
  const selectedTexts: string[] = [];

  for (const row of scored) {
    if (row.canonical_key.length >= 3 && winners.get(row.canonical_key) !== row) {
      row.status = "canonical_dedup";
      canonicalDuplicates += 1;
      continue;
    }
    if (decayActive) {
      const ledger = req.injection_ledger[row.id] ?? { seen: 0, consumed: 0 };
      const shadow = req.consumption_shadow[row.id] ?? { consumed: 0 };
      const consumed = Math.max(ledger.consumed || 0, shadow.consumed || 0);
      const seen = ledger.seen || 0;
      if (seen >= 5 && consumed === 0 && row.overlap < 3) {
        row.multiplier = 0.0;
        row.score = 0;
        row.status = "fatigue_cooled";
        continue;
      }
      if (seen >= 3 && consumed === 0) {
        row.multiplier = Number(Math.pow(0.65, Math.min(seen - 2, 6)).toFixed(3));
        row.score = Number((row.score * row.multiplier).toFixed(3));
      }
    }
    row.status = "selected";
    selectedTexts.push(row.text);
  }

  // 2. Build 12-layer ContextWorkspace map
  const blockMap = new Map<string, { text: string; pinned: boolean }>();
  for (const b of req.blocks) {
    if (!b.text.trim()) continue;
    const prev = blockMap.get(b.key);
    if (!prev) {
      blockMap.set(b.key, { text: b.text.trim(), pinned: Boolean(b.pinned) });
    } else {
      blockMap.set(b.key, { text: `${prev.text}\n\n${b.text.trim()}`, pinned: prev.pinned || Boolean(b.pinned) });
    }
  }
  if (selectedTexts.length > 0) {
    blockMap.set("fact_workspace", { text: selectedTexts.join("\n"), pinned: false });
  }

  const renderedEvidence = req.evidence_context
    ? renderEvidenceBlockLocal(req.evidence_context, req.locale)
    : "";
  if (renderedEvidence) {
    blockMap.set("on_demand_evidence", { text: renderedEvidence, pinned: false });
  }

  const orderedKeys = [
    ...LAYER_ORDER.filter((k) => blockMap.has(k)),
    ...[...blockMap.keys()].filter((k) => !(LAYER_ORDER as readonly string[]).includes(k)),
  ];

  // Tail-trim unpinned blocks when budget_chars > 0
  const activeKeys = [...orderedKeys];
  const trimmed: string[] = [];
  const totalLen = (ks: string[]) => ks.reduce((acc, k) => acc + (blockMap.get(k)?.text.length ?? 0), 0);

  if (req.budget_chars > 0) {
    for (let i = orderedKeys.length - 1; i >= 0; i--) {
      if (totalLen(activeKeys) <= req.budget_chars) break;
      const key = orderedKeys[i];
      if (!blockMap.get(key)?.pinned) {
        const idx = activeKeys.indexOf(key);
        if (idx >= 0) {
          activeKeys.splice(idx, 1);
          trimmed.unshift(key);
        }
      }
    }
  }

  const chars: Record<string, number> = {};
  for (const k of orderedKeys) chars[k] = blockMap.get(k)?.text.length ?? 0;

  const messages = [
    ...activeKeys.map((k) => ({ role: "system", content: blockMap.get(k)!.text })),
    { role: "user", content: req.user_msg },
  ];

  // 3. Prompt boundary checks
  const evidenceTrimmed = trimmed.includes("on_demand_evidence");
  const checks: BoundaryCheck[] = [
    {
      check: "prompt_boundary.evidence_present",
      axis: "grounding",
      stage: "prompt_boundary",
      status: req.evidence_context ? (evidenceTrimmed ? "fail" : "pass") : "not_applicable",
      reason: evidenceTrimmed ? "on_demand_evidence evicted by max_chars budget" : "",
    },
    {
      check: "prompt_boundary.no_oracle_leak",
      axis: "grounding",
      stage: "prompt_boundary",
      status: "pass",
      reason: "",
    },
    {
      check: "prompt_boundary.no_private_provenance",
      axis: "grounding",
      stage: "prompt_boundary",
      status: "pass",
      reason: "",
    },
  ];

  return {
    messages,
    trace: {
      layers: activeKeys,
      pinned: orderedKeys.filter((k) => blockMap.get(k)?.pinned),
      chars,
      trimmed,
      total_chars: totalLen(activeKeys),
      max_chars: req.budget_chars,
    },
    fact_trace: {
      candidate_count: scored.length,
      selected_count: scored.filter((r) => r.status === "selected").length,
      canonical_duplicate_count: canonicalDuplicates,
      fatigue_decayed_count: scored.filter((r) => r.multiplier > 0 && r.multiplier < 1).length,
      fatigue_cooled_count: scored.filter((r) => r.status === "fatigue_cooled").length,
      budget_dropped_count: 0,
      facts: scored.map((r) => ({
        id: r.id,
        status: r.status,
        score: r.score,
        fatigue_multiplier: r.multiplier,
        canonical_key: r.canonical_key,
      })),
    },
    rendered_evidence: renderedEvidence,
    contract_issues: [],
    boundary_summary: {
      status: evidenceTrimmed ? "fail" : "pass",
      checks,
    },
  };
}

// ── Exact IRR & EvalGen Validator Alignment (mirrors idiolect/evals/stats.py) ──

export function computeCohenKappaLocal(raterA: string[], raterB: string[]) {
  const n = raterA.length;
  if (n === 0 || n !== raterB.length) {
    return { n: 0, observed_agreement: null, expected_agreement: null, kappa: null };
  }
  const countsA: Record<string, number> = {};
  const countsB: Record<string, number> = {};
  let matches = 0;
  for (let i = 0; i < n; i++) {
    countsA[raterA[i]] = (countsA[raterA[i]] || 0) + 1;
    countsB[raterB[i]] = (countsB[raterB[i]] || 0) + 1;
    if (raterA[i] === raterB[i]) matches += 1;
  }
  let chance = 0;
  for (const [k, v] of Object.entries(countsA)) {
    chance += v * (countsB[k] || 0);
  }
  const po = matches / n;
  const pe = chance / (n * n);
  const denom = n * n - chance;
  return {
    n,
    observed_agreement: po,
    expected_agreement: pe,
    kappa: denom === 0 ? null : (n * matches - chance) / denom,
  };
}

export function computeFleissKappaLocal(ratingsByItem: string[][]) {
  const n = ratingsByItem.length;
  if (n === 0) return { n_items: 0, n_raters: 0, p_bar: null, p_e: null, kappa: null };
  const k = ratingsByItem[0].length;
  if (k < 2) return { n_items: n, n_raters: k, p_bar: null, p_e: null, kappa: null };
  const totals: Record<string, number> = {};
  let agreements = 0;
  for (const row of ratingsByItem) {
    const counts: Record<string, number> = {};
    for (const v of row) {
      counts[v] = (counts[v] || 0) + 1;
      totals[v] = (totals[v] || 0) + 1;
    }
    for (const c of Object.values(counts)) agreements += c * (c - 1);
  }
  const chance = Object.values(totals).reduce((s, c) => s + c * c, 0);
  const pe = chance / Math.pow(n * k, 2);
  const pBar = agreements / (n * k * (k - 1));
  return {
    n_items: n,
    n_raters: k,
    p_bar: pBar,
    p_e: pe,
    kappa: 1 - pe === 0 ? null : (pBar - pe) / (1 - pe),
  };
}

export function computeKrippendorffAlphaLocal(reliabilityData: Array<Array<string | null>>) {
  const units = reliabilityData[0]?.length ?? 0;
  const totals: Record<string, number> = {};
  let pairs = 0;
  let discord = 0;
  for (let u = 0; u < units; u++) {
    const counts: Record<string, number> = {};
    let m = 0;
    for (const rater of reliabilityData) {
      const val = rater[u];
      if (val !== null && val !== undefined) {
        counts[val] = (counts[val] || 0) + 1;
        m += 1;
      }
    }
    if (m < 2) continue;
    for (const [k, v] of Object.entries(counts)) totals[k] = (totals[k] || 0) + v;
    pairs += (m * (m - 1)) / 2;
    const sumSq = Object.values(counts).reduce((s, v) => s + v * v, 0);
    discord += (m * m - sumSq) / (m - 1);
  }
  const total = Object.values(totals).reduce((s, v) => s + v, 0);
  if (total < 2) {
    return { n_units: units, n_pairs: pairs, observed_disagreement: null, expected_disagreement: null, alpha: null };
  }
  const doVal = discord / total;
  const sumSqAll = Object.values(totals).reduce((s, v) => s + v * v, 0);
  const deVal = (total * total - sumSqAll) / (total * (total - 1));
  return {
    n_units: units,
    n_pairs: pairs,
    observed_disagreement: doVal,
    expected_disagreement: deVal,
    alpha: deVal === 0 ? null : 1 - doVal / deVal,
  };
}

export function computeValidatorAlignmentLocal(
  human: Record<string, string>,
  auto: Record<string, string>,
  positive = "fail"
): IrrMetrics["alignment"] {
  const keys = new Set([...Object.keys(human), ...Object.keys(auto)]);
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  const hBool: string[] = [];
  const aBool: string[] = [];
  for (const k of keys) {
    const h = human[k];
    const a = auto[k];
    if ((h === "pass" || h === "fail") && (a === "pass" || a === "fail")) {
      const hp = h === positive;
      const ap = a === positive;
      hBool.push(hp ? "1" : "0");
      aBool.push(ap ? "1" : "0");
      if (hp && ap) tp++;
      else if (!hp && ap) fp++;
      else if (!hp && !ap) tn++;
      else fn++;
    }
  }
  const n = tp + fp + tn + fn;
  const tpr = tp + fn > 0 ? tp / (tp + fn) : null;
  const tnr = tn + fp > 0 ? tn / (tn + fp) : null;
  const precision = tp + fp > 0 ? tp / (tp + fp) : null;
  const f1 = 2 * tp + fp + fn > 0 ? (2 * tp) / (2 * tp + fp + fn) : null;
  return {
    tp,
    fp,
    tn,
    fn,
    tpr,
    tnr,
    precision,
    recall: tpr,
    f1,
    accuracy: n > 0 ? (tp + tn) / n : null,
    cohens_kappa: computeCohenKappaLocal(hBool, aBool).kappa,
    n_compared: n,
    n_skipped: keys.size - n,
  };
}
