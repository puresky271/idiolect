---
name: idiolect-pipeline
description: "Orchestrate the end-to-end idiolect domain-pack and voice-distillation pipeline: corpus in, a mounted DomainPack (four-layer prompt + voice baselines) plus verified evaluation artifacts out. Chains the four stage skills (idiolect-corpus, idiolect-distill, idiolect-cast, idiolect-evaluate) with v0.2.1 unified CLI commands and gates."
---

# idiolect-pipeline：从语料到自定义领域包与评测证据

一句话：**带来外部语料，产出一个可挂载的 `DomainPack`（四层 prompt + `voice-baseline/v1`）与可复核的评测证据。**

```text
① 语料             ② 蒸馏                      ③ 领域包 / 角色包          ④ 评测与审计
外部台词集  →  派生聚合统计（packs/<id>/data/） →  DomainPack / 四层可跑  →  voice score / eval / 门禁
   │                   │                            │                        │
   └ 格式与切分        └ 跨进程可重建               └ 零例句 + 禁元叙述      └ 小样本不下结论
```

> `idiolect` v0.2.1 核心运行时是领域中立的（内置 `socratic-tutor` 与 `clinical-triage`）。多角色语料蒸馏的完整参考实现保留在可选包 [`packs/mygo/`](../../../packs/mygo/README.zh-CN.md) 中。

## 交接物与通过条件

| 阶段 | skill | 产物 | 通过条件 |
|---|---|---|---|
| ① 语料 | [`idiolect-corpus`](../idiolect-corpus/SKILL.md) | `$IDIOLECT_CORPUS_DIR/{lang}.jsonl` + `gold_stats.json` | 行数/切分数非零；质检表已审阅；无原作台词进仓库 |
| ② 蒸馏 | [`idiolect-distill`](../idiolect-distill/SKILL.md) | `packs/<id>/data/` 六份聚合 JSON + `scene_length_targets.py` | `distill profiles --check` 返回 0；跨进程逐字段一致 |
| ③ 领域包 | [`idiolect-cast`](../idiolect-cast/SKILL.md) | 声明式 `pack.json`/`pack.toml` 或代码型 `DomainPack` | `gate meta`、`doctor` 全绿；`dump prompt --all --matrix` 逐份审阅 |
| ④ 评测 | [`idiolect-evaluate`](../idiolect-evaluate/SKILL.md) | `voice score` / `eval` 实验登记 + `probe` 报告 + 变更前后 dump | 过 `selftest`、manifest 可比性锁与多臂池化/功效核查 |

## 典型命令序（以参考包 `packs/mygo` 为例）

```bash
# 0. 环境
py -X utf8 -m pip install -r requirements.txt

# 1. 语料（外部目录，不入库）
# PowerShell: $env:IDIOLECT_CORPUS_DIR = "D:\corpus\mygo-gold"
py -X utf8 packs/mygo/tools/corpus/build_gold.py
py -X utf8 packs/mygo/tools/corpus/audit_corpus_quality.py

# 2. 蒸馏（参考 packs/mygo/data/README.md）
py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles
py -X utf8 -m idiolect --pack-dir packs/mygo distill baseline --no-exemplars --out packs/mygo/data/scene_char_baseline.json
py -X utf8 -m idiolect --pack-dir packs/mygo distill stats --no-exemplars --out packs/mygo/data/scene_stats.json
py -X utf8 -m idiolect --pack-dir packs/mygo distill scene-targets

# 3. 领域包门禁
py -X utf8 -m idiolect gate meta
py -X utf8 -m idiolect doctor --with-mygo

# 4. 语型相似度与双轴评测
py -X utf8 -m idiolect selftest
py -X utf8 -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label dry --dry-run --assemble --registry --runs 1
py -X utf8 -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --html
```

## 自动部分 vs 人工编写部分

| 自动产出 | 必须人工编写 |
|---|---|
| 场景基线（130 格）、风格画像、口癖与话题词表 | `canon` 档案、`voice` 清单与反模板约束 |
| `style_target` 与场景长度目标 | 场景模块正文与触发词取舍（经 `distill verify-triggers` 验证） |

## 已知边界

- 语料不入库：`raw/` 与 `*.jsonl` 均在 `.gitignore`；发布包内仅允许聚合统计。
- 评分（`distill` / `fidelity` / `composite`）为相对量；跨批次比较必须通过 `idiolect compare` 的 manifest 锁。
- 词面事实选择器对单个汉字失明（见 [`docs/context-workspace.md`](../../../docs/context-workspace.md) 第 4 节）。
- grounding 机械匹配只认任务声明的 `any_of`；开放改写进入 `needs_review`，经 `idiolect serve` 延迟披露盲审工作台裁决。

---

相关：[`docs/README.md`](../../../docs/README.md) ｜ [`docs/plugins-and-versioning.md`](../../../docs/plugins-and-versioning.md) ｜ [`docs/engineering-lessons.md`](../../../docs/engineering-lessons.md)
