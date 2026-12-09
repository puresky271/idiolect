# 架构演进、版本策略与插件规范（v0.2.0）

> 讲什么：`idiolect` 的契约演进与 API 规范、版本策略、领域包（`DomainPack`）与评分插件开发规范、评测结论边界与后续路线图。 ｜ 前置：无；细节分别在 [`CONCEPTUAL-MODEL.md`](CONCEPTUAL-MODEL.md)、[`09`](09-evidence-grounding.md) 与 [`10`](10-long-context-stress.md)。

**目录**：[1 接口与架构总览](#1-接口与架构总览) ｜ [2 证据契约与接入规范](#2-证据契约与接入规范) ｜ [3 版本策略](#3-版本策略) ｜ [4 插件开发规范](#4-插件开发规范) ｜ [5 评测边界](#5-评测边界) ｜ [6 设计取舍](#6-设计取舍) ｜ [7 路线图](#7-路线图)

## 1. 接口与架构总览

| 模块面 | v0.2.0 架构能力 |
|---|---|
| 核心包与领域插件（`idiolect/packs.py`） | 内置双语参考包（`socratic-tutor`、`clinical-triage`），通过 `pack.json`/`pack.toml`、`--pack-dir` 或 `[project.entry-points."idiolect.packs"]` 挂载多角色语型包（如 `packs/mygo`） |
| 上下文编译（`idiolect/workspace.py`） | 12 层前缀稳定装配、整块预算裁剪 `trace`、`canonical_key` 跨渠道去重、注入疲劳冷却（Injection Fatigue）与动态滑窗 |
| 双端护栏（`idiolect/pragmatics.py`、`idiolect/response_boundary.py`） | 中英双语 6 类结构反谄媚检测；确定性出站边界 `response-boundary/v1` 与 SHA-256 无原文审计指纹 |
| 角色语型相似度（`idiolect/evals/voice_similarity.py`） | 零依赖分布级语型保真度（fidelity）、锚点复合分（composite）、逐场景蒸馏（scene_distill）与多角色交叉辨识矩阵（separation），原生支持 `packs/mygo` 语料基线与自定义 `voice-baseline/v1` |
| 双轴与多标注者裁决（`idiolect/evals/`） | `style` / `epistemic` / `voice-similarity` / `spatiotemporal` / `long-context-stress`；精确有理数 Cohen's κ、Fleiss' κ、Krippendorff's α 与 EvalGen 验证器对齐 |
| 统一 CLI 与 DX 套件 | `python -m idiolect doctor|selftest|eval|voice|run|compare|review|serve|contract|bench|pack|schema|bundle|gate|dump|clock|distill|probe|score`；Draft 2020-12 JSON Schemas、JUnit/SARIF、`.idiolect.zip`、`pytest11`、OTLP-JSON 桥接与本地 Studio 工作台 |
| 运行时依赖 | 零第三方运行时依赖（纯 Python 3.11+ 标准库，`dependencies = []`） |

## 2. 证据契约与接入规范

**证据上下文**：

```python
# 旧（仍可用，但会发 DeprecationWarning；缺失的 status 被当成 current）
from idiolect.workspace import TemporalEvidenceContext
ctx = TemporalEvidenceContext.from_dict({"current": [{"text": "…", "evidence_id": "e1"}]})

# 新（严格：缺字段、未知字段、悬空引用、私有路径都会报错）
from idiolect.evidence_contract import parse_evidence_context, validate_evidence_context
report = validate_evidence_context(raw)        # 不抛异常，收集全部问题
ctx = parse_evidence_context(raw)              # 有 error 级问题就抛 ContractError
```

迁移步骤：给字典加 `"schema_version": "evidence-context/v1"`；每条证据显式写 `status` 与稳定的 `evidence_id`；时间写成带时区的 ISO 8601；需要观察者可见性时加 `observer_id` 与条目的 `visible_to`；把评估用的期望、gold、隐藏值从证据里挪到评测任务的 `expect` / `oracle`；provenance 里不要放路径、数据库位置或评估字段。用 `python -m idiolect contract validate <文件>` 检查。

**provenance 渲染**：旧实现把所有 provenance 键照抄进 prompt。现在默认只渲染 `source` / `modality`；需要别的键时在合同里声明 `permissions.render_provenance_keys`。

**宿主系统接入**：不要再把宿主的字典直接塞进 `evidence_context`。导出成 `explicit-snapshot/v1`（已脱敏、带权限声明、status 由宿主投影），用 `ExplicitSnapshotAdapter` 转换，再传给 workspace。

## 3. 版本策略

- **包版本** `idiolect.__version__`：补丁位用于不破坏合同的修复与新增（本版 0.1.2 只新增模块与可选参数，旧调用不变）；破坏现有调用或渲染结果的改动进次版本号，并在本篇登记。
- **合同版本**（`evidence-context/v1`、`explicit-snapshot/v1`、`benchmark-suite/v1`、`response-set/v1`、`labels/v1`、`eval-results/v1`、`experiment-manifest/v1`、`long-context-plan/v1`）：字段的语义变化或新增必填字段 → 新版本号；解析器对不认识的版本**拒收**，不猜。
- **能力版本**（`idiolect capabilities` 里的 version）与 **scorer 版本**写进每次运行的 manifest；版本不同的两批默认不可比，除非把 `scorer` / `capabilities` 预注册为干预变量。
- **内置数据**：手写回放登记了生成时 suite 的 SHA-256；改了 suite 而没重录回放，测试与完整性检查会直接失败。重录前先确认回放仍然对应修改后的任务。

## 4. 插件开发规范

**adapter**（`idiolect.adapters.EvidenceContextAdapter`）：

- 有 `name` 与 `version`；`to_context(payload) -> AdapterResult`，无副作用；
- 只接收调用方显式交来的 mapping，不自行打开文件、数据库或网络；
- 不推导 current / history / unknown；不可见记录丢弃时只报告 ID 与原因；
- 输出必须通过 `validate_evidence_context`。

**评分部件**（`idiolect.evals.pipeline.Components` 的 `boundary` / `response` / `style` / `cleaner` / `assemble`）：

- 返回 `Check`（或同形状的字典），每项带 `applicability`、`status`、`reason`、分子分母、证据与 `scorer_version`；
- 空回复、报错、干跑占位绝不能给 `pass`（聚合层的完整性检查会抓）；
- 判不了就给 `needs_review`，不要猜；
- 自带的金丝雀会检验 `boundary` 与 `response` 能否翻转判决；新部件必须通过 `idiolect selftest`。

**新任务类型或新能力**：先写契约测试，再在 `idiolect/capabilities.py` 登记（版本、输入合同、适用任务、scorer、fixture、依赖、覆盖与不覆盖），再加至少一个会被抓到的变异体与一个健康反控制。

**领域包（`idiolect.packs.DomainPack` / `DeclarativePack`）**：

- 声明式领域包只需提供符合 `pack.v1.schema.json` 的 `pack.json` 或 `pack.toml`（含 `canon`、`voice`、`style_target`、`concrete_lexicon`、可选场景规则与 `voice_baseline`）；
- 代码型领域包（如多角色语型包 `packs/mygo`）通过 `[project.entry-points."idiolect.packs"]` 暴露 `create_pack()`，可选实现 `voice_baselines()` 以接入 `voice-similarity` 分布评分与多角色辨识矩阵；
- 领域包内容摘要（`source_digest()`）自动写入实验 manifest，包内容变更即阻断静默跨批次池化。

**代码与注释风格**：`ruff check .` 与 `python -m idiolect gate style` 必须通过，要求模块与公开函数 docstring 清晰准确，保持 UTF-8 无 BOM 与统一换行规范。

## 5. 评测边界

- 合成回放、干跑、单批次运行统计只描述链路，**不是**模型效果；
- 变异体被抓到 ≠ 自然缺陷检出率；
- family 数低于预注册下限时，PASS 只表示未检出违规；
- 机械匹配只认声明过的写法；未认证的表示算子（中文数字读法、繁简）走 `needs_review`；
- 模型 judge 是辅助证据，不改机械判定；
- 风格分与 grounding 分不合成总分；任何一轴的硬失败都不能被另一轴抵消；
- 跨模型、跨夹具、跨时钟、跨 scorer 的数字不可比，除非 manifest 判 comparable。

## 6. 设计取舍

以下几处会影响使用体验或公共合同。本版按「推荐」落地，若要改，改动面都在列出的模块里：

| 取舍 | 选项 | 本版选择 |
|---|---|---|
| 无版本证据字典 | ① 直接拒收 ② 兼容层 + 弃用警告 ③ 静默兼容 | ②：旧调用不断，新协议不被掩盖（`evidence_contract.TemporalEvidenceContext.from_dict`） |
| provenance 渲染 | ① 全量照抄 ② 白名单 + 合同声明扩展 ③ 完全不渲染 | ②（`render_evidence_block`） |
| 评测代码放哪 | ① 进 runtime 包（标准库） ② 独立发行包 ③ 只放 tools/ | ①：装了包就能离线评测与自测；付费 runner 的 openai 依赖仍是可选 extra |
| wheel 环境缺风格评分模块 | ① 判 missing（FAIL） ② 判 N/A 并在门禁说明与 manifest 里列出 ③ 静默跳过 | ②：不算通过、不进分母，跨环境批次不会被自动比较 |
| needs_review 的退出码 | ① 与 FAIL 相同 ② 单独的 3 | ②：CI 里同样非零，但能区分 |

## 7. 路线图

**v0.2.0 已实现并经过离线回归验证**：核心/领域包插件体系、12 层工作区（含去重、注入疲劳与动态滑窗）、三态证据契约与显式快照/OTLP-JSON 适配器、双语 `LocalePack`、双语反谄媚与出站边界、双轴非补偿评测、`voice-similarity` 角色语型相似度与交叉辨识矩阵、25 同链变异自测与运行期金丝雀、内部 `Fraction` 有理数 IRR 与 EvalGen 对齐、JUnit/SARIF/带校验和归档与本地零依赖 HCI 审计工作台。

**后续规划（不应被当作已完成）**：

1. 真实模型的端到端对比实测批次（涵盖 `socratic-tutor`、`clinical-triage`、`mygo-voice-similarity`、grounding 与长上下文压力矩阵）；
2. 官方网站与交互式审计工作台的视觉重构与多实验批次对比视图；
3. 跨模型、跨 tokenizer 的长上下文实证分析；
4. 未认证表示算子（中文数字读法、繁简转换）的认证与扩展。

---

**上一站**：[`10-long-context-stress.md`](10-long-context-stress.md) ｜ **索引**：[`README.md`](README.md)
