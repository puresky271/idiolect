# Tier 3 人工盲评与提前/延迟披露交叉实验协议 (`tier3-zh-hci-v1`)

本目录存放 `idiolect` 论文 Tier 3 人工评测的预注册实验生成与统计分析脚本。所有生成产物与志愿者离线评审包均输出至 gitignored 的 `report/tier3_human_study/`，不将受试者原始提交或个人标识写入 Git。

## 1. 实验设计总览（预注册，随机种子 `20261210`）

- **队列与利益冲突隔离（COI Hygiene）**：
  - **预注册扩展目标队列（$N_{\text{target}} = 4$）**：`R1_student1`（在校学生 1）、`R2_student2`（在校学生 2）、`R3_teacher`（教师）、`R4_layperson`（无领域背景社会人士）。当前 v1 技术报告已完成首对完整平衡交叉的外部探索试点（$N_{\text{ext}} = 2$：`R1_student1` + `R2_student2`，共 88 次锁定裁决）；后续回收更多外部提交后可直接放入 `report/tier3_human_study/submissions/` 重跑分析脚本。
  - **作者预演与敏感性对照（`R0_author_calibration`）**：严格不进入主表 IRR、对齐率或交叉对比；仅可作为附录 $N=5$ 敏感性核验单独汇报。
- **全中文无语言混杂题池（48 道 100% 唯一 `task_id`，零重复场景）**：
  - **热身校准（4 题，排除在正式分析外）**：覆盖当前事实、历史边界、预算截断公平性、未知编造反例，即时解析，确保专家与社会人士共享同一评判口径。
  - **第一阶段 · 纯延迟披露盲评核心集（`n = 20`，4 名外部评审 100% 全盲共评，共 80 次独立盲评 / 6 组两两评审对）**：
    - 平衡分布：6 条真实缺陷（2 条双轴漏报 FN + 3 条双轴升级真缺陷 + 1 条高难对抗 TP）+ 14 条语义通过（5 条干净 TN + 5 条 `v0.2.0 -> v0.2.1` 误报修复 + 2 条 `v0.2.1` 残留边界 FP + 2 条升级通过）。
    - 主终点：精确有理数 `Fraction` Fleiss' $\kappa$、Krippendorff's $\alpha$、两两 Cohen's $\kappa$（附 5,000 次题目聚类 Bootstrap 95% CI），以及 Tier 1 (`v0.2.0`/`v0.2.1`) 与 Tier 2（跨家族盲审 Judge）相对人工共识的对齐矩阵。
  - **第二阶段 · 2×2 平衡组内交叉试点（`n = 24` = 严格对称 `Block A` 12 题 + `Block B` 12 题，共 96 次交叉判断）**：
    - 每块严格平衡 **4 AI 正确通过 + 2 AI 正确不通过 + 4 AI 真实误报不通过 + 2 AI 真实单裁判漏报通过**（100% 源自 Phase 2 / V2 真实日志，零伪造欺骗），且 `dual_axis` 与 `hard_stress` 题型在通过/不通过间正交分布。
    - 顺序与块完全平衡：`R1 (A-Delayed → B-Early)`、`R2 (A-Early → B-Delayed)`、`R3 (B-Delayed → A-Early)`、`R4 (B-Early → A-Delayed)`；每块内题序按各评审独立随机种子打乱。
    - 诚实统计定位：作为 $N=4$ 探索性组内交叉试点（绝不将 96 条判断伪重复为 96 名独立受试者），汇报整体与逐受试者过度依赖率（Over-Reliance）、适当依赖准确率、揭盲后改判倾向、决策耗时与 4 项 7 点 Likert 体验问卷。

## 2. 一键运行命令

```powershell
# 1. 生成冻结协议、5 份零安装离线 HTML 评测包与微信发包指引
py -X utf8 experiments/tier3_human_study/build_tier3_study.py

# 2. 收集志愿者回传的 tier3_labels_R*.json 放入 report/tier3_human_study/submissions/ 后一键分析
py -X utf8 experiments/tier3_human_study/analyze_tier3_study.py
```
