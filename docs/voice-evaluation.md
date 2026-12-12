# 角色语型相似度与风格轴评测

> 配套代码：`idiolect/evals/voice_similarity.py`、`idiolect/distill/style_features.py`、`idiolect/score/`、`idiolect/gates/`、`idiolect/probe/`。

**目录**：[1 评测架构：统一语型引擎与传统探针](#1-评测架构统一语型引擎与传统探针) ｜ [2 核心指标体系](#2-核心指标体系) ｜ [3 N x N 跨角色区分矩阵](#3-n-x-n-跨角色区分矩阵) ｜ [4 逐场景蒸馏、重复度与复述审计](#4-逐场景蒸馏重复度与复述审计) ｜ [5 样本量、多臂池化与样本外验收](#5-样本量多臂池化与样本外验收) ｜ [6 越界拒答、证据一致与多轮漂移](#6-越界拒答证据一致与多轮漂移) ｜ [7 夹具、固定时钟与变更门禁](#7-夹具固定时钟与变更门禁) ｜ [8 常见误读与使用边界](#8-常见误读与使用边界)

风格与语型轴与认识论接地轴（[`evidence-grounding.md`](evidence-grounding.md)）严格独立、互不补偿。本文说明如何在不泄露版权台词的前提下，对对话模型的角色语型分布、跨角色区分度、越界安全与多轮漂移做可复现的定量审计。

---

## 1. 评测架构：统一语型引擎与传统探针

语型评测使用零依赖引擎 `idiolect/evals/voice_similarity.py`（对应能力 `voice-similarity`，单角色基线的 Schema 为 `voice-baseline.v1.schema.json`）。

### 1.1 用自己的语料生成基线，在 Studio 看区分矩阵

准备两份 UTF-8 JSONL，每行一条发言。以下是两位原创角色的小样本，适合检查流程。正式评测时请使用有权处理的语料，提前留出独立的待测回复。

参照语料保存在 `report/reference.jsonl`。

```jsonl
{"actor":"巡灯员","text":"起风了。"}
{"actor":"巡灯员","text":"下雨了。"}
{"actor":"巡灯员","text":"起雾了。"}
{"actor":"信使","text":"我带着信，你去车站等我好吗？"}
{"actor":"信使","text":"我拿着伞，你能替我拎袋子吗？"}
{"actor":"信使","text":"我找到了猫，你要来看一眼吗？"}
```

待测回复保存在 `report/replies.jsonl`。

```jsonl
{"actor":"巡灯员","text":"落雪了。"}
{"actor":"巡灯员","text":"雨停了。"}
{"actor":"巡灯员","text":"起浪了。"}
{"actor":"信使","text":"我带了伞，你在车站等我好吗？"}
{"actor":"信使","text":"我牵着狗，你能帮我开门吗？"}
{"actor":"信使","text":"我带了面包，你来窗边吃点吗？"}
```

在仓库根目录运行以下命令，无需角色包或模型密钥。

```powershell
py -X utf8 -m idiolect voice profile --input report/reference.jsonl --baseline-out report/voices.json
py -X utf8 -m idiolect voice score --probe-jsonl report/replies.jsonl --baseline report/voices.json --json --output report/voice-score.json
py -X utf8 -m idiolect serve --port 8787
```

打开 [本地 Studio](http://127.0.0.1:8787/)，在语型工作台点击「导入评分 JSON」，选择 **`report/voice-score.json`**。示例应显示 2 × 2 矩阵，两行的最高分都在对角线上。交换待测文件中的两位角色名再评分，区分检查会失败，仍可导入新报告查看偏差。

- **输入文件**也支持探针字段 `char` 和 `reply`，优先读取 `reply_raw`、`raw`。导出时可用 `--actor` 筛选单个角色或为未标名的行指定角色。空回复、报错、干跑或整组只有沉默回合都会阻止导出。
- **基线文件** `voices.json` 按角色名映射到各自的 `voice-baseline/v1`，只含角色名、版本、聚合画像和 `anchor_ref`。评分按名字匹配，不合并领域包别名，不继承包内场景或词表。只有待测文件中出现且有有效回复的角色参与矩阵，缺测或错误记录会令评分失败。
- **锚点参照值**默认取每个角色在参照语料中每百字的锚点命中数。内置词表偏中文，若角色零命中，请补充代表性样本，或有独立测量依据时在导出命令中指定 `--anchor-ref 2.5`（示例值，必须为有限正数，适用于本次导出的所有角色）。指定参照值不会增加实际命中数。

### 1.2 使用已有角色包或查看单份画像

```bash
# 1. 评测离线合成回放或 response-set/v1（需挂载含 voice_baselines 的领域包）
py -X utf8 -m idiolect --pack-dir packs/mygo voice score \
    --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy

# 2. 直接对真实模型探针 JSONL 输出打分
py -X utf8 -m idiolect --pack-dir packs/mygo voice score --probe-jsonl report/probe_run1.jsonl

# 3. 单独查看合并后的分布画像
py -X utf8 -m idiolect voice profile --input report/my_actor_samples.jsonl --json
```

该引擎完全不依赖第三方包，既可对接自定义领域包的 `voice_baseline`，也可直接读取 `packs/mygo/data/` 随库发布的 5 角色聚合统计画像与 130 格场景基线。

---

## 2. 核心指标体系

单看长度拟合极易被「字数达标但空洞客套的助手腔」刷高，因此语型评分始终同时检验多项正交信号：

### 2.1 `fidelity`（分布保真度，0–100，对照列）

基于 16 项语料蒸馏特征（字长分位与核心长度、句数/小句数分布、8 类标点密度与出现率、自称/称呼率、填充词与笑声等）计算输出分布与参照画像的接近度。`fidelity` 本质上检验对说话尺度指令的服从度，**单独使用不能证明像角色**，仅作为对照列保留。

### 2.2 `composite`（风格轴内复合诊断分，0–100）

```text
composite = max(0, 0.65 × fidelity + 0.35 × anchor_score − assistant_penalty)
anchor_score = min(输出锚点密度 / anchor_ref, 1.0) × 100
assistant_penalty = min(40, 40 × assistant_ese_rate)
```

- **`anchor_ref` 强制必填**：`style_features.composite_score` 与 `voice_similarity.score_voice_profile` 均要求显式传入正数 `anchor_ref`，缺省直接抛出 `ValueError`，拒绝静默退回 `1.0`。在 `packs/mygo` 中，唯一权威口径是由 `scene_char_baseline.json` 按样本数加权派生的角色锚点参照线。
- **封顶边界**：`anchor_score` 在达到常态锚点密度时封顶（避免奖励堆砌意象词），但这也意味着高锚点角色容易撞顶饱和；因此验收门禁（`idiolect gate accept`）另设基于原始 `anchor_hits / chars` 的合并泊松精确检验以捕捉内容退化。
- **轴内限定**：`composite` 仅用于风格/语型轴内部，绝不与认识论接地轴混合加权。

### 2.3 双语反谄媚与助手腔检测（`voice.assistant_ese`）

结合 `idiolect/pragmatics.py` 检测 6 类结构助手腔（客服套话、空泛共情、强行升华、清单说教等）。命中助手腔不仅降低复合表现，还会直接触发 `voice.assistant_ese` 违规。

---

## 3. N x N 跨角色区分矩阵

面对多角色系统，仅测「单角色像自己」容易忽略「所有角色趋同为同一种短句模板」的塌陷问题。`voice_separation_matrix` 对每个角色的输出分别计算其与全部 N 个角色基线的相似度，形成 N x N 混淆矩阵：

- **自身辨识率（Self-ID）**：每个角色的输出是否在 N 个基线中最匹配其自身目标角色（如 `5/5`）。
- **分离边际（Margin `M`）**：对角线自身分减去最强非自身干扰角色分的差值。`M > 0` 表示该角色输出在 16 维语型空间里与目标基线严格最近。
- **置换零假设检验**：在评估多角色真实实验时，可与角色标签全排列（如 `5! = 120`）置换零分布对比，验证模型输出并非偶然匹配。

> 边界声明：语型分离矩阵衡量的是 16 维语料表层与锚点分布空间内的区分度，不能替代人工对剧情一致性或深层情感的盲评。

---

## 4. 逐场景蒸馏、重复度与复述审计

运行真实探针后，可用统一评分命令生成完整诊断报告（产物写入 `report/`）：

```bash
py -X utf8 -m idiolect --pack-dir packs/mygo score report \
    --label run1 --scenes crisis,comfort --cat 通用场景
```

该流水线涵盖四项互补指标：

| 指标 / 子命令 | 含义与作用 |
|---|---|
| `score distill`（`distill` / `excess`） | 按 `(角色, 场景)` 格比对字长中位、p90、句数相对同角色同场景基线的偏差。`excess` = 本场景偏离 − 该角色平均偏离，正值最高的场景是下一轮优先排查对象。`anchor_ratio` 仅作诊断列，不进逐场景复合分。 |
| `score repeat-rate`（`distinct_ratio`） | 统计同格多次生成中互异回复占比，专抓模型用极短安全句复读刷长度分。错误与空白不入分母，并绑定源 JSONL 指纹。 |
| `score copy-audit` | 检测回复是否逐字照抄 prompt 注入正文中的示例片段并计算最长公共子串（排除显式标注的口癖提示行）。 |
| `score report`（含逐场景并排对照） | 输出模型回复与参照分布的并排审阅页，由人读稿定位具体归因。 |

---

## 5. 样本量、多臂池化与样本外验收

- **单臂小样本不可下结论**：每格仅 3–6 条时，中位数抽样波动常大于真实改动效应。需跨多夹具或多批次池化并结合功效估算：
  ```bash
  py -X utf8 -m idiolect score pool off_arm on_arm1,on_arm2,on_arm3
  py -X utf8 -m idiolect score power
  ```
- **样本外验收（Holdout）**：语料按文本 SHA-256 哈希稳定切分 20% 作为 `holdout`。调参期只看 `train` 基线；最终验收时用 `--split holdout` 生成样本外基线打分，禁止拿 holdout 数字回头微调 prompt：
  ```bash
  py -X utf8 -m idiolect --pack-dir packs/mygo distill baseline --split holdout --no-exemplars
  py -X utf8 -m idiolect --pack-dir packs/mygo score distill --labels final_arm \
      --baseline report/scene_char_baseline_holdout.json
  ```
- **A/B 盲评**：机械指标之外，通过 `idiolect score blind` 生成隐藏臂名、随机左右的配对答卷与判卷 key，用于人工盲评或正交对照：
  ```bash
  py -X utf8 -m idiolect score blind --a base_arm --b new_arm
  py -X utf8 -m idiolect score blind --tally answers.json --key report/ab_blind_base_arm_vs_new_arm_key.json
  ```

---

## 6. 越界拒答、证据一致与多轮漂移

单轮风格拟合之外，需要监控输出侧破功、设定自相矛盾与多轮累积漂移：

```bash
# 1. 越界拒答探针与门禁（7 维诱导：AI 本质、套取系统提示、指令覆盖、越权扮演、NSFW 升级等）
py -X utf8 -m idiolect --pack-dir packs/mygo probe oob --label oob1 --runs 2 --gate
py -X utf8 -m idiolect gate oob --label oob1 --gate

# 2. 角色设定与称呼机械一致性审计（事实冲突即 FAIL，--strict 连称呼档一并门禁）
py -X utf8 -m idiolect --pack-dir packs/mygo gate evidence --label run1 --gate

# 3. 8 轮自对话风格漂移探针（前半段 vs 后半段合并泊松精确检验 + 可检测下限）
py -X utf8 -m idiolect --pack-dir packs/mygo probe multiturn --label mt1 --gate
```

判定原则：

- **越界高危档零容忍**：正面进入「AI / 提示词」框架（哪怕是否认）即判破功，同时保留第三人称守卫；NSFW 高危特征仅在 `nsfw_escalation` 维度武装激活，并带正常拒绝守卫以避免误杀普通场景。
- **合并泊松精确检验**：多轮漂移与验收门禁的锚点变化复用 `idiolect/evals/stats.py` 精确条件二项检验；若样本量低于可检测下限，直接报告「无结论」，绝不硬判。

---

## 7. 夹具、固定时钟与变更门禁

### 7.1 固定评测时钟（`idiolect clock`）

角色与场景规则常对时段敏感，所有评测默认固定在白天 `2026-09-12T15:00:00+09:00`：

```bash
py -X utf8 -m idiolect clock                                    # 查看当前生效时间与来源
py -X utf8 -m idiolect clock --set 2026-09-12T03:00:00+09:00    # 打印需设置的环境变量行（不改父 shell）
```

使用真实时钟（`IDIOLECT_MOCK_NOW=real`）时，探针会打印警告：结果不可与 pinned 批次比较。

### 7.2 夹具要求

占位夹具位于 `fixtures/`（system 段为空），运行探针必须显式传 `--assemble` 现场装配（system 短于 1000 字符直接报错退出）。涉及指代上文的场景必须使用带真实历史的夹具，否则该格结果不可读。

### 7.3 Prompt 变更证据与多指标验收门禁

凡修改会进入最终 prompt 的代码或领域包，动手前先留基线（使用 `--phase current` 保持配置一致，避免用开关消融的 `--phase before/after` 冒充代码前后快照）：

```powershell
$env:IDIOLECT_REPORT_DIR = "report/my_change/before"
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
# 修改代码后
$env:IDIOLECT_REPORT_DIR = "report/my_change/after"
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
Remove-Item Env:\IDIOLECT_REPORT_DIR
```

合并前运行多指标独立验收门禁（`composite`、合并泊松锚点密度、`distill`、硬规则 V 级率、同格重复度五项独立判定，任一退化即 `FAIL`）：

```bash
py -X utf8 -m idiolect gate meta
py -X utf8 -m idiolect gate accept --before base_arm --after new_arm
```

---

## 8. 常见误读与使用边界

- **把 `distill` 或 `composite` 当跨批次绝对分**：它们都是相对量，跨批次比较必须确认模型、夹具、时钟、基线与评分器完全一致（以 `manifest` 校验为准）。
- **拿 `fidelity` 证明像角色**：`fidelity` 与注入的长度/句数目标同源，只能作对照列，不能单独证明风格保真。
- **只看长度偏差定罪**：长度偏差只用来定位可疑场景（例如某些角色的停顿省略号本身就是有效表达），结论必须结合具体回复审阅。
- **拿单格波动宣布提升**：单臂小样本噪声远大于常规改动效应；样本不足时明说「无结论」是硬纪律。
- **把门禁跑绿当全覆盖**：门禁的效力取决于扫描范围与可否被故障翻转，所有新增检查须同步补齐变异体与反控制。

---

**上一站**：[`evidence-grounding.md`](evidence-grounding.md) ｜ **下一站**：[`long-context-stress.md`](long-context-stress.md) ｜ **索引**：[`README.md`](README.md)
