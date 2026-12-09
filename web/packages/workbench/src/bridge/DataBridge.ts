import { STATIC_SELFTEST } from "../data/fixtures";
import {
  analyzePragmaticsLocal,
  computeCohenKappaLocal,
  computeFleissKappaLocal,
  computeKrippendorffAlphaLocal,
  computeValidatorAlignmentLocal,
  simulateWorkspaceLocal,
} from "../engine/simulator";
import type {
  AdjudicationAnswer,
  AdjudicationQueue,
  BridgeMode,
  HealthResponse,
  IrrMetrics,
  MountedQueueItem,
  PragmaticsAnalysisResponse,
  ReviewDocument,
  ReviewIdentity,
  SelftestResult,
  SimulateRequest,
  SimulateResponse,
} from "../types";

interface RawPythonLayerTrace {
  key: string;
  chars: number;
  pinned?: boolean;
  kept?: boolean;
}

function normalizeSimulateResponse(raw: Record<string, unknown>): SimulateResponse {
  const rawTrace = (raw.trace as Record<string, unknown> | undefined) ?? {};
  const rawLayers = rawTrace.layers;

  let activeLayers: string[] = [];
  let pinnedLayers: string[] = [];
  const chars: Record<string, number> = {};
  let trimmed: string[] = Array.isArray(rawTrace.trimmed)
    ? rawTrace.trimmed.map((k) => String(k))
    : [];

  if (Array.isArray(rawLayers) && rawLayers.length > 0 && typeof rawLayers[0] === "object" && rawLayers[0] !== null) {
    // Native Python ContextWorkspace.assemble() trace format:
    // { max_chars, layers: [{key, chars, pinned, kept}], trimmed, system_chars }
    for (const entry of rawLayers as RawPythonLayerTrace[]) {
      const key = String(entry.key ?? "");
      if (!key) continue;
      chars[key] = Number(entry.chars ?? 0);
      if (entry.pinned) pinnedLayers.push(key);
      if (entry.kept !== false && !trimmed.includes(key)) {
        activeLayers.push(key);
      } else if (entry.kept === false && !trimmed.includes(key)) {
        trimmed.push(key);
      }
    }
  } else {
    activeLayers = Array.isArray(rawLayers) ? rawLayers.map((k) => String(k)) : [];
    pinnedLayers = Array.isArray(rawTrace.pinned) ? rawTrace.pinned.map((k) => String(k)) : [];
    const rawChars = rawTrace.chars as Record<string, unknown> | undefined;
    if (rawChars && typeof rawChars === "object") {
      for (const [k, v] of Object.entries(rawChars)) {
        chars[k] = Number(v ?? 0);
      }
    }
  }

  const totalChars =
    typeof rawTrace.system_chars === "number"
      ? rawTrace.system_chars
      : typeof rawTrace.total_chars === "number"
        ? rawTrace.total_chars
        : activeLayers.reduce((sum, k) => sum + (chars[k] ?? 0), 0);

  const rawFactTrace = (raw.fact_trace as Record<string, unknown> | undefined) ?? {};
  const rawBoundary = (raw.boundary_summary as Record<string, unknown> | undefined) ?? {};

  return {
    messages: Array.isArray(raw.messages)
      ? (raw.messages as Array<{ role: string; content: string }>)
      : [],
    trace: {
      layers: activeLayers,
      pinned: pinnedLayers,
      chars,
      trimmed,
      total_chars: totalChars,
      max_chars: Number(rawTrace.max_chars ?? 0),
    },
    fact_trace: {
      candidate_count: Number(rawFactTrace.candidate_count ?? 0),
      selected_count: Number(rawFactTrace.selected_count ?? 0),
      canonical_duplicate_count: Number(rawFactTrace.canonical_duplicate_count ?? 0),
      fatigue_decayed_count: Number(rawFactTrace.fatigue_decayed_count ?? 0),
      fatigue_cooled_count: Number(rawFactTrace.fatigue_cooled_count ?? 0),
      budget_dropped_count: Number(rawFactTrace.budget_dropped_count ?? 0),
      facts: Array.isArray(rawFactTrace.facts) ? (rawFactTrace.facts as SimulateResponse["fact_trace"]["facts"]) : [],
    },
    rendered_evidence: typeof raw.rendered_evidence === "string" ? raw.rendered_evidence : "",
    contract_issues: Array.isArray(raw.contract_issues)
      ? (raw.contract_issues as SimulateResponse["contract_issues"])
      : [],
    boundary_summary: {
      status: (rawBoundary.status as SimulateResponse["boundary_summary"]["status"]) ?? "pass",
      checks: Array.isArray(rawBoundary.checks)
        ? (rawBoundary.checks as SimulateResponse["boundary_summary"]["checks"])
        : [],
    },
  };
}

export class DataBridge {
  private mode: BridgeMode;
  private baseUrl: string;
  private health: HealthResponse | null = null;

  constructor(initialMode: BridgeMode = "static", baseUrl = "") {
    this.mode = initialMode;
    this.baseUrl = baseUrl.replace(/\/$/, "");
  }

  getMode(): BridgeMode {
    return this.mode;
  }

  getHealth(): HealthResponse | null {
    return this.health;
  }

  async detectLiveBackend(): Promise<{ mode: BridgeMode; health: HealthResponse | null }> {
    if (this.mode === "static" && typeof window !== "undefined") {
      const host = window.location.hostname;
      if (host !== "127.0.0.1" && host !== "localhost" && !this.baseUrl) {
        return { mode: "static", health: null };
      }
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1400);
      const res = await fetch(`${this.baseUrl}/api/health`, {
        method: "GET",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as HealthResponse;
        if (data && data.ok) {
          this.mode = "live";
          this.health = data;
          return { mode: "live", health: data };
        }
      }
    } catch {
      // Static Playground fallback
    }
    this.mode = "static";
    this.health = null;
    return { mode: "static", health: null };
  }

  async simulateWorkspace(req: SimulateRequest): Promise<SimulateResponse> {
    if (this.mode === "live") {
      const res = await fetch(`${this.baseUrl}/api/workspace/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(req),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(`Live workspace simulation failed (${res.status}): ${err.error || res.statusText}`);
      }
      return normalizeSimulateResponse((await res.json()) as Record<string, unknown>);
    }
    return simulateWorkspaceLocal(req);
  }

  async runSelftest(): Promise<SelftestResult> {
    if (this.mode === "live") {
      const res = await fetch(`${this.baseUrl}/api/selftest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(`Live selftest failed (${res.status}): ${err.error || res.statusText}`);
      }
      const live = (await res.json()) as SelftestResult;
      const enMutants = new Map(STATIC_SELFTEST.mutants.map((m) => [m.mutant_id, m.description_en]));
      const enControls = new Map(STATIC_SELFTEST.controls.map((c) => [c.control_id, c.description_en]));
      return {
        ...live,
        mutants: live.mutants.map((m) => ({
          ...m,
          description_en: enMutants.get(m.mutant_id) || m.description,
        })),
        controls: live.controls.map((c) => ({
          ...c,
          description_en: enControls.get(c.control_id) || c.description,
        })),
      };
    }
    return STATIC_SELFTEST;
  }

  async analyzePragmatics(
    text: string,
    concreteLexicon: string[],
    maxChars?: number
  ): Promise<PragmaticsAnalysisResponse> {
    if (this.mode === "live") {
      const res = await fetch(`${this.baseUrl}/api/pragmatics/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          concrete_lexicon: concreteLexicon,
          ...(maxChars && maxChars > 0 ? { max_chars: maxChars } : {}),
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(`Live pragmatics analysis failed (${res.status}): ${err.error || res.statusText}`);
      }
      return (await res.json()) as PragmaticsAnalysisResponse;
    }
    return analyzePragmaticsLocal(text, concreteLexicon, maxChars);
  }

  async computeIrr(
    raterA: string[],
    raterB: string[],
    completeTriplets: string[][],
    reliabilityMatrix: Array<Array<string | null>>,
    humanMap: Record<string, string>,
    autoMap: Record<string, string>
  ): Promise<IrrMetrics> {
    if (this.mode === "live") {
      const [cohenRes, fleissRes, krippRes] = await Promise.all([
        fetch(`${this.baseUrl}/api/review/irr`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rater_a: raterA, rater_b: raterB }),
        }),
        fetch(`${this.baseUrl}/api/review/irr`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ratings_by_item: completeTriplets, categories: ["pass", "fail"] }),
        }),
        fetch(`${this.baseUrl}/api/review/irr`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reliability_data: reliabilityMatrix, level: "nominal" }),
        }),
      ]);
      if (!cohenRes.ok || !fleissRes.ok || !krippRes.ok) {
        const status = !cohenRes.ok ? cohenRes.status : !fleissRes.ok ? fleissRes.status : krippRes.status;
        throw new Error(`Live IRR calculation failed (HTTP ${status})`);
      }
      return {
        cohen: await cohenRes.json(),
        fleiss: await fleissRes.json(),
        krippendorff: await krippRes.json(),
        alignment: computeValidatorAlignmentLocal(humanMap, autoMap),
      };
    }
    return {
      cohen: computeCohenKappaLocal(raterA, raterB),
      fleiss: computeFleissKappaLocal(completeTriplets),
      krippendorff: computeKrippendorffAlphaLocal(reliabilityMatrix),
      alignment: computeValidatorAlignmentLocal(humanMap, autoMap),
    };
  }

  async fetchAdjudicationQueue(): Promise<AdjudicationQueue | null> {
    if (this.mode === "static") return null;
    const response = await fetch(`${this.baseUrl}/api/adjudication/queue`, { cache: "no-store" });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GET /api/adjudication/queue (HTTP ${response.status})`);
    const queue = await response.json();
    if (!queue || typeof queue.run_id !== "string" || !queue.run_id || !Array.isArray(queue.items)) {
      throw new Error("Invalid adjudication queue");
    }
    const ids = new Set<string>();
    const items = queue.items.map((item: MountedQueueItem) => {
      if (!item || ![item.id, item.task_id, item.check, item.actor, item.suite, item.user, item.reply]
        .every((field) => typeof field === "string") || !/^[a-f0-9]{64}$/.test(item.raw_sha256) ||
        !Array.isArray(item.evidence_summary) || ids.has(item.id)) {
        throw new Error("Invalid adjudication queue item");
      }
      ids.add(item.id);
      const { id, task_id, check, actor, suite, user, reply, raw_sha256, evidence_summary } = item;
      return { id, task_id, check, actor, suite, user, reply, raw_sha256, evidence_summary };
    });
    return { run_id: queue.run_id, items };
  }

  private async postReview<T>(path: string, payload: unknown): Promise<T> {
    if (this.mode !== "live") throw new Error("A live adjudication server is required");
    const response = await fetch(this.baseUrl + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(`${path} (HTTP ${response.status}): ${error.error || response.statusText}`);
    }
    return response.json();
  }

  revealAdjudicationAnswer(payload: ReviewIdentity & { task_id: string; check: string }) {
    return this.postReview<AdjudicationAnswer>("/api/adjudication/reveal", payload);
  }

  saveLabels(payload: ReviewIdentity & { labels: ReviewDocument }) {
    return this.postReview<{ saved_path: string; count: number; sha256: string }>("/api/labels/save", payload);
  }

  async saveAdjudication(
    labelsDocument: Record<string, unknown>,
    autoVerdicts: Record<string, string>,
    experimentId = "studio-review",
    filename = "labels.json"
  ): Promise<{ mode: BridgeMode; saved_path?: string; sha256?: string }> {
    if (this.mode === "live") {
      const res = await fetch(`${this.baseUrl}/api/review/adjudicate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labels: labelsDocument,
          auto_verdicts: autoVerdicts,
          experiment_id: experimentId,
          filename,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Save failed" }));
        throw new Error(err.error || "Save failed");
      }
      const data = await res.json();
      return { mode: "live", saved_path: data.saved_path, sha256: data.sha256 };
    }
    this.downloadLabels(labelsDocument, filename);
    return { mode: "static" };
  }

  downloadLabels(labelsDocument: Record<string, unknown>, filename = "labels.json"): void {
    if (typeof window !== "undefined") {
      const blob = new Blob([JSON.stringify(labelsDocument, null, 2) + "\n"], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }
  }
}
