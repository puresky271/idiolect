<p align="center">
  <a href="./README.md">English</a> · <strong>简体中文</strong> · <a href="https://puresky271.github.io/idiolect/">官网与工作台</a> · <a href="https://puresky271.github.io/idiolect/paper/">技术报告 (PDF)</a> · <a href="./docs/CONCEPTUAL-MODEL.md">概念模型</a> · <a href="./docs/ARTIFACT.md">可复现附录</a> · <a href="./llms.txt">llms.txt</a>
</p>

<p align="center">
  <img src="./assets/icon.png" width="76" alt="idiolect 图标">
</p>

<h1 align="center">idiolect</h1>

<p align="center">
  <strong>面向对话式 AI 的零依赖上下文契约编译器、双轴与角色语型相似度评测引擎，以及本地 HCI 审计工作台。</strong>
</p>

<p align="center">
  <a href="https://github.com/puresky271/idiolect/actions/workflows/ci.yml"><img src="https://github.com/puresky271/idiolect/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://puresky271.github.io/idiolect/"><img src="https://img.shields.io/badge/Website-GitHub%20Pages-0A0B0E.svg" alt="Website"></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-Apache_2.0-blue.svg" alt="License: Apache-2.0"></a>
  <img src="https://img.shields.io/badge/Python-3.11%2B-3776AB.svg" alt="Python 3.11+">
  <img src="https://img.shields.io/badge/runtime%20deps-0-10B981.svg" alt="runtime dependencies: 0">
  <a href="./CITATION.cff"><img src="https://img.shields.io/badge/Citation-CFF%201.2-6366F1.svg" alt="CITATION.cff"></a>
</p>

<p align="center">
  <a href="https://puresky271.github.io/idiolect/">在线官网</a> ·
  <a href="#技术架构">技术架构</a> ·
  <a href="#快速上手">快速上手</a> ·
  <a href="#核心能力">核心能力</a> ·
  <a href="#领域包与评测场景">领域包</a> ·
  <a href="#ci-与开发者集成">CI 与工具链</a> ·
  <a href="#文档导航">文档</a>
</p>

<p align="center">
  <img src="./assets/readme/cover.png" width="100%" alt="idiolect：上下文契约编译器、双轴评测与角色语型相似度验证引擎。">
</p>

---

对话模型在实际运行中常沿两个独立方向失真：表达侧容易滑向冗长谄媚的助手腔，事实侧则常把过期历史当作当前状态，或编造未观测到的信息。评测脚本自身也容易出现空洞通过，例如将空回复计入分母、在证据被预算裁剪后错怪模型幻觉，或在存在未声明变更的情况下直接横向比较两批实验。

`idiolect` 基于纯 Python 3.11+ 标准库（零第三方运行时依赖），提供上下文契约编译、双轴行为验证与角色语型相似度审计能力：

- **上下文契约编译器（`idiolect.workspace`、`idiolect.evidence_contract`）**：按 12 层前缀稳定顺序编译上下文，支持整块预算裁剪追踪（`trace`）、跨渠道去重（`canonical_key`）、注入疲劳冷却与三态观察者证据合同（`current`、`history`、`unknown`）。系统在边界处机械校验评估期望与真值，防止其混入 `messages`。
- **双轴非补偿验证（`idiolect.evals`）**：将风格/语用轴与认识论接地轴分开判定，不加权合并为单一总分；明确区分 `prompt_boundary` 装配故障与 `response` 模型违规，提供清晰退出码（`PASS 0`、`FAIL 1`、`INVALID 2`、`INCONCLUSIVE 3`）与 family 级统计边界。
- **角色语型相似度评测（`idiolect.evals.voice_similarity`）**：量化模型回复与语料蒸馏角色分布的接近程度，覆盖长度分位、句式结构、标点频率、自称比例、具体锚点密度、逐场景蒸馏（`distill` / `excess`）与 N x N 跨角色区分矩阵，同时显式惩罚助手腔与单角色精确重复。
- **同链变异自测（`idiolect selftest`）**：在真实评测主链上运行 29 个单点变异体（28 个缺陷变异体与 1 个等价变异体 `M19`）及 12 组健康反控制，结合每次运行的金丝雀检查与 fail-closed 的 manifest 可比性锁。
- **本地 HCI 审计工作台（`idiolect serve`）**：内置零依赖本地服务与前端静态包，支持交互式上下文预算模拟、变异矩阵审阅、双语语用沙盒与双盲人工裁决（内部使用有理数 `Fraction` 计算 Cohen's kappa、Fleiss' kappa 与 Krippendorff's alpha）。

---

## 技术架构

```mermaid
flowchart LR
  IN["01. evidence-context/v1<br/>current | history | unknown"] --> WS["02. ContextWorkspace<br/>12 层前缀稳定编译 + 预算溯源"]
  WS --> OUT["03. response-boundary/v1<br/>出站清洗 + 6 类中英反谄媚 + SHA-256"]
  OUT --> GATE["04. 双轴门禁与语型评测<br/>Style x Epistemic | 角色语型 | IRR"]
  SELF["idiolect selftest<br/>29 同链变异体 (28/28 检出) + M19 + C01..C12"] -.-> IN
  SELF -.-> WS
  SELF -.-> OUT
  SELF -.-> GATE
```

---

## 快速上手

全部离线验证无需 API Key 或第三方运行时包：

```bash
# 免克隆运行同链变异自测（uvx）
uvx --from git+https://github.com/puresky271/idiolect idiolect selftest

# 或安装核心运行时库
pip install git+https://github.com/puresky271/idiolect
```

运行核心体检与三个并列场景的离线验证：

```bash
python -m idiolect doctor
python -m idiolect selftest
python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --html
python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects --capabilities style,epistemic --no-save
python -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
python -m idiolect serve --port 8787
```

> Windows PowerShell 下请用 `py -X utf8` 替代 `python`。全部离线复现命令与预期退出码见 [`docs/ARTIFACT.md`](docs/ARTIFACT.md)。

---

## 核心能力

### 1. 上下文编译与预算摘除归因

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
# trace 记录层序、逐层字数以及因预算超限被摘除的块
```

- **严格契约解析**：缺失 `status`、悬空 `supersedes`、未来时间戳、越权 `visible_to`、私有路径或评估字段（`oracle`、`expect`、`gold`）均在编译前抛出 `ContractError`。
- **显式快照输入**：`idiolect` 保持无状态，不连接外部数据库。上下文经脱敏且声明权限的 `explicit-snapshot/v1` 快照（`idiolect contract project <snapshot.json>`）或 OpenTelemetry GenAI OTLP-JSON Span（`idiolect.adapters.otel_genai`）接入。
- **出站边界与双语语用**：`idiolect.response_boundary` 确定性剥离思考标签、DSML 与协议伪影，同时保护合法 Markdown 代码围栏，并输出不含原文的 SHA-256 审计指纹（`lossless_verified` 校验清洗后文本的分段无损重拼）；`idiolect.pragmatics` 覆盖 6 类中英双语结构助手腔与谄媚检测。

### 2. 非补偿双轴与角色语型相似度评测

| 评测轴 / 能力 | 检查内容 | 判定原则 |
|---|---|---|
| **风格与语用**（`style`） | 与 prompt 同源的字数和句数上限、语域规则、思考标签泄漏扫描、双语结构助手腔检测 | 跨轴门禁不可补偿：风格轴硬失败不能被接地轴通过抵消。 |
| **角色语型相似度**（`voice-similarity`） | 分布保真度（`0..100`）、必填 `anchor_ref` 复合分（风格轴内加权诊断量）、逐场景蒸馏（`distill`、`excess`）、角色内精确去重率（`distinct_ratio`）及 N x N 跨角色区分矩阵 | 缺失 `anchor_ref` 直接报 `ValueError`；出现助手腔会扣减复合分并触发 `voice.assistant_ese` 失败。 |
| **认识论接地**（`epistemic`，及显式 opt-in 的 `spatiotemporal` 与 `long-context-stress`） | 合同校验、prompt 边界（`evidence_visible`、`status_alignment`、`hidden_values_absent`、`private_metadata_absent`、`layer_order`）与回复遵从（`required_claims`、`history_qualified`、`forbidden_claims`、`abstain`、`premise_corrected`、`citation`） | 空回复、干跑占位、报错与 `not_applicable` 均不计入通过率分母。开放改写升级为 `needs_review`（`INCONCLUSIVE`，退出码 `3`）。 |

### 3. 评测链路自检

| 检查机制 | 工程保证 |
|---|---|
| **29 个同链变异体**（`idiolect selftest`） | 覆盖输入、适配器、渲染、装配、回复、评分器、门禁、manifest 与注册表的 28 个单点缺陷必须全部检出。1 个仅改名套壳的等价变异体（`M19`）必须保持判决一致。 |
| **12 组健康反控制** | 合法改写、附带引用、全角数字与合理语域样本必须保持 `PASS`（0 误报）。 |
| **每次运行的金丝雀检查** | 每次 `eval` 自动注入已知隐藏值与私有路径金丝雀，验证门禁在真实违规下会翻转判决。 |
| **Fail-closed 可比性锁** | 若核心 SHA-256、领域包指纹、评分器版本、模型、时钟或清洗器出现未声明变化，`idiolect compare` 自动阻断池化与改善结论。 |

---

## 领域包与评测场景

`idiolect` 通过 `DomainPack` 协议（声明式 `pack.json` / `pack.toml`、`--pack-dir` 或 `[project.entry-points."idiolect.packs"]`）将无状态核心与领域知识解耦，支持以下三个并列评测场景：

| 领域包 / 场景 | 定位 | 评测内容 | 离线验证命令 |
|---|---|---|---|
| **`socratic-tutor`** *（内置）* | 中英双语苏格拉底教学导师 | 启发式提问语域、禁止直接公布答案、学生知识三态（`mastered`、`prior_error`、`unprobed`） | `python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy` |
| **`clinical-triage`** *（内置）* | 中英双语临床分诊预检 | 克制非客服语域、既往痊愈病史与当前症状隔离、越权诊断与错误前提拒答 | `python -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.healthy` |
| **`packs/mygo`** *（可选包 / v0.1 RP 彩蛋）* | 5 角色语料蒸馏语型参考包与早期起源 RP 彩蛋（仅聚合统计；含 0 条原作台词） | 对齐 5 个角色画像与 130 格场景基线的分布保真度、锚点复合分、5x5 跨角色辨识矩阵、越界拒答与多轮漂移 | `python -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy` |

> `packs/mygo` 与领域中立核心显式解耦（未挂载 `--pack-dir packs/mygo` 直接请求其中角色会抛出 `PackNotLoadedError`）。它既是多角色 `voice-similarity` 评测参考包，也是给 AI RP 同好保留的 v0.1 早期起源彩蛋（内含独立 Claude/Codex 对话 Skill 与语料蒸馏手册）。

可直接对真实模型探针产物（JSONL）进行语型相似度评分：

```bash
python -m idiolect --pack-dir packs/mygo voice score --probe-jsonl report/probe_run1.jsonl
```

---

## CI 与开发者集成

所有工程集成接口均基于 Python 标准库实现，无额外运行时依赖：

- **8 份内置 JSON Schema（`$schema`）**：提供 `benchmark-suite/v1`、`evidence-context/v1`、`explicit-snapshot/v1`、`labels/v1`、`long-context-plan/v1`、`pack/v1`、`response-boundary/v1` 与 `voice-baseline/v1` 的 Draft 2020-12 校验（`python -m idiolect schema list`）。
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
- **OpenTelemetry GenAI 桥接（`idiolect.adapters.otel_genai`）**：将显式声明脱敏的 OTLP-JSON `gen_ai.*` 与 `mcp.*` Span 投影为 `explicit-snapshot/v1` 或 `response-set/v1`。
- **多标注者 IRR 与对齐（`idiolect review`）**：内部采用 `Fraction` 有理数精确运算并返回浮点摘要，支持 Cohen's kappa、Fleiss' kappa、Krippendorff's alpha 与 EvalGen 混淆矩阵（`python -m idiolect review irr` / `align`）。
- **`pre-commit` 钩子**：提供 `.pre-commit-hooks.yaml`，在提交前执行离线契约校验、变异自测与代码风格检查。

---

## 研究基础

`idiolect` 面向对话系统工程实践者与审计人员，参考以下交互式评测与接地对话研究脉络：

1. **可执行共同基础与可审查上下文**：将 Clark & Brennan 共同基础理论、*Grounding Gaps*（NAACL 2024）、*Memolet*（UIST 2024）与 *Appropriate Reliance*（CHI 2025）落地为三态认识论契约与预算摘除溯源。
2. **验证「验证器」**：与 *EvalGen*（UIST 2024）的人工偏好对齐工作流互补，以同链变异测试、运行期金丝雀检查与 family 级统计功效检验防止空洞通过。
3. **黑盒多轮语型治理**：为白盒人格稳定研究（*The Assistant Axis*, 2026）与纵向 *Authorship Drift* 审计提供面向闭源 API 的黑盒行为侧工具。

适用边界与明确的非主张声明见 [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md)，引用元数据见 [`CITATION.cff`](CITATION.cff)。

---

## 文档导航

- [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md)：HCI 理论框架、相关工作与边界声明
- [`docs/ARTIFACT.md`](docs/ARTIFACT.md)：ACM Artifact 逐项主张复现命令总表
- [`docs/quickstart.md`](docs/quickstart.md)：环境安装、内置参考包、CLI 速查与本地审计工作台
- [`docs/context-workspace.md`](docs/context-workspace.md)：12 层前缀稳定上下文工作区规格
- [`docs/evidence-grounding.md`](docs/evidence-grounding.md)：证据合同、快照/OTLP 适配器、双轴门禁与盲审工作台
- [`docs/voice-evaluation.md`](docs/voice-evaluation.md)：角色语型相似度、N x N 区分矩阵、池化、越界安全与多轮漂移
- [`docs/long-context-stress.md`](docs/long-context-stress.md)：因子隔离长上下文压力测试
- [`docs/cli-reference.md`](docs/cli-reference.md)：统一 CLI 命令手册、JSON Schema 与 CI 集成
- [`docs/plugins-and-versioning.md`](docs/plugins-and-versioning.md)：版本策略、`DomainPack` / 插件规范与路线图
- [`docs/engineering-lessons.md`](docs/engineering-lessons.md)：工程不变量与踩坑复盘
- [`docs/README.md`](docs/README.md)：完整文档导航中心
- [`packs/mygo/README.zh-CN.md`](packs/mygo/README.zh-CN.md)：可选 5 角色语型参考包、早期 RP 起源彩蛋与权利声明

## 许可协议

代码、JSON Schema 与文档以 **Apache-2.0 License** 发布（[`LICENSE`](LICENSE)）。领域包 [`packs/mygo/`](packs/mygo/) 仅包含派生聚合统计、不含任何原作台词，第三方权利说明见 [`NOTICE.md`](NOTICE.md)。
