# 上下文工作区（`ContextWorkspace`）

> 配套代码：[`idiolect/workspace.py`](../idiolect/workspace.py)（纯标准库，零第三方依赖）。

**目录**：[1 设计动机](#1-设计动机) ｜ [2 12 层前缀稳定结构](#2-12-层前缀稳定结构) ｜ [3 预算裁剪、去重、疲劳冷却与滑窗](#3-预算裁剪去重疲劳冷却与滑窗) ｜ [4 事实选择器打分模型](#4-事实选择器打分模型) ｜ [5 证据块与装配 trace](#5-证据块与装配-trace) ｜ [6 变更审计与 prompt 证据纪律](#6-变更审计与-prompt-证据纪律)

`idiolect.workspace` 提供无状态的上下文编译骨架，不附带持久化记忆数据库、日程生成器或外部世界模拟服务。接入方通过显式参数或脱敏快照提供候选材料，由工作区按确定规则排序、裁剪并编译为 `messages`。

---

## 1. 设计动机

四层装配（`canon` / `voice` / `style_target` / `turn_logic`）解决的是「角色/系统应以何种语域发言」。但在多轮对话系统中，每轮还需注入历史摘要、当前状态、检索事实、按需证据与护栏指令，且候选材料总量往往超出上下文预算。

工作区模式将这一过程收敛为确定性的编译阶段：

1. 收集来自多路渠道的候选块与事实；
2. 按显式规则去重、打分、应用注入疲劳冷却与预算裁剪；
3. 按**固定 12 层前缀稳定顺序**编译成 `messages`，同步输出结构化 `trace`。

层序不变带来两个直接收益：静态前缀稳定利于 KV-cache 复用；装配结果可逐层追踪与 diff，使「装配丢证据」能与「模型幻觉」机械剥离。

---

## 2. 12 层前缀稳定结构

`ContextWorkspace.LAYER_ORDER` 固定定义以下 12 个系统层：

| # | 层键名 | 语义职责 | 默认位置说明 |
|---|---|---|---|
| 1 | `persona` | 角色 / 系统契约（`idiolect` 四层装配默认落于此） | 默认 pinned，不可裁剪、不可被外部块覆盖 |
| 2 | `historical_recap` | 历史对话摘要 | 稳定前缀区 |
| 3 | `current_state` | 当前状态（场景、日程、环境等） | 动态状态区 |
| 4 | `interlocutor_state` | 对话方状态 | 动态状态区 |
| 5 | `proactive_continuity` | 待续话头与连续性线索 | 动态状态区 |
| 6 | `fact_workspace` | 经 `select_facts` 选出的本轮事实卡 | 检索事实区 |
| 7 | `memory_recall` | 记忆召回结果 | 检索事实区 |
| 8 | `cluster_memory` | 长程主题簇记忆 | 检索事实区 |
| 9 | `conversation_arc` | 当前会话阶段与对话弧线 | 会话控制区 |
| 10 | `on_demand_evidence` | `evidence-context/v1` 渲染出的按需证据块 | 默认不 pinned（可显式 `evidence_pinned=True`） |
| 11 | `cognitive` | 认知与推理约束指令 | 尾部护栏区 |
| 12 | `recent_dialogue_guard` | 最近对话护栏（防复读、防自相矛盾） | 尾部护栏区 |

系统层之后紧接交替的 `history`（`user` / `assistant`）；本轮执行指令（`execution_packet`）不单独成系统块，而是追加到**本轮 `user` 消息末尾**，紧邻生成端以减少长前缀稀释：

```text
[ system(persona) ... system(recent_dialogue_guard),
  user(上一轮), assistant(上一轮),
  user(本轮输入 + execution_packet) ]
```

---

## 3. 预算裁剪、去重、疲劳冷却与滑窗

`idiolect/workspace.py` 内置以下确定性机制：

- **整块尾裁（Whole-block tail trimming）**：当总字符数超出 `max_chars` 时，从层序尾部向前**整块摘除**未 pinned 的层，避免半截上下文截断语义。被摘除的层记录在 `trace["trimmed"]`；若 pinned 层自身超出预算则发出 `RuntimeWarning` 而不静默超发。
- **同层合并与显式覆盖**：同一层允许多次 `add()`，默认追加合并；需要替换时显式传 `replace=True`。传入 `execution_packet` 但不存在可附着的 `user` 消息时直接报错，不静默丢弃。
- **跨渠道 `canonical_key` 去重**：在候选事实选择阶段，对具有相同 `canonical_key` 的多路记录保留优先级更高者，防止同一事实重复挤占预算。
- **注入疲劳冷却（Injection Fatigue）**：消费调用方显式提供的 `injection_ledger` 与 `consumption_shadow`，对近期重复注入且未触发重开的事实实施冷却降权；当检测到 `topic_reopen` 或 `explicit_recall` 信号时自动豁免冷却。跨会话账本持久化仍由宿主系统负责。
- **动态滑窗预算（`compute_dynamic_window_budget`）**：根据系统层开销与可用预算动态分配近期历史窗口大小。

### Python 调用示例

```python
from idiolect.workspace import build_workspace_messages

trace = {}
messages = build_workspace_messages(
    "triage-en",
    "Could this cough be pneumonia from my last X-ray?",
    blocks=[
        ("current_state", "Intake window: outpatient clinic morning shift."),
        ("fact_workspace", "Patient reported mild dry cough starting yesterday."),
    ],
    history=[
        {"role": "user", "content": "Hi, I have had a mild cough since yesterday."},
        {"role": "assistant", "content": "Thanks for sharing. Do you currently have a fever or shortness of breath?"},
    ],
    execution_packet="[Turn constraint] Answer in 2 concise sentences; do not diagnose without imaging.",
    trace=trace,
)
# messages[-1]["content"] 末尾附加 execution_packet
# trace 记录 max_chars、各层字符数、trimmed 列表及 evidence_layer 位置
```

> 若传入未挂载领域包的角色名（例如未加载 `packs/mygo` 时传入 `"Rana"`），`build_workspace_messages` 会显式抛出 `PackNotLoadedError`，不会静默回退。

---

## 4. 事实选择器打分模型

`select_facts` 实现词面通道的确定性候选排序，常数为实测校准值：

1. **词面重叠（门槛）**：查询与候选事实的 2/3-gram 求交，`min(12, Σ min(4, 词长)/2 + 0.65 × 交集大小)`。`2.0` 为强弱分界——低于 `2.0` 仍可参选但不能叠加渠道与类型加权，防止泛词碰撞被高权渠道顶到前排。停用词表同步剔除分词器可能切出的全部 2/3-gram 子串。
2. **渠道加权**：`schedule_recall (2.2) > turn_fact (2.0) > today_fact (1.6) > memory_recall (0.8) > gossip (-0.2)`。
3. **类型加权**：`correction (9.0) > commitment (6.5) > open_thread (5.0) > fact (1.0)`，确保纠偏与承诺压过普通旧事实。
4. **新近度加权**：相对候选集最新时间戳分 6 档（15 分钟内 `2.5` 递减至两周以上 `0.1`）。
5. **去重与双预算**：先按 `canonical_key` 与文本近去重，再受条数（默认 `10`）与字符数（默认 `3200`）双预算截断。

> **已知词面通道盲区**：中文分词正则要求至少 2 个 CJK 字符，单字主题（如「猫」「雨」「伞」）不会产出词面 token，导致重叠分为 0。需要覆盖单字或零词面重叠的语义召回时，应由上游接入向量通道或在候选词表中提供双字表述。

### 刻意留在宿主侧的能力

- **语义向量检索**：依赖外部句向量模型与索引设施，不属于零依赖核心。
- **跨会话持久账本与世界状态推导**：核心消费显式传入的账本和三态投影，不读写外部数据库。

---

## 5. 证据块与装配 `trace`

调用 `build_workspace_messages(..., evidence_context=...)` 时，仅当显式传入证据上下文才渲染 `on_demand_evidence` 层：

- 接受 `TemporalEvidenceContext` 实例或严格 `evidence-context/v1` 字典；旧无版本字典走兼容层并发出 `DeprecationWarning`（迁移方式见 [`plugins-and-versioning.md`](plugins-and-versioning.md)）。
- 默认 `evidence_pinned=False`：总预算紧张时，`on_demand_evidence` 会被整块尾裁并写入 `trace["trimmed"]`。评测链（`boundary.evidence_visible`）据此将该故障归因为**装配丢失证据**，而非模型幻觉。需要强制保住证据层时可显式传 `evidence_pinned=True`。
- 渲染只输出白名单元数据；评估侧 `expect` / `oracle` 永不进入该层。
- `trace` 只读不改，长上下文计量器（[`long-context-stress.md`](long-context-stress.md)）直接消费该结构。

---

## 6. 变更审计与 prompt 证据纪律

任何改动涉及 `ContextWorkspace` 层序、裁剪策略、执行包位置或证据渲染，均须在改动前后用同一命令留存 diff，且 `legacy.*` 用例必须保持零漂移：

```powershell
$env:IDIOLECT_REPORT_DIR = "report/ws_change/before"
py -X utf8 -m idiolect dump workspace --contract
# 修改代码后
$env:IDIOLECT_REPORT_DIR = "report/ws_change/after"
py -X utf8 -m idiolect dump workspace --contract
Remove-Item Env:\IDIOLECT_REPORT_DIR
```

---

**上一站**：[`quickstart.md`](quickstart.md) ｜ **下一站**：[`evidence-grounding.md`](evidence-grounding.md) ｜ **索引**：[`README.md`](README.md)
