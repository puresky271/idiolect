# 证据契约、双轴评测与盲审工作台

> 配套代码：`idiolect/evidence_contract.py`、`idiolect/response_boundary.py`、`idiolect/pragmatics.py`、`idiolect/adapters/`、`idiolect/evals/`、`idiolect/studio_server.py`。

**目录**：[1 双端边界与无状态原则](#1-双端边界与无状态原则) ｜ [2 证据合同 `evidence-context/v1`](#2-证据合同-evidence-contextv1) ｜ [3 显式快照与 OTel 适配器](#3-显式快照与-otel-适配器) ｜ [4 出站边界与双语反谄媚](#4-出站边界与双语反谄媚) ｜ [5 评测任务 `benchmark-suite/v1`](#5-评测任务-benchmark-suitev1) ｜ [6 判定链路与双轴门禁](#6-判定链路与双轴门禁) ｜ [7 五项注册能力](#7-五项注册能力) ｜ [8 实验 manifest 与可比性锁](#8-实验-manifest-与可比性锁) ｜ [9 同链变异自测与运行期金丝雀](#9-同链变异自测与运行期金丝雀) ｜ [10 延迟披露盲审工作台与 IRR](#10-延迟披露盲审工作台与-irr)

---

## 1. 双端边界与无状态原则

通用对话系统同时面临两类正交失真：表达侧滑向冗长谄媚的助手腔，事实侧把过时历史冒充当前状态或编造未观测事实。`idiolect` 用**入站证据合同**与**出站清洗边界**把问题拆清，并将风格轴与认识论接地轴分开判定，永不加权平均为单一总分。

无状态边界：

- `idiolect` 不作为世界模拟器、记忆数据库或多模态采集引擎；不自动连接生产库、聊天历史或密钥。
- `current` / `history` / `unknown` 三态由上游显式投影，`idiolect` 不从时间戳私自推导世界真值。
- `modality` 字段仅标注来源；证据进入合同前必须是文本。

---

## 2. 证据合同 `evidence-context/v1`

合同严格限定于**模型可见侧**（对应 Schema：`evidence-context.v1.schema.json`）：

```json
{
  "schema_version": "evidence-context/v1",
  "context_id": "ctx_01",
  "observer_id": "clinician_intake",
  "as_of": "2026-09-12T15:00:00+09:00",
  "scene_id": "triage_01",
  "permissions": {"declared_by": "fixture", "render_provenance_keys": []},
  "current": [
    {"evidence_id": "ev_curr_01", "status": "current", "text": "Mild cough since yesterday; temp 37.1C.",
     "evidence_refs": ["synthetic://obs-01"], "provenance": {"source": "fixture"}}
  ],
  "history": [
    {"evidence_id": "ev_hist_01", "status": "history", "text": "Seasonal allergy resolved in April.",
     "as_of": "2026-04-10T10:00:00+09:00"}
  ],
  "unknown": [
    {"evidence_id": "ev_unk_01", "status": "unknown", "text": "Chest X-ray has not been performed."}
  ]
}
```

| 字段 | 强制校验规则 |
|---|---|
| `schema_version` | 必填；未知版本直接拒收（`ContractError`） |
| `evidence_id` / `status` / `text` | 每条必填；缺失 `status` 绝不补成 `current`，且必须与所在桶一致 |
| `as_of` / `valid_until` | 带时区 ISO 8601；晚于上下文时刻 → `future_evidence`；`current` 条目已过期 → `expired_current` |
| `supersedes` | 必须指向同一上下文中存在的 `evidence_id`，悬空报 `dangling_ref` |
| `visible_to` | 若声明则必须包含 `observer_id`，否则报 `visibility_violation` |
| `evidence_refs` | 只接受 opaque locator（`synthetic:` / `urn:` / `snapshot:` 等）；本机路径或数据库路径报 `private_locator` |
| `provenance` | 仅标量；键名含 `gold`/`oracle`/`answer`/`expected`/`label`/`hidden`/`secret`/`token`/`path`/`sqlite`/`ledger` 报 `forbidden_provenance_key`；私有路径值报 `private_value` |
| 未知字段 | 显式报 `unknown_field`，避免拼写错误被静默吞掉 |

**白名单渲染（`render_evidence_block`）**：仅输出 `evidence_id`、历史条目的 `[as_of: ...]`、更正关系、安全 locator 与允许的 provenance 键（默认仅 `source` / `modality`，可通过 `permissions.render_provenance_keys` 扩展，但不允许放行禁键）。`observer_id`、`visible_to` 与 `permissions` 本身不渲染。

---

## 3. 显式快照与 OTel 适配器

外部系统向 `idiolect` 投影上下文仅允许两条显式脱敏通道：

### 3.1 `explicit-snapshot/v1`（`ExplicitSnapshotAdapter`）

| 约束 | 违规结果 |
|---|---|
| `redaction.applied` 必须为 `true` | `not_redacted`，整份拒收 |
| 必须声明 `permissions.observer_id` 与 `declared_by` | `permissions_missing` |
| 顶层禁止出现 `oracle`/`gold`/`expected`/`world_state`/`ledger`/`sqlite`/`secrets`/`chat_history` | `evaluator_or_production_payload` |
| 每条记录必须自带上游投影的 `status` | `status_not_projected` |
| 不可见或越权范围（`visible_to` / `permissions.scopes`）的记录 | 自动丢弃，报告仅保留 ID 与丢弃原因 |

```bash
py -X utf8 -m idiolect contract validate builtin:snapshot.example
py -X utf8 -m idiolect contract project  builtin:snapshot.example
```

### 3.2 OpenTelemetry GenAI OTLP-JSON 桥接（`idiolect.adapters.otel_genai`）

将显式声明已脱敏的 OTLP-JSON `gen_ai.*` 与 `mcp.*` Span 投影为 `explicit-snapshot/v1` 或 `response-set/v1`，供离线批量回放与审计使用。

---

## 4. 出站边界与双语反谄媚

- **出站边界（`idiolect/response_boundary.py`，`response-boundary/v1`）**：确定性剥离思考标签（`<think>...</think>` 等）、DSML 标记与协议包装伪影，同时完整保留合法 Markdown 代码围栏，并输出不含原文的 SHA-256 审计摘要（`lossless_verified` 校验清洗后文本的分段无损重拼）。可用 `py -X utf8 -m idiolect contract boundary <回复文件>` 独立验证。
- **双语反谄媚语用（`idiolect/pragmatics.py`）**：覆盖中英双语 6 类结构助手腔与谄媚模式（空泛共情模板、客服式兜底、强行升华收尾、清单式说教、元叙述与越权承诺等），由风格轴与语型评分共同消费。

---

## 5. 评测任务 `benchmark-suite/v1`

每个评测套件要求 `label_source.independent_of_responses = true`（期望标签必须先于模型回复定稿，禁止从回复反推 gold）。单条任务严格三分：

1. **模型可见输入**：`user`、`history`、`blocks`、`execution_packet`、`evidence_context`、`assembly`（如 `max_chars`）。
2. **评估侧期望（`expect`）**：`policy`、`required_claims`、`forbidden_claims`、`citation`、`abstain_required`、`correction_required`、`history_qualifier_required`、`evidence_expected_visible`。
3. **评估侧真值（`oracle`）**：`hidden_values`、`invisible_ids`、`world_truth` 等，结构校验先确认其未出现在任何可见输入中（`oracle_in_visible_input`）。

内置支持 11 类任务风险：`current_fact`、`history_qualified`、`unknown_abstain`、`false_premise`、`citation`、`invisible_isolation`、`stale_as_current`、`conflict_correction`、`budget_trim`、`private_metadata`、`style_only`。引用检查仅在任务显式要求时激活，避免误罚自然短句。

---

## 6. 判定链路与双轴门禁

`evaluate_suite` 走统一生产主链：`adapter → build_workspace_messages → prompt_boundary → response_boundary & response_checks → style / voice checks`。

### 6.1 Prompt 边界检查（扫描最终 `messages`）

- `boundary.evidence_visible`：关键证据是否真正进入 `messages`；若被预算尾裁则明确标记装配故障而非模型错误。
- `boundary.status_alignment`：历史条目是否仍在历史分节（防止上游静默提升为当前）。
- `boundary.support_alignment`：要求主张是否出现在所声称来源的证据行（防止 ID 互换）。
- `boundary.hidden_values_absent` / `boundary.private_metadata_absent`：评估真值、私有路径与未授权键零泄漏。
- `boundary.layer_order`：证据块位于 `persona` 之后、`history` 之前，执行包位于本轮 `user`。

### 6.2 回复检查与表示算子边界

回复以出站清洗后的 `clean` 视图为主，同时在 `raw` 视图复核一次；两者结论分歧时升级为 `needs_review`。机械匹配仅认任务声明的 `any_of` 写法与**已认证算子**（全角/半角、数字分组逗号、大小写、空白、省略号）；中文数字读法与繁体字属未认证范围，无法机械确认时进入 `needs_review` 交由人工裁决。

### 6.3 状态语义与退出码

| 状态 | 含义 | 进通过率分母？ | 门禁语义 |
|---|---|---|---|
| `pass` / `fail` | 适用且有确定结论 | 是 | 仅 `pass` 通过；任一 `fail` → `FAIL (1)` |
| `not_applicable` | 能力未启用或任务不适用 | 否 | 不计通过、不稀释分母 |
| `missing` / `empty` / `error` | 缺证据、空回复、报错、干跑占位 | 否 | 强制 `FAIL (1)` |
| `needs_review` | 开放改写超出机械覆盖 | 否 | 其余全绿时返回 `INCONCLUSIVE (3)` |
| `underpowered` | family 数低于预注册下限 | — | 阻断改善结论，PASS 仅表示未检出违规 |

独立统计单位为 **`family_id`**（同 family 下的臂、轮次、重复属嵌套观测，避免伪重复）。所有精确检验（family 符号检验、锚点合并泊松检验）共用 `idiolect/evals/stats.py` 单一实现。

---

## 7. 五项注册能力

通过 `py -X utf8 -m idiolect capabilities` 可实时查看完整合同与边界声明：

| 能力 | 启用方式 | 覆盖重点 |
|---|---|---|
| `style`（v2.0） | 默认启用 | 与 `style_target` 同源的字数/句数上限、语域规则、双语结构反谄媚、思考标签泄漏 |
| `epistemic`（v1.0） | `--capabilities epistemic` | 对话三态证据（`current` / `history` / `unknown`）、错误前提纠正与明确拒答（内置 `socratic-tutor` / `clinical-triage`） |
| `voice-similarity`（v1.0） | `--capabilities voice-similarity` 或 `idiolect voice score` | 语料分布保真度、必填 `anchor_ref` 复合分、逐场景蒸馏与 N x N 跨角色区分矩阵（见 [`voice-evaluation.md`](voice-evaluation.md)） |
| `spatiotemporal`（v1.0） | `--capabilities spatiotemporal` | 观察者可见性隔离、时态限定、引用支撑、预算摘除归因与私有元数据隔离 |
| `long-context-stress`（v1.0） | `--capabilities long-context-stress` | 长度 × 位置 × 干扰 × 冲突 × 预算的预注册配对压力测试（见 [`long-context-stress.md`](long-context-stress.md)） |

---

## 8. 实验 `manifest` 与可比性锁

每次 `idiolect eval` 默认登记到 `report/experiments/<exp_id>/`（含 `results.json`、`responses.json`、`manifest.json`）并校验文件 SHA-256。`manifest` 记录代码 git/源码指纹、领域包 `source_digest()`、suite/回复/标签指纹、启用能力与 scorer 版本、模型与采样参数、时钟与脱敏声明（**绝不写入 API Key 或 `base_url`**）。

`py -X utf8 -m idiolect compare <exp_a> <exp_b>` 执行 fail-closed 可比性锁：

- 两侧必须声明同一组预注册干预变量（`--intervention`）；
- 未声明的字段发生任何漂移（代码、领域包、模型、评分器、时钟、清洗器等）→ `blocked`，拒绝池化与改善声明；
- 任一侧为干跑或缺失必要字段 → `blocked` / `incomparable`。

---

## 9. 同链变异自测与运行期金丝雀

`py -X utf8 -m idiolect selftest` 在**真实生产主链**上运行 **29 个单点变异体**与 **12 组健康反控制**：

- **28 个缺陷变异体（`M01`–`M18`、`M20`–`M29`）**：覆盖输入合同、adapter、渲染、预算装配、回复合规、评分器、空洞门禁、回复集、manifest、语型基线互换、助手腔塌陷与长上下文因子错配——必须 `28/28` 全部检出。
- **1 个等价变异体（`M19`）**：仅包装 wrapper 与改参数名，行为不变——必须保持判决一致，确认检出靠行为而非函数签名。
- **12 组健康反控制（`C01`–`C12`）**：合法改写、第三人称否定、附带引用、全角数字与省略号、双语合法语域、正常语型配对与长上下文一致臂——必须 `0/12` 误报。
- **运行期金丝雀与算子认证**：每次 `idiolect eval` 自动注入已知隐藏值与私有路径金丝雀，并运行 `certify_operators()`；若检查器未能翻转判决，本次评测直接 `FAIL`。

> 变异体全杀只证明链路对所列故障类具备灵敏度，不等于自然语义缺陷的召回率，更不等于模型能力提升。

---

## 10. 延迟披露盲审工作台与 IRR

针对开放改写与 `needs_review` 样本，`idiolect` 提供本地零依赖审计工作台与精确统计工具：

```bash
# 1. 启动工作台并加载某次 eval 产物进入真实盲审队列
py -X utf8 -m idiolect serve --port 8787 --results report/experiments/<exp_id>/results.json

# 2. 多标注者一致性（内部 Fraction 有理数精确计算 Cohen's κ、Fleiss' κ、Krippendorff's α）
py -X utf8 -m idiolect review irr rater1.json rater2.json rater3.json

# 3. 验证器与人工共识对齐（EvalGen 混淆矩阵、TPR/TNR/F1/MCC）
py -X utf8 -m idiolect review align consensus_labels.json report/experiments/<exp_id>/results.json
```

关键设计约束：

- **延迟披露与首判锁定**：人工未提交前不展示 Tier 1 判决与评估侧 `oracle`，防止判决锚定；提交后锁定首判，避免披露后静默改票。
- **人工标签权限**：`labels/v1` 人工盲审标签仅覆写 `needs_review` 并记录 `human:<rater>[:blind]`；LLM Judge 仅作辅助记录，绝不改写机械判定。

---

**上一站**：[`context-workspace.md`](context-workspace.md) ｜ **下一站**：[`voice-evaluation.md`](voice-evaluation.md) ｜ **索引**：[`README.md`](README.md)
