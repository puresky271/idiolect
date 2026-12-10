<p align="center">
  <a href="./README.md">English</a> · <a href="./README.ja.md">日本語</a> · <strong>简体中文</strong> · <a href="../../README.zh-CN.md">返回核心仓库</a> · <a href="../../docs/README.md">核心文档</a>
</p>

# `idiolect-pack-mygo`（可选语型参考包 & 早期 RP 起源彩蛋）

> **`idiolect` 现已演进为领域中立的上下文契约编译、双轴评测与本地 HCI 审计工作台（见[核心仓库 README](../../README.zh-CN.md)）。**
>
> `packs/mygo` 是显式解耦的**可选领域插件包**，同时承担两重角色：
> 1. **多角色语型相似度（`voice-similarity`）参考基准包**：以零原作台词的聚合统计形态，提供 5 角色风格画像、130 格场景基线与 `5 × 5` 跨角色区分度基准；
> 2. **给 AI RP 同好保留的早期起源彩蛋**：`idiolect` 最早起步于 v0.1 的五角色语料蒸馏与反客服腔实验，这里完整保留了最初的四层角色包、独立 Claude / Codex 对话 Skill 与语料蒸馏手册。
>
> 核心运行时与本包完全隔离——未挂载 `packs/mygo` 时直接请求本包角色，会显式抛出 `PackNotLoadedError`。

> [!IMPORTANT]
> **权利与许可声明**
> - **代码、Schema 与文档**以 **Apache-2.0** 发布，见 [`LICENSE`](../../LICENSE)。
> - **角色与作品权利**：《BanG Dream! It's MyGO!!!!!》的角色、设定、剧情与音乐权利归 **Bushiroad / Craft Egg 及相关权利方**所有。本包为**非官方技术研究与同人起源参考包**，与权利方无任何关联，未获授权或背书。
> - **零原作台词**：本包与 [`data/`](data/README.md) 严禁包含任何原作台词、剧本、歌词或音频，仅分发派生聚合统计数字。完整声明见 [`NOTICE.md`](../../NOTICE.md)。

---

## 挂载与快速上手

所有离线命令在仓库根目录运行（Windows PowerShell 使用 `py -X utf8`），无需 API Key 或原作语料：

```bash
# 方式一：源码仓库下通过 --pack-dir 显式挂载
py -X utf8 -m idiolect --pack-dir packs/mygo voice score \
    --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
py -X utf8 -m idiolect --pack-dir packs/mygo voice score \
    --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.defects
py -X utf8 -m idiolect --pack-dir packs/mygo showcase "我今天有点撑不住了"
py -X utf8 -m idiolect doctor --with-mygo

# 方式二：作为独立领域包安装（经 entry points 自动发现）
py -X utf8 -m pip install -e packs/mygo
py -X utf8 -m idiolect pack list
```

在 Python 中调用（需先安装 `idiolect-pack-mygo` 或通过 `load_pack_dir("packs/mygo")` 激活）：

```python
from idiolect.assemble import build_messages
from idiolect.paths import load_mygo

load_mygo()
messages = build_messages("乐奈", "你今天又想去哪找猫")
```

---

## 早期 RP 彩蛋：独立五人对话 Skill

如果你只是想直接体验早期版本的五人角色扮演，不需要安装 Python 或单独准备模型密钥，直接复制整个 [`skills/mygo-five-roleplay/`](skills/mygo-five-roleplay/SKILL.md) 目录（不要只复制 `SKILL.md`）放入项目的 `.claude/skills/`（Claude Code）或 `.agents/skills/`（Codex）即可。

启用后说「用灯和我聊聊今天的排练」即可进入对话，「切换到立希」切换角色，「退出」恢复普通助手。角色资料由当前角色包与说话尺度确定性导出，修改源后用以下脚本校验同步：

```powershell
py -X utf8 packs/mygo/tools/export_roleplay_skill.py --out report/roleplay-release
py -X utf8 packs/mygo/tools/export_roleplay_skill.py --check --out packs/mygo/skills/mygo-five-roleplay
```

> Skill 由宿主 Agent 直接扮演，不执行 Python 侧的动态场景路由、去重与出站清洗，体验好不等于通过同条件探针评测。

---

## 五角色语料聚合特征

以下数字均来自 [`data/style_profiles.json`](data/style_profiles.json)（仅聚合统计，不含原作台词）；同一场景下的角色差异会进一步放大（例如被示好场景中乐奈中位 7 字、素世 17 字），因此必须采用「同角色 × 同场景」基线：

| 角色 | 典型字长（中位） | 句数 / 回合 | 显著语型特征 |
|---|---|---|---|
| 爱音 | 20 字 | 1.6 句 | 35% 的回合带感叹号；高频口癖「啊、诶、哦」 |
| 灯 | 11 字 | 1.2 句 | 81% 的回合含省略号，保留长停顿 `······` |
| 立希 | 15 字 | 1.4 句 | 短促直接；原作 39% 的回合以名词直出 |
| 素世 | 16 字 | 1.4 句 | 温和克制；感叹率仅 6% |
| 乐奈 | 6 字 | 1.2 句 | 极短句；感叹率 3%，话题常向猫与抹茶偏移 |

---

## 📊 历史探针批次（仅作定性示例）

下表保留自早期单批次真实探针记录，仅用于说明「为什么不能只看长度拟合（fidelity），而必须引入带内容锚点的复合分」这一方法论现象，**不是**当前版本的设计目标或跨模型基准（v0.2.1 的 9 厂商端到端评估见核心论文与官网）：

```bash
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label repo_standalone \
    --assemble --turn-logic --registry --cats 通用场景 --runs 3
py -X utf8 -m idiolect --pack-dir packs/mygo score report \
    --label repo_standalone --scenes crisis,comfort --cat 通用场景
```

| 角色 | 回复数 | composite（像不像，100 分制） | fidelity（风格贴合，对照列） | 踩红线比例 | 说漏嘴比例 | 场景贴合分 |
|---|---|---|---|---|---|---|
| 爱音 | 21 | 64.6 | 86.5 | 4.9% | 0% | 0.545 |
| 素世 | 21 | 90.5 | 85.4 | 0.0% | 0% | 0.532 |
| 立希 | 21 | 75.6 | 82.4 | 0.0% | 0% | 0.386 |
| 灯 | 21 | 86.9 | 79.9 | 0.0% | 0% | 0.365 |
| 乐奈 | 21 | 86.9 | 79.9 | 0.0% | 0% | 0.504 |

- 条件：`deepseek-flash`，temperature 0.75，max_tokens 420，固定白天时钟，每格 3 条共 105 条，零报错。
- **`composite`** 为风格轴内复合诊断分（`0.65 × fidelity + 0.35 × anchor_score`，口径见 [`docs/voice-evaluation.md`](../../docs/voice-evaluation.md)）；`fidelity` 仅量长度与句数分布，单看会被空洞助手腔刷高（爱音即为此例），因此只保留作对照列。
- 场景贴合分均值为 0.466（35 格），同格互异率 93/105，逐字复述率 1%（仅口癖「诶……」）。该早期批次无 `manifest`，只可定性参考，不参与跨版本自动比较。

---

## 四层装配与实测字符数

本包将角色语型落入固定顺序的四层（稳定前缀在前、动态层在后），全部文本可在本包 [`idiolect_pack_mygo/`](idiolect_pack_mygo/) 下逐字审阅：

| 层 | 含义 | 内容 | 变化频率 | 乐奈找猫场景字符数 |
|---|---|---|---|---|
| `canon` | 角色是谁 | 角色长档案 | 静态 | 12223 |
| `voice` | 怎么说话 | 句式、口癖、关系态度差与反模板硬约束 | 静态 | 1940 |
| `style_target` | 这一轮说多少 | 字数、句数、标点与自称尺度（命中场景切换场景值） | 每轮 | 541 |
| `turn_logic` | 这一轮是什么场合 | 本轮场景/主题行动指引 | 每轮（按需） | 846 |

查看单轮正文与全矩阵 dump（改动 prompt 前后请用 `--phase current` 留存 diff）：

```bash
py -X utf8 -m idiolect --pack-dir packs/mygo prompt 乐奈 "你今天又想去哪找猫"
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
```

以下为 `--all --matrix` 中 `comfort` 格（输入「我一直在哭，快撑不住了」）在默认固定时钟下的实测字符数，由 `idiolect doctor --with-mygo` 逐格校验：

| 角色 | canon | voice | style_target | turn_logic | 四层合计 |
|---|---|---|---|---|---|
| 爱音 | 16285 | 6656 | 533 | 539 | 24013 |
| 灯 | 8068 | 7008 | 530 | 616 | 16222 |
| 立希 | 12618 | 5579 | 533 | 491 | 19221 |
| 素世 | 9087 | 2279 | 532 | 479 | 12377 |
| 乐奈 | 12223 | 1940 | 531 | 509 | 15203 |

---

## 本包文档与数据目录

- [`docs/corpus-distillation.md`](docs/corpus-distillation.md)：语料获取、train/holdout 切分、质量审计与 6 份聚合统计重建
- [`docs/features-and-scenes.md`](docs/features-and-scenes.md)：五类语型特征、26 场景体系、零例句与禁元叙述纪律
- [`docs/turn-logic-and-voice-check.md`](docs/turn-logic-and-voice-check.md)：动态 `turn_logic` 与角色后处理无损/有损边界
- [`data/README.md`](data/README.md)：6 份聚合统计文件说明与重建命令
- [`../../docs/voice-evaluation.md`](../../docs/voice-evaluation.md)：核心 `voice-similarity` 引擎、N x N 区分矩阵、越界与多轮漂移评测
- [`../../docs/README.md`](../../docs/README.md)：`idiolect` 核心框架文档索引

> 完整版权、许可与免责条款见 [`LICENSE`](../../LICENSE) 与 [`NOTICE.md`](../../NOTICE.md)。本包不包含任何原作剧本、台词、音频或微调模型权重。
