# 语型特征蒸馏、场景体系与写作纪律（`packs/mygo`）

> 本手册属于可选领域包 [`packs/mygo`](../README.zh-CN.md)，记录从原始台词蒸馏五类语型特征、组织 26 个场景并将规则落入四层 prompt 的方法与硬约束。核心通用评测与上下文编译架构见 [`docs/README.md`](../../../docs/README.md)。

**目录**：[1 为什么需要同角色同场景参照](#1-为什么需要同角色同场景参照) ｜ [2 五类语型特征与代码落点](#2-五类语型特征与代码落点) ｜ [3 26 场景体系与顺序不变量](#3-26-场景体系与顺序不变量) ｜ [4 写进 prompt 的措辞红线](#4-写进-prompt-的措辞红线) ｜ [5 触发词与会话隔离纪律](#5-触发词与会话隔离纪律) ｜ [6 修改后的必跑验证](#6-修改后的必跑验证)

---

## 1. 为什么需要同角色同场景参照

不做微调时，控制模型表达的唯一杠杆是进 prompt 的文本与出站后处理。如果缺乏明确参照，通用模型在扮演角色时会稳定滑向冗长、客服式共情模板与强行升华收尾。

蒸馏与评测必须共享同一参照系：**同角色、同场景的语料分布**。同一角色在不同场景下的句长可相差 1.6–2.6 倍，不同角色在同一场景下（如被示好场景中 7 字 vs 17 字）差异更显著，因此不能用全局平均数一刀切。

四层装配将蒸馏结果按变化频率从稳到动固定排布（静态前缀利于缓存，动态层放末尾）：

| 层 | 职责 | 变化频率 | `packs/mygo` 实现位置 |
|---|---|---|---|
| `canon` | 角色长档案 | 静态 | `packs/mygo/idiolect_pack_mygo/characters/<key>/canon.py` |
| `voice` | 语气清单、口癖、关系态度差与反模板硬约束 | 静态 | `packs/mygo/idiolect_pack_mygo/characters/<key>/voice.py` |
| `style_target` | 可检验的字数、句数、标点与自称尺度（命中场景时切换场景值） | 每轮 | `packs/mygo/idiolect_pack_mygo/style_target.py` + `scene_length_targets.py` |
| `turn_logic` | 命中场景或主题时注入的本轮行动指引 | 每轮（按需） | `packs/mygo/idiolect_pack_mygo/general_scenes.py` + `characters/<key>/turn_logic/` |

---

## 2. 五类语型特征与代码落点

| 特征类别 | 蒸馏模块（`idiolect/distill/`） | 统计产物（`packs/mygo/data/`） | 运行时落点（`packs/mygo/idiolect_pack_mygo/`） |
|---|---|---|---|
| 场景分类 | `scene_discover.py`、`validate_scenes.py` | 26 个场景原型与分离度报告 | `scene_classifier.py` |
| 每场景长度目标 | `scene_char_baseline.py` + `export_scene_targets.py` | `scene_char_baseline.json`、`scene_length_targets.py` | `style_target` 层（命中时覆盖全局字长/句数） |
| 句式结构与口癖 | `style_features.py`、`verbal_tics.py`、`tic_profile.py`、`tic_by_scene.py` | `style_targets.json`、`tic_profile.json`、`tic_by_scene.json` | `voice` 清单、`style_target` 与场景模块 `tics` |
| 物品与话题词表 | `char_topic_vocab.py`、`scene_stats.py` | `scene_stats.json` 的 `vocab` 字段 | 场景指引中的具体名词示例 |
| 称呼关系 | `style_features.py` 称呼统计 + 角色档案 | — | `characters/*/voice.py` 的 `NICKNAME_RULE` 与称呼检查 |

口癖约束：

- `tic_profile.json` 按专指度 `specificity`（本角色每万字频次比最高其他角色）排序，用于核验 `voice.py` 的声称是否与实测一致；
- `tic_by_scene.json` 仅保留该 `(角色, 场景)` 格中 `count >= 5` 且 `lift >= 1.4` 的显著项，场景模块的 `SceneModule.tics` 只能取自此处。

---

## 3. 26 场景体系与顺序不变量

当前 `packs/mygo` 包含 13 个通用场景与 13 个角色专属场景：

```text
通用（13）：play_along affection crisis comfort low_mood wellwish schedule request
           fact_qa banter meta_language probe_stance third_party
专属（13）：anon_beauty anon_sns / tomori_lyrics tomori_nature
           taki_music_pro taki_soft_spot taki_shift
           soyo_observe soyo_tea soyo_past / rana_guitar rana_food rana_cat
```

**顺序不变量**：`packs/mygo/idiolect_pack_mygo/scene_classifier.py` 中 `_RULES` 的通用场景相对顺序必须与 `general_scenes.py` 的层内顺序完全一致，否则分类器与注入指引会出现错位。该不变量由 `tests/test_scene_turn_logic.py::test_layer_order_matches_classifier_order` 机械锁定。

> `affection` 等短句场景容易在纯向量检索中被句长带偏，因此改用反应词典锚定并对两套口径做同向核验；`soyo_observe` 由角色专属场景模块自行匹配触发词，不在 `_RULES` 中重复登记。

---

## 4. 写进 prompt 的措辞红线

1. **禁止可整句照抄的例句**：早期正例台词导致 22%–27% 的回复逐字照抄（最长公共子串 22 字）。现行规则由 `NoReusableExampleSentencesTests` 与 `packs/mygo/tools/gates/_gen_scene_check.py` 锁定——示例行内引号碎片长度上限为 `MAX_LEN = 4`（仅允许口癖级起手），角色档案原话改写为「从你自己的档案里取」。改写后逐字复述率降至 1%（最长公共子串 3 字）。
2. **字数预算作用域必须显式**：写成「**两句合计** N 字（不要每句都写满）」，防止模型理解为每句各自写满。
3. **角色可见文本严禁元叙述**：「语料」「实测」「中位」「p90」「基线」「lift」「频次」「统计」等词不得出现在 `canon`、`voice`、`style_target` 与 `turn_logic` 四个面。由 `py -X utf8 -m idiolect gate meta` 统一扫描。

---

## 5. 触发词与会话隔离纪律

- **正则片段不二次转义**：`SceneModule.pattern()` 直接编译触发词正则，不得再调用 `re.escape`。
- **触发词须有语料实证**：修改触发词后运行 `py -X utf8 -m idiolect --pack-dir packs/mygo distill verify-triggers`，剔除语料中无出现支撑的词项。
- **高误触场景用与逻辑**：如 `affection` 采用 `all_required=True` 加 lookahead 同时匹配示好信号与第二人称指向；注入层可比分类器更严格（如保护专属场景不被通用 `probe_stance` 覆盖）。
- **单会话去重与诊断隔离**：同一场景在同一 session 内仅注入一次，单轮最多注入 2 个块（`max_blocks=2`）。诊断函数 `layer_sizes()` 必须在 `idiolect/scene_engine.py::isolated_session_state()` 的 `ContextVar` 隔离副本中执行，不得推进真实会话状态。

---

## 6. 修改后的必跑验证

| 改动部位 | 至少运行 |
|---|---|
| 通用场景或深模块注入正文 | `py -X utf8 -m packs.mygo.tools.gates._gen_scene_check`、`py -X utf8 -m packs.mygo.tools.gates._tl_deep_check`、`pytest tests/test_scene_turn_logic.py` |
| `canon` / `voice` / `style_target` | `py -X utf8 -m idiolect gate meta` |
| 场景长度目标或分类规则 | `py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current`（改前后分目录 diff） |
| 任何进入 prompt 的变更 | `py -X utf8 -m idiolect doctor --with-mygo` + 探针与 `idiolect voice score` 回归 |

---

**上一篇**：[`corpus-distillation.md`](corpus-distillation.md) ｜ **下一篇**：[`turn-logic-and-voice-check.md`](turn-logic-and-voice-check.md) ｜ **返回**：[`packs/mygo/README.zh-CN.md`](../README.zh-CN.md)
