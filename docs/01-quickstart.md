# 快速开始

> 面向对话式 AI 的上下文契约编译、双轴行为评测与角色语型相似度验证工具链。纯 Python 3.11+ 标准库零运行时依赖即可完成离线编译、变异自测与工作台审计；连接真实 LLM 端点仅需 OpenAI 兼容配置。

**目录**：[你需要什么](#你需要什么) ｜ [安装](#安装) ｜ [五分钟看明白它在干什么](#五分钟看明白它在干什么) ｜ [验证仓库是健康的](#验证仓库是健康的) ｜ [跑一次真探针](#跑一次真探针) ｜ [用你自己的语料](#用你自己的语料) ｜ [接进你自己的角色系统](#接进你自己的角色系统) ｜ [目录](#目录) ｜ [验证过什么](#验证过什么)

## 你需要什么

仅体验下面的 Skill 不需要 Python 或独立模型密钥；以下依赖用于代码工具链。

- Python 3.11 或更高。Windows 上统一用 `py -X utf8` 启动，裸 `python` 可能解析到没装依赖的解释器。
- 想跑探针的话，一个 OpenAI 兼容的 API key（`LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`）。
- 想重跑语料蒸馏的话，原作语料（本仓库不分发，见 `docs/02-corpus.md`）。

## 安装

### 先体验五人 Skill

复制整个 `packs/mygo/skills/mygo-five-roleplay/`，不要只复制 SKILL.md。可放入项目的 `.claude/skills/`（Claude Code）或 `.agents/skills/`（Codex），也可按宿主的 Skill 安装方式导入完整目录。

启用后说“用灯和我聊聊今天的排练”。已经点名且给出话题时直接进入对话；仅启动 Skill 时先选角。“切换到立希”更换角色，“退出”恢复普通助手。角色目录在 `references/`，可选保留 anon、tomori、taki、soyo、rana；缺包时会提示，不用猜测补造。

角色资料由 registry 与 style_target 导出。修改源后导出到新目录，再审阅并替换发布副本：

```powershell
py -X utf8 packs/mygo/tools/export_roleplay_skill.py --out report/roleplay-release
py -X utf8 packs/mygo/tools/export_roleplay_skill.py --check --out packs/mygo/skills/mygo-five-roleplay
```

导出器拒绝覆盖不同内容；`--check` 不写文件，检测资料漂移。`manifest.json` 包含源包版本及内容指纹，不代表剧情资料覆盖日期。Skill 由宿主 agent 直接扮演，不执行 Python 动态场景/去重/清洗，不能把体验当作同条件探针结果。

### 安装代码工具链

只想用装配库（不碰工具链）的话，直接安装包即可，运行时零第三方依赖：

```bash
pip install .
python -m idiolect pack list                             # 查看当前已加载领域包
python -m idiolect selftest                              # 25 同链变异自测（零依赖）
python -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy
python -m idiolect --pack-dir packs/mygo prompt 乐奈 "你今天又想去哪找猫"
python -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
python -m idiolect serve --port 8787                     # 启动本地交互式 HCI 审计工作台
```

要跑仓库自带的工具链（门禁 / 探针 / 蒸馏），装依赖：

```bash
py -X utf8 -m pip install -r requirements.txt
```

装配库仅依赖 Python 标准库。完整门禁、测试和评分使用 `requirements.txt`；真实探针还需要模型配置。语料聚类与句向量流程使用额外的 `requirements-corpus.txt`，首次运行可能下载模型权重。

## 五分钟看明白它在干什么

先用展示命令看同一句输入如何进入五人的不同场景与 prompt 预算；这一步不需要 API key：

```bash
py -X utf8 -m idiolect --pack-dir packs/mygo showcase "我今天有点撑不住了"
```

它只读装配结果，不代表模型回复，也不把四层字数当作角色质量分数。要看完整层内容，使用 `idiolect dump prompt`；要评估角色语气与语料基线的相似度，运行 `idiolect voice score` 或探针评分。

```bash
# 1. 看某个人此刻的完整 prompt（四层，逐层字符数都打出来）
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --char 乐奈 --msg "你今天又想去哪找猫"

# 2. 查看五人在日常、日程、安慰、闲聊场景的装配矩阵
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix
```

产物在 `report/`：`prompt_rana_after_msg.txt` 是分层审计版，`.json` 是最终 messages 数组。第 1 条命令里乐奈的 `turn_logic` 层长度不为 0（命中「猫」这个话题），第 2 条里 `plain`（「在干嘛」）那一格的 `turn_logic` 为 0，因为那一轮没有命中任何场景。

## 验证仓库是健康的

```bash
py -X utf8 -m idiolect doctor
py -X utf8 -m idiolect doctor --with-mygo
```

它不调模型，跑完会告诉你四层装配、场景覆盖、触发矩阵、内容红线、派生统计、评测合同与全部能力模式、同链变异自测、门禁（含注释风格）、单测是否通过，并且比对仓库文件指纹确认整轮检查没有写过任何文件（除 `report/`）。

## 离线评测：双轴、角色语型相似度与变异自测

不需要密钥，核心内置场景安装 wheel 即可运行（角色语型相似度场景需在源码目录传 `--pack-dir packs/mygo` 或先执行 `pip install -e packs/mygo`）：

```bash
py -X utf8 -m idiolect selftest                         # 先看评测链自己能抓到什么、会不会误报
py -X utf8 -m idiolect bench list                       # 内置 suite 与合成回放
py -X utf8 -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --html
py -X utf8 -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects --capabilities style,epistemic --no-save
py -X utf8 -m idiolect eval --suite spatiotemporal-core --responses builtin:spatiotemporal-core.healthy --capabilities spatiotemporal --no-save

# 源码目录或安装 idiolect-pack-mygo 后，运行五角色语气相似度评测
py -X utf8 -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
```

内置回放都是合成回复，验证的是评测链路，不是模型。核心支持 `style`（默认）、`epistemic`、`voice-similarity`（角色语型分布相似度）、以及显式 opt-in 的 `spatiotemporal` 与 `long-context-stress`；完整口径见 [`09-evidence-grounding.md`](09-evidence-grounding.md)。

## 跑一次真探针

```bash
# 1. 生成占位夹具（首次）
py -X utf8 -m idiolect --pack-dir packs/mygo probe fixtures

# 2. 干跑，确认装配生效（不调模型）
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label dry --dry-run --assemble --registry --runs 1

# 3. 真跑：五角色 × 通用场景夹具 × 每格 3 次
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label run1 --assemble --turn-logic \
    --registry --cats 通用场景 --runs 3

# 4. 统一语型相似度评估 + 逐场景并排对照与复述审计
py -X utf8 -m idiolect --pack-dir packs/mygo voice score --probe-jsonl report/probe_run1.jsonl
py -X utf8 -m idiolect --pack-dir packs/mygo score report --label run1 --scenes crisis,comfort --cat 通用场景
```

第 3 步需要 `LLM_API_KEY`。密钥来源见 `docs/05-tooling.md` 最后一节。

结果长什么样（一次真实运行，五角色 × 7 场景 × 3 次，共 105 条）：

| 角色 | fidelity | 硬规则 V 级 | 泄漏率 |
|---|---|---|---|
| 爱音 | 86.5 | 4.9% | 0% |
| 灯 | 79.9 | 0.0% | 0% |
| 立希 | 82.4 | 0.0% | 0% |
| 素世 | 85.4 | 0.0% | 0% |
| 乐奈 | 79.9 | 0.0% | 0% |

逐场景蒸馏分均值 0.466（35 格，每格 3 条），同格互异率 93/105，逐字复述率 1%、最长公共子串 3 字。这些数字的口径与读法见 `docs/04-evaluation.md`，**不要**把它们当成绝对分横向比较。

## 用你自己的语料

```bash
export IDIOLECT_CORPUS_DIR=/path/to/corpus     # Windows: $env:IDIOLECT_CORPUS_DIR = "..."
py -X utf8 -m idiolect --pack-dir packs/mygo distill targets
py -X utf8 -m idiolect --pack-dir packs/mygo distill scene-targets
py -X utf8 -m idiolect --pack-dir packs/mygo distill scene-baseline
py -X utf8 -m idiolect --pack-dir packs/mygo distill profiles
```

这些命令的写入位置不同：`export_targets.py` 默认写 `report/style_targets.json`，`export_scene_targets.py` 写 `idiolect/scene_length_targets.py`，`scene_char_baseline.py` 默认写 `report/scene_char_baseline.json`，`export_profiles.py` 写 `data/style_profiles.json`。从报告发布到 `data/` 前需剥离例句并检查数据形状，见[工具手册](05-tooling.md#9-语料与蒸馏)。语料缺失时探针退回读随仓库发布的画像，启动日志会标明来源。

## 接进你自己的角色系统

`idiolect/assemble.py` 是装配的唯一入口：

```python
from idiolect.assemble import build_messages
messages = build_messages("乐奈", "你今天又想去哪找猫")
```

`build_system_prompt` 返回四层拼好的 system 段，`build_messages` 再补 history 与本轮 user。需要接入记忆、当前状态或日程时，可使用[上下文工作区](08-context-workspace.md)；数据由调用方经显式快照提供，仓库本身保持无状态契约编译与离线验证，不附带记忆数据库或外部状态服务。

## 目录

| 目录 | 内容 |
|---|---|
| `idiolect/` | 运行时内核：四层装配器、12 层上下文工作区、证据契约、出站边界、双语语用、双轴与角色语型相似度评测、同链变异自测、统一 CLI 与本地审计工作台服务 |
| `packs/` | 领域插件包：`socratic_tutor`、`clinical_triage` 与 `mygo`（五角色语料蒸馏基线与场景规则包） |
| `web/` | 共享交互审计工作台（`@idiolect/workbench`）、Vite Studio 源码与 Next.js 官网 |
| `fixtures/` | 探针夹具占位（system 为空，配合 `--assemble` 使用） |
| `docs/` | 概念模型、可复现附录与方法论文档集（索引见 `docs/README.md`） |
| `tests/` | 契约与回归测试套件 |
| `report/` | 所有本地产物输出目录（gitignored） |

## 验证过什么

运行 `py -X utf8 -m idiolect doctor`（及 `py -X utf8 -m idiolect doctor --with-mygo`）获取当前结果；CI 同时执行 lint（`ruff check .` 与 `py -X utf8 -m idiolect gate style`）与干净 venv `--no-deps` wheel 隔离验收。测试通过用于验证工具链可靠性，不能替代真实模型的端到端质量评估。

以下是早期发布验证记录，用于说明覆盖面，不代表当前测试数量或性能承诺：

- `pytest tests`：测试套件通过；未配置语料时，语料相关项按预期跳过。精确项数随契约增长，不在文档里固化。
- `tools/offline_smoke.py`：装配、场景覆盖、触发矩阵、内容红线、派生统计、四道门禁、README 字数表、零写校验全部通过。
- 58 个脚本过静态 CLI 安全检查（`offline_smoke` 的「工具.CLI 安全」项），其中 57 个（除纯库 `_paths.py`）逐个跑 `--help`：无 import 或语法失败；15 个需要语料或派生产物的脚本用真实语料实跑过一遍，退出码全 0。
- 一次真实探针：5 角色 × 7 场景 × 3 次 = 105 条回复（数字见 README）。
- 把仓库克隆到空目录后重跑：`pytest`、`offline_smoke`、探针 dry-run 均通过，不需要任何环境变量。
- 发布数据可重建：用金标准 cn 语料重跑六条生成命令，`data/` 六个文件的 JSON 值、键序与键集合**逐字段一致**（内容级可重建）。注意这不是字节级承诺：生成物与发布版在行尾与结尾换行上可能差一两个字节（Windows 上 Python 文本模式写 CRLF）。

---

**上一站**：[`00-methodology.md`](00-methodology.md) ｜ **下一站**：[`02-corpus.md`](02-corpus.md) ｜ **索引**：[`README.md`](README.md)
