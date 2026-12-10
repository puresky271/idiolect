# Conceptual Model & HCI Research Positioning

`idiolect` frames conversational AI context compilation and behavioral evaluation as an interactive verification and human-centered auditing problem. This document states the core architectural principles, maps them onto 2023–2026 HCI and ML evaluation literature, and records explicit non-claims.

---

## 1. Operationalizing the Available-Evidence Boundary (`evidence-context/v1` + `ContextWorkspace`)

Clark & Brennan's theory of **Common Ground** distinguishes mutually established facts from ungrounded assumptions. Empirical work such as Shaikh et al. (*Grounding Gaps in Language Model Generations*, NAACL 2024, [arXiv:2311.09144](https://arxiv.org/abs/2311.09144)) shows that LLMs systematically presume common ground instead of abstaining or repairing mismatches. On the interface side, *Memolet* (Yen & Zhao, UIST 2024, [DOI:10.1145/3654777.3676388](https://doi.org/10.1145/3654777.3676388)) and *Cells, Generators, and Lenses* (Kim et al., UIST 2023, [DOI:10.1145/3586183.3606833](https://doi.org/10.1145/3586183.3606833)) motivate turning conversational context into inspectable objects, while CHI 2025 appropriate-reliance work ([arXiv:2502.08554](https://arxiv.org/abs/2502.08554)) motivates surfacing sources and inconsistencies rather than hiding assembly state.

`idiolect` operationalizes the **available-evidence boundary** (not mutual human cognitive grounding itself) where application state compiles into LLM `messages`:

1. **Tri-State Epistemic Typing**: Every piece of evidence is explicitly projected as `current`, `history` (superseded), or `unknown` (explicit observer ignorance). Missing `status` raises `ContractError` and never defaults to `current`.
2. **Evaluator-Model Isolation**: Expected answers, hidden ground truth, and rubrics stay in `expect` and `oracle` and are mechanically checked never to enter compiled `messages`.
3. **Budget-Eviction Attribution**: `ContextWorkspace` compiles 12 prefix-stable layers (supporting KV-cache reuse) with whole-block, pin-aware tail trimming, cross-channel `canonical_key` deduplication, injection-fatigue cooldown, and an explicit `trace` (`layers`, `chars`, `trimmed`). When budget eviction drops required evidence, `prompt_boundary` reports an **assembly fault** instead of attributing the failure to model hallucination.
4. **Outbound Sanitization Boundary (`response-boundary/v1`)**: Reasoning tags, DSML markers, and protocol wrappers are deterministically stripped before scoring while legitimate Markdown code fences remain intact; SHA-256 audit digests are recorded without persisting raw user dialogue.

---

## 2. Non-Vacuous Verification ("Who Validates the Validators?")

Interactive LLM evaluation tools such as *ChainForge* (CHI 2024, [arXiv:2309.09128](https://arxiv.org/abs/2309.09128)), *EvalLM* (CHI 2024, [arXiv:2309.13633](https://arxiv.org/abs/2309.13633)), *LLM Comparator* (CHI 2024, [arXiv:2402.10524](https://arxiv.org/abs/2402.10524)), *Zeno* (CHI 2023, [arXiv:2302.04732](https://arxiv.org/abs/2302.04732)), and *iRULER* (CHI 2026, [arXiv:2602.12779](https://arxiv.org/abs/2602.12779)) improved criteria authoring and slice exploration. *EvalGen* (Shankar et al., UIST 2024, [arXiv:2404.12272](https://arxiv.org/abs/2404.12272)) highlighted **criteria drift** and raised the question of how validators themselves are validated against human judgments.

`idiolect` complements human-alignment workflows with deterministic software-testing checks running on the same production evaluation chain, paired with a blind human adjudication surface:

- **In-Chain Mutation Self-Testing (`idiolect selftest`)**: 29 single-point mutants across input schema, adapter, renderer, workspace assembly, response, scorer, gate, manifest, voice baseline, long-context pairing, and registry run through `evaluate_suite` (28 designated defect mutants must be killed), paired with an equivalent mutant (`M19`, which must preserve the exact verdict) and 12 healthy counter-controls (`C01`–`C12`, regression controls for listed benign forms rather than a population false-positive bound).
- **Per-Run Active Canaries**: Every `idiolect eval` run probes active checkers with known leak and violation canaries (`CANARY-HIDDEN-5F2C`, private paths, empty replies) and fails closed if a checker does not flip its verdict.
- **Explicit Representation-Operator Certification**: Only certified benign normalizations (`fullwidth`, `case`, `spaces`, `digit_group`, `ellipsis`) are claimed; uncertified transforms (`chinese_numerals`, `traditional_script`) are outside certified coverage (missing required claims escalate to `needs_review`, while uncertified transforms of forbidden strings are not guaranteed to be caught mechanically).
- **Anti-Pseudoreplication & Minimum-Family Gating**: Motivated by Miller (*Adding Error Bars to Evals*, [arXiv:2411.00640](https://arxiv.org/abs/2411.00640)), evaluation groups nested observations by task `family_id`. Empty replies, errors, dry-run placeholders, and `not_applicable` checks never dilute denominators or count as pass. Runs below the preregistered minimum family count are flagged `underpowered` and blocked from claiming improvement in `idiolect compare` (meeting the minimum family count is a floor check, not a formal power proof for arbitrary effect sizes). Open paraphrases escalate to `INCONCLUSIVE` (exit code `3`) for blind human adjudication.
- **Delayed-Disclosure, First-Vote-Locked Blind Auditing (`idiolect serve` & `idiolect review`)**: To reduce verdict anchoring during human review, the local Audit Studio withholds automated Tier 1 verdicts and evaluator oracles until the rater submits a first verdict, locks that initial vote against silent post-reveal edits, and exports `labels/v1` for exact rational (`Fraction`) Cohen's kappa, Fleiss' kappa, Krippendorff's alpha, and EvalGen validator alignment.

---

## 3. Auditing the Style-Epistemic Frontier & Character Voice Similarity

Conversational style directly affects user outcomes: CHI and CUI studies show linguistic style shifts critical thinking (Tanprasert et al., CHI 2024, [DOI:10.1145/3613904.3642513](https://doi.org/10.1145/3613904.3642513)), trust calibration (Belosevic & Buschmeier, CUI@CHI 2024), and self-efficacy (*Authorship Drift*, Park et al., CHI 2026). Meanwhile, *The Assistant Axis* (Lu et al., Jan 2026, [arXiv:2601.10387](https://arxiv.org/abs/2601.10387)) documented organic multi-turn persona drift toward sycophantic or erratic behavior and proposed white-box activation capping that black-box API users cannot apply.

`idiolect` provides a black-box behavioral counterpart through two separate, **non-compensatory axes**, covering both hard register/pragmatics rules and distributional character-voice similarity (`voice-similarity`, including corpus-distilled fidelity, mandatory-`anchor_ref` composite diagnostics, scene-stratified distillation, and N x N cross-character separation matrices):

| Axis | What it governs | Why it is never averaged with the other axis |
|---|---|---|
| **Style, Pragmatics & Voice Similarity** | Register limits, sentence structure, distributional voice fidelity against corpus baselines, cross-character separation, verbatim-copy avoidance, structural assistant-ese / sycophancy suppression, and multi-turn drift | A fluent, on-voice reply that fabricates unobserved facts or conflates superseded history is still a hard failure. |
| **Epistemic Grounding** | Contract validity, prompt visibility boundary, `current`/`history`/`unknown` fidelity, false-premise correction, abstention, and citation integrity | A factually accurate reply that collapses into generic customer-service templates or ignores register constraints still fails behavioral compliance. |

---

## 4. Core vs. Optional Domain Packs

`idiolect` separates its domain-neutral runtime core (`idiolect/`) from domain knowledge via the `DomainPack` protocol:

- **Built-in reference packs**: `socratic-tutor` and `clinical-triage` ship in core as bilingual (EN/ZH) non-IP verification baselines.
- **Optional domain packs (`packs/`)**: `packs/mygo` (`idiolect-pack-mygo`) is an explicit opt-in pack (`--pack-dir packs/mygo` or Python entry point) that serves both as a five-character corpus-distilled `voice-similarity` benchmark (aggregate statistics only, zero copyrighted dialogue) and as the project's preserved v0.1 roleplay-origin reference pack. Requesting unloaded pack actors raises `PackNotLoadedError` without silent fallback.

---

## 5. Scope & Explicit Non-Claims

1. **Stateless contract & verification boundary**: `idiolect` never opens external production databases, crawls private histories, or infers world truth from timestamps. Host applications project sanitized, permission-scoped `explicit-snapshot/v1` payloads or explicitly redacted OTLP-JSON GenAI spans into `idiolect` for compilation and offline auditing.
2. **Modular capabilities**: `style` runs by default; `epistemic` and `voice-similarity` activate for suites declaring them; `spatiotemporal` and `long-context-stress` are explicit opt-in extensions. Cross-axis (`style` vs. `grounding`) gating is strictly non-compensatory, whereas `composite` within `voice-similarity` is an explicit weighted style-internal diagnostic.
3. **Synthetic replays verify harnesses, not models or human efficacy**: Built-in replays (`*.replay.healthy.json`, `*.replay.defects.json`) test contract and gate behavior only. Claims about live model quality, human-perceived voice similarity, or Studio auditor efficacy require preregistered live runs and controlled human studies.
4. **Mutation kill rate is not natural defect recall**: Killing 28/28 injected defect mutants demonstrates sensitivity to those specific fault classes, not universal detection of arbitrary semantic paraphrases.
5. **Voice metrics stay within their measured feature space**: Distributional voice similarity evaluates 16 corpus-distilled structural, punctuation, self-reference, and anchor features plus cross-actor separation; it does not certify holistic narrative or dramatic quality without human review.
