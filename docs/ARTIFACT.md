# Artifact Appendix & Reproducibility Guide

This document maps every headline engineering and methodological claim in `idiolect` to an **offline, deterministic, zero-API-key command** following ACM Artifact Review conventions (`Artifacts Available`, `Artifacts Evaluated – Functional`, `Artifacts Evaluated – Reusable`).

## Environment Requirements

- **Python**: `3.11+` (`3.11`, `3.12`, `3.13`, `3.14` tested)
- **Core runtime dependencies**: **0** (`pip install --no-deps .` works completely offline)
- **Pinned clock**: `2026-09-12T15:00:00+09:00` (`IDIOLECT_MOCK_NOW` unset by default)
- On Windows PowerShell, substitute `py -X utf8` for `python`.

---

## Claim-to-Command Verification Table

| Claim | Verification Command (Offline, Zero Key) | Expected Outcome | Est. Time |
|---|---|---|---|
| **Zero third-party runtime dependencies & zero MyGO imports in core** | `python -S -c "import idiolect, idiolect.evals, idiolect.workspace, idiolect.adapters, idiolect.schemas"` | Exit `0`, empty stderr | `< 1s` |
| **6 versioned JSON Schemas bundled in wheel (`$schema` support)** | `python -m idiolect schema list` | Lists all 6 `*.schema.json` files, exit `0` | `< 1s` |
| **Core health check (contracts, modes, selftest, style/meta gates, core tests, zero writes)** | `python -m idiolect doctor` | `[doctor] PASS`, exit `0` | `~10s` |
| **In-chain mutation self-test (24/24 killed, 1 equivalent, 0 counter-control FP)** | `python -m idiolect selftest` | Exit `0`, `24/24` killed, `1` equivalent, `0` FP | `~3s` |
| **Non-ACG dual-axis evaluation passes healthy replays** | `python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --no-save` | `PASS (exit 0)` | `< 2s` |
| **Non-ACG dual-axis evaluation rejects defect replays (fail closed)** | `python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects --capabilities style,epistemic --no-save` | `FAIL (exit 1)` | `< 2s` |
| **CI standard report emission (JUnit XML & SARIF 2.1.0)** | `python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --format sarif --no-save` | Valid SARIF 2.1.0 JSON on stdout, exit `0` | `< 2s` |
| **Optional `spatiotemporal` & `long-context-stress` capability modes** | `python -m idiolect eval --suite spatiotemporal-core --responses builtin:spatiotemporal-core.healthy --capabilities spatiotemporal --no-save` | `PASS (exit 0)` | `< 2s` |
| **Unloaded optional pack fails explicitly (no silent degradation)** | `python -c "from idiolect.assemble import build_messages; build_messages('Rana', 'hi')"` | Raises `PackNotLoadedError` with `--pack-dir packs/mygo` hint | `< 1s` |
| **Optional MyGO 5-persona longitudinal testbed mounts cleanly & keeps byte-exact parity** | `python -m idiolect doctor --with-mygo --fast` | `[doctor] PASS`, exit `0` | `~2s` |
| **Full repository contract test suite & lint gates** | `python -m pytest tests/ -q` and `ruff check .` and `python -m idiolect gate style` | 0 failures, 0 lint violations | `~45s` |

---

## Clean-Wheel Isolation Check

To verify the published wheel has zero dependency on repository source trees or optional packs:

```bash
python -m pip install build
python -m build --wheel
python -m venv /tmp/idiolect-clean
/tmp/idiolect-clean/bin/python -m pip install --no-deps dist/idiolect-*.whl
cd /tmp
/tmp/idiolect-clean/bin/python -m idiolect selftest
/tmp/idiolect-clean/bin/python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy --no-save
```
