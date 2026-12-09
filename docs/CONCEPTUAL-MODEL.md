# Conceptual Model & HCI Research Positioning

`idiolect` treats conversational AI evaluation and context assembly as an **interactive verification and human-centered auditing problem**, not ad-hoc prompt crafting. This note states the four core principles behind the architecture, maps them onto 2023–2026 HCI and ML evaluation literature, and marks explicit non-claims.

---

## 1. Executable Common Ground (`evidence-context/v1` + `ContextWorkspace`)

Clark & Brennan's theory of **Common Ground** distinguishes mutually established facts from ungrounded assumptions. Empirical NLP/HCI work—notably Shaikh et al. (*Grounding Gaps in Language Model Generations*, NAACL 2024, [arXiv:2311.09144](https://arxiv.org/abs/2311.09144))—demonstrates that LLMs systematically *presume* common ground instead of abstaining or repairing mismatches. On the interface side, *Memolet* (Yen & Zhao, UIST 2024, [DOI:10.1145/3654777.3676388](https://doi.org/10.1145/3654777.3676388)) and *Cells, Generators, and Lenses* (Kim et al., UIST 2023, [DOI:10.1145/3586183.3606833](https://doi.org/10.1145/3586183.3606833)) reify conversational memory into inspectable UI objects, while Kim et al. (CHI 2025, [arXiv:2502.08554](https://arxiv.org/abs/2502.08554)) show that surfacing sources and internal inconsistencies calibrates appropriate user reliance.

`idiolect` operationalizes this boundary at the exact seam where host state compiles into LLM `messages`:

1. **Tri-State Epistemic Typing**: Every piece of evidence is explicitly projected as `current`, `history` (superseded), or `unknown` (explicit observer ignorance). Missing `status` is a hard `ContractError`—never silently defaulted to `current`.
2. **Evaluator–Model Firewall**: Expected answers, hidden ground truth, and rubrics stay in `expect`/`oracle` and are mechanically verified never to enter the compiled `messages`.
3. **Budget-Eviction Attribution**: `ContextWorkspace` compiles 12 prefix-stable layers (protecting KV-cache reuse) with whole-block, pin-aware tail trimming and records an explicit `trace` (`layers`, `chars`, `trimmed`). When budget eviction drops required evidence, `prompt_boundary` flags an **assembly fault** instead of misattributing the failure to model hallucination.

---

## 2. Non-Vacuous Verification ("Who Validates the Validators?")

Interactive LLM evaluation tools—*ChainForge* (CHI 2024, [arXiv:2309.09128](https://arxiv.org/abs/2309.09128)), *EvalLM* (CHI 2024, [arXiv:2309.13633](https://arxiv.org/abs/2309.13633)), *LLM Comparator* (CHI 2024, [arXiv:2402.10524](https://arxiv.org/abs/2402.10524)), *Zeno* (CHI 2023, [arXiv:2302.04732](https://arxiv.org/abs/2302.04732)), and *iRULER* (CHI 2026, [arXiv:2602.12779](https://arxiv.org/abs/2602.12779))—greatly improved upstream criteria authoring and slice exploration. *EvalGen* (Shankar et al., UIST 2024, [arXiv:2404.12272](https://arxiv.org/abs/2404.12272)) exposed **criteria drift** and asked *"Who validates the validators?"* against human labels.

`idiolect` complements human-alignment workflows with **software-testing non-vacuity** built into the same production evaluation chain:

- **In-Chain Mutation Self-Testing (`idiolect selftest`)**: 25 single-point mutants across input schema, adapter, renderer, workspace assembly, response, scorer, gate, manifest, and registry run through the exact same `evaluate_suite` path, paired with an **equivalent mutant** (`M19`: wrapper/rename must keep bit-identical verdict) and **healthy counter-controls** (`C01–C09`, bounding false positives).
- **Per-Run Active Canaries**: Every `idiolect eval` run probes active checkers with known leak/violation canaries (`CANARY-HIDDEN-5F2C`, private paths, empty replies) and fails closed if a checker does not flip its verdict.
- **Explicit Representation-Operator Certification**: Only certified benign normalizations (`fullwidth`, `case`, `spaces`, `digit_group`, `ellipsis`) are claimed; uncertified transforms (`chinese_numerals`, `traditional_script`) escalate to `needs_review`.
- **Anti-Pseudoreplication & Power Honesty**: Following Miller (*Adding Error Bars to Evals*, [arXiv:2411.00640](https://arxiv.org/abs/2411.00640)), the independent unit is the task **family** (never correlated turns or repeats). Empty replies, errors, dry-run placeholders, and `not_applicable` checks never dilute denominators or count as pass; underpowered runs explicitly surface `underpowered`, and open paraphrases escalate to `INCONCLUSIVE` (exit code `3`) awaiting blind human adjudication rather than letting an auxiliary LLM judge silently override mechanical verdicts.

---

## 3. Auditing the Style–Epistemic Non-Compensatory Frontier

Conversational style is not cosmetic: CHI/CUI studies show linguistic style causally shifts user critical thinking (Tanprasert et al., CHI 2024, [DOI:10.1145/3613904.3642513](https://doi.org/10.1145/3613904.3642513)), trust calibration (Belosevic & Buschmeier, CUI@CHI 2024), and self-efficacy (*Authorship Drift*, Park et al., CHI 2026). Meanwhile, *The Assistant Axis* (Lu et al., Jan 2026, [arXiv:2601.10387](https://arxiv.org/abs/2601.10387)) demonstrated **organic multi-turn persona drift** toward sycophantic or erratic behavior, proposing white-box activation capping that API consumers cannot access.

`idiolect` provides the **black-box behavioral governance counterpart** via two strictly separate, **non-compensatory axes**:

| Axis | What it governs | Why it is never averaged with the other axis |
|---|---|---|
| **Style / Pragmatics** | Register caps, sentence structure, distributional fidelity, verbatim-copy avoidance, structural "assistant-ese" / sycophancy suppression, multi-turn drift | A fluent, on-voice reply that fabricates unobserved facts or conflates superseded history is still a hard failure. |
| **Epistemic Grounding** | Contract validity, prompt visibility boundary, `current`/`history`/`unknown` fidelity, false-premise correction, abstention, citation integrity | A factually accurate reply that collapses into robotic customer-service templates or ignores register constraints still fails behavioral compliance. |

---

## 4. Scope & Explicit Non-Claims

1. **Not a memory database or world simulator**: `idiolect` never opens host databases, crawls private histories, or infers world truth from timestamps. Host systems project sanitized, permission-scoped `explicit-snapshot/v1` payloads into `idiolect` (for long-term conversational memory storage, see sibling project [tsuzuri](https://github.com/puresky271/tsuzuri)).
2. **Optional spatiotemporal capability**: `spatiotemporal` and `long-context-stress` are explicit opt-in capabilities; general conversational voice and epistemic workflows do not require spatial schemas.
3. **Synthetic replays verify harnesses, not models**: Built-in replays (`*.replay.healthy.json`, `*.replay.defects.json`) test contract and gate behavior only; model-quality claims require preregistered live runs meeting minimum family power bounds and passing manifest comparability locks.
4. **Mutation kill rate ≠ natural defect recall**: Killing 24/24 injected mutants proves sensitivity to those specific fault classes, not universal detection of arbitrary semantic paraphrases.
