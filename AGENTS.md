# AGENTS.md

> 给 AI 编码代理的项目说明。本文描述的是仓库实际内容，读者无需任何背景知识。

## 项目概览

**idiolect**（v0.2.1）：面向对话式 AI 的**零依赖上下文契约编译器、双轴与角色语型相似度评测引擎、变异自测验证框架与交互式 HCI 审计工作台**（Python 3.11+ 标准库，`dependencies = []`）。

核心架构采用 **Core + DomainPack 模块化插件设计**：
- **核心运行时与验证内核（`idiolect/`）**：领域中立、零第三方运行时依赖、零版权对话文本，内置双语参考包（`socratic-tutor` 与 `clinical-triage`），覆盖 12 层上下文工作区、三态证据契约、出站边界、双语反谄媚语用、双轴非补偿评测、`voice-similarity` 分布级角色语型相似度引擎、29 同链变异自测（28 缺陷 + 1 等价 `M19` + 12 健康反控制）、精确有理数 IRR 统计与延迟披露本地审计工作台。
- **领域插件包（`packs/`）**：支持声明式 `pack.json` / `pack.toml`、目录挂载 `--pack-dir` 或 `[project.entry-points."idiolect.packs"]`。`packs/mygo/` 作为显式解耦的**可选多角色语型参考包与早期 v0.1 RP 起源彩蛋**（含独立 `pyproject.toml`、`data/` 聚合统计、`docs/` 语料蒸馏手册、`mygo-voice-similarity` / `mygo-five-showcase` / `language-only` 评测集与 `skills/mygo-five-roleplay/`）。未加载对应领域包时请求该包角色会显式抛出 `PackNotLoadedError`。
- **统一 CLI 与 DX 套件**：统一入口 `python -m idiolect doctor|selftest|eval|voice|run|compare|review|serve|contract|bench|pack|schema|bundle|gate|dump|clock|distill|probe|score`；自带 8 份 Draft 2020-12 JSON Schema（`$schema`）、`--format junit|sarif`、`.idiolect.zip` 带校验和产物归档、`pytest11` 插件与 OpenTelemetry GenAI (`gen_ai.*` / `mcp.*`) Span 桥接。
- **能力边界**：`idiolect` 专注于无状态上下文契约编译、双轴/语型行为审计与离线验证工作台，不附带持久化记忆数据库或外部状态存储；`spatiotemporal` 与 `long-context-stress` 为显式 opt-in 扩展能力。

核心入口：

```python
from idiolect.assemble import build_messages
messages = build_messages("tutor", "What should I try next?")
```

装配出四层 prompt，顺序固定（稳定前缀在前，动态块在后）：

| 层 | 内容 | 变化频率 |
|---|---|---|
| `canon` | 角色长档案 | 静态 |
| `voice` | 语气 manifest：句式、口癖、关系差异、反模板化硬约束 | 静态 |
| `style_target` | 说话尺度：字数/句数/句末/自称的可检验数字，命中场景时换成该场景的数字 | 每轮 |
| `turn_logic` | 本轮场景/主题指引，只在命中时注入 | 每轮 |

文档位于 `docs/`（核心框架文档中心见 `docs/README.md`：`CONCEPTUAL-MODEL.md`、`ARTIFACT.md`、`quickstart.md`、`context-workspace.md`、`evidence-grounding.md`、`voice-evaluation.md`、`long-context-stress.md`、`cli-reference.md`、`plugins-and-versioning.md`、`engineering-lessons.md`）；可选 MyGO 语型包的语料蒸馏与 RP 手册收口于 `packs/mygo/docs/`。变更记录见根目录 `CHANGELOG.md`；贡献流程见 `CONTRIBUTING.md`。

## 技术栈与运行环境

- 纯 Python 3.11+，`pyproject.toml` 声明 `dependencies = []`（核心运行时零第三方依赖；CLI 入口 `python -m idiolect` 或 `idiolect`）。CI 是 GitHub Actions（`.github/workflows/ci.yml`：离线 smoke 矩阵 + wheel 隔离验收 + lint；`.github/workflows/pages.yml`：Next.js 官网静态部署）。测试通过 `conftest.py` 将仓库根挂上 `sys.path`。
- 可选开发/探针依赖见 `requirements.txt`：`openai`、`numpy`、`jieba`、`requests`、`pytest`。重算语料派生统计才需要 `requirements-corpus.txt`。
- 前端工作区位于 `web/`（pnpm workspace：`@idiolect/workbench`、`web/apps/studio` 打包至 `idiolect/studio_dist/`、`web/apps/site` 为 Next.js 15 静态导出官网）。
- **Windows 上统一用 `py -X utf8`** 跑脚本；所有命令在仓库根目录执行。

## 目录与模块划分

```text
idiolect/                # 运行时与评测内核（纯标准库，dependencies = []）
  assemble.py            #   四层装配器（build_messages / build_system_prompt / layer_sizes）
  packs.py / registry.py #   DomainPack / DeclarativePack 插件协议与角色解析
  scene_engine.py        #   turn_logic 共享脚手架（SessionStore / SessionValues / isolated_session_state）
  workspace.py           #   12 层上下文工作区、事实选择器、canonical_key 去重、Injection Fatigue、动态滑窗
  evidence_contract.py   #   证据合同 evidence-context/v1：严格校验、安全渲染与兼容层
  pragmatics.py          #   双语（EN/ZH）6 类结构反谄媚与助手腔检测
  response_boundary.py   #   出站边界 response-boundary/v1：思考标签/DSML/围栏剥离与 SHA-256 审计指纹
  locales/               #   双语 LocalePack（en / zh）
  adapters/              #   ExplicitSnapshotAdapter（explicit-snapshot/v1）与 OTel GenAI OTLP-JSON 桥接
  capabilities.py        #   能力注册表：style / epistemic / voice-similarity / spatiotemporal / long-context-stress
  evals/                 #   评测主链：tasks、grounding、style_axis、voice_similarity、mutants、longctx、
                         #     manifest、stats（精确 Fraction κ/α）、review、formats（JUnit/SARIF）、bundle、cli
  benchmarks/            #   内置参考包与合成回放（socratic-tutor、clinical-triage、spatiotemporal-core、long-context-smoke）
  schemas/               #   8 份 Draft 2020-12 JSON Schemas
  studio_server.py       #   零依赖本地 HCI 审计工作台 HTTP/JSON 服务器（`idiolect serve`）
  studio_dist/           #   随 wheel 发布的静态 Studio 前端产物
  gates/ / distill/ / probe/ / score/   # 内化的门禁、蒸馏、探针与评分工具链
  clock.py / paths.py / secrets.py      # 统一评测时钟、路径解析与密钥加载
packs/                   # 领域包源码目录
  socratic_tutor/        #   苏格拉底教学导师参考包
  clinical_triage/       #   临床分诊预检参考包
  mygo/                  #   MyGO 五角色语料蒸馏语型包（独立 pyproject.toml、data/、benchmarks/、skills/、tools/）
web/                     # 前端 pnpm 工作区（packages/workbench、apps/studio、apps/site）
fixtures/                # 探针夹具占位
tests/                   # pytest 契约与回归测试套件
report/                  # 所有工具产物的默认输出目录（gitignored）
```

**访问角色包只走 `idiolect/packs.py` 与 `idiolect/registry.py`**，不要按角色名堆 if/elif。`layer_sizes` 是不推进真实会话的诊断，使用 `scene_engine.isolated_session_state()` 在 `ContextVar` 隔离副本中观察状态，不得通过全局 reset 或事后回滚实现诊断（契约见 `tests/test_diagnostic_state.py`）。

## 构建与测试命令

```bash
py -X utf8 -m idiolect doctor                                                               # 核心离线体检（零写、零依赖）
py -X utf8 -m idiolect doctor --with-mygo --fast                                            # 含 MyGO 角色语型包快速体检
py -X utf8 -m idiolect selftest                                                             # 29 同链变异体（28 缺陷 + 1 等价）+ 12 健康反控制
py -X utf8 -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic
py -X utf8 -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
py -X utf8 -m idiolect gate style                                                           # 代码格式与文档门禁
ruff check .                                                                                # 钉死版本 lint
py -X utf8 -m pytest tests/ --basetemp=report/_pytest_tmp -q                                # 全量契约测试
```

改动后至少跑 `py -X utf8 -m idiolect doctor --with-mygo --fast`、`ruff check .` 与 `py -X utf8 -m idiolect gate style`。

## 代码与协作约定

- **代码格式与注释门禁**：`idiolect/gates/style_gate.py` 检查 UTF-8 无 BOM、统一换行、模块 docstring、`from __future__ import annotations` 与无繁体专用字；`ruff check .` 检查静态错误与格式。
- **评测时钟**：任何读「现在」的代码从 `idiolect/clock.py` 的 `mock_now()` 取，不要直接 `datetime.now()`。默认固定在 `2026-09-12T15:00:00+09:00`。
- **路径**：只用 `idiolect/paths.py`（环境变量：`IDIOLECT_CORPUS_DIR`、`IDIOLECT_REPORT_DIR`、`IDIOLECT_DATA_DIR`、`IDIOLECT_FIXTURES_DIR`）。
- **产物纪律**：脚本产物写 `report/`；`idiolect doctor` 自带零写校验，除 `report/` 外改动任何仓库文件都会 FAIL。
- **改 prompt 必须留证据**：修改前后以相同输入运行 `python -m idiolect dump prompt` / `dump workspace` 留存 diff（`legacy.*` 必须零漂移）。
- **评估侧与模型侧隔离**：评测任务的 `expect` / `oracle` 永远不进 `messages`；证据合同只渲染白名单元数据。新增评分部件必须给出 `applicability` / `status` / `reason` / 分子分母，空回复、报错、干跑不得判 pass，并通过 `idiolect selftest`。
- **静默失效比报错危险**：写文件的脚本要有零结果守卫；`anchor_ref` 缺失必须显式报错；未加载领域包必须抛出 `PackNotLoadedError`。

## 安全与合规红线

- **不分发版权原作文本**：`packs/mygo/data/` 只包含聚合统计（字数分布、频次、分位数），严禁包含任何原作台词。
- **角色可见文本里不许有元叙述**：`idiolect/gates/meta_gate.py`（`py -X utf8 -m idiolect gate meta`）扫描 `canon` / `voice` / `style_target` / `turn_logic` 四个面。
- **宿主数据只经显式快照**：adapter 不自动打开外部数据库、聊天历史或密钥；快照必须声明已脱敏与权限。
- **密钥不入库**：探针按 进程环境变量 → 仓库根 `.env` → `.streamlit/secrets.toml` 的顺序读取 `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`（见 `idiolect/secrets.py`）。
- 角色与作品权利属于各自权利方，见 `NOTICE.md`；代码、Schema 与文档以 Apache-2.0 发布。
- 指标（蒸馏分、fidelity、composite）是**相对量**，只用于通过 manifest 可比性锁校验的同条件比较。
