# 动态 `turn_logic` 与角色后处理边界（`packs/mygo`）

> 本手册属于可选领域包 [`packs/mygo`](../README.zh-CN.md)，说明输入侧动态场景指引（`turn_logic`）与角色专属后处理（`voice_check`）的搭建流程，以及它们与核心出站边界（[`idiolect/response_boundary.py`](../../../idiolect/response_boundary.py)）的分工。

**目录**：[1 与核心层的职责分工](#1-与核心层的职责分工) ｜ [2 输入侧：`turn_logic` 三层架构与搭建步骤](#2-输入侧turn_logic-三层架构与搭建步骤) ｜ [3 输出侧：`voice_check` 无损与有损边界](#3-输出侧voice_check-无损与有损边界) ｜ [4 经验与取舍](#4-经验与取舍)

---

## 1. 与核心层的职责分工

| 处理阶段 | 核心层（`idiolect/`，领域中立） | 领域包层（`packs/mygo/idiolect_pack_mygo/`） |
|---|---|---|
| 输入侧脚手架 | `scene_engine.py`（`SceneModule`、`SessionStore`、`isolated_session_state`） | `general_scenes.py`（13 通用场景）与各角色 `turn_logic/` 专属模块 |
| 出站协议边界 | `response_boundary.py`（`response-boundary/v1`：剥离思考标签/DSML/协议伪影并生成 SHA-256 摘要） | 角色 `voice_check/`（无损标点归一 + 显式开关控制的风格改写） |
| 通用反谄媚检测 | `pragmatics.py`（中英 6 类结构助手腔与谄媚检测） | `tone_profile.py`（角色专属基调诊断标签） |

改动时分别留存装配 diff 与清洗前后文本，避免把出站清洗的变化误算成模型本身进步。

---

## 2. 输入侧：`turn_logic` 三层架构与搭建步骤

`turn_logic` 位于四层装配的第四层，同一会话内同场景仅注入一次，每轮最多注入 2 个块（`max_blocks=2`），由三部分组成：

1. **通用场景层**（`packs/mygo/idiolect_pack_mygo/general_scenes.py`）：13 个通用语用场景 × 5 角色；
2. **角色专属场景层**（`packs/mygo/idiolect_pack_mygo/characters/<key>/turn_logic/scenes.py`）：角色特有兴趣与情境；
3. **主题深模块**（同目录单文件，如 `space.py`、`nap.py`、`home.py`）：单一高优先级主题的完整行为边界。

### 搭建七步法

1. **从探针 `excess` 挑场景**：优先处理正偏离最高且单靠长度目标压不住的场景（如同一场景同时出现过度沉默与过度铺陈）。
2. **核对参照口径**：同时对照向量原型检索与反应词典锚定；两者分歧时以反应词典为准并在模块头部记录差异。
3. **按三段结构写正文**：本轮对方在做什么（人话、无统计词）→ 可执行动作 → 分寸与边界情形。严守零可照抄例句（≤4 字口癖起手）与禁元叙述红线，口癖只从 `packs/mygo/data/tic_by_scene.json` 显著项取材。
4. **定触发词并验证**：用 `py -X utf8 -m idiolect --pack-dir packs/mygo distill verify-triggers` 做语料实证；易误触场景使用 `all_required=True` 与逻辑。
5. **接线与独立回退开关**：经角色包 `api.py::render_supplemental_blocks` → `packs/mygo/idiolect_pack_mygo/registry.py` → `idiolect/assemble.py` 接入，并为每个模块配置 `<PREFIX>_TURN_LOGIC_<KEY>_ENABLED=0` 回退开关。
6. **运行门禁套件**：
   ```bash
   py -X utf8 -m idiolect.gates.dump_turn_logic_gate --phase after
   py -X utf8 -m packs.mygo.tools.gates._tl_deep_check
   py -X utf8 -m packs.mygo.tools.gates.audit_role_packages
   py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
   py -X utf8 -m idiolect doctor --with-mygo
   ```
7. **克制模块数量**：长度目标能解决、占位夹具无法验证或仅为「更保险」而加的规则，不要单独开模块，因为所有规则共享有限的 prompt 注意力预算。

---

## 3. 输出侧：`voice_check` 无损与有损边界

当 prompt 侧多次对照实验仍无法稳定修正某类表层习惯（例如特定角色反复输出冗余语气词起手），且规则可在出站阶段确定性执行时，才考虑后处理。

**核心契约：无损清洗与有损风格改写严格分离。**

| 类型 | 入口 | 允许操作 |
|---|---|---|
| **无损清洗** | `voice_check.clean_reply` | 不改变语义内容的规范化：超配额感叹号软化、连排句号与省略号归一等 |
| **有损风格改写** | `characters/<key>/api.py::post_reply_voice_check`（如 `opener.strip_redundant_ack`） | 会删字的规则必须在 API 层显式调用并配独立 env 开关 |

### 规则验收四标准

1. **语料实证与明确例外**：例如仅当去掉起手后剩余正文 ≥ `MIN_REST` 且非疑问起手时才触发；短确认形态一律保留。
2. **对原作近乎 no-op**：拿规则扫描原作语料，若大比例改写原作台词说明规则过宽，必须收紧。
3. **诊断与改写分离**：超长告警、越界话术统计只报不改，交由评测与门禁处理。
4. **前后差异门禁**：改动后运行 `py -X utf8 -m packs.mygo.tools.gates.voice_check_diff_check` 与 `tests/test_voice_check_wiring.py`，锁定「短确认不动、疑问不动、达阈值才动」三边界。

### 各角色当前后处理覆盖

- **Tomori（灯）**：省略号配额、成对省略号、大停顿独立成段、感叹号软化、起手节流、标点归一
- **Anon（爱音）**：省略号与语气词断句规范
- **Taki（立希）**：装饰音、语尾助词与软化回应
- **Soyo（素世）**：称呼归一、标点、语气判定与阈值诊断
- **Rana（乐奈）**：冗余起手改写（API 层独立开关）、标点、语气判定与阈值诊断

---

## 4. 经验与取舍

- **静态层收益比动态层更稳**：`canon`、`voice` 与 `style_target` 改动在池化数据上更稳定；`turn_logic` 依赖触发精度与召回，验收标准应是触发矩阵通过且目标场景 `excess` 下降，而不是「模块数量增加」。
- **单轮 2 块上限不可随意放宽**：多个动态块叠在一起时模型常只遵从最后一块；宁可合并相近场景，也不为细碎情境不断拆新模块。
- **契约靠测试锁住**：`clean_reply` 的无损性质最容易在迭代中被「顺手删两字」侵蚀，必须由单元测试守住边界。

---

**上一篇**：[`features-and-scenes.md`](features-and-scenes.md) ｜ **返回**：[`packs/mygo/README.zh-CN.md`](../README.zh-CN.md) ｜ **核心文档**：[`docs/README.md`](../../../docs/README.md)
