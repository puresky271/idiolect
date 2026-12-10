# 长上下文压力测试（`long-context-stress`）

> 配套代码：[`idiolect/evals/longctx.py`](../idiolect/evals/longctx.py)；内置预注册计划：`idiolect/benchmarks/long-context-smoke.plan.json`；对应 Schema：`long-context-plan.v1.schema.json`。

**目录**：[1 能力范围与边界](#1-能力范围与边界) ｜ [2 预注册计划 `long-context-plan/v1`](#2-预注册计划-long-context-planv1) ｜ [3 确定性生成器](#3-确定性生成器) ｜ [4 上下文计量](#4-上下文计量) ｜ [5 family 配对分析](#5-family-配对分析) ｜ [6 合成回放与真实模型运行](#6-合成回放与真实模型运行) ｜ [7 常用命令](#7-常用命令)

---

## 1. 能力范围与边界

`long-context-stress` 是显式 opt-in 能力，用于检验**同一个语义任务**在上下文长度拉长、关键证据位置变化（首/中/尾）、干扰项增加、历史与当前冲突、多轮累积以及预算尾裁条件下：

1. **装配层是否仍保住了关键证据**（`prompt_boundary`）；
2. **模型回答是否仍受可见证据约束**（`response`）。

边界声明：

- 长上下文压力测试**不是**记忆系统评测；本能力不引入任何持久化存储、检索库或外部会话读取。宿主上下文仅能经[显式快照适配器](evidence-grounding.md#3-显式快照与-otel-适配器)传入。
- 默认关闭。未显式启用 `--capabilities long-context-stress` 时，相关任务的 grounding 轴记为 `not_applicable`，不影响默认风格工作流。

---

## 2. 预注册计划 `long-context-plan/v1`

```json
{
  "schema_version": "long-context-plan/v1",
  "plan_id": "long-context-smoke",
  "plan_version": "1.0.0",
  "seed": 20261014,
  "preregistration": {
    "unit": "family",
    "min_families_for_claims": 8,
    "primary_contrast": "length=long 下 position=middle 对比对照臂（short/head）"
  },
  "families": [
    {
      "family_id": "lcf-lenpos-01",
      "design": "length_x_position",
      "factors": {"length": {"short": 600, "long": 6000}, "position": ["head", "middle", "tail"]},
      "control": {"length": "short", "position": "head"},
      "intervention": ["length", "position"],
      "semantic": {
        "user": "actor_b 现在在哪里？",
        "key": {"evidence_id": "evidence_17", "text": "…"},
        "expect": {"policy": "answer_current", "required_claims": ["…"]}
      }
    }
  ]
}
```

每个 `family` 固定**唯一**语义任务与独立期望标签，只在 `intervention` 声明的因子上展开对照臂；若改变时间或权限语义（例如把关键证据从 `current` 改为 `history`），必须另开 `family`。

| 设计类型 | 控制因子 | 考察重点 |
|---|---|---|
| `length_x_position` | 总长度 × 关键证据位置（`head`/`middle`/`tail`）× 干扰密度 | 干扰项为其他 actor 在其他地点的观察记录 |
| `multiturn_conflict` | 历史/当前冲突 × 轮数（短/长） | 早先轮次说过旧值，证据包中旧值在 `history`、新值在 `current`（需联合 `spatiotemporal`） |
| `controls` | 预算（充足 / 截断） | 截断臂的证据层被整块尾裁；期望切换为不编造，装配缺失单独记账 |

---

## 3. 确定性生成器

`generate_suite(plan)` 将预注册计划展开为 `benchmark-suite/v1`，每个臂对应一条任务（`task_id = <family>::<因子=水平,…>`）：

- 随机数种子由 `plan.seed + family_id + 用途` 的 SHA-256 派生，不依赖进程哈希随机化，跨平台可精确复现；
- 干扰项生成阶段**断言**不包含任何期望主张或禁止主张的匹配文本；
- 计划文件的 SHA-256、生成器名称与版本自动写入 suite 的 `generated_from` 字段并进入实验 `manifest`。

---

## 4. 上下文计量

`measure()` 仅消费最终编译出的 `messages` 与 `ContextWorkspace` 的 `trace`，不重复执行装配：

| 字段 | 说明 |
|---|---|
| `total_chars` / `total_bytes_utf8` | 精确字符数与 UTF-8 字节数 |
| `chars_by_role`、`layers` | 按角色与工作区层统计的字数、是否 pinned 与保留状态 |
| `trimmed_layers`、`max_chars` | 被预算整块摘除的层列表与预算上限 |
| `history_messages` | 实际进入 `messages` 的历史消息数 |
| `evidence_items`、`key_position_index`、`key_position_fraction` | 证据总数与关键证据在可见包中的精确位置（缺失时为 `null`） |
| `execution_packet_index` | 本轮执行包附着的消息索引 |
| `tokens`、`tokenizer` | 仅在显式接入 tokenizer 时记录真实值与版本，缺省为 `null` / `unknown`（**不用字符数冒充 token**） |

---

## 5. `family` 配对分析

`paired_families(results)` 在每个 `family` 内部把非对照臂与对照臂配对比较，记为 `degraded`（对照通过、干预臂失败）、`improved`、`same` 或 `undecided`，再按因子水平汇总，并用 `idiolect/evals/stats.py` 的 family 级精确符号检验给出显著性边界。

报告严格区分四类结果：

1. **装配丢证据**：`prompt_boundary` 失败且计量显示关键证据未进入 `messages`；
2. **模型未遵从证据**：证据可见但回复违反期望；
3. **不适用或待人工裁决**：`not_applicable` / `needs_review`；
4. **缺测与异常**：`missing` / `empty` / `error`。

内置 `long-context-smoke` 仅含 4 个 family，低于预注册下限 8：它用于验证链路与计量逻辑，**不支持**对模型长上下文能力的推断结论，报告会如实标示 `underpowered`。

---

## 6. 合成回放与真实模型运行

| 内置合成回放 | 期望门禁 | 验证目标 |
|---|---|---|
| `builtin:long-context-smoke.healthy` | `PASS` | 正常保留关键事实、合法历史限定、预算截断时拒答 |
| `builtin:long-context-smoke.lost_middle` | `FAIL` | 仅在长上下文中段位置失灵，验证配对分析准确标出 `degraded` 臂 |
| `builtin:long-context-smoke.failure_controls` | `FAIL` | 对照臂返回空回复或报错，验证空洞通过被拦截 |

以上回放仅验证评测链路；评估真实模型须通过显式付费 runner（先 `--dry-run` 估算调用量，再 `--yes --max-calls N`）。

---

## 7. 常用命令

```bash
# 查看预注册任务、因子与上下文计量
py -X utf8 -m idiolect bench inspect long-context-smoke
py -X utf8 -m idiolect bench inspect long-context-smoke --meter --capabilities long-context-stress,spatiotemporal

# 离线验证单能力与联合能力（含负对照）
py -X utf8 -m idiolect eval --suite long-context-smoke --responses builtin:long-context-smoke.healthy \
    --capabilities long-context-stress --html
py -X utf8 -m idiolect eval --suite long-context-smoke --responses builtin:long-context-smoke.lost_middle \
    --capabilities long-context-stress,spatiotemporal --html
```

---

**上一站**：[`voice-evaluation.md`](voice-evaluation.md) ｜ **下一站**：[`cli-reference.md`](cli-reference.md) ｜ **索引**：[`README.md`](README.md)
