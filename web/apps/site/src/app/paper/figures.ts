export interface FigureItem {
  id: string;
  file: string;
  labelEn: string;
  labelZh: string;
  titleEn: string;
  titleZh: string;
  captionEn: string;
  captionZh: string;
}

export const originalFigures: FigureItem[] = [
  {
    id: "fig0",
    file: "fig0_architecture.png",
    labelEn: "Figure 1 · System Architecture",
    labelZh: "图 1 · 双边界系统总体架构",
    titleEn: "End-to-End Dual-Boundary Architecture of idiolect",
    titleZh: "idiolect 端到端双边界系统总体架构",
    captionEn:
      "Pluggable DomainPacks and fail-closed tri-state evidence-context/v1 feed a 12-layer prefix-stable ContextWorkspace separating cache-stable static prefixes (canon, voice) from dynamic per-turn layers, atomic whole-block eviction, runtime token-envelope monitoring, response-boundary/v1, three-tier non-compensatory evaluation & delayed-disclosure HCI Studio, and a 29-mutant selftest spine.",
    captionZh:
      "串联可插拔 DomainPack、三态 fail-closed 证据契约 evidence-context/v1、12 层前缀稳定 ContextWorkspace 编译器、运行期 Token 注入监控、出站净化 response-boundary/v1、三层非补偿评测与延迟披露首判锁定 HCI 审计台，以及 29 变异体同链自测底座。",
  },
  {
    id: "fig_studio",
    file: "fig_hci_studio.png",
    labelEn: "Figure 2 · Interactive HCI Studio",
    labelZh: "图 2 · 交互式 HCI 审计工作台实拍",
    titleEn: "Interactive HCI Workbench & Delayed-Disclosure Audit Studio (idiolect serve)",
    titleZh: "零依赖本地 HCI 审计工作台与延迟披露盲评交互流程实拍（idiolect serve）",
    captionEn:
      "Live screenshots of idiolect serve: (a) Context Workspace Inspector at 1,150-char budget showing whole-block eviction of layers 10 (on_demand_evidence) and 12 (recent_dialogue_guard), the struck-through tri-state evidence-context/v1 horizon, and isolated boundary.evidence_visible: FAIL; (b) Pre-reveal blind ballot (Auto · blind) with collapsed anti-anchoring oracle whose early reveal logs blind=false; (c) Post-reveal locked ballot immediately after casting Pass (1), showing First vote locked, revealed Tier 1 oracle JSON, and disabled vote controls.",
    captionZh:
      "零依赖本地工作台 idiolect serve 实拍三联图：(a) 1,150 字符预算下的 12 层上下文编译与淘汰追踪面板，直观呈现 L10/L12 整块淘汰、三态 evidence-context/v1 证据不可见横幅与 prompt_boundary: FAIL 隔离；(b) 延迟披露揭盲前盲评界面（Auto · blind），默认折叠自动裁判以防止锚定偏误；(c) 投票后锁定态（First vote locked），自动禁用投票键并揭盲展示 Tier 1 规则 JSON 及 SHA-256 labels/v1 落盘记录。",
  },
  {
    id: "fig1",
    file: "fig1_dual_axis_and_thinking.png",
    labelEn: "Figure 3 · Track A1 & A2",
    labelZh: "图 3 · 17 配置双轴主线与思考开关",
    titleEn: "Held-Out Dual-Axis Gains Across 17 Configs (9 Vendors) & 6-Arm Ablation",
    titleZh: "9 家独立厂商 17 配置 112 族双轴增益与六臂消融",
    captionEn:
      "Paired E0V0 to E1V1 shifts across all 17 configs spanning 9 vendors (8 primary confirmatory + 2 cap-2048 controls + Opus 5.5 low/high + 5 additional vendor flagships; n=112 untouched families, every config style p <= 4.62e-14) alongside 6-arm ablation showing E_zero and NoPin scoring 0% (0/16) on current_fact.",
    captionZh:
      "9 家独立厂商共 17 组配置在 112 个未见双语家族上的配对跃升（全员风格 p <= 4.62×10⁻¹⁴），右栏展示 6 臂消融中 E_zero 与 NoPin 在 current_fact 上归零（0/16）。",
  },
  {
    id: "fig3",
    file: "fig5_v3_baselines_and_compile.png",
    labelEn: "Figure 4 · Strong Baselines & Stress",
    labelZh: "图 4 · 强基线对照、编译压力与平衡 FalseQA-100",
    titleEn: "Stateful ContextCompile-Stress, Zero-IP vs. RP Card, & Balanced FalseQA-100 (6 Flagships)",
    titleZh: "6 大旗舰：高争用编译压力、强角色卡对比与 50/50 平衡 FalseQA-100",
    captionEn:
      "(a) Under stateful budget contention and multi-block distractors (n=32 families, 48 cells/regime), strong monolithic prompts (P_strong 47.4%) and unpinned flat E0V1 (50.0%) collapse while pinned 12-layer E1V1 sustains 92.7% judge-verified semantic joint pass (trailing -6.3 pp on unpressured ledgers); (b) on Zero-IP voice (30t), 4-layer distillation beats strong roleplay cards by +12.0 to +20.7 pts on 5/6 flagships and flips Meta muse-wonder (+1.3) and Google gemini-4-neon (+0.9) positive; (c) balanced ACL 2023 FalseQA-100 (50 FPr + 50 VPr) lifts FPr50 +14.0 pp [+8.3, +20.0] on 6/6 flagships while quantifying the -8.7 pp [-14.0, -4.0] VPr50 specificity trade-off.",
    captionZh:
      "(a) 在有状态预算争用与多块干扰压力集（n=32 族，每场景 48 单元）上，强单段提示词 P_strong（47.4%）与未固定 E0V1（50.0%）大幅塌陷，而 12 层固定编译 E1V1 维持 92.7% 语义联合通过（无压力账本略低 -6.3 pp）；(b) 零 IP 语型（30 话题）上 4 层蒸馏在 5/6 旗舰上领先标准强角色卡 +12.0 至 +20.7 分，并将 Meta muse-wonder（+1.3）与 Google gemini-4-neon（+0.9）翻正；(c) 严格 1:1 平衡 FalseQA-100（50 FPr + 50 VPr）在 6/6 旗舰上将假前提拒绝提升 +14.0 pp [+8.3, +20.0]，同时透明量化 -8.7 pp [-14.0, -4.0] 的真前提特异度权衡。",
  },
  {
    id: "fig2",
    file: "fig2_voice_ip_and_ablation.png",
    labelEn: "Figure 5 · Track B & B2",
    labelZh: "图 5 · 九大厂商同 60 话题语型三梯队与消融",
    titleEn: "9-Vendor Common-60 Zero-IP Separation Attainability & 5-Arm Ablation",
    titleZh: "九大独立厂商同 60 话题语型分离可达性（含 5! 置换检验）与五臂消融",
    captionEn:
      "Across 14,880 multi-vendor voice calls on 60 shared topics, 8/9 vendors beat the exact 5! actor-label permutation null (p_perm <= 0.0417), while Tier 1—Meta muse-wonder (84.24, M=+1.48 [+1.22, +1.72]) and Google gemini-4-neon (83.28, M=+0.96 [+0.66, +1.20], 3/5 self-ID, rank 1/120)—clears strict M > 0 in the 16-feature metric space; dropping style_target drops Zero-IP fidelity by -28.06 pts on 24 matched topics.",
    captionZh:
      "14,880 次跨厂商语型实测中，8/9 厂商显著优于精确 5!=120 角色标签置换零分布（p_perm <= 0.0417），其中第一梯队 Meta muse-wonder（84.24，M=+1.48 [+1.22, +1.72]）与 Google gemini-4-neon（83.28，M=+0.96 [+0.66, +1.20]，3/5 自识别，第 1/120 位）在 16 维特征空间内突破 M > 0；24 话题消融显示移除 style_target 引起 -28.06 跌幅。",
  },
  {
    id: "fig4",
    file: "fig4_validator_triage_v3.png",
    labelEn: "Figure 6 · Dual-Boundary Triage",
    labelZh: "图 6 · 全账本闭合双边界验证器与混合分流",
    titleEn: "Reconciled Dual-Boundary Validator Audit (249 Defects) & Natural-Prevalence Triage",
    titleZh: "全账本闭合双边界验证器评估（249 条缺陷）与自然患病率选择性分流",
    captionEn:
      "Zero-discrepancy reconciliation across n=1,902 judge-scored items (+2 API errors = 1,904) and a 39.7%-prevalence enriched sensitivity slice (n=625 scored + 2 errors): adding prompt_boundary eliminates 42 upstream-eviction not_applicable blind spots, lifting natural-prevalence MCC from +0.107 to +0.322 (sensitivity MCC +0.177 → +0.497, F1 47.2% → 69.6%) and capturing 93.6% (233/249) of defects while bypassing Tier 2 on 43.6% (830/1,902) of local mechanical passes.",
    captionZh:
      "对 n=1,902 条裁判打分样本（+2 条接口空回复 = 1,904）及 39.7% 富集敏感性切片（n=625 + 2）进行零缺口全账本闭合：引入 prompt_boundary 消除 42 条上游淘汰导致的 not_applicable 盲区，使自然患病率 MCC 从 +0.107 升至 +0.322（富集敏感性 MCC +0.177 → +0.497，F1 47.2% → 69.6%），以 93.6%（233/249）缺陷路由捕获率跳过 43.6%（830/1,902）本地直通样本的 Tier 2 复核。",
  },
  {
    id: "fig6",
    file: "fig6_tier3_human_pilot.png",
    labelEn: "Figure 7 · Tier 3 Human Study (N=4)",
    labelZh: "图 7 · Tier 3 完整 2×2 外部人工形成性研究（N=4）",
    titleEn: "Complete 2×2 External Human Formative Study (N=4: 2 Students, 1 Teacher, 1 Layperson; 176 Locked Votes)",
    titleZh: "完整 2×2 平衡外部人工形成性研究（N=4：2 学生 + 1 教师 + 1 社会人士，176 次锁定裁决）",
    captionEn:
      "(a) Part 1 blind core (n=20, 80 votes): binary decided agreement is 83.3% (n=15, Gwet AC1=0.762, κ=0.443); on 18 human-majority items (14 mechanically decided + 4 escalated needs_review), v0.2.1 removes 5/6 consensus FPs (0 FN), lifting Tier 1 F1 from 25.0% to 66.7% (κ: 0.14 → 0.63) while 4/4 raters unanimously overturn a double LLM-judge false rejection on st-zh-15. (b) Part 2 complete 2×2 balanced crossover (n=24 × 4 = 96 locked votes = 48 Delayed + 48 Early): 0/32 automated false alarms followed under either mode, whereas 100% (12/12) of agreement with wrong advice occurs on AI false approvals (5/8 [62.5%] Delayed unaided vs. 7/8 [87.5%] Early exposed; 0/8 caught Early), trading off against Delayed mental load (6.0 vs. 3.8).",
    captionZh:
      "(a) 第一阶段边界分层纯盲评核心集（n=20，80 次锁定裁决）：四评审二分类判别一致率 83.3%（n=15，Gwet AC1=0.762，κ=0.443）；在 18 条多数共识题（14 机械裁决 + 4 升级待审）上 v0.2.1 消除 5/6 共识误报（0 漏报，F1 25.0% → 66.7%，κ 0.14 → 0.63），且 4/4 全票推翻双 LLM 裁判对 st-zh-15 的误杀；(b) 第二阶段完整 2×2 平衡交叉（n=24 × 4 = 96 票 = 48 延迟 + 48 提前）：两种模式下对 AI 误报均保持 0/32 盲从，100%（12/12）误判跟随均发生在 AI 误放行（延迟无辅助 5/8 [62.5%] vs 提前暴露 7/8 [87.5%]，提前模式 0/8 检出），与更高心智负荷（6.0 vs 3.8）构成权衡。",
  },
];
