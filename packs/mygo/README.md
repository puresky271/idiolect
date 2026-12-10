<p align="center">
  <strong>English</strong> · <a href="./README.ja.md">日本語</a> · <a href="./README.zh-CN.md">简体中文</a> · <a href="../../README.md">Core Repository</a> · <a href="../../docs/README.md">Core Docs</a>
</p>

# `idiolect-pack-mygo` (Optional Voice Reference Pack & Early-Origin RP Keepsake)

> **`idiolect` has evolved into a domain-neutral context contract compiler, dual-axis & voice-similarity evaluation harness, and local HCI Audit Studio (see the [core repository README](../../README.md)).**
>
> `packs/mygo` is an explicitly decoupled **optional domain pack** serving two roles:
> 1. **Multi-character `voice-similarity` reference pack**: ships five corpus-distilled aggregate profiles, 130 character x scene baselines, and `5 x 5` cross-character separation suites with zero copyrighted dialogue lines.
> 2. **Early-origin RP keepsake (easter egg for roleplay builders)**: `idiolect` began in v0.1 as a five-character prompt-distillation and anti-assistant-ese methodology. This pack preserves that original four-layer cast, the standalone Claude/Codex roleplay Skill, and the corpus-distillation manuals cleanly outside the core library.
>
> The runtime core is strictly isolated from this pack: requesting these actors without mounting `--pack-dir packs/mygo` (or installing `idiolect-pack-mygo`) raises `PackNotLoadedError`.

> [!IMPORTANT]
> **Rights & Licensing**
> - **Code, schemas, and documentation** are released under **Apache-2.0** ([`LICENSE`](../../LICENSE)).
> - **Characters & IP**: *BanG Dream! It's MyGO!!!!!* characters, settings, stories, and music belong to **Bushiroad / Craft Egg and the respective rights holders**. This is an **unofficial technical research and fan-origin reference pack**, not affiliated with, authorized by, or endorsed by any rights holder.
> - **Zero copyrighted source text**: This pack and [`data/`](data/README.md) contain aggregate statistics only — zero original script lines, dialogue, lyrics, or audio. See [`NOTICE.md`](../../NOTICE.md).

---

## Mounting & Quick Start

All offline commands run from the repository root with zero API keys and zero external corpus files (on Windows PowerShell, replace `python` with `py -X utf8`):

```bash
# Option 1: mount directly from source via --pack-dir
python -m idiolect --pack-dir packs/mygo voice score \
    --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
python -m idiolect --pack-dir packs/mygo voice score \
    --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.defects
python -m idiolect --pack-dir packs/mygo showcase "我今天有点撑不住了"
python -m idiolect doctor --with-mygo

# Option 2: install as an entry-point domain pack
pip install -e packs/mygo
python -m idiolect pack list
```

From Python (after installing `idiolect-pack-mygo` or activating via `load_mygo()`):

```python
from idiolect.assemble import build_messages
from idiolect.paths import load_mygo

load_mygo()
messages = build_messages("Rana", "你今天又想去哪找猫")
```

---

## Early-Origin RP Keepsake: Standalone Roleplay Skill

To try the preserved five-character roleplay experience without Python or a separate API key, copy the entire [`skills/mygo-five-roleplay/`](skills/mygo-five-roleplay/SKILL.md) directory (not just `SKILL.md`) into `.claude/skills/` (Claude Code) or `.agents/skills/` (Codex).

Static character references are exported deterministically from the pack registry and style targets. After modifying pack sources, verify parity with:

```bash
python packs/mygo/tools/export_roleplay_skill.py --out report/roleplay-release
python packs/mygo/tools/export_roleplay_skill.py --check --out packs/mygo/skills/mygo-five-roleplay
```

> The standalone Skill is executed directly by the host agent and does not run Python dynamic scene routing, deduplication, or post-processing; subjective chat quality is not equivalent to controlled probe verification.

---

## Aggregate Character Profiles

Every figure below comes from [`data/style_profiles.json`](data/style_profiles.json) (aggregate statistics only; zero source dialogue). Per-scene differences widen further (e.g., 7 vs. 17 median characters in confession scenes), motivating same-character, same-scene baselines:

| Character | Median length | Sentences / turn | Signature habits |
|---|---|---|---|
| Anon | 20 chars | 1.6 | 35% exclamation rate; frequent tics "啊、诶、哦" |
| Tomori | 11 chars | 1.2 | 81% ellipsis rate with extended pauses `······` |
| Taki | 15 chars | 1.4 | Short and direct; 39% bare noun-initial lines in baseline |
| Soyo | 16 chars | 1.4 | Gentle and restrained; 6% exclamation rate |
| Rana | 6 chars | 1.2 | Extremely terse; 3% exclamation rate, frequent cat/matcha tangents |

---

## 📊 Historical probe batch (qualitative example only)

This table preserves an early single-batch probe run purely to illustrate why length/structure fit (`fidelity`) alone rewards empty assistant-ese and why an anchor-weighted score was introduced. It is **not** a current design target or cross-model benchmark (see the v0.2.1 technical report for the 9-vendor evaluation):

```bash
python -m idiolect --pack-dir packs/mygo probe run --label repo_standalone \
    --assemble --turn-logic --registry --cats 通用场景 --runs 3
python -m idiolect --pack-dir packs/mygo score report \
    --label repo_standalone --scenes crisis,comfort --cat 通用场景
```

| Character | Replies | composite (likeness, 100) | fidelity (style fit, control column) | Red-line rate | Leak rate | Scene fit |
|---|---|---|---|---|---|---|
| Anon | 21 | 64.6 | 86.5 | 4.9% | 0% | 0.545 |
| Soyo | 21 | 90.5 | 85.4 | 0.0% | 0% | 0.532 |
| Taki | 21 | 75.6 | 82.4 | 0.0% | 0% | 0.386 |
| Tomori | 21 | 86.9 | 79.9 | 0.0% | 0% | 0.365 |
| Rana | 21 | 86.9 | 79.9 | 0.0% | 0% | 0.504 |

- Conditions: `deepseek-flash`, temperature 0.75, max_tokens 420, pinned daytime clock, 3 samples per cell (105 replies total, zero errors).
- **`composite`** is the style-internal weighted diagnostic (`0.65 × fidelity + 0.35 × anchor_score`; see [`docs/voice-evaluation.md`](../../docs/voice-evaluation.md)). `fidelity` tracks length and sentence distributions only and stays a control column because empty assistant-ese can inflate it (as seen on Anon).
- Scene fit averaged 0.466 across 35 cells, within-cell distinctness was 93/105, and verbatim prompt copy rate was 1% (only the verbal tic "诶……"). This early run predates manifest locking and is retained as a qualitative illustration only.

---

## Four-Layer Assembly & Measured Layer Sizes

Distilled constraints land in four prefix-stable layers (all source files inspectable verbatim under [`idiolect_pack_mygo/`](idiolect_pack_mygo/)):

| Layer | Meaning | Content | Frequency | Chars for Rana's cat scene |
|---|---|---|---|---|
| `canon` | Who she is | Long character profile | static | 12223 |
| `voice` | How she speaks | Sentence patterns, tics, interpersonal attitudes, anti-template hard constraints | static | 1940 |
| `style_target` | How much to say | Verifiable length, sentence, punctuation, and self-reference targets (scene-specific on match) | per turn | 541 |
| `turn_logic` | Situational guidance | Turn-level scene or topic instructions | per turn (on match) | 846 |

Inspect rendered prompts and full matrix dumps (use `--phase current` before and after prompt edits to capture comparable diffs):

```bash
python -m idiolect --pack-dir packs/mygo prompt Rana "你今天又想去哪找猫"
python -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
```

Measured comfort cell (`我一直在哭，快撑不住了`) under the pinned default clock, verified cell-by-cell by `idiolect doctor --with-mygo`:

| Character | canon | voice | style_target | turn_logic | Total |
|---|---|---|---|---|---|
| Anon | 16285 | 6656 | 533 | 539 | 24013 |
| Tomori | 8068 | 7008 | 530 | 616 | 16222 |
| Taki | 12618 | 5579 | 533 | 491 | 19221 |
| Soyo | 9087 | 2279 | 532 | 479 | 12377 |
| Rana | 12223 | 1940 | 531 | 509 | 15203 |

---

## Pack Documentation & Data

- [`docs/corpus-distillation.md`](docs/corpus-distillation.md): Corpus acquisition, train/holdout splitting, quality audit, and rebuilding the 6 aggregate JSON artifacts (in Chinese)
- [`docs/features-and-scenes.md`](docs/features-and-scenes.md): Five feature families, 26-scene taxonomy, zero-example and anti-meta-narrative rules (in Chinese)
- [`docs/turn-logic-and-voice-check.md`](docs/turn-logic-and-voice-check.md): Dynamic `turn_logic` authoring and lossless vs. lossy post-processing boundary (in Chinese)
- [`data/README.md`](data/README.md): Aggregate statistics inventory and rebuild commands
- [`../../docs/voice-evaluation.md`](../../docs/voice-evaluation.md): Core `voice-similarity` engine, N x N separation matrix, OOB safety, and multi-turn drift
- [`../../docs/README.md`](../../docs/README.md): Core `idiolect` documentation hub

> Full license and third-party notices live in [`LICENSE`](../../LICENSE) and [`NOTICE.md`](../../NOTICE.md). This pack ships no original script text, audio, or fine-tuned model weights.
