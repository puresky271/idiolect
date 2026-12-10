# 架构演进、版本策略与插件规范（v0.2.1）

> 配套参考：[`CONCEPTUAL-MODEL.md`](CONCEPTUAL-MODEL.md)、[`evidence-grounding.md`](evidence-grounding.md)、[`CHANGELOG.md`](../CHANGELOG.md)。

**目录**：[1 v0.2.1 核心架构总览](#1-v021-核心架构总览) ｜ [2 证据契约接入与旧 API 迁移](#2-证据契约接入与旧-api-迁移) ｜ [3 版本与兼容性策略](#3-版本与兼容性策略) ｜ [4 插件与领域包开发规范](#4-插件与领域包开发规范) ｜ [5 核心与可选领域包（`packs/mygo`）的关系](#5-核心与可选领域包packsmygo的关系) ｜ [6 关键设计取舍](#6-关键设计取舍) ｜ [7 现状与后续规划](#7-现状与后续规划)

---

## 1. v0.2.1 核心架构总览

| 模块面 | v0.2.1 架构能力 |
|---|---|
| 核心与领域插件（`idiolect/packs.py`、`registry.py`） | 内置双语参考包（`socratic-tutor`、`clinical-triage`）；支持声明式 `pack.json`/`pack.toml`、`--pack-dir` 与 `[project.entry-points."idiolect.packs"]` 挂载可选包；未加载领域包显式抛 `PackNotLoadedError` |
| 上下文编译（`idiolect/workspace.py`） | 12 层前缀稳定装配、整块预算裁剪 `trace`、跨渠道 `canonical_key` 去重、注入疲劳冷却（Injection Fatigue）与动态滑窗 |
| 双端边界与语用（`evidence_contract.py`、`response_boundary.py`、`pragmatics.py`） | 三态证据合同 `evidence-context/v1`、显式快照与 OTLP-JSON 适配器；确定性出站边界 `response-boundary/v1` 与 SHA-256 审计指纹；中英 6 类结构反谄媚检测 |
| 双轴与语型评测（`idiolect/evals/`） | 5 项注册能力（`style` / `epistemic` / `voice-similarity` / `spatiotemporal` / `long-context-stress`）；非补偿双轴门禁、N x N 角色区分矩阵、精确有理数 IRR（Cohen's κ / Fleiss' κ / Krippendorff's α）与 EvalGen 验证器对齐 |
| 评测自检与审计工作台（`mutants.py`、`studio_server.py`） | 29 同链变异自测（28/28 缺陷检出 + 1 等价 `M19` + 0/12 反控制误报）、运行期金丝雀、fail-closed manifest 锁、延迟披露与首判锁定本地 Studio（`idiolect serve`） |
| DX 与 CI 生态 | 8 份 Draft 2020-12 JSON Schema、JUnit/SARIF、`.idiolect.zip` 带校验和归档、`pytest11` 插件、`.pre-commit-hooks.yaml`、纯 Python 3.11+ 标准库零运行时依赖 |

---

## 2. 证据契约接入与旧 API 迁移

### 2.1 从无版本字典迁移至 `evidence-context/v1`

```python
# 旧写法（仍兼容，但发 DeprecationWarning；缺失 status 会被视为 current）
from idiolect.workspace import TemporalEvidenceContext
ctx = TemporalEvidenceContext.from_dict({"current": [{"text": "…", "evidence_id": "e1"}]})

# 推荐写法（严格校验：缺字段、未知字段、悬空引用、私有路径、评估字段均显式拒收）
from idiolect.evidence_contract import parse_evidence_context, validate_evidence_context
report = validate_evidence_context(raw)        # 收集全部问题，不抛异常
ctx = parse_evidence_context(raw)              # 存在 error 级问题直接抛出 ContractError
```

迁移清单：

1. 添加 `"schema_version": "evidence-context/v1"`；
2. 每条证据显式声明 `status`（`current` / `history` / `unknown`）与稳定 `evidence_id`；
3. 时间字段统一使用带时区的 ISO 8601 字符串；
4. 需要可见性隔离时声明 `observer_id` 与条目的 `visible_to`；
5. 将期望答案、gold 与隐藏值迁移至评测任务的 `expect` / `oracle`，绝不放入 `provenance`；
6. 运行 `py -X utf8 -m idiolect contract validate <file>` 核验。

### 2.2 Provenance 渲染与宿主接入

- 旧实现曾将 `provenance` 全部键渲染进 prompt；现行版本仅渲染白名单键（默认 `source` / `modality`，可由 `permissions.render_provenance_keys` 追加安全键）。
- 宿主应用不得直接向 `evidence_context` 塞入内部业务字典，应先投影为显式脱敏且声明权限的 `explicit-snapshot/v1`（或经 `idiolect.adapters.otel_genai` 转换 OTLP-JSON Span）。

---

## 3. 版本与兼容性策略

- **包版本（`idiolect.__version__`）**：补丁位（如 `0.2.0 → 0.2.1`）用于向后兼容的校准、修复与增强；破坏现有公开 API 或默认渲染契约的改动提升次版本号并在本篇与 [`CHANGELOG.md`](../CHANGELOG.md) 登记。
- **结构化合同版本**：8 份 JSON Schema 各自维护独立版本（`*/v1`）。语义变更或新增必填字段必须升级版本号，解析器对未知版本 fail-closed。
- **能力与评分器版本**：`idiolect capabilities` 的版本与各 `scorer_version` 自动写入 `manifest.json`；未预注册为干预变量的版本变化会阻断 `idiolect compare`。
- **内置套件与回放完整性**：内置回放绑定生成时套件的 SHA-256；修改套件而未复核并重录回放时，完整性检查与单测会直接失败。

---

## 4. 插件与领域包开发规范

### 4.1 领域包（`DomainPack` / `DeclarativePack`）

- **声明式领域包**：提供符合 `pack.v1.schema.json` 的 `pack.json` 或 `pack.toml`（声明 `canon`、`voice`、`style_target`、`concrete_lexicon`、可选场景规则与 `voice_baseline`），通过 `--pack-dir <dir>` 即可挂载。
- **代码型领域包**：实现 `idiolect.packs.DomainPack` 并在独立 `pyproject.toml` 中通过 `[project.entry-points."idiolect.packs"]` 暴露 `create_pack()`；可选实现 `voice_baselines()` 接入 `voice-similarity` 分布评分与 N x N 区分矩阵。
- **强隔离与指纹**：所有角色访问一律通过 `idiolect.packs` 与 `idiolect.registry`，禁止按角色名硬编码 `if/elif`。`source_digest()` 自动进入实验 `manifest`，包内容变动即阻断静默跨批次池化。

### 4.2 证据适配器（`EvidenceContextAdapter`）

- 声明 `name` 与 `version`，实现无副作用的 `to_context(payload) -> AdapterResult`；
- 只消费显式传入的映射，不自动访问数据库、本地聊天日志或外部网络；
- 不私自推导 `current` / `history` / `unknown`；丢弃不可见记录时仅记录 ID 与原因；
- 输出必须通过 `validate_evidence_context`。

### 4.3 评分部件与新能力

- 评分部件（`idiolect.evals.pipeline.Components`）必须返回含 `applicability`、`status`、`reason`、分子分母、证据与 `scorer_version` 的结构化 `Check`；
- 空回复、报错、干跑占位绝不能判 `pass`；无法机械确认的开放改写返回 `needs_review`；
- 新增能力须先写契约测试，在 `idiolect/capabilities.py` 注册边界声明，并在 `idiolect/evals/mutants.py` 增补至少 1 个可检出变异体与 1 个健康反控制，保证 `idiolect selftest` 全绿。

---

## 5. 核心与可选领域包（`packs/mygo`）的关系

`idiolect` 的演进遵循「**先在具体高难度对话语域里踩实工程问题，再抽离为领域中立的验证基础设施**」的路径：

- **v0.1 起源**：最早围绕五角色语料蒸馏、场景路由与反模板化建立起四层装配与评测纪律。
- **v0.2.x 正式架构**：无状态上下文契约编译、双轴非补偿门禁、29 变异自测与延迟披露审计工作台彻底解耦为通用核心（默认仅加载 `socratic-tutor` 与 `clinical-triage`）。
- **`packs/mygo/` 的双重角色**：
  1. **多角色语型相似度参考包**：以零原作台词的聚合统计形态，为 `voice-similarity` 与 N x N 跨角色区分评测提供可复现的五角色基准；
  2. **给 AI RP 同好保留的早期起源彩蛋**：完整保留了早期的五角色四层配置、独立 Claude / Codex 对话 Skill 与语料蒸馏手册（详见 [`packs/mygo/README.zh-CN.md`](../packs/mygo/README.zh-CN.md)）。

两者边界由代码硬锁：不挂载 `packs/mygo` 时，核心运行、核心单测、内置双轴评测与 `idiolect doctor` 完全不依赖它；调用方在未加载该包时请求其角色会收到带 `--pack-dir` 提示的 `PackNotLoadedError`。

---

## 6. 关键设计取舍

| 取舍项 | 候选方案 | 当前决策与理由 |
|---|---|---|
| 无版本证据字典 | ① 直接拒收 ② 兼容层 + 弃用警告 ③ 静默兼容 | ②：避免无预警破坏旧调用，同时不掩盖新契约要求 |
| Provenance 渲染 | ① 全量照抄 ② 白名单 + 显式声明扩展 ③ 完全不渲染 | ②：防止私有路径与评估字段意外进 prompt，同时保留可审计来源 |
| 评测内核位置 | ① 内置于零依赖核心包 ② 独立发行包 ③ 仅放仓库脚本 | ①：安装 wheel 即可离线跑 `eval`、`selftest`、`voice score` 与 `serve` |
| `needs_review` 退出码 | ① 并入 `FAIL (1)` ② 独立退出码 `3` | ②：CI 中仍为非零以防放行，同时与硬失败清晰区分，指向人工盲审队列 |
| 跨轴 vs 轴内加权 | ① 全局加权总分 ② 跨轴严格非补偿、仅语型轴内保留 `composite` 诊断 | ②：风格流利不能掩盖事实编造，事实正确也不能豁免客服腔塌陷 |

---

## 7. 现状与后续规划

**v0.2.1 已完成并验证**：

- 领域中立核心与 `DomainPack` 插件体系（含 `packs/mygo` 独立 wheel 与 clean-venv `--no-deps` 隔离验收）；
- 12 层上下文工作区、三态证据合同、出站边界、双语反谄媚与 OTLP-JSON 桥接；
- 29 同链变异自测（28/28 检出 + `M19` 等价体 + 0/12 反控制误报）；
- 本地零依赖 HCI 审计工作台（延迟披露 + 首判锁定 + 真实队列接线 + 英文诊断本地化）与 Next.js 交互官网；
- 9 家独立模型厂商端到端实证评估、独立评审委员会校验、`v0.2.1` 验证器校准与 2×2 平衡外部人工盲审试点研究（详见技术报告与 [`CHANGELOG.md`](../CHANGELOG.md)）。

**后续方向（不应视为已完成）**：

1. 未认证表示算子（中文数字读法、繁简转换）的成对认证与边界测试扩展；
2. 基于风险分层（低置信 / 高风险自动抽检 + pass 抽查）的审计工作台队列策略评估；
3. 更大样本、多领域（教育/医疗/客服等）外部审计者纵向研究；
4. 跨 tokenizer 精确 token 计量适配器（保持核心零第三方依赖前提下的可选插件）。

---

**上一站**：[`cli-reference.md`](cli-reference.md) ｜ **下一站**：[`engineering-lessons.md`](engineering-lessons.md) ｜ **索引**：[`README.md`](README.md)
