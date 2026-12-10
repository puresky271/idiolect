# 参与贡献

感谢你愿意改进 **idiolect**。这份指南说明项目的能力边界、开发环境配置、提交前必过检查、修改 prompt / 评测 / 前端工作台的纪律、风格约定与版本发布流程。

> English summary at the end. 代码注释与中文文档以简体中文为准。

**目录**：[开始之前](#开始之前) ｜ [准备环境](#准备环境) ｜ [提交前必须通过](#提交前必须通过) ｜ [修改 prompt 与领域包的纪律](#修改-prompt-与领域包的纪律) ｜ [修改评测与语型引擎的纪律](#修改评测与语型引擎的纪律) ｜ [前端工作台与官网改动](#前端工作台与官网改动) ｜ [代码与注释风格](#代码与注释风格) ｜ [数据、隐私与权利红线](#数据隐私与权利红线) ｜ [文档纪律](#文档纪律) ｜ [分支、提交与 PR](#分支提交与-pr) ｜ [发布流程](#发布流程) ｜ [报告问题](#报告问题) ｜ [English summary](#english-summary)

## 开始之前

- 先读 [`AGENTS.md`](AGENTS.md)（仓库结构与协作约定）和 [`docs/README.md`](docs/README.md)（按主题选择阅读路径）。如果改动涉及上下文装配、证据边界或评测统计，建议先看 [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md) 与 [`docs/engineering-lessons.md`](docs/engineering-lessons.md)。
- **能力边界**：idiolect 专注于无状态上下文契约编译、双轴与角色语型相似度评测、同链变异自测和离线 HCI 审计工作台。它不附带持久化记忆数据库、聊天记录存储或外部状态读写器；外部状态只能通过显式脱敏快照（`explicit-snapshot/v1`）进入。
- 较大改动（新增评测能力、升级 JSON Schema / 合同版本、调整公共 API 或默认渲染）请先开 issue 说明动机与方案，避免重复返工。

## 准备环境

核心运行时要求 **Python 3.11+**，保持零第三方运行时依赖（`pyproject.toml` 中 `dependencies = []`）。Windows 上统一使用 `py -X utf8` 执行命令；macOS / Linux 将 `py -X utf8` 替换为 `python3 -X utf8`。以下命令均在仓库根目录运行：

```bash
py -X utf8 -m pip install -e ".[lint]"         # 安装包与钉死版本的 ruff（与 CI 一致）
py -X utf8 -m pip install -r requirements.txt  # 可选：pytest、探针与蒸馏依赖
```

也可以直接运行 `py -X utf8 bootstrap.py`（或 `bootstrap.py --no-tools` 只装零依赖核心）在仓库根目录创建 `.venv` 并跑基础体检。

- 绝大多数开发与全部离线检查都不需要原作语料或 LLM 密钥。
- 仅在重算语料统计（`requirements-corpus.txt` + `IDIOLECT_CORPUS_DIR`）或执行真实模型探针（`LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`）时才需要额外配置。
- 如需改动交互式工作台或官网，在 `web/` 下安装 Node.js 与 `pnpm`（`pnpm --dir web install`）。

## 提交前必须通过

```bash
py -X utf8 -m idiolect doctor --with-mygo                           # 全量离线体检（含 MyGO 领域包与零写校验）
py -X utf8 -m idiolect selftest                                     # 29 同链变异体（28 缺陷 + 1 等价）+ 12 健康反控制
py -X utf8 -m pytest tests/ --basetemp=report/_pytest_tmp -q        # 全量契约与回归测试
py -X utf8 -m ruff check .                                          # 静态检查（钉死版本 ruff==0.14.14）
py -X utf8 -m idiolect gate style                                   # 编码、docstring、annotations 与简体规范
```

小改动开发期间可先用 `py -X utf8 -m idiolect doctor --with-mygo --fast` 快速验证，提交前务必跑完上述全套检查。CI（`.github/workflows/ci.yml`）会在 Ubuntu 3.11–3.13 与 Windows 3.12 上执行离线 smoke、lint，并在仓库外干净虚拟环境中对 `idiolect` 与 `idiolect-pack-mygo` 做 `--no-deps` wheel 安装验收。

`idiolect doctor` 内置零写校验：除 `report/`（可通过 `IDIOLECT_REPORT_DIR` 重定向）外，任何仓库文件在体检过程中被写入都会直接失败。

## 修改 prompt 与领域包的纪律

凡是会影响最终 prompt 文本的改动（四层装配、领域包档案、场景指引、说话尺度、`ContextWorkspace`、证据合同渲染），动手前先留基线，改完后做同输入 diff：

```powershell
$env:IDIOLECT_REPORT_DIR = "report/<改动名>/before"
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
py -X utf8 -m idiolect dump workspace --contract
# 修改代码后，保持相同的输入、评测时钟与开关
$env:IDIOLECT_REPORT_DIR = "report/<改动名>/after"
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
py -X utf8 -m idiolect dump workspace --contract
Remove-Item Env:\IDIOLECT_REPORT_DIR
```

- `--phase before/after` 用于开关消融，不能替代改代码前后的对比；代码变更对比请用 `--phase current`。
- 审阅 diff 时确认：四层顺序固定、无关场景零漂移、预算未越界、`dump workspace` 的 `legacy.*` 用例零漂移。
- 角色可见文本（`canon` / `voice` / `style_target` / `turn_logic`）禁止出现元叙述词（「语料」「中位」「基线」等）或可整句照抄的例句；提交前跑 `py -X utf8 -m idiolect gate meta`。
- 场景触发词应有语料依据（`py -X utf8 -m idiolect distill verify-triggers`）。
- 访问领域包与角色统一走 `idiolect/packs.py` 与 `idiolect/registry.py`，不要按角色名写 `if/elif`。未挂载对应领域包时必须抛出 `PackNotLoadedError`。
- 诊断路径（如 `layer_sizes`）不得推进真实会话状态，必须通过 `scene_engine.isolated_session_state()` 在隔离副本中观察。

## 修改评测与语型引擎的纪律

- **先写契约测试，再改实现**：测试必须在缺陷存在时稳定失败，不能只复述实现细节。
- **评估侧与模型侧隔离**：任务的 `expect` / `oracle` 字段永远不能进入 `messages`；`evidence-context/v1` 只渲染白名单元数据。
- **不把缺测当通过**：新增评分部件必须返回 `applicability`、`status`、`reason`、分子分母与 scorer 版本；空回复、报错、干跑占位绝不能判 `pass`，无法自动判定时给出 `needs_review`。
- **新能力与变异自测**：新增能力须在 `idiolect/capabilities.py` 登记（版本、合同、scorer、fixture、覆盖与不覆盖边界），并在 `idiolect/evals/mutants.py` 补充至少 1 个可检出的变异体与 1 个健康反控制，确保 `idiolect selftest` 零存活、零误报。
- **语型相似度约束**：`voice-similarity` 必须校验必填 `anchor_ref`（缺失显式报错）；跨运行比较须经过 manifest 可比性锁校验；离线合成回放只验证评测链灵敏度，不得表述为真实模型表现。
- **合同与 Schema 演进**：修改结构化契约时同步更新 `idiolect/schemas/` 下的 Draft 2020-12 JSON Schema；破坏性变更必须提升 `schema_version`，解析器对未知版本 fail-closed。调整内置 suite 后，须确认回放仍成立再更新指纹与回放文件。
- **确定性时钟与路径**：读取「现在」统一调用 `idiolect/clock.py` 的 `mock_now()`，不直接调用 `datetime.now()`；目录路径统一从 `idiolect/paths.py` 获取。
- **付费 API 纪律**：测试与 CI 禁止联网调用真实 LLM；手动执行付费运行前先用 `idiolect run --dry-run` 预估调用量，再显式传 `--yes --max-calls N`。

## 前端工作台与官网改动

交互式审计工作台源码位于 `web/packages/workbench` 与 `web/apps/studio`，构建产物随 Python wheel 打包在 `idiolect/studio_dist/`；官网源码位于 `web/apps/site`（Next.js 15 静态导出）。

改动工作台后需重新构建并验证 wheel 产物完整性：

```bash
pnpm --dir web build:studio
pnpm --dir web build:site
py -X utf8 .github/scripts/check_studio_wheel.py
```

- 审计工作台的盲评队列（`BlindAdjudicationWorkbench`）必须保持真盲态：在人工提交裁决前不暴露自动判决与 oracle，导出 `labels/v1` 时如实记录 `blind` 状态；live 模式下接口异常必须 fail-closed 显式报错，不得静默回退到示例回放。
- 公开站点页面不使用角色本名，保持匿名化槽位展示。

## 代码与注释风格

- 源码使用 UTF-8（无 BOM）、统一 LF 换行、带模块 docstring；`idiolect/` 模块须声明 `from __future__ import annotations`，避免繁体专用字。以上由 `py -X utf8 -m idiolect gate style` 检查。
- `ruff` 规则见 `pyproject.toml` 的 `[tool.ruff.lint]`（行宽 120，与 CI 钉死版本 `0.14.14` 一致）。除 `packs/mygo/idiolect_pack_mygo/characters/**` 的 prompt 正文外不豁免 `E501`；不要用 `# noqa` 掩盖真实缺陷。
- 核心包 `idiolect/` 坚持纯 Python 3.11+ 标准库，`py -X utf8 -S -c "import idiolect.evals, idiolect.workspace"` 必须始终通过。工具链和语料依赖分别声明在 `pyproject.toml` extras、`requirements.txt` 与 `requirements-corpus.txt`。
- 写文件脚本需带零结果守卫；读取外部路径的 CLI 须支持 `--help` 且无副作用。

## 数据、隐私与权利红线

- **不分发版权原作文本**：`packs/mygo/data/` 只包含聚合统计（字数分布、频次、分位数等），严禁包含任何原作台词、剧本或音频。
- **不提交密钥与真实用户对话**：密钥通过 `idiolect/secrets.py` 按环境变量 → 仓库根 `.env` → `.streamlit/secrets.toml` 顺序读取（均已 `.gitignore`）。内置评测任务与回放必须使用合成、脱敏数据与 opaque ID。
- **宿主数据只经显式快照**：不添加自动读取外部数据库、聊天记录或本地密钥的代码；快照须显式声明已脱敏与权限。
- 角色与作品权利归各自权利方所有（详见 [`NOTICE.md`](NOTICE.md)）；本仓库代码、Schema 与文档以 Apache-2.0 许可发布（详见 [`LICENSE`](LICENSE)）。

## 文档纪律

- 新增、移动或删除 `docs/` 下的文档时，同步更新 [`docs/README.md`](docs/README.md) 索引与 [`AGENTS.md`](AGENTS.md)。
- 文档中不要硬编码 pytest 用例总数；量化指标须能由仓库内命令或已存档产物复核。
- 中英双语 README（[`README.md`](README.md) 与 [`README.zh-CN.md`](README.zh-CN.md)）保持结构、指标口径与命令一致。
- 面向用户的变更写入 [`CHANGELOG.md`](CHANGELOG.md)；影响兼容性的变更写入 [`docs/plugins-and-versioning.md`](docs/plugins-and-versioning.md)。

## 分支、提交与 PR

- 常规协作建议从最新 `main` 切分支：`feat/...`、`fix/...`、`docs/...`、`release/vX.Y.Z`。
- 提交信息遵循 `类型(范围): 一句话摘要`（如 `feat(evals): ...`、`fix(voice): ...`、`docs(contributing): ...`），必要时在正文说明动机与验证命令。
- PR 描述建议包含：
  - 改动动机与范围；
  - 本地运行的检查结果（`doctor --with-mygo`、`selftest`、`pytest`、`ruff`、`gate style`）；
  - 涉及 prompt 改动时的前后 dump 结论；
  - 涉及评测改动时的 `selftest` 结果与新增变异体 / 反控制；
  - 已知边界与未覆盖项。
- 保持 PR 聚焦，纯格式化重排与功能改动分开提交。

## 发布流程

1. 更新 `idiolect/__init__.py` 的 `__version__`、`packs/mygo/pyproject.toml` 版本（如需联动）、`CITATION.cff` 与 `CHANGELOG.md`，必要时更新 `docs/plugins-and-versioning.md`。
2. 如改动了工作台前端，重新执行 `pnpm --dir web build:studio` 并将 `idiolect/studio_dist/` 纳入提交。
3. 在待发布的干净 `main` 提交上跑通全套检查（`doctor --with-mygo`、`selftest`、`pytest`、`ruff check .`、`gate style`）。
4. 构建发行包到 `report/release_vX.Y.Z/`（不污染仓库工作树）：
   ```bash
   py -X utf8 -m build --outdir report/release_vX.Y.Z .
   py -X utf8 -m build --outdir report/release_vX.Y.Z packs/mygo
   ```
5. 在仓库外的干净虚拟环境中 `--no-deps` 安装 `idiolect-*.whl` 与 `idiolect_pack_mygo-*.whl`，验证 Studio 资源（`.github/scripts/check_studio_wheel.py`）、`idiolect selftest`、双轴离线评测、语型相似度正/负对照以及 `.idiolect.zip` 打包校验。
6. 为已验收的 `main` 提交打带注释 tag `vX.Y.Z` 并推送，创建 GitHub Release，附上 wheel、sdist 与 SHA-256 校验和。

## 报告问题

- **缺陷报告**：请提供复现命令、完整输出、版本信息（`py -X utf8 -c "import idiolect; print(idiolect.__version__)"`）、操作系统与 Python 版本、是否设置了 `IDIOLECT_MOCK_NOW`；涉及评测批次的请附上不含密钥的 `manifest.json`。
- **安全与边界漏洞**（如合同绕过、评估字段泄露到 `messages`、未脱敏数据放行）：请勿在公开 issue 贴出可利用细节，先通过 GitHub 私密安全报告渠道联系维护者。

## English summary

- Read [`AGENTS.md`](AGENTS.md) and [`docs/CONCEPTUAL-MODEL.md`](docs/CONCEPTUAL-MODEL.md) first. `idiolect` is a zero-dependency (Python 3.11+ stdlib) context contract compiler, dual-axis & voice-similarity evaluation harness, mutation selftest framework, and local HCI audit workbench. It does not include persistent memory stores or host database readers; external state enters only via redacted, permission-declared `explicit-snapshot/v1` payloads.
- Before submitting a PR, run `py -X utf8 -m idiolect doctor --with-mygo`, `py -X utf8 -m idiolect selftest`, `py -X utf8 -m pytest tests/ --basetemp=report/_pytest_tmp -q`, `py -X utf8 -m ruff check .`, and `py -X utf8 -m idiolect gate style` (use `python3 -X utf8` on macOS/Linux). If `web/` changed, also rebuild `idiolect/studio_dist/` via `pnpm --dir web build:studio` and verify with `.github/scripts/check_studio_wheel.py`.
- Prompt or pack changes require before/after dumps via `python -m idiolect dump prompt` and `dump workspace --contract` (with zero drift on `legacy.*`), `gate meta`, pack access strictly through `idiolect/packs.py` and `idiolect/registry.py`, and isolated diagnostic state via `scene_engine.isolated_session_state()`.
- Evaluation changes require contract tests first, strict separation between `expect`/`oracle` and model `messages`, fail-closed handling for missing/empty/error/dry-run outputs, mandatory `anchor_ref` for `voice-similarity`, and new mutant + healthy control entries in `idiolect/evals/mutants.py` whenever a capability is added.
- Never commit copyrighted dialogue, secrets, or real user logs. Keep `README.md`, `README.zh-CN.md`, `CHANGELOG.md`, and `docs/README.md` synchronized.
