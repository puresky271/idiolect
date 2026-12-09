<p align="center">
  <strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a> · <a href="./docs/CONCEPTUAL-MODEL.md">Conceptual Model</a> · <a href="./docs/ARTIFACT.md">Artifact Appendix</a> · <a href="./llms.txt">llms.txt</a>
</p>

<p align="center">
  <img src="./assets/readme/architecture-hero.svg" width="100%" alt="idiolect: Zero-dependency context contract compiler, mutation-tested behavioral evaluation harness, and HCI audit workbench for conversational AI.">
</p>

<h1 align="center">idiolect</h1>

<p align="center">
  <strong>A zero-dependency context contract compiler, mutation-tested behavioral evaluation harness, and interactive HCI audit workbench for conversational AI.</strong>
</p>

<p align="center">
  <a href="https://github.com/puresky271/idiolect/actions/workflows/ci.yml"><img src="https://github.com/puresky271/idiolect/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Python-3.11%2B-3776AB.svg" alt="Python 3.11+">
  <img src="https://img.shields.io/badge/runtime%20deps-0-10B981.svg" alt="runtime dependencies: 0">
  <a href="./CITATION.cff"><img src="https://img.shields.io/badge/Citation-CFF%201.2-6366F1.svg" alt="CITATION.cff"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick Start</a> ·
  <a href="#what-idiolect-solves">Architecture</a> ·
  <a href="#reference-domain-packs">Reference Packs</a> ·
  <a href="#ci--developer-integration">CI &amp; DX</a> ·
  <a href="#hci--research-grounding">HCI Research</a> ·
  <a href="#ecosystem">Ecosystem</a>
</p>

---

**Programming—not eyeballing—conversational behavior.** Generic LLMs drift along two failure axes at once: stylistically they collapse into verbose, sycophantic *"assistant-ese"*, while epistemically they conflate superseded history with current state or fabricate unobserved facts. Worse, evaluation harnesses themselves often pass vacuously—silently scoring empty replies, losing evidence to context truncation, or comparing runs across undeclared drift.

**`idiolect`** solves both sides in a **zero-dependency Python 3.11+ standard-library core**:

- **Context Contract Compiler (`idiolect.workspace`, `idiolect.evidence_contract`)**: Compiles 12 prefix-stable context layers with pin-aware whole-block eviction traces and strict observer-scoped tri-state epistemic contracts (`current` / `history` / `unknown`), enforcing a hard firewall so evaluator oracles never leak into model `messages`.
- **Non-Compensatory Dual-Axis Verification (`idiolect.evals`)**: Scores **Style / Pragmatics** and **Epistemic Grounding** independently—never collapsing them into one weighted score—separating `prompt_boundary` assembly faults from `response` compliance faults, with honest `PASS (0)` / `FAIL (1)` / `INVALID (2)` / `INCONCLUSIVE (3)` exit codes and family-level statistical power bounds.
- **In-Chain Mutation Self-Testing (`idiolect selftest`)**: Validates the evaluation harness itself through 25 single-point mutants (24 defect mutants + 1 equivalent mutant) and 9 healthy counter-controls on the exact production pipeline, plus per-run active gate canaries and fail-closed manifest comparability locks.
- **Pluggable Domain Packs (`idiolect.packs`)**: Core wheel stays razor-thin and domain-neutral, shipping zero-copyright non-ACG reference packs (**Socratic Tutor** and **Clinical Triage**), with optional domain packs loaded via `entry_points` or `--pack-dir`.

---

## Quick Start

Zero API keys and zero third-party runtime dependencies required:

```bash
# Run the full mutation self-test without cloning (uvx)
uvx --from git+https://github.com/puresky271/idiolect idiolect selftest

# Or install the zero-dependency runtime library
pip install git+https://github.com/puresky271/idiolect
```

Verify the full offline harness and built-in non-ACG reference packs:

```bash
python -m idiolect doctor
python -m idiolect selftest
python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --html
python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects --capabilities style,epistemic --no-save
```

> On Windows PowerShell, use `py -X utf8` in place of `python`. Every offline verification command and expected exit code is cataloged in [`docs/ARTIFACT.md`](docs/ARTIFACT.md).

---

## What `idiolect` Solves

### 1. Executable Common Ground & Eviction Attribution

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
# trace records exact layer order, per-layer char counts, and any blocks evicted by budget
```

- **Fail-closed contract parsing**: Missing `status`, dangling `supersedes`, future timestamps, unauthorized `visible_to`, private file paths, and evaluator keys (`oracle`/`expect`/`gold`) raise `ContractError` before compilation.
- **Host snapshot isolation**: Host systems never expose production databases to `idiolect`; state enters only via redacted, permission-declared `explicit-snapshot/v1` payloads (`idiolect contract project <snapshot.json>`) or OpenTelemetry GenAI OTLP-JSON spans (`idiolect.adapters.otel_genai`).

### 2. Dual-Axis Non-Compensatory Gating

| Axis | Checks | Failure Policy |
|---|---|---|
| **Style / Pragmatics** (`style`) | Prompt-coupled char/sentence caps, register rules, thinking-tag leak scan, structural assistant-ese / sycophancy checks, distributional fit, verbatim-copy audit, multi-turn Poisson drift | Hard failure on either axis cannot be offset by high scores on the other. |
| **Epistemic Grounding** (`epistemic`, plus opt-in `spatiotemporal` & `long-context-stress`) | Contract validity → prompt boundary (`evidence_visible`, `status_alignment`, `hidden_values_absent`, `private_metadata_absent`, `layer_order`) → response compliance (`required_claims`, `history_qualified`, `forbidden_claims`, `abstain`, `premise_corrected`, `citation`) | Empty replies, dry-run placeholders, errors, and `not_applicable` checks never enter pass rates; open paraphrases escalate to `needs_review` → `INCONCLUSIVE` (exit `3`). |

### 3. Self-Testing Verification Harness (`Who Validates the Validators?`)

| Mechanism | Guarantee |
|---|---|
| **25 In-Chain Mutants** (`idiolect selftest`) | 24 single-point faults across input, adapter, render, assembly, response, scorer, gate, manifest, and registry must be **killed**; 1 equivalent wrapper mutant (`M19`) must produce a bit-identical verdict. |
| **9 Healthy Counter-Controls** | Legitimate paraphrases, benign citations, fullwidth digits, and distinct persona registers must remain `PASS` (0 false positives). |
| **Per-Run Active Canaries** | Every `eval` run injects known hidden-value and private-path canaries to prove active checkers flip verdicts rather than passing vacuously. |
| **Fail-Closed Comparability Locks** | `idiolect compare` blocks pooling or improvement claims whenever any undeclared variable (core SHA-256, pack digest, scorer version, model, clock, cleaner) drifts between runs. |

---

## Reference Domain Packs

Core `idiolect` ships **domain-neutral** (zero third-party deps, zero copyrighted scripts). Domain personas, register targets, and suites plug in cleanly via declarative `pack.json` / `pack.toml`, `--pack-dir`, or Python `[project.entry-points."idiolect.packs"]`:

| Pack | Role | Showcase Capabilities | How to Use |
|---|---|---|---|
| **`socratic-tutor`** *(built-in)* | Bilingual (EN/ZH) Socratic questioning tutor | Concise questioning register, anti-answer-dumping, student knowledge tri-state (`mastered` / `prior_error` / `unprobed`) | Built-in (`--suite socratic-tutor`) or `--pack-dir packs/socratic_tutor` |
| **`clinical-triage`** *(built-in)* | Bilingual (EN/ZH) clinical triage intake assistant | Calm non-customer-service register, resolved-history vs. active-symptom separation, diagnostic-overreach & false-premise refusal | Built-in (`--suite clinical-triage`) or `--pack-dir packs/clinical_triage` |
| **`packs/mygo`** *(optional plugin)* | 5-persona corpus-distilled longitudinal stylometric testbed (aggregate statistics only; zero copyrighted dialogue text) | Multi-persona distributional voice differentiation, 26 scenes × 5 personas length targets, per-session deduplication, OOB/drift probes | `python -m idiolect --pack-dir packs/mygo pack list` or `pip install -e packs/mygo` (see [`packs/mygo/README.md`](packs/mygo/README.md)) |

---

## CI & Developer Integration

`idiolect` speaks native CI, testing, schema, and telemetry protocols without adding runtime dependencies:

- **6 Bundled JSON Schemas (`$schema`)**: Add `"$schema"` to `evidence-context/v1`, `explicit-snapshot/v1`, `benchmark-suite/v1`, `pack.json`, `long-context-plan/v1`, or `labels/v1` for IDE autocomplete and validation (`python -m idiolect schema list`).
- **Native JUnit XML & SARIF 2.1.0**:
  ```bash
  python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy --format junit --output report/junit.xml
  python -m idiolect selftest --format sarif --output report/selftest.sarif
  ```
- **Signed Portable Artifact Bundles (`.idiolect.zip`)**:
  ```bash
  python -m idiolect bundle pack report/experiments/<exp_id> --out run.idiolect.zip
  python -m idiolect bundle verify run.idiolect.zip
  ```
- **Native `pytest` Plugin (`pytest11`)**: Use `idiolect_workspace`, `assert_evidence_contract`, `assert_grounded`, and `assert_no_assistant_ese` directly inside standard `pytest` suites.
- **OpenTelemetry GenAI Bridge (`idiolect.adapters.otel_genai`)**: Project standard OTLP-JSON `gen_ai.*` and `mcp.*` spans into `explicit-snapshot/v1` or `response-set/v1` for offline auditing.
- **`pre-commit` Hooks**: Ready-to-use `.pre-commit-hooks.yaml` for offline contract validation, mutation self-testing, and source style checks.

---

## HCI & Research Grounding

`idiolect` is designed as a **practitioner- and auditor-facing HCI verification toolkit** (UIST / CHI Systems / HEAL@CHI lineage), directly addressing:

1. **Executable Common Ground & Scrutability**: Operationalizing Clark & Brennan's Common Ground and *Memolet* / *Appropriate Reliance* principles through inspectable tri-state epistemic contracts and eviction traces.
2. **Validating the Validators**: Complementing *EvalGen* (UIST 2024) human-alignment workflows with in-chain mutation testing, active canaries, and non-compensatory power honesty.
3. **Black-Box Multi-Turn Voice Governance**: Providing an API-compatible behavioral counterpart to white-box persona stabilization (*The Assistant Axis*, 2026) and longitudinal *Authorship Drift* auditing.

See [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md) for the full literature mapping and explicit non-claims, and [`CITATION.cff`](CITATION.cff) for BibTeX/CFF citation metadata.

---

## Ecosystem

`idiolect` is part of a cleanly separated 4-repository research & engineering suite:

| Repository | Responsibility | Boundary |
|---|---|---|
| **`idiolect`** *(this repo)* | Context contract compiler, dual-axis behavioral verifier, mutation-tested eval harness & HCI audit workbench | Stateless contracts & offline verification; zero memory DB, zero world simulator |
| [`tsuzuri`](https://github.com/puresky271/tsuzuri) | Long-term conversational memory & multi-agent room/hearsay state compiler | Owns persistent memory storage & retrieval |
| [`observer-evidence-study`](https://github.com/puresky271/observer-evidence-study) | Frozen deterministic replay study of instrument-side failure attribution | Frozen academic paper & reproduction archive |
| `mygo_chat` *(origin testbed)* | Living-world spatiotemporal multi-agent companion system | Owns situated spatiotemporal world simulation & end-user companion HCI |

---

## Documentation

- [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md) — HCI theory, related work, and explicit non-claims
- [`docs/ARTIFACT.md`](docs/ARTIFACT.md) — ACM Artifact claim-to-command verification table
- [`docs/08-context-workspace.md`](docs/08-context-workspace.md) — 12-layer prefix-stable workspace specification
- [`docs/09-evidence-grounding.md`](docs/09-evidence-grounding.md) — Evidence contract, snapshot adapter & dual-axis evaluation
- [`docs/10-long-context-stress.md`](docs/10-long-context-stress.md) — Factor-isolated long-context stress harness
- [`docs/11-upgrade-guide.md`](docs/11-upgrade-guide.md) — Versioning, plugin contract & migration from v0.1
- [`docs/README.md`](docs/README.md) — Full methodology archive (`00`–`11`)
- [`packs/mygo/README.md`](packs/mygo/README.md) — Optional MyGO 5-persona longitudinal stylometric pack & IP notice

## License

Code, schemas, and documentation are released under the **MIT License** ([`LICENSE`](LICENSE)). Optional reference pack [`packs/mygo/`](packs/mygo/) contains aggregate statistics only and zero copyrighted source dialogue; see [`NOTICE.md`](NOTICE.md) for third-party IP disclaimers.
