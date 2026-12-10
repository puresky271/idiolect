# `packs/mygo/data/` —— 派生聚合统计（不含原作文本）

本目录存放从外部本地语料**统计出来的聚合量**，随 `packs/mygo` 领域包发布，使离线评测与探针开箱可用。本目录**严禁包含任何原作台词、剧本或音频**。

| 文件 | 内容 | 生成命令 | 主要消费方 |
|---|---|---|---|
| `style_targets.json` | 5 角色全局说话尺度：字长中位/p90、句数、小句数、标点率、自称率、高频语气词 | `idiolect --pack-dir packs/mygo distill targets` | `idiolect/probe/`、`packs/mygo/tools/doctor_checks.py`（运行时尺度以 `idiolect_pack_mygo/style_target.py` 为准） |
| `scene_char_baseline.json` | 130 个 `角色\|场景` 分布与 `anchor_density`（`--no-exemplars`） | `idiolect --pack-dir packs/mygo distill baseline --no-exemplars` | `idiolect/evals/voice_similarity.py`、`idiolect/score/scene_distill.py`、唯一 `anchor_ref` 派生源 |
| `scene_stats.json` | 26 个跨角色场景统计与话题词表 `vocab`（`--no-exemplars`） | `idiolect --pack-dir packs/mygo distill stats --no-exemplars` | 场景分析与话题词表参考 |
| `tic_profile.json` | 5 角色口癖排行：频次、每万字率、句首/句末占比、`specificity` | `python -m idiolect.distill.tic_profile` | `characters/*/voice.py` 口癖声称核对 |
| `tic_by_scene.json` | 114 个 `角色\|场景` 显著口癖（`count >= 5`、`lift >= 1.4`） | `python -m idiolect.distill.tic_by_scene` | `SceneModule.tics` 唯一合法来源 |
| `style_profiles.json` | train-only 完整分布画像（无 `anchor_density`，无原句） | `idiolect --pack-dir packs/mygo distill profiles` | 无本地语料时 `voice score` 与探针的默认 gold 画像 |

## 口径守卫

1. **零原作台词**：`scene_char_baseline.json` 与 `scene_stats.json` 必须经 `--no-exemplars` 剥离例句字段；`tests/test_tooling_contracts.py` 与 `idiolect doctor --with-mygo` 持续扫描检查。
2. **语料换代核验**：重跑前通过 `py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles --check` 检查已发布画像与新语料是否一致。
3. **`anchor_ref` 唯一口径**：`style_profiles.json` 刻意不导出 `anchor_density`；`composite` 的 `anchor_ref` 唯一来源是 `scene_char_baseline.json` 按样本数加权派生值（见 [`docs/voice-evaluation.md`](../../../docs/voice-evaluation.md)）。

## 重建步骤

需先自备本地语料并设置 `IDIOLECT_CORPUS_DIR`（完整说明见 [`packs/mygo/docs/corpus-distillation.md`](../docs/corpus-distillation.md)）：

```powershell
$env:IDIOLECT_CORPUS_DIR = "D:\corpus\mygo-gold"
$env:IDIOLECT_DATA_DIR   = "packs/mygo/data"
$env:IDIOLECT_REPORT_DIR = "packs/mygo/data"

py -X utf8 -m idiolect --pack-dir packs/mygo distill targets
py -X utf8 -m idiolect.distill.tic_profile
py -X utf8 -m idiolect.distill.tic_by_scene
Remove-Item Env:\IDIOLECT_REPORT_DIR

py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles
py -X utf8 -m idiolect --pack-dir packs/mygo distill baseline --no-exemplars --out packs/mygo/data/scene_char_baseline.json
py -X utf8 -m idiolect --pack-dir packs/mygo distill stats    --no-exemplars --out packs/mygo/data/scene_stats.json
py -X utf8 -m idiolect --pack-dir packs/mygo distill scene-targets

py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles --check
py -X utf8 -m idiolect doctor --with-mygo --fast
```

使用同一份语料重复执行，6 份 JSON 的键集合、键序与值跨进程逐字段一致（内容级可重建，行尾差异不计入）。
