# 语料获取、切分与派生统计（`packs/mygo`）

> 本手册属于可选领域包 [`packs/mygo`](../README.zh-CN.md)（早期 RP 起源参考包），用于自行重算聚合统计或将语料蒸馏流程迁移至其他角色集。仅使用核心框架、体验独立 Skill 或读取已发布聚合画像时，无需获取原作语料。

**目录**：[1 语料格式与不分发边界](#1-语料格式与不分发边界) ｜ [2 抓取与合并链路](#2-抓取与合并链路) ｜ [3 质量审计与前置守卫](#3-质量审计与前置守卫) ｜ [4 六份派生聚合统计清单](#4-六份派生聚合统计清单) ｜ [5 完整重建命令](#5-完整重建命令) ｜ [6 可重建性与口径边界](#6-可重建性与口径边界)

---

## 1. 语料格式与不分发边界

外部本地语料格式为逐行 JSON（`{lang}.jsonl`，`lang` 取 `jp` 或 `cn`），由 `packs/mygo/tools/corpus/build_gold.py` 生成，每行含 7 个字段：

- `character`：罗马字角色键（`tomori` / `anon` / `rana` / `soyo` / `taki`）
- `text`：单条台词文本
- `source`：首次出现的来源标签（`bestdori` 或 `hf`）
- `also`：覆盖该文本的全部来源排序列表
- `dir`：出处目录或 `event{event_id}`
- `lang`：`jp` 或 `cn`
- `split`：`train` 或 `holdout`

语料本身不含场景字段；场景标签在蒸馏阶段由 `idiolect/distill/validate_scenes.py` 的 26 个场景原型经句向量近邻派生，运行时由 `packs/mygo/idiolect_pack_mygo/scene_classifier.py` 判定。

**不分发原则**：本仓库与 `packs/mygo/data/` **严禁包含任何原作台词、剧本或音频**。`scene_char_baseline.json` 与 `scene_stats.json` 在发布前通过 `--no-exemplars` 剥离全部原句字段；`tests/test_tooling_contracts.py::test_shipped_profiles_have_no_text` 与 `packs/mygo/tools/doctor_checks.py`（`idiolect doctor --with-mygo`）持续守卫该边界。

---

## 2. 抓取与合并链路

语料抓取与整理脚本位于 `packs/mygo/tools/corpus/`，全部命令在仓库根目录使用 `py -X utf8` 运行（需自行遵守来源站点条款与所在地区法律）：

### 第一步：抓取 Bestdori 剧本资产（需网络）

```powershell
py -X utf8 packs/mygo/tools/corpus/crawl_bestdori.py --locales jp,cn --workers 8 --limit 0
```

- 仅抓取 `.asset` JSON 文本结构，不下载音频；覆盖 11 类剧本目录（排除 `effects`）。
- 目录缓存与断点续跑记录保存在本地原始抓取目录下（已 `.gitignore`）。

### 第二步（可选）：整理 HuggingFace 快照

```powershell
py -X utf8 packs/mygo/tools/corpus/prep_hf_corpus.py
```

- 读取用户自行准备的本地 parquet 快照（仓库不附带数据集副本），丢弃含全角间隔号 `・` 的多人口径行以避免说话人污染。

### 第三步：合并去重与稳定切分

```powershell
py -X utf8 packs/mygo/tools/corpus/build_gold.py
```

- 输出写入 `IDIOLECT_CORPUS_DIR`（默认 `<repo>/raw/gold/`），产出 `{lang}.jsonl` 与 `gold_stats.json`。
- 同语言按 `(character, text)` 去重（`bestdori` 优先，来源合并进 `also`）；跨语言不去重。
- **确定性切分**：仅基于 `sha256(text)` 前 8 位十六进制模 100 划分（`< 20` 归 `holdout`，其余归 `train`），与行号和抓取顺序无关。

### 口径差异说明

- 除 `export_targets.py` 外，全部下游蒸馏与探针脚本默认只消费 `split == "train"`。
- `holdout` 仅用于最终样本外验收（`py -X utf8 -m idiolect --pack-dir packs/mygo distill baseline --split holdout --no-exemplars`，见 [`docs/voice-evaluation.md`](../../../docs/voice-evaluation.md)）。
- `export_targets.py` 刻意不过滤 `split` 以提高全局尺度样本量，因此 `style_targets.json` 与 train-only 的 `style_profiles.json` 在 `n` 上存在约 1.25× 差异。

---

## 3. 质量审计与前置守卫

```powershell
py -X utf8 packs/mygo/tools/corpus/audit_corpus_quality.py
```

该脚本输出去重率、多人口径占比、来源交集与中位字长表至 `report/corpus_audit.md`（仅作体检表，恒返回 0）。真正拦停流程的硬守卫在：

- `idiolect/paths.py::require_corpus()`：语料缺失或为 0 行时给出明确 `[stop]` 提示并退出；
- 写盘零结果守卫：`build_gold.py`、`prep_hf_corpus.py` 与 `export_scene_targets.py` 在 0 结果时拒绝覆盖目标文件（除非显式 `--force-empty`）；
- `py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles --check`：画像与语料不一致时返回退出码 1；
- `py -X utf8 -m idiolect doctor --with-mygo`：校验 `packs/mygo/data/` 6 份文件的存在性、形状与零原作台词红线。

---

## 4. 六份派生聚合统计清单

所有发布聚合统计位于 [`packs/mygo/data/`](../data/README.md)：

| 文件 | 核心内容 | 生成命令 | 说明 |
|---|---|---|---|
| `style_targets.json` | 5 角色全局尺度（字长中位/p90、句数、标点率、自称率、高频语气词） | `idiolect --pack-dir packs/mygo distill targets` | 含全量行；运行时尺度在 `packs/mygo/idiolect_pack_mygo/style_target.py` |
| `scene_char_baseline.json` | 130 个 `角色\|场景` 分布基线与 `anchor_density`（`--no-exemplars`） | `idiolect --pack-dir packs/mygo distill baseline --no-exemplars` | `voice-similarity`、`scene_distill` 与唯一 `anchor_ref` 派生源 |
| `scene_stats.json` | 26 个跨角色场景统计与话题词表 `vocab`（`--no-exemplars`） | `idiolect --pack-dir packs/mygo distill stats --no-exemplars` | 场景分布与话题名词来源 |
| `tic_profile.json` | 5 角色口癖排行（频次、每万字率、句首/句末占比、`specificity`） | `idiolect --pack-dir packs/mygo distill tics`（内部 `tic_profile`） | 核对 `voice.py` 声称口癖与实测差异 |
| `tic_by_scene.json` | 114 个 `角色\|场景` 显著口癖（`count >= 5` 且 `lift >= 1.4`） | `idiolect --pack-dir packs/mygo distill tics`（内部 `tic_by_scene`） | `SceneModule.tics` 唯一合法来源 |
| `style_profiles.json` | train-only 19 维完整分布画像（不含 `anchor_density`、不含原句） | `idiolect --pack-dir packs/mygo distill profiles` | 无本地语料时 `voice score` 与探针的默认 gold 画像 |

另有一份包内代码产物：`packs/mygo/idiolect_pack_mygo/scene_length_targets.py`（130 格场景字长与句数目标），由 `idiolect --pack-dir packs/mygo distill scene-targets` 原位更新。

---

## 5. 完整重建命令

在已备好本地语料的前提下（首次运行句向量蒸馏需安装 `requirements-corpus.txt`）：

```powershell
$env:IDIOLECT_CORPUS_DIR = "D:\corpus\mygo-gold"
$env:IDIOLECT_DATA_DIR   = "packs/mygo/data"
$env:IDIOLECT_REPORT_DIR = "packs/mygo/data"

# 1. 导出默认写入 REPORT_DIR 的聚合统计
py -X utf8 -m idiolect --pack-dir packs/mygo distill targets
py -X utf8 -m idiolect.distill.tic_profile
py -X utf8 -m idiolect.distill.tic_by_scene

# 2. 还原 REPORT_DIR，避免伴随 .md 报告落入 data/
Remove-Item Env:\IDIOLECT_REPORT_DIR

# 3. 导出画像与剥离例句的发布形态基线
py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles
py -X utf8 -m idiolect --pack-dir packs/mygo distill baseline --no-exemplars --out packs/mygo/data/scene_char_baseline.json
py -X utf8 -m idiolect --pack-dir packs/mygo distill stats    --no-exemplars --out packs/mygo/data/scene_stats.json
py -X utf8 -m idiolect --pack-dir packs/mygo distill scene-targets

# 4. 校验口径与红线
py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles --check
py -X utf8 -m idiolect doctor --with-mygo --fast
```

---

## 6. 可重建性与口径边界

- **内容级确定性**：`scene_stats` 词表与 `logodds_signature` 截断均已加入字典序兜底排序，避免受 Python 哈希随机化影响。用同一份语料独立重复运行，6 份 JSON 的键集合、键序与值逐字段一致（行尾 LF/CRLF 差异不计入）。
- **语料时点快照**：上游活动剧情会持续更新，重新抓取得到的 `n` 与分布自然随版本变化；派生统计属于特定语料快照的复现产物。
- **锚点唯一口径**：`style_profiles.json` 刻意不导出 `anchor_density`；`composite` 的 `anchor_ref` 统一由 `scene_char_baseline.json` 按样本数加权派生，缺失即报 `ValueError`。

---

**返回**：[`packs/mygo/README.zh-CN.md`](../README.zh-CN.md) ｜ **下一篇**：[`features-and-scenes.md`](features-and-scenes.md) ｜ **核心文档**：[`docs/README.md`](../../../docs/README.md)
