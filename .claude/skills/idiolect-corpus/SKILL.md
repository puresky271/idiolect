---
name: idiolect-corpus
description: "Build and validate a local external character corpus for idiolect voice distillation. Covers the seven JSONL fields, deterministic SHA-256 train/holdout splitting, quality audit, corpus guards, and the strict no-copyrighted-text policy."
---

# idiolect-corpus：准备外部本地语料

本步骤产出**格式正确、可复现、绝不提交入库**的外部语料目录，供蒸馏命令消费。权威说明见 [`packs/mygo/docs/corpus-distillation.md`](../../../packs/mygo/docs/corpus-distillation.md)。

## 1. 目标格式与路径

目标目录：`$IDIOLECT_CORPUS_DIR/{lang}.jsonl`（默认 `<repo>/raw/gold/`），每行一个 JSON 对象：

| 字段 | 说明 |
|---|---|
| `character` | 角色 key（如 `anon` / `tomori` / `rana` / `soyo` / `taki` 或自定义包 key） |
| `text` | 单条台词文本 |
| `source` | 首个来源标签 |
| `also` | 覆盖该文本的全部来源排序列表 |
| `dir` | 来源目录或章节标识 |
| `lang` | `jp` / `cn` / `en` 等 |
| `split` | `train` 或 `holdout` |

确定性切分规则（`packs/mygo/tools/corpus/build_gold.py`）：仅根据 `sha256(text)[:8] % 100 < 20` 划入 `holdout`，其余归 `train`。

## 2. 参考包命令（`packs/mygo`）

```bash
# 可选来源抓取 / 整理（自行遵守来源条款，仓库不分发数据）
py -X utf8 packs/mygo/tools/corpus/crawl_bestdori.py --locales jp,cn --workers 8
py -X utf8 packs/mygo/tools/corpus/prep_hf_corpus.py

# 合并去重 + 稳定切分 + 质量体检
py -X utf8 packs/mygo/tools/corpus/build_gold.py --dry-run
py -X utf8 packs/mygo/tools/corpus/build_gold.py
py -X utf8 packs/mygo/tools/corpus/audit_corpus_quality.py
```

## 3. 验收与红线

- `gold_stats.json` 中各语言行数与 `train`/`holdout` 切分数均非零；`build_gold.py` 在 0 行时拒绝写出（除非 `--force-empty`）。
- 审阅 `report/corpus_audit.md` 中的重复率、多人行（`・`）与来源重合度；该脚本仅出体检表，不拦截退出码。
- 所有下游脚本读语料前走 `idiolect.paths.require_corpus()`，缺语料或空文件时给明确 `[stop]` 提示。
- **严禁将原始台词提交入库**：`.gitignore` 排除 `raw/` 与 `*.jsonl`，包内 `data/` 只能放无原句的聚合统计。

---

相关：[`packs/mygo/docs/corpus-distillation.md`](../../../packs/mygo/docs/corpus-distillation.md) ｜ [`docs/engineering-lessons.md`](../../../docs/engineering-lessons.md)
