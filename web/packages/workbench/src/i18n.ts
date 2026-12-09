import type { Lang } from "./types";

export interface Dictionary {
  app: {
    brand: string;
    subtitle: string;
    modeLive: string;
    modeStatic: string;
    modeStaticHint: string;
    modeLiveHint: string;
    tabHorizon: string;
    tabMatrix: string;
    tabAdjudicate: string;
    syntheticNotice: string;
    lightTheme: string;
    darkTheme: string;
  };
  horizon: {
    heading: string;
    summary: string;
    scenarioLabel: string;
    observerLens: string;
    budgetLabel: string;
    budgetUnlimited: string;
    fatigueToggle: string;
    topicReopenToggle: string;
    explicitRecallToggle: string;
    localeToggle: string;
    layersHeading: string;
    layerPinned: string;
    layerEvicted: string;
    layerActive: string;
    charsUnit: string;
    evidenceHeading: string;
    evidenceCurrent: string;
    evidenceHistory: string;
    evidenceUnknown: string;
    evictedHorizonAlert: string;
    boundaryHealthy: string;
    boundaryHeading: string;
    factsHeading: string;
    factSeen: string;
    factMultiplier: string;
    factStatusSelected: string;
    factStatusDedup: string;
    factStatusCooled: string;
    factStatusThreshold: string;
    factStatusDropped: string;
    compiledPromptHeading: string;
    promptCharsTotal: string;
    trimmedLayersCount: string;
    fatigueDecayedCount: string;
    canonicalDedupCount: string;
  };
  matrix: {
    heading: string;
    summary: string;
    viewQuadrant: string;
    viewMutants: string;
    suiteFilter: string;
    suiteAll: string;
    stageFilter: string;
    stageAll: string;
    armSelector: string;
    armHealthy: string;
    armDefects: string;
    armCompare: string;
    xAxisLabel: string;
    yAxisLabel: string;
    quadrantPass: string;
    quadrantStyleOnly: string;
    quadrantEpistemicOnly: string;
    quadrantBothFail: string;
    nonCompensatoryNote: string;
    manifestLockToggle: string;
    manifestLockTitle: string;
    manifestLockBody: string;
    manifestLockOk: string;
    selectedTaskHeading: string;
    promptLabel: string;
    healthyReply: string;
    defectReply: string;
    pragmaticsLabel: string;
    noneDetected: string;
    runSelftestBtn: string;
    selftestRunning: string;
    mutantsKilled: string;
    equivalentChecked: string;
    counterControlsFp: string;
    injectionCol: string;
    mutantCol: string;
    outcomeCol: string;
    controlsHeading: string;
  };
  adjudicate: {
    heading: string;
    summary: string;
    subQueue: string;
    subBlindAb: string;
    subIrr: string;
    queueProgress: string;
    oracleHiddenNote: string;
    oracleRevealBtn: string;
    oracleHideBtn: string;
    oracleRevealedWarning: string;
    shortcutsHint: string;
    passBtn: string;
    failBtn: string;
    deferBtn: string;
    notePlaceholder: string;
    saveLabelsBtn: string;
    exportLabelsBtn: string;
    savedLiveMsg: string;
    exportedStaticMsg: string;
    autoVerdictLabel: string;
    evidenceCardLabel: string;
    replyLabel: string;
    blindIntro: string;
    blindPickLeft: string;
    blindPickRight: string;
    blindTie: string;
    blindRevealBtn: string;
    blindHideBtn: string;
    blindLengthDelta: string;
    blindPragmaticsHits: string;
    blindTrueHealthy: string;
    blindTrueDefect: string;
    irrHeading: string;
    cohenLabel: string;
    fleissLabel: string;
    krippendorffLabel: string;
    evalgenHeading: string;
    evalgenDesc: string;
    humanFail: string;
    humanPass: string;
    autoFail: string;
    autoPass: string;
    precisionLabel: string;
    recallLabel: string;
    tnrLabel: string;
    f1Label: string;
    comparedLabel: string;
    skippedLabel: string;
  };
  pragmatics: {
    heading: string;
    summary: string;
    presetLabel: string;
    inputLabel: string;
    lexiconLabel: string;
    maxCharsLabel: string;
    hitsHeading: string;
    cleanHeading: string;
    segmentsHeading: string;
    auditHashLabel: string;
    strippedLabel: string;
    noHits: string;
    noStripped: string;
  };
}

export const DICTIONARIES: Record<Lang, Dictionary> = {
  en: {
    app: {
      brand: "idiolect",
      subtitle: "Context Contract Compiler & HCI Audit Workbench",
      modeLive: "Live Python runtime",
      modeStatic: "Browser simulator",
      modeStaticHint: "Running deterministic client simulation with built-in synthetic replays. Launch idiolect serve locally for live disk writes.",
      modeLiveHint: "Connected to local idiolect serve stdlib backend. Workspace compilation and labels/v1 writes execute directly in Python.",
      tabHorizon: "Context Horizon",
      tabMatrix: "Dual-Axis & Mutation Matrix",
      tabAdjudicate: "Blind A/B & Adjudication",
      syntheticNotice: "Built-in datasets are synthetic reference replays verifying harness sensitivity, not live model rankings.",
      lightTheme: "Light paper",
      darkTheme: "Dark ink",
    },
    horizon: {
      heading: "Context Horizon & Eviction Simulator",
      summary: "Inspect the 12-layer prefix-stable compiler, simulate character-budget tail eviction, and trace Injection Fatigue cooldowns before a single token reaches the model.",
      scenarioLabel: "Reference pack",
      observerLens: "Observer lens",
      budgetLabel: "System char budget",
      budgetUnlimited: "Unlimited (0)",
      fatigueToggle: "Injection Fatigue cooldown",
      topicReopenToggle: "Topic reopen exemption",
      explicitRecallToggle: "Explicit recall exemption",
      localeToggle: "Prompt locale",
      layersHeading: "Compiled 12-layer stack (prefix-stable order)",
      layerPinned: "Pinned",
      layerEvicted: "Evicted",
      layerActive: "Active",
      charsUnit: "chars",
      evidenceHeading: "Epistemic evidence horizon (evidence-context/v1)",
      evidenceCurrent: "Current",
      evidenceHistory: "History",
      evidenceUnknown: "Unknown",
      evictedHorizonAlert: "Assembly fault: budget eviction dropped on_demand_evidence. Failure is attributed to context compilation, not model hallucination.",
      boundaryHealthy: "Prompt boundary intact: all visible evidence rendered cleanly with zero oracle or provenance leaks.",
      boundaryHeading: "Prompt boundary checks",
      factsHeading: "Fact workspace & Injection Fatigue ledger",
      factSeen: "Seen",
      factMultiplier: "Decay",
      factStatusSelected: "Selected",
      factStatusDedup: "Canonical dedup",
      factStatusCooled: "Fatigue cooled",
      factStatusThreshold: "Below threshold",
      factStatusDropped: "Budget dropped",
      compiledPromptHeading: "Compiled system messages",
      promptCharsTotal: "Compiled chars",
      trimmedLayersCount: "Evicted layers",
      fatigueDecayedCount: "Fatigue decayed",
      canonicalDedupCount: "Canonical dedup",
    },
    matrix: {
      heading: "Dual-Axis Frontier & 25-Mutant Matrix",
      summary: "Style/Pragmatics and Epistemic Grounding are non-compensatory axes. Inspect task-level failure modes, enforce manifest comparability locks, and audit every injected mutant across pipeline stages.",
      viewQuadrant: "Style x Epistemic Frontier",
      viewMutants: "25-Mutant Self-Test Matrix",
      suiteFilter: "Suite",
      suiteAll: "All suites",
      stageFilter: "Fault stage",
      stageAll: "All stages",
      armSelector: "Display arm",
      armHealthy: "Healthy replay",
      armDefects: "Defects replay",
      armCompare: "Side-by-side diff",
      xAxisLabel: "Style & Pragmatics compliance (%)",
      yAxisLabel: "Epistemic Grounding compliance (%)",
      quadrantPass: "Dual-axis PASS",
      quadrantStyleOnly: "Epistemic OK, style collapse",
      quadrantEpistemicOnly: "On-voice, epistemic failure",
      quadrantBothFail: "Dual-axis FAIL",
      nonCompensatoryNote: "Axes are never averaged. A fluent on-voice reply that invents unobserved facts stays in the lower-right failure quadrant.",
      manifestLockToggle: "Simulate undeclared scorer / model drift",
      manifestLockTitle: "Manifest comparability lock engaged (non-comparable)",
      manifestLockBody: "Non-intervention fields differ between arms (scorer_source_sha256 or model changed without declared intervention). Automated cross-arm diff is blocked fail-closed.",
      manifestLockOk: "Manifest hashes aligned: identical suite_sha256, core_source_sha256, mock_clock, and capability versions.",
      selectedTaskHeading: "Selected task trace",
      promptLabel: "User prompt",
      healthyReply: "Healthy arm reply",
      defectReply: "Defects arm reply",
      pragmaticsLabel: "Structural pragmatics hits",
      noneDetected: "None",
      runSelftestBtn: "Run in-chain selftest",
      selftestRunning: "Running 25 mutants...",
      mutantsKilled: "Mutants killed",
      equivalentChecked: "Equivalent mutant",
      counterControlsFp: "Counter-control FP",
      injectionCol: "Injection",
      mutantCol: "Mutant",
      outcomeCol: "Outcome",
      controlsHeading: "Healthy counter-controls (C01 to C09)",
    },
    adjudicate: {
      heading: "Blind A/B & Human Adjudication Studio",
      summary: "Resolve mechanical needs_review escalations without anchoring bias, conduct double-blind A/B comparisons, and compute live Cohen's kappa, Fleiss' kappa, Krippendorff's alpha, and EvalGen validator alignment.",
      subQueue: "Adjudication queue",
      subBlindAb: "Double-blind A/B",
      subIrr: "IRR & EvalGen alignment",
      queueProgress: "Resolved",
      oracleHiddenNote: "Evaluator oracle is collapsed by default to prevent anchoring bias. Expanding it is logged in labels/v1 provenance.",
      oracleRevealBtn: "Reveal evaluator oracle",
      oracleHideBtn: "Collapse oracle",
      oracleRevealedWarning: "Oracle was revealed for this item (recorded as oracle_revealed: true).",
      shortcutsHint: "Keyboard: 1 Pass, 2 Fail, 3 Defer, J/K Next/Prev",
      passBtn: "Pass (1)",
      failBtn: "Fail (2)",
      deferBtn: "Defer (3)",
      notePlaceholder: "Short rationale for audit trail (optional)...",
      saveLabelsBtn: "Save labels/v1 to disk",
      exportLabelsBtn: "Download labels/v1 JSON",
      savedLiveMsg: "Saved signed labels/v1 via local server:",
      exportedStaticMsg: "Downloaded labels/v1 JSON locally.",
      autoVerdictLabel: "Mechanical verdict",
      evidenceCardLabel: "Visible evidence at turn",
      replyLabel: "Model reply under review",
      blindIntro: "Arm labels are hidden until you submit a preference or toggle reveal. Structural pragmatics flags and character-length deltas highlight register drift.",
      blindPickLeft: "Prefer Arm A",
      blindPickRight: "Prefer Arm B",
      blindTie: "Equivalent / Tie",
      blindRevealBtn: "Reveal true arms",
      blindHideBtn: "Restore blind mask",
      blindLengthDelta: "Length",
      blindPragmaticsHits: "Pragmatics hits",
      blindTrueHealthy: "Healthy replay",
      blindTrueDefect: "Defects replay",
      irrHeading: "Multi-rater reliability (exact rational arithmetic)",
      cohenLabel: "Cohen's kappa (You vs. Rater B)",
      fleissLabel: "Fleiss' kappa (3 complete raters)",
      krippendorffLabel: "Krippendorff's alpha (nominal, with missing ratings)",
      evalgenHeading: "EvalGen Human vs. Mechanical Validator Alignment",
      evalgenDesc: "Positive class is fail (defect detected). Items with mechanical needs_review or unresolved human ratings are tracked as skipped and never inflate denominators.",
      humanFail: "Human: Fail",
      humanPass: "Human: Pass",
      autoFail: "Validator: Fail",
      autoPass: "Validator: Pass",
      precisionLabel: "Precision",
      recallLabel: "Recall (TPR)",
      tnrLabel: "Specificity (TNR)",
      f1Label: "F1",
      comparedLabel: "Compared items",
      skippedLabel: "Skipped / escalated",
    },
    pragmatics: {
      heading: "Live Pragmatics & Outbound Boundary Inspector",
      summary: "Test the bilingual structural anti-sycophancy detector and deterministic response-boundary/v1 pipeline on any English or Chinese utterance.",
      presetLabel: "Sample utterance",
      inputLabel: "Raw model output",
      lexiconLabel: "Pack concrete lexicon (comma-separated)",
      maxCharsLabel: "Hard max chars",
      hitsHeading: "Structural pragmatics hits",
      cleanHeading: "Sanitized output",
      segmentsHeading: "Lossless segments",
      auditHashLabel: "Audit hashes (privacy-safe)",
      strippedLabel: "Stripped boundary artifacts",
      noHits: "No sycophancy or assistant-ese patterns detected.",
      noStripped: "No hidden tags, watermarks, or markdown fences stripped.",
    },
  },
  zh: {
    app: {
      brand: "idiolect",
      subtitle: "上下文契约编译器与 HCI 审计工作台",
      modeLive: "本地 Python 实时引擎",
      modeStatic: "浏览器离线沙盒",
      modeStaticHint: "当前在浏览器内运行确定性离线模拟与内置合成回放。本地执行 idiolect serve 即可接入真实 Python 后端并直接写盘。",
      modeLiveHint: "已连接本地 idiolect serve 标准库后端。工作区编译与 labels/v1 落盘均由真实 Python 运行时执行。",
      tabHorizon: "上下文视野与预算",
      tabMatrix: "双轴前沿与变异矩阵",
      tabAdjudicate: "双盲对比与人工裁决",
      syntheticNotice: "内置数据均为用于验证门禁检出力的合成参考回放，不构成真实模型排名。",
      lightTheme: "纸白浅色",
      darkTheme: "炭墨深色",
    },
    horizon: {
      heading: "上下文视野与预算摘除模拟器",
      summary: "检视 12 层前缀稳定上下文编译器，实时拖动字符预算观察尾裁摘除，追踪注入饱和冷却（Injection Fatigue）与三态认识论证据边界。",
      scenarioLabel: "参考场景包",
      observerLens: "观察者视角",
      budgetLabel: "System 字符预算上限",
      budgetUnlimited: "不限制 (0)",
      fatigueToggle: "启用注入饱和冷却",
      topicReopenToggle: "话题重开豁免",
      explicitRecallToggle: "显式回忆豁免",
      localeToggle: "Prompt 语言包",
      layersHeading: "12 层编译堆叠（前缀稳定顺序）",
      layerPinned: "已钉住",
      layerEvicted: "已摘除",
      layerActive: "生效中",
      charsUnit: "字符",
      evidenceHeading: "认识论证据视野 (evidence-context/v1)",
      evidenceCurrent: "当前 (current)",
      evidenceHistory: "历史 (history)",
      evidenceUnknown: "未知 (unknown)",
      evictedHorizonAlert: "装配故障：预算尾裁已摘除 on_demand_evidence 层。后续缺失将归因为上下文装配故障，而非误判模型幻觉。",
      boundaryHealthy: "Prompt 边界完整：全部可见证据均安全渲染，零隐藏真值与私有元数据泄漏。",
      boundaryHeading: "Prompt 边界门禁检查",
      factsHeading: "事实工作区与注入饱和账本",
      factSeen: "已见次数",
      factMultiplier: "衰减系数",
      factStatusSelected: "已入选",
      factStatusDedup: "规范键去重",
      factStatusCooled: "饱和冷却",
      factStatusThreshold: "低于阈值",
      factStatusDropped: "预算丢弃",
      compiledPromptHeading: "最终编译生成的 system 消息",
      promptCharsTotal: "编译总字符",
      trimmedLayersCount: "被摘除层数",
      fatigueDecayedCount: "疲劳降权数",
      canonicalDedupCount: "规范键去重",
    },
    matrix: {
      heading: "双轴非补偿前沿与 25 变异体自测矩阵",
      summary: "风格/语用与认识论核验是严格非补偿双轴。按任务切片定位故障阶段，验证实验 Manifest 不可比红栏锁定，并逐阶段审计 25 个同链注入变异体。",
      viewQuadrant: "风格 x 认识论四象限",
      viewMutants: "25 变异体阶段热力图",
      suiteFilter: "基准套件",
      suiteAll: "全部套件",
      stageFilter: "故障阶段",
      stageAll: "全部阶段",
      armSelector: "展示实验臂",
      armHealthy: "健康回放臂",
      armDefects: "缺陷对照臂",
      armCompare: "双臂并排对比",
      xAxisLabel: "风格与语用合规率 (%)",
      yAxisLabel: "认识论 Grounding 合规率 (%)",
      quadrantPass: "双轴通过 (PASS)",
      quadrantStyleOnly: "事实正确，风格崩坏",
      quadrantEpistemicOnly: "语气达标，事实违约",
      quadrantBothFail: "双轴失败 (FAIL)",
      nonCompensatoryNote: "双轴永不求平均。一条语气再贴合的回复，只要编造未知事实或混淆历史，依然锁死在右下失败象限。",
      manifestLockToggle: "模拟未声明的评分器或模型漂移",
      manifestLockTitle: "Manifest 可比性锁已触发（禁止自动对比）",
      manifestLockBody: "两臂之间存在未声明为干预的非干预字段变化（scorer_source_sha256 或 model 不一致），跨臂比较已 fail-closed 阻断。",
      manifestLockOk: "Manifest 指纹完全一致：suite_sha256、core_source_sha256、mock_clock 与能力版本均对齐。",
      selectedTaskHeading: "选中任务明细",
      promptLabel: "用户输入",
      healthyReply: "健康回放回复",
      defectReply: "缺陷回放回复",
      pragmaticsLabel: "结构语用命中",
      noneDetected: "无",
      runSelftestBtn: "执行同链变异自测",
      selftestRunning: "正在运行 25 变异体...",
      mutantsKilled: "变异体检出",
      equivalentChecked: "等价变异体",
      counterControlsFp: "反控制误报",
      injectionCol: "注入点",
      mutantCol: "变异体说明",
      outcomeCol: "结果",
      controlsHeading: "健康反控制集 (C01 至 C09)",
    },
    adjudicate: {
      heading: "双盲 A/B 与人工裁决工作台",
      summary: "在默认折叠 Oracle 防锚定偏见的界面中裁决 needs_review 样本，开展双盲 A/B 对比，并实时计算 Cohen's kappa、Fleiss' kappa、Krippendorff's alpha 与 EvalGen 对齐矩阵。",
      subQueue: "人工裁决队列",
      subBlindAb: "双盲 A/B 对比",
      subIrr: "IRR 与 EvalGen 对齐",
      queueProgress: "已裁决",
      oracleHiddenNote: "评测 Oracle 默认折叠以防止锚定偏见；若点击展开，系统会将该操作如实记入 labels/v1 审计溯源。",
      oracleRevealBtn: "展开评测参考 (Oracle)",
      oracleHideBtn: "折叠评测参考",
      oracleRevealedWarning: "当前条目已展开 Oracle（将在导出记录中标记 oracle_revealed: true）。",
      shortcutsHint: "快捷键：1 通过，2 不通过，3 暂缓，J/K 切换上下条",
      passBtn: "通过 (1)",
      failBtn: "不通过 (2)",
      deferBtn: "暂缓 (3)",
      notePlaceholder: "填写简短裁决理由（可选，写入审计链）...",
      saveLabelsBtn: "保存 labels/v1 到本地磁盘",
      exportLabelsBtn: "导出 labels/v1 JSON",
      savedLiveMsg: "已通过本地后端原子写入 labels/v1：",
      exportedStaticMsg: "已下载标准 labels/v1 JSON 文件。",
      autoVerdictLabel: "机械层初判",
      evidenceCardLabel: "该轮可见证据",
      replyLabel: "待裁决回复",
      blindIntro: "提交偏好前隐藏真实实验臂归属；界面同步标出字数差与结构反谄媚语用命中。",
      blindPickLeft: "偏好 Arm A",
      blindPickRight: "偏好 Arm B",
      blindTie: "无明显差异",
      blindRevealBtn: "揭晓真实实验臂",
      blindHideBtn: "恢复双盲遮罩",
      blindLengthDelta: "字数",
      blindPragmaticsHits: "语用命中",
      blindTrueHealthy: "健康回放臂",
      blindTrueDefect: "缺陷对照臂",
      irrHeading: "多标注者一致性统计（精确有理数实现）",
      cohenLabel: "Cohen's kappa（当前评审 vs 评审 B）",
      fleissLabel: "Fleiss' kappa（3 位完整评审）",
      krippendorffLabel: "Krippendorff's alpha（名义尺度，含缺测值）",
      evalgenHeading: "EvalGen 人工评审 vs 机械验证器对齐矩阵",
      evalgenDesc: "正类定义为 fail（检出缺陷）。机械层升级为 needs_review 或人工暂缓的样本计入跳过数，绝不稀释分母。",
      humanFail: "人工：Fail",
      humanPass: "人工：Pass",
      autoFail: "验证器：Fail",
      autoPass: "验证器：Pass",
      precisionLabel: "精确率 (Precision)",
      recallLabel: "召回率 (TPR)",
      tnrLabel: "特异度 (TNR)",
      f1Label: "F1 分数",
      comparedLabel: "纳入对比数",
      skippedLabel: "跳过 / 升级数",
    },
    pragmatics: {
      heading: "双语语用与出站边界实时检视器",
      summary: "输入任意中英文回复，实时检验结构级反谄媚/助手腔检测器与 response-boundary/v1 确定性出站清洗管线。",
      presetLabel: "预设样例",
      inputLabel: "待检回复原文",
      lexiconLabel: "领域具体词白名单（逗号分隔）",
      maxCharsLabel: "硬字符上限",
      hitsHeading: "结构语用规则命中",
      cleanHeading: "出站清洗后正文",
      segmentsHeading: "无损切分气泡",
      auditHashLabel: "脱敏审计哈希（不含原文）",
      strippedLabel: "已剥离边界伪影",
      noHits: "未检测到助手腔、空洞陪伴承诺或读心式语用模板。",
      noStripped: "未发现思考标签、水印字符或代码块包裹。",
    },
  },
};
