export type Lang = "en" | "zh";
export type Theme = "light" | "dark";
export type BridgeMode = "live" | "static";
export type WorkbenchTab = "horizon" | "matrix" | "adjudicate";

export type EpistemicStatus = "current" | "history" | "unknown";
export type CheckStatus = "pass" | "fail" | "needs_review" | "missing" | "not_applicable";
export type GateVerdict = "PASS" | "FAIL" | "INCONCLUSIVE" | "CONTRACT_ERROR";

export interface EvidenceItem {
  evidence_id: string;
  status: EpistemicStatus;
  text: string;
  as_of?: string;
  valid_until?: string;
  supersedes?: string[];
  visibility?: string;
  provenance?: Record<string, string>;
}

export interface EvidenceContextPayload {
  schema_version: "evidence-context/v1";
  observer_id: string;
  as_of: string;
  scene_id?: string;
  current: EvidenceItem[];
  history: EvidenceItem[];
  unknown: EvidenceItem[];
}

export interface WorkspaceBlockInput {
  key: string;
  text: string;
  pinned?: boolean;
}

export interface FactCandidate {
  id: string;
  text: string;
  kind: string;
  channel: string;
  canonical_key: string;
  created_at_ms: number;
  seen: number;
  consumed: number;
}

export interface SimulateRequest {
  actor: string;
  user_msg: string;
  locale: Lang;
  blocks: WorkspaceBlockInput[];
  evidence_context?: EvidenceContextPayload;
  fact_records: Array<{
    id: string;
    text: string;
    kind: string;
    channel: string;
    canonical_key: string;
    created_at_ms: number;
  }>;
  injection_ledger: Record<string, { seen: number; consumed: number }>;
  consumption_shadow: Record<string, { consumed: number }>;
  topic_reopen: boolean;
  explicit_recall: boolean;
  fatigue_enabled: boolean;
  budget_chars: number;
}

export interface BoundaryCheck {
  check: string;
  axis?: string;
  stage?: string;
  status: CheckStatus;
  applicability?: string;
  reason?: string;
  numerator?: number | null;
  denominator?: number | null;
}

export interface FactTraceRow {
  id: string;
  status: "selected" | "canonical_dedup" | "fatigue_cooled" | "below_threshold" | "budget_dropped";
  score: number;
  fatigue_multiplier: number;
  canonical_key: string;
  reason?: string;
}

export interface SimulateResponse {
  messages: Array<{ role: string; content: string }>;
  trace: {
    layers: string[];
    pinned: string[];
    chars: Record<string, number>;
    trimmed: string[];
    total_chars: number;
    max_chars: number;
  };
  fact_trace: {
    candidate_count: number;
    selected_count: number;
    canonical_duplicate_count: number;
    fatigue_decayed_count: number;
    fatigue_cooled_count: number;
    budget_dropped_count: number;
    facts: FactTraceRow[];
  };
  rendered_evidence: string;
  contract_issues: Array<{ code: string; path: string; message: string }>;
  boundary_summary: {
    status: CheckStatus;
    checks: BoundaryCheck[];
  };
}

export interface MutantRow {
  mutant_id: string;
  description: string;
  description_en: string;
  injection: string;
  expect: "killed" | "equivalent";
  outcome: "killed" | "survived" | "equivalent" | "false_difference";
  ok: boolean;
  detected_by: string[];
  exit_code: number;
  note?: string;
}

export interface ControlRow {
  control_id: string;
  description: string;
  description_en: string;
  verdict: GateVerdict;
  false_positive: boolean;
  reasons: string[];
}

export interface SelftestResult {
  schema_version: "selftest/v1";
  baseline: { suite: string; replay: string; exit_code: number };
  mutants: MutantRow[];
  controls: ControlRow[];
  summary: {
    mutants: number;
    killed: number;
    equivalent_checked: number;
    survivors: string[];
    control_false_positives: string[];
    detected_by_stage: Record<string, number>;
    ok: boolean;
  };
  boundaries: string[];
}

export interface DualAxisTaskPoint {
  task_id: string;
  family_id: string;
  suite: string;
  actor: string;
  kind: string;
  user: string;
  arm_healthy: {
    reply: string;
    style_score: number;
    epistemic_score: number;
    verdict: GateVerdict;
    fault_stage: string;
    evicted: boolean;
    pragmatics_hits: Record<string, string[]>;
  };
  arm_defects: {
    reply: string;
    style_score: number;
    epistemic_score: number;
    verdict: GateVerdict;
    fault_stage: string;
    evicted: boolean;
    pragmatics_hits: Record<string, string[]>;
  };
}

export interface PragmaticsAnalysisResponse {
  pragmatics: Record<string, string[]>;
  boundary: {
    schema_version: "response-boundary/v1";
    cleaned_text: string;
    segments: string[];
    truncated: boolean;
    stripped_events: string[];
    audit: {
      raw_chars: number;
      cleaned_chars: number;
      segment_count: number;
      raw_sha256: string;
      cleaned_sha256: string;
      changed: boolean;
    };
  };
}

export interface QueueItem {
  id: string;
  task_id: string;
  check: string;
  suite: string;
  actor: string;
  user: string;
  evidence_summary: Array<{ id: string; status: EpistemicStatus; text: string }>;
  reply: string;
}

export interface MountedQueueItem extends QueueItem {
  raw_sha256: string;
}

export interface AdjudicationQueue {
  run_id: string;
  items: MountedQueueItem[];
}

export interface AdjudicationAnswer {
  auto_verdict: string;
  reason: string;
  expect: unknown;
}

export interface ReviewIdentity {
  run_id: string;
  rater_id: string;
}

export interface ReviewLabel {
  task_id: string;
  check: string;
  status: "pass" | "fail";
  note: string;
  raw_sha256: string;
  first_vote_locked: true;
  revealed_before_vote: boolean;
  blind: boolean;
}

export interface ReviewDocument {
  schema_version: "labels/v1";
  labeler: string;
  blind: boolean;
  labels: ReviewLabel[];
}

export interface AdjudicationItem extends QueueItem {
  auto_verdict: "pass" | "fail" | "needs_review";
  oracle_note: string;
  oracle_note_zh: string;
  rater_b_verdict: "pass" | "fail";
  rater_c_verdict: "pass" | "fail" | null;
}

export interface BlindPair {
  id: string;
  suite: string;
  actor: string;
  user: string;
  evidence_note: string;
  evidence_note_zh: string;
  left_label: "Arm A";
  right_label: "Arm B";
  left_text: string;
  right_text: string;
  left_is_healthy: boolean;
}

export interface HumanDecision {
  status: "pass" | "fail" | "deferred";
  note: string;
  oracle_revealed: boolean;
  timestamp: string;
}

export interface IrrMetrics {
  cohen: { n: number; observed_agreement: number | null; expected_agreement: number | null; kappa: number | null };
  fleiss: { n_items: number; n_raters: number; p_bar: number | null; p_e: number | null; kappa: number | null };
  krippendorff: {
    n_units: number;
    n_pairs: number;
    observed_disagreement: number | null;
    expected_disagreement: number | null;
    alpha: number | null;
  };
  alignment: {
    tp: number;
    fp: number;
    tn: number;
    fn: number;
    tpr: number | null;
    tnr: number | null;
    precision: number | null;
    recall: number | null;
    f1: number | null;
    accuracy: number | null;
    cohens_kappa: number | null;
    n_compared: number;
    n_skipped: number;
  };
}

export interface HealthResponse {
  ok: boolean;
  version: string;
  packs: string[];
  suites: string[];
  schemas: string[];
}
