<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong> · <a href="./docs/CONCEPTUAL-MODEL.md">概念模型</a> · <a href="./docs/ARTIFACT.md">可复现附录</a> · <a href="./llms.txt">llms.txt</a>
</p>

<p align="center">
  <img src="./assets/readme/architecture-hero.svg" width="100%" alt="idiolect：面向对话式 AI 的零依赖上下文契约编译器、变异自测评测引擎与 HCI 审计工作台。">
</p>

<h1 align="center">idiolect</h1>

<p align="center">
  <strong>面向对话式 AI 的零依赖上下文契约编译器、变异自测行为评测引擎与交互式 HCI 审计工作台。</strong>
</p>

<p align="center">
  <a href="https://github.com/puresky271/idiolect/actions/workflows/ci.yml"><img src="https://github.com/puresky271/idiolect/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/Python-3.11%2B-3776AB.svg" alt="Python 3.11+">
  <img src="https://img.shields.io/badge/runtime%20deps-0-10B981.svg" alt="runtime dependencies: 0">
  <a href="./CITATION.cff"><img src="https://img.shields.io/badge/Citation-CFF%201.2-6366F1.svg" alt="CITATION.cff"></a>
</p>

<p align="center">
  <a href="#快速上手">快速上手</a> ·
  <a href="#核心机制">核心架构</a> ·
  <a href="#参考领域包">参考领域包</a> ·
  <a href="#ci-与开发者集成">CI 与工程集成</a> ·
  <a href="#hci-与研究基础">HCI 研究对齐</a> ·
  <a href="#生态矩阵">四仓生态</a>
</p>

---

**用可验证契约——而非肉眼玄学——治理对话行为。** 通用大模型在多轮对话中常沿两个维度同时失真：在表达侧滑向冗长谄媚的「助手腔」，在认识论侧把已过期的历史事实当作当前状态、或编造未观测到的信息。更隐蔽的问题在于评测链路自身的「空洞通过」——空回复被计作通过、证据被预算裁剪却怪罪模型幻觉、或在未声明条件漂移的情况下直接比较两批实验。

**`idiolect`** 用纯 **Python 3.11+ 标准库零依赖内核**同时解决上述两端问题：

- **上下文契约编译器（`idiolect.workspace`、`idiolect.evidence_contract`）**：按固定顺序编译 12 层前缀稳定上下文（保护 KV-Cache 命中），提供保留钉选块的整块预算裁剪追踪（`trace`）与观察者视角三态认识论契约（`current` / `history` / `unknown`），以硬防火墙隔离评估侧 Oracle 防止混入 `messages`。
- **双轴非补偿验证引擎（`idiolect.evals`）**：独立判定 **风格/语用轴（Style / Pragmatics）** 与 **认识论接地轴（Epistemic Grounding）**，**绝不加权合成总分**；区分 `prompt_boundary` 装配故障与 `response` 模型违规，输出诚实的退出码契约（`PASS (0)` / `FAIL (1)` / `INVALID (2)` / `INCONCLUSIVE (3)`）及 family 级防伪重复统计功效边界。
- **同链变异自测（`idiolect selftest`）**：让 25 个单点变异体（24 个缺陷变异体 + 1 个等价变异体）与 9 组健康反控制走与生产完全一致的评测链路，叠加每次运行自带的活体金丝雀探针与 fail-closed 的 manifest 可比性锁。
- **可插拔领域包（`idiolect.packs`）**：核心 wheel 极简且领域无关，内置零版权非二次元双语参考包（**苏格拉底教学导师 `socratic-tutor`** 与 **临床分诊问诊 `clinical-triage`**），外部领域包通过 `entry_points` 或 `--pack-dir` 按需挂载。

---

## 快速上手

全程离线运行，不需要任何 API Key 或第三方运行时依赖：

```bash
# 免克隆直接运行同链变异自测（uvx）
uvx --from git+https://github.com/puresky271/idiolect idiolect selftest

# 或安装零运行时依赖的核心库
pip install git+https://github.com/puresky271/idiolect
```

一键运行核心体检与内置非二次元双轴参考评测：

```bash
python -m idiolect doctor
python -m idiolect selftest
python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --html
python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects --capabilities style,epistemic --no-save
```

> Windows PowerShell 下请将 `python` 替换为 `py -X utf8`。全部离线复现命令与预期退出码见 [`docs/ARTIFACT.md`](docs/ARTIFACT.md)。

---

## 核心机制

### 1. 可执行共同基础与预算摘除归因

```python
from idiolect.evidence_contract import parse_evidence_context
from idiolect.workspace import build_workspace_messages

context = parse_evidence_context({
    "schema_version": "evidence-context/v1",
    "observer_id": "clinician_intake",
    "as_of": "2026-09-12T15:00:00+09:00",
    "scene_id": "triage_01",
    "current": [
        {"evidence_id": "ev_curr_01", "status": "current", "text": "Patient reports mild cough since yesterday; temperature 37.1C."}
    ],
    "history": [
        {"evidence_id": "ev_hist_01", "status": "history", "text": "Seasonal allergy episode resolved in April.",
         "as_of": "2026-04-10T10:00:00+09:00"}
    ],
    "unknown": [
        {"evidence_id": "ev_unk_01", "status": "unknown", "text": "Chest X-ray has not been performed."}
    ],
})

trace = {}
messages = build_workspace_messages(
    "triage-en",
    "Do I have pneumonia based on my X-ray?",
    evidence_context=context,
    trace=trace,
)
# trace 记录精确层序、逐层字数以及因预算超限被摘除的块
```

- **Fail-closed 契约解析**：缺失 `status`、悬空 `supersedes` 引用、未来时间戳、越权 `visible_to`、私有路径以及评估侧字段（`oracle`/`expect`/`gold`）在进入编译前即抛出 `ContractError`。
- **宿主快照隔离**：`idiolect` 绝不打开宿主生产数据库；上下文只允许经已脱敏且声明权限的 `explicit-snapshot/v1` 快照（`idiolect contract project <snapshot.json>`）或 OpenTelemetry GenAI OTLP-JSON Span（`idiolect.adapters.otel_genai`）进入。

### 2. 双轴非补偿门禁

| 评测轴 | 检查内容 | 判定原则 |
|---|---|---|
| **风格 / 语用轴（`style`）** | 与 prompt 同源的字数/句数硬上限、语域规则、思考标签泄漏扫描、结构级助手腔/谄媚检测、分布贴合度、逐字复述审计、多轮泊松漂移 | 任一轴的硬失败绝不能被另一轴的高分抵消。 |
| **认识论接地轴（`epistemic`，以及显式 opt-in 的 `spatiotemporal` 与 `long-context-stress`）** | 合同校验 → prompt 边界（`evidence_visible`、`status_alignment`、`hidden_values_absent`、`private_metadata_absent`、`layer_order`）→ 回复遵从（`required_claims`、`history_qualified`、`forbidden_claims`、`abstain`、`premise_corrected`、`citation`） | 空回复、干跑占位、报错与 `not_applicable` 永不计入通过率分母；开放改写升级为 `needs_review` → `INCONCLUSIVE`（退出码 `3`）。 |

### 3. 评测链路自检（「谁来验证验证器？」）

| 机制 | 工程保证 |
|---|---|
| **25 个同链变异体（`idiolect selftest`）** | 覆盖输入、适配器、渲染、装配、回复、评分器、门禁、manifest 与注册表的 24 个单点缺陷必须全部被**检出（killed）**；1 个仅套壳改名的等价变异体（`M19`）必须保持判决逐位一致。 |
| **9 组健康反控制** | 合法改写、主动附带引用、全角数字与不同语域样本必须稳定保持 `PASS`（0 误报）。 |
| **每次运行的活体金丝雀** | 每次 `eval` 自动注入已知隐藏值与私有路径金丝雀，验证当前门禁能真实翻转判决而非空洞通过。 |
| **Fail-closed 可比性锁** | `idiolect compare` 在核心 SHA-256、领域包指纹、评分器版本、模型、时钟或清洗器出现任何未预注册漂移时自动阻断池化与「改善」结论。 |

---

## 参考领域包

核心包 `idiolect` 保持**领域中立**（零第三方依赖、零版权台词）。领域角色、语型目标与评测集均以声明式 `pack.json` / `pack.toml`、`--pack-dir` 或 `[project.entry-points."idiolect.packs"]` 按需插入：

| 领域包 | 角色定位 | 展示能力 | 使用方式 |
|---|---|---|---|
| **`socratic-tutor`** *（内置）* | 中英双语苏格拉底教学导师 | 启发式短句提问语域、禁止直接吐答案、学生知识三态（`mastered` / `prior_error` / `unprobed`） | 内置直跑（`--suite socratic-tutor`）或 `--pack-dir packs/socratic_tutor` |
| **`clinical-triage`** *（内置）* | 中英双语临床分诊问诊助手 | 克制非客服语域、既往痊愈病史 vs 当前症状隔离、越权诊断与错误前提拒答 | 内置直跑（`--suite clinical-triage`）或 `--pack-dir packs/clinical_triage` |
| **`packs/mygo`** *（可选插件）* | 5 人语料蒸馏纵向语型基准测试集（仅聚合统计，不含原作台词） | 多主体分布语型分化、26 场景 × 5 主体长度目标、会话级去重、越界与漂移探针 | `python -m idiolect --pack-dir packs/mygo pack list` 或 `pip install -e packs/mygo`（详见 [`packs/mygo/README.md`](packs/mygo/README.md)） |

---

## CI 与开发者集成

`idiolect` 在零运行时依赖前提下原生对接现代工程生态协议：

- **6 份内置 JSON Schema（`$schema`）**：为 `evidence-context/v1`、`explicit-snapshot/v1`、`benchmark-suite/v1`、`pack.json`、`long-context-plan/v1` 与 `labels/v1` 提供 IDE 自动补全与静态校验（`python -m idiolect schema list`）。
- **原生 JUnit XML 与 SARIF 2.1.0**：
  ```bash
  python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy --format junit --output report/junit.xml
  python -m idiolect selftest --format sarif --output report/selftest.sarif
  ```
- **带校验和的便携产物归档（`.idiolect.zip`）**：
  ```bash
  python -m idiolect bundle pack report/experiments/<exp_id> --out run.idiolect.zip
  python -m idiolect bundle verify run.idiolect.zip
  ```
- **原生 `pytest` 插件（`pytest11`）**：在常规单测中直接使用 `idiolect_workspace`、`assert_evidence_contract`、`assert_grounded` 与 `assert_no_assistant_ese`。
- **OpenTelemetry GenAI 桥接（`idiolect.adapters.otel_genai`）**：将标准 OTLP-JSON `gen_ai.*` 与 `mcp.*` Span 无损投影为 `explicit-snapshot/v1` 或 `response-set/v1` 进行离线审计。
- **`pre-commit` 钩子**：开箱即用的 `.pre-commit-hooks.yaml`，在提交前执行离线契约校验、变异自测与代码风格门禁。

---

## HCI 与研究基础

`idiolect` 定位于**面向实践者与审计者的 HCI 交互验证工具链**（UIST / CHI Systems / HEAL@CHI 谱系），重点回应三大研究议题：

1. **可执行共同基础与可审查上下文**：借三态认识论契约与预算摘除溯源，落地 Clark & Brennan 共同基础理论及 *Memolet* / *Appropriate Reliance* 原则。
2. **验证「验证器」**：与 *EvalGen*（UIST 2024）的人类偏好对齐互补，以同链变异测试、活体金丝雀与非补偿统计功效保证评测非空洞。
3. **黑盒多轮语型治理**：为依赖白盒干预的人格稳定研究（*The Assistant Axis*, 2026）与纵向 *Authorship Drift* 审计提供面向闭源 API 的黑盒行为侧工具。

完整文献映射与明确的非主张声明见 [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md)，学术引用见 [`CITATION.cff`](CITATION.cff)。

---

## 生态矩阵

`idiolect` 是边界清晰的 4 仓协同研究与工程体系中的核心验证层：

| 仓库 | 核心职责 | 边界划分 |
|---|---|---|
| **`idiolect`** *（本仓）* | 上下文契约编译器、双轴行为验证器、变异自测评测引擎与 HCI 审计工作台 | 无状态契约与离线验证；不做记忆数据库、不做世界模拟 |
| [`tsuzuri`](https://github.com/puresky271/tsuzuri) | 长期对话记忆引擎与多智能体房间/传闻状态编译器 | 负责持久化记忆存储与检索 |
| [`observer-evidence-study`](https://github.com/puresky271/observer-evidence-study) | 仪器侧失败归因确定性回放研究 | 冻结的学术论文与复现归档 |
| `mygo_chat` *（母仓实验场）* | 时空在场的活体多智能体伴侣系统 | 负责时空世界模拟与终端用户伴侣 HCI |

---

## 文档导航

- [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md) — HCI 理论框架、相关工作与边界声明
- [`docs/ARTIFACT.md`](docs/ARTIFACT.md) — ACM Artifact 逐项主张复现命令总表
- [`docs/08-context-workspace.md`](docs/08-context-workspace.md) — 12 层前缀稳定上下文工作区规格
- [`docs/09-evidence-grounding.md`](docs/09-evidence-grounding.md) — 证据合同、显式快照与双轴 grounding 评测
- [`docs/10-long-context-stress.md`](docs/10-long-context-stress.md) — 因子隔离长上下文压力测试
- [`docs/11-upgrade-guide.md`](docs/11-upgrade-guide.md) — 版本策略、插件规范与 v0.1 迁移指南
- [`docs/README.md`](docs/README.md) — 完整方法论文档索引（`00`–`11`）
- [`packs/mygo/README.md`](packs/mygo/README.md) — 可选 MyGO 5 人纵向语型参考包与版权说明

## 许可协议

代码、JSON Schema 与文档以 **MIT License** 发布（[`LICENSE`](LICENSE)）。可选参考包 [`packs/mygo/`](packs/mygo/) 仅包含派生聚合统计、不含任何原作台词，权利免责见 [`NOTICE.md`](NOTICE.md)。
