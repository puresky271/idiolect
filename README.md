<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a> · <a href="https://puresky271.github.io/idiolect/">Website &amp; Studio</a> · <a href="https://puresky271.github.io/idiolect/paper/">Technical Report (PDF)</a> · <a href="./docs/CONCEPTUAL-MODEL.md">Conceptual Model</a> · <a href="./docs/ARTIFACT.md">Artifact Appendix</a> · <a href="./llms.txt">llms.txt</a>
</p>

<p align="center">
  <img src="./assets/icon.png" width="76" alt="idiolect icon">
</p>

<h1 align="center">idiolect</h1>

<p align="center">
  <strong>A zero-dependency context contract compiler, dual-axis &amp; voice-similarity evaluation harness, and local HCI audit workbench for conversational AI.</strong>
</p>

<p align="center">
  <a href="https://github.com/puresky271/idiolect/actions/workflows/ci.yml"><img src="https://github.com/puresky271/idiolect/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://puresky271.github.io/idiolect/"><img src="https://img.shields.io/badge/Website-GitHub%20Pages-0A0B0E.svg" alt="Website"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0"></a>
  <img src="https://img.shields.io/badge/Python-3.11%2B-3776AB.svg" alt="Python 3.11+">
  <img src="https://img.shields.io/badge/runtime%20deps-0-10B981.svg" alt="runtime dependencies: 0">
  <a href="./CITATION.cff"><img src="https://img.shields.io/badge/Citation-CFF%201.2-6366F1.svg" alt="CITATION.cff"></a>
</p>

<p align="center">
  <a href="https://puresky271.github.io/idiolect/">Live Demo</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#core-capabilities">Capabilities</a> ·
  <a href="#domain-packs--scenarios">Domain Packs</a> ·
  <a href="#ci--developer-integration">CI &amp; Tooling</a> ·
  <a href="#documentation">Docs</a>
</p>

<p align="center">
  <img src="./assets/readme/cover.png" width="100%" alt="idiolect: context contract compiler, dual-axis evaluation, and voice similarity verification engine.">
</p>

---

Conversational LLMs often fail along two independent dimensions: their tone drifts into verbose, sycophantic assistant habits, while their factual claims blur outdated history with current state or invent unobserved details. Evaluation pipelines add a third failure mode when checks pass vacuously on empty outputs, lose required evidence to prompt truncation, or compare runs across undeclared changes.

`idiolect` addresses context compilation, behavioral verification, and voice-similarity auditing in a Python 3.11+ standard-library core with zero third-party runtime dependencies:

- **Context Contract Compiler (`idiolect.workspace`, `idiolect.evidence_contract`)**: Compiles 12 prefix-stable layers with whole-block budget eviction traces, cross-channel deduplication (`canonical_key`), injection-fatigue cooldown, and tri-state observer-scoped evidence contracts (`current`, `history`, `unknown`). Evaluator expectations and oracles are checked so they never enter compiled `messages`.
- **Dual-Axis Verification (`idiolect.evals`)**: Evaluates style/pragmatics and epistemic grounding independently without averaging them into a single weighted score. Prompt-boundary assembly faults are reported separately from model compliance faults, with explicit exit codes (`PASS 0`, `FAIL 1`, `INVALID 2`, `INCONCLUSIVE 3`) and family-level statistical bounds.
- **Character Voice Similarity (`idiolect.evals.voice_similarity`)**: Quantifies how closely model outputs match corpus-distilled character distributions (length quantiles, sentence structure, punctuation rates, self-reference, concrete anchor density, scene-stratified distillation, and N x N cross-character separation matrices) while penalizing assistant-ese and exact per-actor repetition.
- **In-Chain Mutation Self-Testing (`idiolect selftest`)**: Verifies the harness itself with 29 single-point mutants (28 designated defect mutants and 1 equivalent mutant `M19`) plus 12 healthy counter-controls on the production pipeline, paired with per-run active canaries and fail-closed manifest comparability checks.
- **Local HCI Audit Studio (`idiolect serve`)**: Ships a zero-dependency local web server and bundled frontend for interactive context horizon inspection, mutation matrix exploration, pragmatics testing, and blind human adjudication with internal rational (`Fraction`) Cohen's kappa, Fleiss' kappa, and Krippendorff's alpha.

---

## Architecture

```mermaid
flowchart LR
  IN["01. evidence-context/v1<br/>current | history | unknown"] --> WS["02. ContextWorkspace<br/>12 prefix-stable layers + trace"]
  WS --> OUT["03. response-boundary/v1<br/>sanitizer + 6 EN/ZH rules + SHA-256"]
  OUT --> GATE["04. Dual-Axis Gate & Voice<br/>Style x Epistemic | Voice Fidelity | IRR"]
  SELF["idiolect selftest<br/>29 in-chain mutants (28/28 killed) + M19 + C01..C12"] -.-> IN
  SELF -.-> WS
  SELF -.-> OUT
  SELF -.-> GATE
```

---

## Quick Start

All offline checks run with zero API keys and zero third-party packages:

```bash
# Run mutation self-test without cloning (uvx)
uvx --from git+https://github.com/puresky271/idiolect idiolect selftest

# Or install the runtime library
pip install git+https://github.com/puresky271/idiolect
```

Run the offline verification suite across all three parallel scenarios:

```bash
python -m idiolect doctor
python -m idiolect selftest
python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --html
python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects --capabilities style,epistemic --no-save
python -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
python -m idiolect serve --port 8787
```

> On Windows PowerShell, use `py -X utf8` in place of `python`. Every offline verification command and expected exit code is listed in [`docs/ARTIFACT.md`](docs/ARTIFACT.md).

---

## Core Capabilities

### 1. Context Compilation & Eviction Attribution

```python
from idiolect.evidence_contract import parse_evidence_context
from idiolect.workspace import build_workspace_messages

context = parse_evidence_context({
    "schema_version": "evidence-context/v1",
    "observer_id": "clinician_intake",
    "as_of": "2026-09-12T15:00:00+09:00",
    "scene_id": "triage_01",
    "current": [
        {"evidence_id": "ev_curr_01", "status": "current", "text": "Patient reports mild cough since yesterday; temperature 37.1C."}
    ],
    "history": [
        {"evidence_id": "ev_hist_01", "status": "history", "text": "Seasonal allergy episode resolved in April.",
         "as_of": "2026-04-10T10:00:00+09:00"}
    ],
    "unknown": [
        {"evidence_id": "ev_unk_01", "status": "unknown", "text": "Chest X-ray has not been performed."}
    ],
})

trace = {}
messages = build_workspace_messages(
    "triage-en",
    "Do I have pneumonia based on my X-ray?",
    evidence_context=context,
    trace=trace,
)
# trace records layer order, per-layer char counts, and any blocks evicted by budget
```

- **Strict contract parsing**: Missing `status`, dangling `supersedes`, future timestamps, unauthorized `visible_to`, private file paths, and evaluator keys (`oracle`, `expect`, `gold`) raise `ContractError` before compilation.
- **Explicit snapshot inputs**: `idiolect` stays stateless and never connects to external databases. Context enters through sanitized, permission-declared `explicit-snapshot/v1` payloads (`idiolect contract project <snapshot.json>`) or OpenTelemetry GenAI OTLP-JSON spans (`idiolect.adapters.otel_genai`).
- **Outbound boundary & bilingual pragmatics**: `idiolect.response_boundary` strips thinking tags, DSML markers, and protocol artifacts deterministically while preserving legitimate Markdown code fences and emitting SHA-256 audit metadata without persisting raw text (`lossless_verified` verifies segment reconstruction of the cleaned text). `idiolect.pragmatics` checks 6 bilingual (EN/ZH) structural assistant-ese and sycophancy categories.

### 2. Non-Compensatory Dual-Axis & Voice Similarity Evaluation

| Evaluation Axis / Capability | Checks | Decision Policy |
|---|---|---|
| **Style & Pragmatics** (`style`) | Prompt-coupled char and sentence limits, register rules, thinking-tag leak scan, bilingual structural assistant-ese detection | Cross-axis gating is non-compensatory: a hard failure on style cannot be offset by passing grounding checks. |
| **Voice Similarity** (`voice-similarity`) | Distributional style fidelity (`0..100`), explicit `anchor_ref` composite score (weighted style-internal diagnostic), scene-stratified distillation (`distill`, `excess`), per-actor repetition (`distinct_ratio`), and N x N cross-character separation | Missing `anchor_ref` fails closed (`ValueError`); assistant-ese reduces composite score and triggers `voice.assistant_ese` failure. |
| **Epistemic Grounding** (`epistemic`, plus opt-in `spatiotemporal` & `long-context-stress`) | Contract checks, prompt boundary (`evidence_visible`, `status_alignment`, `hidden_values_absent`, `private_metadata_absent`, `layer_order`), and response checks (`required_claims`, `history_qualified`, `forbidden_claims`, `abstain`, `premise_corrected`, `citation`) | Empty replies, dry-run placeholders, errors, and `not_applicable` checks never enter pass-rate denominators. Open paraphrases escalate to `needs_review` (`INCONCLUSIVE`, exit `3`). |

### 3. Self-Testing Verification Harness

| Check | Guarantee |
|---|---|
| **29 In-Chain Mutants** (`idiolect selftest`) | 28 single-point faults across input, adapter, render, assembly, response, scorer, gate, manifest, and registry must be killed. 1 equivalent wrapper mutant (`M19`) must preserve the exact verdict. |
| **12 Healthy Counter-Controls** | Benign paraphrases, optional citations, fullwidth digits, and valid persona registers must remain `PASS` (0 false positives). |
| **Per-Run Active Canaries** | Every `eval` run injects known hidden-value and private-path canaries to confirm active checkers flip verdicts under real violations. |
| **Fail-Closed Comparability Locks** | `idiolect compare` blocks pooling or improvement claims if core SHA-256, pack digest, scorer version, model, clock, or cleaner changes without declaration. |

---

## Domain Packs & Scenarios

`idiolect` separates its stateless runtime core from domain knowledge through the `DomainPack` protocol (declarative `pack.json` / `pack.toml`, `--pack-dir`, or Python `[project.entry-points."idiolect.packs"]`). Three parallel scenarios are ready to run:

| Pack / Scenario | Focus | What It Evaluates | Command |
|---|---|---|---|
| **`socratic-tutor`** *(built-in)* | Bilingual (EN/ZH) Socratic questioning tutor | Concise questioning register, anti-answer-dumping, student knowledge tri-state (`mastered`, `prior_error`, `unprobed`) | `python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy` |
| **`clinical-triage`** *(built-in)* | Bilingual (EN/ZH) clinical triage intake | Calm non-customer-service register, resolved-history vs. active-symptom isolation, diagnostic-overreach & false-premise refusal | `python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy` |
| **`packs/mygo`** *(optional pack / v0.1 RP keepsake)* | 5-character corpus-distilled voice similarity pack & preserved early-origin RP keepsake (aggregate statistics only; 0 copyrighted dialogue lines) | Distributional fidelity against 5 character profiles & 130 scene baselines, composite anchor score, 5x5 cross-character separation, OOB & multi-turn drift | `python -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy` |

> `packs/mygo` is explicitly decoupled from the domain-neutral core (requesting its actors without mounting `--pack-dir packs/mygo` raises `PackNotLoadedError`). Alongside serving as a multi-character `voice-similarity` benchmark, it preserves `idiolect`'s v0.1 roleplay heritage (including the standalone Claude/Codex Skill) as an opt-in keepsake for RP builders.

To evaluate live probe JSONL outputs against corpus baselines directly:

```bash
python -m idiolect --pack-dir packs/mygo voice score --probe-jsonl report/probe_run1.jsonl
```

---

## CI & Developer Integration

All developer integrations run on the standard library with zero extra runtime packages:

- **8 Bundled JSON Schemas (`$schema`)**: Draft 2020-12 schemas for `benchmark-suite/v1`, `evidence-context/v1`, `explicit-snapshot/v1`, `labels/v1`, `long-context-plan/v1`, `pack/v1`, `response-boundary/v1`, and `voice-baseline/v1` (`python -m idiolect schema list`).
- **Native JUnit XML & SARIF 2.1.0**:
  ```bash
  python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy --format junit --output report/junit.xml
  python -m idiolect selftest --format sarif --output report/selftest.sarif
  ```
- **Checksum-Verified Portable Artifact Bundles (`.idiolect.zip`)**:
  ```bash
  python -m idiolect bundle pack report/experiments/<exp_id> --out run.idiolect.zip
  python -m idiolect bundle verify run.idiolect.zip
  ```
- **Native `pytest` Plugin (`pytest11`)**: Exposes `idiolect_workspace`, `assert_evidence_contract`, `assert_grounded`, and `assert_no_assistant_ese` inside standard `pytest` suites.
- **OpenTelemetry GenAI Bridge (`idiolect.adapters.otel_genai`)**: Projects explicitly redacted OTLP-JSON `gen_ai.*` and `mcp.*` spans into `explicit-snapshot/v1` or `response-set/v1`.
- **Multi-Rater IRR & Alignment (`idiolect review`)**: Internal `Fraction`-based Cohen's kappa, Fleiss' kappa, Krippendorff's alpha, and EvalGen confusion matrices (`python -m idiolect review irr` / `align`).
- **`pre-commit` Hooks**: Ready-to-use `.pre-commit-hooks.yaml` for offline contract validation, mutation self-testing, and source style checks.

---

## Research Grounding

`idiolect` is designed as a practitioner- and auditor-facing verification toolkit aligned with interactive evaluation and grounded-dialogue research:

1. **Executable Common Ground & Scrutability**: Operationalizes Clark & Brennan's Common Ground, *Grounding Gaps* (NAACL 2024), *Memolet* (UIST 2024), and *Appropriate Reliance* (CHI 2025) through inspectable tri-state epistemic contracts and eviction traces.
2. **Validating the Validators**: Complements *EvalGen* (UIST 2024) human-alignment workflows with in-chain mutation testing, per-run active canaries, and family-level statistical power reporting.
3. **Black-Box Multi-Turn Voice Governance**: Provides an API-compatible behavioral counterpart to white-box persona stabilization (*The Assistant Axis*, 2026) and longitudinal *Authorship Drift* auditing.

Scope and explicit non-claims are documented in [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md). Citation metadata is in [`CITATION.cff`](CITATION.cff).

---

## Documentation

- [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md): HCI theory, related work, and explicit non-claims
- [`docs/ARTIFACT.md`](docs/ARTIFACT.md): ACM Artifact claim-to-command verification table
- [`docs/quickstart.md`](docs/quickstart.md): Setup, built-in packs, CLI walkthrough, and local Audit Studio
- [`docs/context-workspace.md`](docs/context-workspace.md): 12-layer prefix-stable workspace specification
- [`docs/evidence-grounding.md`](docs/evidence-grounding.md): Evidence contract, snapshot/OTLP adapters, dual-axis gating, and blind auditing
- [`docs/voice-evaluation.md`](docs/voice-evaluation.md): Voice similarity metrics, N x N separation, pooling, OOB safety, and drift audits
- [`docs/long-context-stress.md`](docs/long-context-stress.md): Factor-isolated long-context stress harness
- [`docs/cli-reference.md`](docs/cli-reference.md): Unified CLI commands, JSON Schemas, and CI integration
- [`docs/plugins-and-versioning.md`](docs/plugins-and-versioning.md): Versioning, `DomainPack` / plugin contracts, and roadmap
- [`docs/engineering-lessons.md`](docs/engineering-lessons.md): Distilled invariants and failure post-mortems
- [`docs/README.md`](docs/README.md): Full documentation hub
- [`packs/mygo/README.md`](packs/mygo/README.md): Optional 5-character voice reference pack, early-origin RP keepsake, and IP notice

## License

Code, schemas, and documentation are released under the **Apache-2.0 License** ([`LICENSE`](LICENSE)). Domain pack [`packs/mygo/`](packs/mygo/) contains aggregate statistics only and zero copyrighted source dialogue; see [`NOTICE.md`](NOTICE.md) for third-party IP notices.
