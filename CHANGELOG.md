# 变更记录

版本策略见 [`docs/plugins-and-versioning.md`](docs/plugins-and-versioning.md) 第 3 节。

## v0.2.1（2026-12-11）

面向 9 家独立模型厂商（26,132 次纯净实测 + 4,824 条跨家族裁判审计）的端到端实证确认、强单段基线与高争用编译压力评估、完整 2x2 外部人工形成性研究（$N_{\text{ext}}=4$，176 次锁定裁决）、双语验证器校准、延迟披露真盲评 Studio 英文诊断本地化与 29 变异体自测升级。核心发行包保持 `dependencies = []`（纯 Python 3.11+ 标准库，零第三方运行时依赖）。

### 新增与升级

- **29 同链变异自测与 12 组反控制（`idiolect/evals/mutants.py`）**：新增 `M26`–`M29` 缺陷变异体与 `C10`–`C12` 反控制，覆盖延迟披露盲评队列、语型基线与长上下文聚合回归；全部 28/28 非等价缺陷变异体按预期阶段检出，0/12 反控制误报。
- **双语验证器校准与全账本双边界分流（`idiolect/evals/grounding.py`、`idiolect/locales/{en,zh}.py`）**：严格基于 16 个 Pilot 家族校准中英双语匹配器；在 256 项未见样本上将误报压低 67.3%（52 -> 17）、总升级量降 61.5%（117 -> 45）；在全部 1,902 条裁判打分样本（+2 条接口空回复 = 1,904，249 条缺陷）上，引入 `prompt_boundary` 消除 42 条上游淘汰盲区，自然患病率 MCC 升至 `+0.322`（39.7% 富集敏感性切片 `+0.497` vs 回复单侧 `+0.177`），以 93.6% 缺陷路由捕获率跳过 43.6% 本地直通样本的 Tier 2 复核。
- **延迟披露首判锁定 Studio 与英文边界本地化（`idiolect/studio_server.py`、`web/`）**：`/api/adjudication/queue` 严格剥离自动 `verdict` / `reason` / `expect` 与模型臂标签，支持首判锁定与 `revealed_before_vote` 审计日志，并补齐 `locale="en"` 下的 `boundary.evidence_visible` 英文诊断理由本地化；新增可复现 Tier 3 人工盲评与 2x2 交叉实验工具包（`experiments/tier3_human_study/`）。
- **强基线、状态编译压力与平衡外部锚点（`experiments/e2e_v0_2/`）**：新增强单段工程基线（`P_strong`）、标准强角色卡（`rp_template_strong`）与 4 场景 32 族 `ContextCompile-Stress` 压力套件；在 6 大旗舰上验证无压力单轮打平（97.6% vs 97.1% 风格）与高争用塌陷（47.4%/50.0% vs 92.7% 语义联合通过），补齐 100 题整题聚簇 Bootstrap 的 50/50 平衡 `FalseQA-100`、精确 `5!=120` 语型置换零分布检验与去重后 8/8 旗舰基座反谄媚检验。
- **arXiv `cs.HC` 预印本与实证官网（`paper/`、`web/apps/site/`）**：发布 15 页 7 图 8 表（含真实 `idiolect serve` 交互工作台三联图 Figure 2）双栏 LaTeX 预印本（`paper/main.pdf`，0 警告）与 `/paper` 7 图在线预览页，完整汇报 9 家独立厂商 26,132 次纯净调用、运行期代理注入隔离案例（`gpt-6.2-astra`）及完整 $N_{\text{ext}}=4$ 2x2 外部人工形成性研究（176 次锁定裁决）。

## v0.2.0（2026-12-09）

模块化插件架构、双语 I/O 契约、角色语型相似度评测能力与本地交互式 HCI 审计工作台发布。核心发行包保持 `dependencies = []`（纯 Python 3.11+ 标准库，零第三方运行时依赖）。

### 架构更新

- **Core + DomainPack 插件架构（`idiolect/packs.py`）**：定义统一的 `DomainPack` 与声明式 `DeclarativePack` 协议，支持内置双语参考包（`socratic-tutor`、`clinical-triage`）以及通过 `[project.entry-points."idiolect.packs"]` 或 `--pack-dir` 挂载外部领域包（如 `packs/mygo` 五角色语料蒸馏语型包）；未挂载对应领域包时调用其角色名显式抛出 `PackNotLoadedError`。
- **统一 CLI 与模块化工具链**：将门禁、蒸馏、探针与评分脚本收拢到 `idiolect/{gates,distill,probe,score,clock,paths,secrets,llm_patch}`，统一由 `python -m idiolect doctor|selftest|eval|voice|run|compare|review|serve|contract|bench|pack|schema|bundle|gate|dump|clock|distill|probe|score` 入口调度。
- **三个并列参考评测场景**：`socratic-tutor`（双语苏格拉底教学导师）、`clinical-triage`（双语临床预检分诊）与 `mygo-voice-similarity`（基于 `packs/mygo` 五角色语料统计基线的语气相似度与 5x5 跨角色辨识矩阵）；`spatiotemporal` 与 `long-context-stress` 保持显式 opt-in。

### 新增

- **零依赖角色语型相似度引擎（`idiolect/evals/voice_similarity.py`、`voice-baseline.v1.schema.json`）**：注册 `voice-similarity` 评测能力，支持基于标准库的分布保真度（`fidelity`）、必填 `anchor_ref` 复合分（`composite`）、逐场景蒸馏（`scene_distill`）、同格重复率（`distinct_ratio`）与 N x N 跨角色分离矩阵，并新增 `idiolect voice score|profile` 与 `POST /api/voice/score`。
- **双语结构反谄媚检测器（`idiolect/pragmatics.py`）**：覆盖 6 类中英双语结构语用规则（`presence_declaration`、`meta_comment`、`mind_reading`、`aphorism`、`customer_service`、`ungrounded_sensory_claim`），具体词汇由 `DomainPack` 参数化注入。
- **出站响应边界合同（`idiolect/response_boundary.py`、`response-boundary.v1.schema.json`）**：确定性出站管线（剥离思考标签、DSML 与协议伪影，保护合法 Markdown 代码围栏与 Emoji ZWJ，执行无损切分并输出不含原文的 SHA-256 `ReplyBoundary` 审计指纹）。
- **上下文工作区去重、注入疲劳冷却与动态滑窗（`idiolect/workspace.py`）**：新增 `canonical_key` 跨渠道去重、Injection Fatigue（`seen >= 3` 衰减、`seen >= 5` 冷却及 `topic_reopen` / `explicit_recall` 豁免）与滞回动态滑窗，全量写入 `trace` / `fact_trace`。
- **双语 `LocalePack`（`idiolect/locales/{en,zh}.py`）**：抽离 `evidence_contract`、`grounding`、`matching`、`longctx` 中的语言硬编码，支持中英双轨证据渲染与压力测试。
- **多标注者 IRR 与 EvalGen 对齐（`idiolect/evals/stats.py`、`idiolect/evals/review.py`）**：基于标准库精确有理数 `Fraction` 实现 Cohen's kappa、Fleiss' kappa、Krippendorff's alpha（支持缺测）与 `validator_alignment` 混淆矩阵，提供 `idiolect review irr|align` CLI。
- **工程与 CI 集成套件**：8 份 Draft 2020-12 JSON Schema（`$schema` 支持）、`--format junit|sarif`、`.idiolect.zip` 带校验和产物归档、`pytest11` 插件、OTLP-JSON OpenTelemetry GenAI（`gen_ai.*` / `mcp.*`）Span 桥接、`.pre-commit-hooks.yaml`、`CITATION.cff`、`docs/CONCEPTUAL-MODEL.md`、`docs/ARTIFACT.md` 与 `llms.txt`。
- **交互式 HCI 审计工作台与静态站点（`web/` + `idiolect serve`）**：
  - 共享 `@idiolect/workbench`（上下文视野与预算/疲劳模拟器、双轴前沿与 25 变异体矩阵、双盲 A/B 与人工裁决工作台、实时双语语用沙盒）；
  - Vite 封装构建至 `idiolect/studio_dist/`，由零依赖 `idiolect/studio_server.py` 本地提供服务并支持原子写入 `labels/v1`；
  - Next.js 15 静态导出站点（`web/apps/site/`）及 GitHub Pages 部署流水线（`.github/workflows/pages.yml`）。

### 修复

- 装配入口先经 `registry.canonicalize_name` 归一化角色名，通用场景去重键加角色作用域。
- `idiolect/gates/dump.py` 修复默认输出目录绑定时机问题；`idiolect/studio_server.py` 兼容 Python 3.11-3.15 的 Windows 保留文件名校验且零 `DeprecationWarning`。

## v0.1.2（2026-10-14）

从「说得像」到「只说看得见的」：在风格轴旁边加入独立的 grounding 轴与评测有效性检查。运行时仍为零第三方依赖；四层装配输出与旧版逐字节一致（`report/upgrade_20261014/` 的前后 dump，本地产物）。

### 新增

- **证据合同** `idiolect/evidence_contract.py`（`evidence-context/v1`）：严格解析与校验（缺字段、未知字段、桶状态不符、重复/悬空引用、时间矛盾、可见性违规、私有路径、评估字段）；只渲染白名单元数据的安全渲染。
- **显式快照 adapter** `idiolect/adapters/`（`explicit-snapshot/v1`）：要求脱敏与权限声明，不推导时态，不可见记录只报 ID 与原因。
- **评测子包** `idiolect/evals/`：可预注册的任务 schema（11 类任务）、prompt 边界与回复两段 grounding 判定、风格轴逐条检查、双轴聚合与门禁（PASS / FAIL / INCONCLUSIVE）、人工标签与 judge 归因、实验登记与 manifest、批次可比性、family 级符号检验、离线 inspect 报告、显式付费 runner。
- **可选能力** `idiolect/capabilities.py`：`spatiotemporal`、`long-context-stress`（预注册 family 设计、确定性生成器、字符/字节计量、可选 tokenizer、family 配对分析）。
- **同链变异自测**：变异体与健康反控制走真实评测链；每次评测自带门禁金丝雀与表示算子认证。
- **内置数据** `idiolect/benchmarks/`：通用 opaque suite、仅语言 suite、五人同问题展示、长上下文计划、快照样例与合成回放（随 wheel 发布）。
- **统一 CLI**：`capabilities / contract / bench / eval / run / compare / report / selftest`。
- **工具**：`tools/gates/dump_workspace.py`（workspace / 证据路径的确定性 prompt dump）、`tools/gates/style_gate.py`（注释风格门禁）。
- **CI**：lint job（钉死版本的 ruff + style_gate）；wheel job 在仓库外的干净 venv 里 `--no-deps` 安装并跑四种模式、负对照与自测。
- **文档**：`docs/09-evidence-grounding.md`、`docs/10-long-context-stress.md`、`docs/11-upgrade-guide.md`；三语 README 重写。

### 变更

- `build_workspace_messages` / `ContextWorkspace.assemble` 新增可选参数 `trace`（不传时输出不变）。
- 证据块渲染：新增一行用法说明；历史条目带 `[as_of]`；provenance 只渲染白名单键（旧实现照抄全部键）。
- `EvidenceEnvelope` / `TemporalEvidenceContext` 迁到 `idiolect.evidence_contract`，`idiolect.workspace` 继续 re-export；无版本字典走兼容层并发 `DeprecationWarning`。
- `style_target.style_caps()`：说话尺度上限的唯一来源，prompt 与评分侧共用。
- `tools/gates/accept_check.py` 的精确检验迁到 `idiolect.evals.stats`（re-export，数值逐位一致）。
- `probe_runner` 的 metadata 升到 v2（`code`、`intervention`，新增 `--intervention`）；`report_html.py` 新增批次可比性判定。
- `offline_smoke.py` 新增「评测.内置合同」「评测.能力模式」「评测.同链变异自测」与 style_gate 门禁。

### 修复

- `tools/gates/oob_check.py` 的返回注解引用了未导入的 `Path`。
- 清理未使用的导入与局部变量（ruff F401 / F841），统一注释与 docstring 风格。

### 已知边界

- 内置回放全部是合成回复，只验证链路；仓库里还没有真实模型的 grounding 或长上下文批次。
- 长上下文内置矩阵只有 4 个 family，低于预注册下限，不支持模型结论。
- 机械匹配只认声明过的写法；中文数字读法与繁体字未认证。

## v0.1.0

首个公开版本：四层装配、五个角色包、蒸馏与探针工具链、风格轴评测与门禁、五人展示 Skill。
