# 文档索引

`idiolect`（`v0.2.1`）的文档分为两部分：

- **核心框架文档（本目录 `docs/`）**：领域中立，面向上下文契约编译、双轴非补偿评测、角色语型相似度引擎、29 变异自测与本地 HCI 审计工作台。
- **可选领域包与早期 RP 起源彩蛋文档（[`packs/mygo/`](../packs/mygo/README.zh-CN.md)）**：记录从 v0.1 演化保留下来的五角色语料蒸馏包、独立对话 Skill 与语料/场景/后处理手册，与无状态核心显式解耦。

---

## 按目的挑路

| 你想做的事 | 推荐阅读 |
|---|---|
| **理解 HCI 研究定位、架构边界与非主张声明** | [`CONCEPTUAL-MODEL.md`](CONCEPTUAL-MODEL.md) → [`ARTIFACT.md`](ARTIFACT.md) |
| **五分钟跑通核心 CLI、双轴评测与本地审计工作台** | [`quickstart.md`](quickstart.md) |
| **把 12 层前缀稳定工作区接入自己的对话系统** | [`context-workspace.md`](context-workspace.md) → [`evidence-grounding.md`](evidence-grounding.md) |
| **构建或审计三态证据合同、双轴门禁与盲审队列** | [`evidence-grounding.md`](evidence-grounding.md) |
| **评测多角色语型相似度、越界安全与多轮漂移** | [`voice-evaluation.md`](voice-evaluation.md) |
| **设计因子隔离的长上下文压力实验** | [`long-context-stress.md`](long-context-stress.md) |
| **查阅全部统一 CLI 子命令、JSON Schema 与 CI 集成** | [`cli-reference.md`](cli-reference.md) |
| **开发自定义领域包（`DomainPack`）、适配器或评分插件** | [`plugins-and-versioning.md`](plugins-and-versioning.md) |
| **避开已验证的工程与评测陷阱** | [`engineering-lessons.md`](engineering-lessons.md) |
| **体验早期 RP 起源彩蛋（五角色包、独立 Skill、语料蒸馏手册）** | [`packs/mygo/README.zh-CN.md`](../packs/mygo/README.zh-CN.md) → [`packs/mygo/docs/corpus-distillation.md`](../packs/mygo/docs/corpus-distillation.md) |

初次接触建议先在仓库根目录执行三条零密钥离线命令：

```bash
py -X utf8 -m idiolect selftest
py -X utf8 -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --no-save
py -X utf8 -m idiolect serve --port 8787
```

---

## 文档总览

### 核心文档（`docs/`）

| 文档 | 内容摘要 |
|---|---|
| [`CONCEPTUAL-MODEL.md`](CONCEPTUAL-MODEL.md) | HCI 理论基础、四类工作流失效、延迟披露审计与显式非主张边界（英文） |
| [`ARTIFACT.md`](ARTIFACT.md) | ACM Artifact 逐项主张离线复现命令表与干净 wheel 隔离验收（英文） |
| [`quickstart.md`](quickstart.md) | 环境安装、内置参考包（`socratic-tutor` / `clinical-triage`）、核心 CLI、本地 Studio 与可选包挂载 |
| [`context-workspace.md`](context-workspace.md) | 12 层前缀稳定 `ContextWorkspace`、整块预算裁剪 `trace`、`canonical_key` 去重、注入疲劳冷却与事实选择器 |
| [`evidence-grounding.md`](evidence-grounding.md) | `evidence-context/v1`、`explicit-snapshot/v1`、OTLP-JSON 桥接、出站边界、双轴门禁、29 变异自测、manifest 锁与盲审工作台 |
| [`voice-evaluation.md`](voice-evaluation.md) | `voice-similarity` 分布评分、`voice-baseline/v1`、必填 `anchor_ref` 复合分、N x N 角色区分矩阵、多臂池化、holdout、越界与多轮漂移 |
| [`long-context-stress.md`](long-context-stress.md) | `long-context-stress` 可选能力：预注册 `long-context-plan/v1`、确定性生成器、字符/字节/token 计量与 family 配对分析 |
| [`cli-reference.md`](cli-reference.md) | 统一 `python -m idiolect` CLI 命令手册、环境变量、JUnit/SARIF、`.idiolect.zip`、`pytest11` 插件与密钥加载顺序 |
| [`plugins-and-versioning.md`](plugins-and-versioning.md) | v0.2.1 架构演进、合同与版本策略、`DomainPack`/Adapter/Scorer 开发规范、设计取舍与路线图 |
| [`engineering-lessons.md`](engineering-lessons.md) | 工程不变量与踩坑复盘（症状 → 原因 → 约束），覆盖统计口径、prompt 纪律、评测链路与人机审计偏差 |

### 可选领域包与早期 RP 起源文档（`packs/mygo/`）

| 文档 | 内容摘要 |
|---|---|
| [`packs/mygo/README.zh-CN.md`](../packs/mygo/README.zh-CN.md) | 五角色语料蒸馏语型包总览（[English](../packs/mygo/README.md) · [日本語](../packs/mygo/README.ja.md)），含独立对话 Skill 与权利声明 |
| [`packs/mygo/docs/corpus-distillation.md`](../packs/mygo/docs/corpus-distillation.md) | 语料抓取、train/holdout 切分、质量审计与 6 份聚合统计的可重建流程 |
| [`packs/mygo/docs/features-and-scenes.md`](../packs/mygo/docs/features-and-scenes.md) | 五类语型特征蒸馏、26 场景体系、零例句与禁元叙述写作纪律 |
| [`packs/mygo/docs/turn-logic-and-voice-check.md`](../packs/mygo/docs/turn-logic-and-voice-check.md) | 动态 `turn_logic` 场景模块与有损/无损后处理边界（与核心 `response-boundary/v1` 衔接） |
| [`packs/mygo/data/README.md`](../packs/mygo/data/README.md) | 聚合统计文件清单与重建命令（0 条原作台词） |

---

## 核心术语表

| 术语 | 说明 | 详述 |
|---|---|---|
| **四层装配** | `canon` / `voice` / `style_target` / `turn_logic`，前缀稳定、顺序固定 | [`quickstart.md`](quickstart.md) |
| **工作区（`ContextWorkspace`）** | 12 层前缀稳定上下文编译器，输出逐层字数与预算裁剪 `trace` | [`context-workspace.md`](context-workspace.md) |
| **证据合同（`evidence-context/v1`）** | 仅描述模型可见侧的三态观察者证据（`current` / `history` / `unknown`） | [`evidence-grounding.md`](evidence-grounding.md) |
| **出站边界（`response-boundary/v1`）** | 确定性剥离思考标签与协议伪影并生成 SHA-256 审计指纹 | [`evidence-grounding.md`](evidence-grounding.md) |
| **评估侧 `expect` / `oracle`** | 期望答案、隐藏真值与禁止泄漏项，机械校验永不进入 `messages` | [`evidence-grounding.md`](evidence-grounding.md) |
| **双轴非补偿门禁** | 风格/语用轴与认识论接地轴分开判定，互不加权抵消 | [`evidence-grounding.md`](evidence-grounding.md) |
| **语型相似度（`voice-similarity`）** | 面向语料基线的分布保真度、必填 `anchor_ref` 复合分与 N x N 跨角色区分矩阵 | [`voice-evaluation.md`](voice-evaluation.md) |
| **领域包（`DomainPack`）** | 可插拔角色与规则封装；未挂载时访问对应角色抛出 `PackNotLoadedError` | [`plugins-and-versioning.md`](plugins-and-versioning.md) |
| **`family`** | 独立统计分析单位；同 family 内的臂、轮次与重复属嵌套观测，避免伪重复 | [`evidence-grounding.md`](evidence-grounding.md) |
| **`manifest`** | 记录代码、包摘要、模型、时钟与评分器指纹，控制 `idiolect compare` 可比性锁 | [`evidence-grounding.md`](evidence-grounding.md) |
| **同链变异体 / 健康反控制** | 在真实评测链上注入 29 个单点变异（28 缺陷 + 1 等价）与 12 组良性反控制 | [`evidence-grounding.md`](evidence-grounding.md) |
| **延迟披露与首判锁定** | 本地审计工作台在提交首次人工裁决前隐藏自动判定与 oracle，提交后锁定首判 | [`evidence-grounding.md`](evidence-grounding.md) |

---

## 全仓库通用约定

- **命令入口**：Windows PowerShell 统一使用 `py -X utf8 -m idiolect ...`；macOS / Linux 使用 `python3 -X utf8 -m idiolect ...`。
- **产物目录**：脚本输出默认写入 `report/`（已 `.gitignore`），可用 `IDIOLECT_REPORT_DIR` 重定向；`idiolect doctor` 自带零写校验，除 `report/` 外改动仓库文件会直接 FAIL。
- **确定性时钟**：所有读「现在」的评测路径走 `idiolect/clock.py` 的 `mock_now()`，默认固定为 `2026-09-12T15:00:00+09:00`。
- **可比性纪律**：`distill`、`fidelity`、`composite` 均为相对量，跨批次比较必须通过 `idiolect compare` 的 manifest 可比性锁。
- **质量门禁**：改动代码或文档后至少运行 `py -X utf8 -m idiolect doctor --with-mygo --fast`、`ruff check .` 与 `py -X utf8 -m idiolect gate style`；完整提交前检查与协作规范见 [`CONTRIBUTING.md`](../CONTRIBUTING.md)。
- **文档同步**：新增、移动或删除 `docs/` 下文件时，同步更新本索引、[`AGENTS.md`](../AGENTS.md)、[`llms.txt`](../llms.txt) 与中英双语 README。
