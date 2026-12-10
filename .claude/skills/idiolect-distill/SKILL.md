---
name: idiolect-distill
description: "Distill a local corpus into aggregate voice statistics and per-scene targets for idiolect domain packs. Covers v0.2.1 CLI distillation commands, --no-exemplars publishing, determinism checks, and rebuild verification."
---

# idiolect-distill：从外部语料产出派生聚合统计

本步骤将外部语料蒸馏为无原作文本的聚合统计（如 `packs/mygo/data/*.json`）及包内场景长度表（`scene_length_targets.py`）。权威细节见 [`packs/mygo/docs/corpus-distillation.md`](../../../packs/mygo/docs/corpus-distillation.md) 与 [`packs/mygo/docs/features-and-scenes.md`](../../../packs/mygo/docs/features-and-scenes.md)。

## 1. 标准蒸馏命令序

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
```

## 2. 关键口径

- `style_targets.json` 不过滤 `split`；`style_profiles.json` 为 train-only 且不导出 `anchor_density`（`composite` 的 `anchor_ref` 唯一来源于 `scene_char_baseline.json` 样本加权派生）。
- 发布形态必须使用 `--no-exemplars` 剥离全部原句，禁止手工改 JSON。
- 派生聚合产物必须跨进程内容级确定性可重建（并列项按字典序兜底）。

## 3. 验收

```bash
py -X utf8 -m pytest tests/ --basetemp=report/_pytest_tmp -q
py -X utf8 -m idiolect doctor --with-mygo
```

核对项：6 份聚合 JSON 均非空、`distill profiles --check` 返回 0、无任何原作台词字段、修改场景体系时保持 `scene_classifier._RULES` 与 `general_scenes` 相对顺序一致。

---

相关：[`packs/mygo/docs/features-and-scenes.md`](../../../packs/mygo/docs/features-and-scenes.md) ｜ [`packs/mygo/data/README.md`](../../../packs/mygo/data/README.md)
