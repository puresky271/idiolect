# 统一 CLI 与开发者集成手册

所有核心与工具链命令均已收口至统一入口 `python -m idiolect`（安装后也可直接使用 `idiolect`；Windows PowerShell 统一使用 `py -X utf8 -m idiolect`）。全局参数 `--pack-dir <PATH>` 可重复传入，用于临时挂载可选领域包（如 `--pack-dir packs/mygo`）。

**目录**：[1 环境变量与路径解析](#1-环境变量与路径解析) ｜ [2 核心评测与自测命令](#2-核心评测与自测命令) ｜ [3 审计工作台、IRR 与归档](#3-审计工作台irr-与归档) ｜ [4 Prompt 检查、门禁与时钟](#4-prompt-检查门禁与时钟) ｜ [5 探针、评分与语料蒸馏命令](#5-探针评分与语料蒸馏命令) ｜ [6 CI 与开发者集成](#6-ci-与开发者集成) ｜ [7 API 密钥读取顺序](#7-api-密钥读取顺序)

---

## 1. 环境变量与路径解析

路径解析统一收口于 [`idiolect/paths.py`](../idiolect/paths.py)，所有输出默认写入 `report/`：

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `IDIOLECT_REPORT_DIR` | `<repo>/report` | 评测登记、HTML 报告、dump 与评分产物目录 |
| `IDIOLECT_DATA_DIR` | `packs/mygo/data`（源码）或已安装包内 `stats` | 派生聚合统计目录 |
| `IDIOLECT_CORPUS_DIR` | `<repo>/raw/gold` | 外部本地语料目录（仓库不分发语料） |
| `IDIOLECT_FIXTURES_DIR` | `<repo>/fixtures` | 探针占位与自定义夹具目录 |
| `IDIOLECT_MOCK_NOW` | 未设置（固定 `2026-09-12T15:00:00+09:00`） | 评测统一时钟；设为 `real` 切回真实时钟（不可与 pinned 批次比较） |
| `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` | — | 仅 `chat`、`run --yes` 与真实模型探针需要 |

---

## 2. 核心评测与自测命令

以下离线命令零依赖、零密钥即可在干净 wheel 环境中运行：

| 命令 | 功能说明 | 典型退出码 |
|---|---|---|
| `idiolect doctor [--fast] [--with-mygo]` | 全量离线体检：零依赖导入、契约与能力模式、自测、风格与元叙述门禁、单测、零写指纹校验 | `0` PASS / `1` FAIL |
| `idiolect selftest [--format text\|json\|junit\|sarif]` | 运行 29 同链变异体（28 缺陷 + 1 等价 `M19`）与 12 组健康反控制 | `0` PASS / `1` FAIL |
| `idiolect capabilities` | 列出 5 项注册能力（`style`、`epistemic`、`voice-similarity`、`spatiotemporal`、`long-context-stress`）及其边界 | `0` |
| `idiolect pack list` | 列出当前已激活领域包与角色键 | `0` |
| `idiolect schema list` / `schema show <name>` | 查看随包分发的 8 份 Draft 2020-12 JSON Schema | `0` |
| `idiolect contract validate <file>` | 自动识别并严格校验证据、快照、套件、计划、回复集或 manifest | `0` 合格 / `1` 违规 |
| `idiolect contract project <snapshot>` | 将 `explicit-snapshot/v1` 投影为 `evidence-context/v1` 并报告被丢弃记录 | `0` / `1` |
| `idiolect contract boundary <reply>` | 运行 `response-boundary/v1` 出站清洗并输出 SHA-256 审计指纹 | `0` |
| `idiolect bench list` | 列出内置 suite 与合成回放 | `0` |
| `idiolect bench inspect <suite> [--task ID] [--messages] [--meter]` | 检查任务期望、模型可见 messages 与上下文计量 | `0` |
| `idiolect eval --suite S --responses R [--capabilities …] [--format …] [--html] [--no-save]` | 双轴判定、金丝雀校验与实验登记 | `0` PASS / `1` FAIL / `2` INVALID / `3` INCONCLUSIVE |
| `idiolect run --suite S [--dry-run \| --yes --max-calls N]` | 干跑估算调用量，或显式确认上限后调用 OpenAI 兼容端点生成回复集 | `0` / `2` 拒绝 |
| `idiolect compare <exp_a> <exp_b> [--html F]` | 执行 fail-closed manifest 可比性锁与 family 配对统计 | `0` 可比 / `1` 阻断 |
| `idiolect report <exp_dir…> [--selftest] [--out F]` | 生成离线单文件 inspect HTML 报告 | `0` |
| `idiolect voice profile --input <path> [--actor NAME] [--json]` | 从文本或 JSONL 提取单份分布画像 | `0` |
| `idiolect voice profile --input <jsonl> --baseline-out <json> [--anchor-ref N]` | 按角色导出 `voice-baseline/v1` 映射，默认按各角色语料计算每百字锚点数 | `0` / `2` 输入无效 |
| `idiolect voice score --suite S --responses R` / `--probe-jsonl <path> [--baseline <json>]` | 评测语型、复合分与 N × N 区分矩阵。探针支持自有角色基线映射或领域包场景表 | `0` PASS / `1` FAIL / `2` 输入无效 |

用自己的角色做离线评测时，参照和待测 JSONL 都可使用 `{"actor":"巡灯员","text":"起风了。"}` 的格式。评分时加 `--json --output report/voice-score.json`，即可在 Studio 导入评分报告。详见[自有语料示例与锚点设置](voice-evaluation.md#11-用自己的语料生成基线在-studio-看区分矩阵)。

---

## 3. 审计工作台、IRR 与归档

```bash
# 启动零依赖本地 HCI 审计工作台（可选绑定实测 results.json 进入真实延迟披露盲审队列）
py -X utf8 -m idiolect serve --host 127.0.0.1 --port 8787
py -X utf8 -m idiolect serve --port 8787 --results report/experiments/<exp_id>/results.json

# 多标注者一致性（精确有理数 Cohen's κ / Fleiss' κ / Krippendorff's α）与验证器对齐
py -X utf8 -m idiolect review irr labels_r1.json labels_r2.json labels_r3.json
py -X utf8 -m idiolect review align consensus_labels.json report/experiments/<exp_id>/results.json

# 打包并校验带 SHA-256 清单的便携实验归档（.idiolect.zip）
py -X utf8 -m idiolect bundle pack report/experiments/<exp_id> --out report/run.idiolect.zip
py -X utf8 -m idiolect bundle verify report/run.idiolect.zip
```

---

## 4. Prompt 检查、门禁与时钟

```bash
# 查看已加载角色、单轮四层正文、逐层字符数与并排展示（不调模型）
py -X utf8 -m idiolect list
py -X utf8 -m idiolect prompt socratic-en "What is the answer?" --layers canon,voice,style_target,turn_logic
py -X utf8 -m idiolect sizes socratic-en "What is the answer?"
py -X utf8 -m idiolect --pack-dir packs/mygo showcase "我今天有点撑不住了"

# 改动 prompt / 工作区前后的证据 dump（代码修改对比请用 --phase current）
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
py -X utf8 -m idiolect dump workspace --contract

# 机械门禁集合
py -X utf8 -m idiolect gate style                              # UTF-8 无 BOM / LF / docstring / annotations / 简体规范
py -X utf8 -m idiolect gate meta                               # 四层可见文本元叙述禁词扫描
py -X utf8 -m idiolect gate oob [--label oob1 --gate]          # 输出侧越界审计（无参为自检）
py -X utf8 -m idiolect gate evidence [--label run1 --gate]     # 角色事实与称呼一致性（无参为自检）
py -X utf8 -m idiolect gate accept --before base --after new   # 五项独立验收门禁，任一退化即 FAIL

# 评测时钟管理（--set / --real 只打印需设置的环境变量行）
py -X utf8 -m idiolect clock
py -X utf8 -m idiolect clock --set 2026-09-12T03:00:00+09:00
```

---

## 5. 探针、评分与语料蒸馏命令

以下子命令用于多场景真实模型探针与可选领域包（如 `packs/mygo`）的语料蒸馏工作流：

### 5.1 探针（`idiolect probe`）

```bash
py -X utf8 -m idiolect --pack-dir packs/mygo probe fixtures
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label dry --dry-run --assemble --registry --runs 1
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label run1 --assemble --turn-logic --registry --cats 通用场景 --runs 3 --intervention prompt
py -X utf8 -m idiolect --pack-dir packs/mygo probe oob --label oob1 --runs 2 --gate
py -X utf8 -m idiolect --pack-dir packs/mygo probe multiturn --label mt1 --gate
py -X utf8 -m idiolect --pack-dir packs/mygo probe coverage
```

> 占位夹具的 system 字段为空，运行 `probe run` 必须显式传 `--assemble`（系统段短于 1000 字符会直接报错退出）。

### 5.2 评分与报告（`idiolect score`）

```bash
py -X utf8 -m idiolect --pack-dir packs/mygo score report --label run1 --scenes crisis,comfort --cat 通用场景
py -X utf8 -m idiolect --pack-dir packs/mygo score distill --labels run1 [--baseline report/scene_char_baseline_holdout.json]
py -X utf8 -m idiolect --pack-dir packs/mygo score html --labels run1
py -X utf8 -m idiolect --pack-dir packs/mygo score blind --a base_arm --b new_arm
py -X utf8 -m idiolect --pack-dir packs/mygo score pool off_arm on_arm1,on_arm2
py -X utf8 -m idiolect --pack-dir packs/mygo score power
py -X utf8 -m idiolect --pack-dir packs/mygo score copy-audit --cat 通用场景 --labels run1 --detail
py -X utf8 -m idiolect --pack-dir packs/mygo score repeat-rate --label run1
```

### 5.3 语料蒸馏（`idiolect distill`）

需自备本地语料并设置 `IDIOLECT_CORPUS_DIR`（完整说明见 [`packs/mygo/docs/corpus-distillation.md`](../packs/mygo/docs/corpus-distillation.md)）：

```bash
py -X utf8 -m idiolect --pack-dir packs/mygo distill analyze
py -X utf8 -m idiolect --pack-dir packs/mygo distill targets
py -X utf8 -m idiolect --pack-dir packs/mygo distill scene-targets
py -X utf8 -m idiolect --pack-dir packs/mygo distill baseline --no-exemplars --out packs/mygo/data/scene_char_baseline.json
py -X utf8 -m idiolect --pack-dir packs/mygo distill stats --no-exemplars --out packs/mygo/data/scene_stats.json
py -X utf8 -m idiolect --pack-dir packs/mygo distill tics
py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles [--check]
py -X utf8 -m idiolect --pack-dir packs/mygo distill verify-triggers
```

MyGO 领域包专属的语料抓取与角色包门禁脚本保留在 `packs/mygo/tools/`（如 `packs/mygo/tools/corpus/`、`packs/mygo/tools/gates/` 与 `packs/mygo/tools/export_roleplay_skill.py`）。

---

## 6. CI 与开发者集成

- **JUnit XML 与 SARIF 2.1.0**：
  ```bash
  py -X utf8 -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy --format junit --output report/junit.xml
  py -X utf8 -m idiolect selftest --format sarif --output report/selftest.sarif
  ```
- **8 份内置 JSON Schema**：`benchmark-suite.v1`、`evidence-context.v1`、`explicit-snapshot.v1`、`labels.v1`、`long-context-plan.v1`、`pack.v1`、`response-boundary.v1`、`voice-baseline.v1`。
- **原生 `pytest` 插件（`pytest11`）**：安装包后自动注册 `idiolect_workspace` fixture 与 `assert_evidence_contract`、`assert_grounded`、`assert_no_assistant_ese` 断言助手。
- **静态检查与 `pre-commit`**：运行 `ruff check .`（配置见 `pyproject.toml`）与 `py -X utf8 -m idiolect gate style`；仓库根目录提供 `.pre-commit-hooks.yaml`。

---

## 7. API 密钥读取顺序

[`idiolect/secrets.py`](../idiolect/secrets.py) 按以下优先级读取 `LLM_API_KEY`、`LLM_BASE_URL`、`LLM_MODEL`（均不入库，也绝不写入 `manifest.json`）：

1. 当前进程环境变量；
2. 仓库根目录 `.env`；
3. `.streamlit/secrets.toml`。

---

**上一站**：[`long-context-stress.md`](long-context-stress.md) ｜ **下一站**：[`plugins-and-versioning.md`](plugins-and-versioning.md) ｜ **索引**：[`README.md`](README.md)
