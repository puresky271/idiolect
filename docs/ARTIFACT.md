# Artifact Appendix & Reproducibility Guide

This guide maps each core engineering and methodological claim in `idiolect` (`v0.2.1`) to an offline, deterministic, zero-API-key command following ACM Artifact Review conventions (`Artifacts Available`, `Artifacts Evaluated - Functional`, `Artifacts Evaluated - Reusable`).

## Environment Requirements

- **Python**: `3.11+` (`3.11`, `3.12`, `3.13` in CI matrix; `3.14` verified locally)
- **Core runtime dependencies**: `0` (pre-built wheel installs offline with `pip install --no-deps`; building a wheel from source requires standard build frontends `build` and `setuptools>=77`)
- **Pinned clock**: `2026-09-12T15:00:00+09:00` (`IDIOLECT_MOCK_NOW` unset by default)
- On Windows PowerShell, substitute `py -X utf8` for `python`.

---

## Claim-to-Command Verification Table

| Claim | Verification Command (Offline, Zero Key) | Expected Outcome | Est. Time |
|---|---|---|---|
| **Zero third-party runtime dependencies in core** | `python -S -c "import idiolect, idiolect.evals, idiolect.evals.voice_similarity, idiolect.workspace, idiolect.locales, idiolect.studio_server, idiolect.schemas"` | Exit `0`, empty stderr | `< 1s` |
| **8 Draft 2020-12 JSON Schemas bundled in wheel (`$schema`)** | `python -m idiolect schema list` | Lists all 8 `*.schema.json` files, exit `0` | `< 1s` |
| **Core health check (contracts, modes, selftest, style/meta gates, core tests; writes only under `report/`)** | `python -m idiolect doctor` | `[doctor] PASS`, exit `0`, 0 tracked-file writes | `~10s` |
| **In-chain mutation self-test (28/28 defect mutants killed, 1 equivalent `M19`, 0/12 counter-control FP)** | `python -m idiolect selftest` | Exit `0`, `28/28` killed, `1` equivalent, `0` FP | `~3s` |
| **Dual-axis evaluation passes healthy replays** | `python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --no-save` | `PASS (exit 0)` | `< 2s` |
| **Dual-axis evaluation rejects defect replays (fail closed)** | `python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects --capabilities style,epistemic --no-save` | `FAIL (exit 1)` | `< 2s` |
| **Character voice similarity passes healthy 5-character replay (5/5 separation)** | `python -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy` | `PASS (exit 0)`, 5/5 self-identified | `< 2s` |
| **Character voice similarity rejects collapsed/assistant-ese defect replay** | `python -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.defects` | `FAIL (exit 1)`, 0/5 self-identified | `< 2s` |
| **CI standard report emission (JUnit XML & SARIF 2.1.0)** | `python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --format sarif --no-save` | Valid SARIF 2.1.0 JSON on stdout, exit `0` | `< 2s` |
| **Optional `spatiotemporal` & `long-context-stress` modes** | `python -m idiolect eval --suite spatiotemporal-core --responses builtin:spatiotemporal-core.healthy --capabilities spatiotemporal --no-save` | `PASS (exit 0)` | `< 2s` |
| **Unloaded domain pack fails explicitly (no silent fallback)** | `python -c "from idiolect.assemble import build_messages; build_messages('Rana', 'hi')"` | Raises `PackNotLoadedError` with `--pack-dir` hint | `< 1s` |
| **Bundled Audit Studio wheel assets present and valid** | `python .github/scripts/check_studio_wheel.py` | Exit `0`, bundled `studio_dist` verified | `< 1s` |
| **Optional MyGO voice pack mounts cleanly & preserves prompt parity** | `python -m idiolect doctor --with-mygo --fast` | `[doctor] PASS`, exit `0` | `~3s` |
| **Full contract test suite & lint gates** | `python -m pytest tests/ --basetemp=report/_pytest_tmp -q` and `ruff check .` and `python -m idiolect gate style` | 0 failures, 0 lint violations | `~45s` |

---

## Clean-Wheel Isolation Check

Verify that both built wheels run offline outside the source tree with zero third-party packages:

```bash
python -m pip install build
python -m build --outdir report/dist .
python -m build --outdir report/dist packs/mygo
python -m venv /tmp/idiolect-clean
/tmp/idiolect-clean/bin/python -m pip install --no-deps report/dist/idiolect-*.whl report/dist/idiolect_pack_mygo-*.whl
cd /tmp
/tmp/idiolect-clean/bin/python -m idiolect selftest
/tmp/idiolect-clean/bin/python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy --capabilities style,epistemic --no-save
/tmp/idiolect-clean/bin/python -m idiolect voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
```
