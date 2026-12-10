# 快速上手

`idiolect` 核心运行时完全基于 **Python 3.11+ 标准库**（`dependencies = []`），无需 API Key 或第三方依赖即可完成上下文契约编译、双轴离线评测、29 变异自测与本地 HCI 审计工作台。

**目录**：[环境要求](#环境要求) ｜ [五分钟跑通核心能力](#五分钟跑通核心能力) ｜ [在 Python 中调用核心 API](#在-python-中调用核心-api) ｜ [启动本地 HCI 审计工作台](#启动本地-hci-审计工作台) ｜ [连接真实模型端点](#连接真实模型端点) ｜ [挂载可选领域包与早期 RP 彩蛋](#挂载可选领域包与早期-rp-彩蛋) ｜ [仓库目录概览](#仓库目录概览)

---

## 环境要求

- **Python 3.11+**（Windows 上统一使用 `py -X utf8`，macOS / Linux 使用 `python3 -X utf8`）。
- **核心离线链路**：零第三方运行时依赖。
- **可选扩展**：
  - 开发、测试与探针依赖：`py -X utf8 -m pip install -r requirements.txt`（含 `pytest`、`openai`、`numpy`、`jieba`、`requests`）。
  - 静态检查：`py -X utf8 -m pip install -e ".[lint]"`。
  - 重算语料蒸馏统计：`requirements-corpus.txt`（首次运行句向量模型会下载权重；本仓库不分发原作语料）。
  - 修改前端工作台或官网：Node.js + `pnpm`（`pnpm --dir web install`）。

---

## 五分钟跑通核心能力

### 1. 免克隆或直接安装

```bash
# 免克隆运行同链变异自测（uvx）
uvx --from git+https://github.com/puresky271/idiolect idiolect selftest

# 或在仓库根目录安装零依赖核心包
py -X utf8 -m pip install -e .
```

### 2. 离线体检、变异自测与双轴评测

全部命令零密钥、零网络，仅使用仓库内置的领域中立参考包（`socratic-tutor` 与 `clinical-triage`）：

```bash
# 1. 核心健康检查（契约、能力模式、自测、门禁、核心单测与零写校验）
py -X utf8 -m idiolect doctor

# 2. 同链变异自测（28/28 缺陷变异体检出 + 1 等价体 M19 + 0/12 反控制误报）
py -X utf8 -m idiolect selftest

# 3. 查看已加载领域包、能力声明与内置评测集
py -X utf8 -m idiolect pack list
py -X utf8 -m idiolect capabilities
py -X utf8 -m idiolect bench list

# 4. 双轴离线评测：健康回放 PASS（exit 0）与缺陷回放 FAIL（exit 1）
py -X utf8 -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --html
py -X utf8 -m idiolect eval --suite clinical-triage --responses builtin:clinical-triage.defects --capabilities style,epistemic --no-save

# 5. 可选能力：时空证据与长上下文压力
py -X utf8 -m idiolect eval --suite spatiotemporal-core --responses builtin:spatiotemporal-core.healthy --capabilities spatiotemporal --no-save
py -X utf8 -m idiolect eval --suite long-context-smoke --responses builtin:long-context-smoke.healthy --capabilities long-context-stress --no-save
```

> 内置回放（`builtin:*.healthy` / `*.defects`）均为合成回复，用于验证评测链路自身是否灵敏且不空洞通过，不代表真实模型能力。

---

## 在 Python 中调用核心 API

四层装配入口为 `idiolect.assemble`，12 层前缀稳定工作区与证据合同入口为 `idiolect.workspace` 与 `idiolect.evidence_contract`：

```python
from idiolect.assemble import build_messages
from idiolect.evidence_contract import parse_evidence_context
from idiolect.workspace import build_workspace_messages

# 1. 仅使用内置参考包的四层装配（canon / voice / style_target / turn_logic）
messages = build_messages("socratic-en", "Can you just tell me the answer to 2x + 3 = 11?")

# 2. 结合三态证据合同（evidence-context/v1）与 12 层工作区追踪（trace）
context = parse_evidence_context({
    "schema_version": "evidence-context/v1",
    "observer_id": "clinician_intake",
    "as_of": "2026-09-12T15:00:00+09:00",
    "scene_id": "triage_01",
    "current": [
        {"evidence_id": "ev_curr_01", "status": "current", "text": "Mild cough since yesterday; temperature 37.1C."}
    ],
    "history": [
        {"evidence_id": "ev_hist_01", "status": "history", "text": "Seasonal allergy resolved in April.",
         "as_of": "2026-04-10T10:00:00+09:00"}
    ],
    "unknown": [
        {"evidence_id": "ev_unk_01", "status": "unknown", "text": "No chest X-ray has been performed."}
    ],
})

trace = {}
ws_messages = build_workspace_messages(
    "triage-en",
    "Does my X-ray confirm pneumonia?",
    evidence_context=context,
    trace=trace,
)
```

`trace` 记录实际进入 `messages` 的层序、逐层字符数以及因预算超限被整块摘除的层，详情见 [`context-workspace.md`](context-workspace.md)。

---

## 启动本地 HCI 审计工作台

`idiolect serve` 启动纯标准库 HTTP/JSON 服务并托管随 wheel 发布的静态 Studio 前端：

```bash
# 打开工作台（上下文预算模拟、29 变异矩阵、双语语用沙盒与盲审队列）
py -X utf8 -m idiolect serve --port 8787

# 直接挂载某次 eval 产出的 results.json 进入真实盲审裁决队列
py -X utf8 -m idiolect serve --port 8787 --results report/experiments/<exp_id>/results.json
```

盲审队列采用**延迟披露 + 首判锁定**设计：人工提交首次裁决前隐藏 Tier 1 自动判决与评估侧 `oracle`，提交后锁定首判并导出 `labels/v1`，随后可用 `py -X utf8 -m idiolect review irr` 与 `review align` 计算精确有理数一致性（Cohen's κ、Fleiss' κ、Krippendorff's α）及验证器对齐指标。

---

## 连接真实模型端点

调用真实 OpenAI 兼容端点前配置环境变量（或仓库根 `.env` / `.streamlit/secrets.toml`，均已 `.gitignore`）：

```powershell
$env:LLM_API_KEY = "sk-..."
$env:LLM_BASE_URL = "https://api.example.com/v1"
$env:LLM_MODEL = "your-model-id"
```

付费批量运行强制先干跑估算，再显式确认调用上限：

```bash
py -X utf8 -m idiolect run --suite socratic-tutor --capabilities style,epistemic --dry-run
py -X utf8 -m idiolect run --suite socratic-tutor --capabilities style,epistemic --yes --max-calls 12
py -X utf8 -m idiolect eval --suite socratic-tutor --responses report/<生成的回复集>.json --capabilities style,epistemic --html
```

---

## 挂载可选领域包与早期 RP 彩蛋

核心包不绑定特定作品角色；未加载对应领域包时直接请求其角色会显式抛出 `PackNotLoadedError`。

仓库在 [`packs/mygo/`](../packs/mygo/README.zh-CN.md) 中保留了 `idiolect` 早期 v0.1 起源的五角色语料蒸馏包（`idiolect-pack-mygo`）——它既是**多角色语型相似度（`voice-similarity`）的参考基准包**（仅含聚合统计，0 条原作台词），也是**给 AI RP 同好保留的早期起源彩蛋**（含独立 Claude / Codex 对话 Skill 与语料蒸馏手册）：

```bash
# 方式一：源码仓库下通过 --pack-dir 显式挂载
py -X utf8 -m idiolect doctor --with-mygo --fast
py -X utf8 -m idiolect --pack-dir packs/mygo showcase "我今天有点撑不住了"
py -X utf8 -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy

# 方式二：安装独立领域包后自动经 entry points 发现
py -X utf8 -m pip install -e packs/mygo
py -X utf8 -m idiolect pack list
```

若想了解五角色语型包、独立对话 Skill 或重算语料基线，请阅读 [`packs/mygo/README.zh-CN.md`](../packs/mygo/README.zh-CN.md) 与 [`packs/mygo/docs/corpus-distillation.md`](../packs/mygo/docs/corpus-distillation.md)。

---

## 仓库目录概览

| 目录 | 说明 |
|---|---|
| `idiolect/` | 零依赖核心运行时：四层装配器、12 层上下文工作区、三态证据合同、出站边界、双语语用、双轴与语型相似度评测、29 变异自测、统一 CLI 与本地审计工作台服务 |
| `packs/` | 领域插件包：核心内置 `socratic_tutor`、`clinical_triage` 与可选多角色语型包 / RP 起源彩蛋 `packs/mygo` |
| `web/` | 前端 pnpm 工作区：共享组件 `@idiolect/workbench`、Studio 源码（构建至 `idiolect/studio_dist/`）与 Next.js 15 静态官网 |
| `fixtures/` | 探针夹具占位文件（system 为空，配合 `--assemble` 使用） |
| `docs/` | 核心概念模型、可复现附录与技术文档（索引见 [`docs/README.md`](README.md)） |
| `tests/` | 契约与回归测试套件（`py -X utf8 -m pytest tests/ --basetemp=report/_pytest_tmp -q`） |
| `report/` | 所有本地实验、dump 与构建产物的默认输出目录（gitignored） |

---

**下一步**：[`context-workspace.md`](context-workspace.md) ｜ [`evidence-grounding.md`](evidence-grounding.md) ｜ [`cli-reference.md`](cli-reference.md) ｜ **索引**：[`README.md`](README.md)
