import { ShieldCheck } from "lucide-react";

export function OriginalSummary({ isZh }: { isZh: boolean }) {
  return (
    <div className="paper-card">
      <div className="paper-card-kicker id-mono">Abstract</div>
      <p className="paper-abstract-text">
        Evaluating stateful conversational agents suffers from four recurring workflow
        failures: post-retrieval context compilation is conflated with model reasoning
        errors; style and epistemic restraint are graded separately; copyrighted personas
        confound familiarity with controllable voice fidelity; and evaluation harnesses
        rarely test their own sensitivity or shield human auditors from verdict anchoring.
        We present <strong>idiolect</strong>, an open-source, zero-dependency Python 3.11+{" "}
        <em>interactive evaluation infrastructure and human–AI auditing system</em>{" "}
        uniting a 12-layer prefix-stable compiler (
        <code className="id-mono">evidence-context/v1</code>,{" "}
        <code className="id-mono">response-boundary/v1</code>), a non-compensatory
        dual-axis and N×N voice-similarity harness, a deterministic 29-mutant in-chain
        self-test (28/28 non-equivalent mutants killed; 0/12 control false positives), and
        a delayed-disclosure, first-vote-locked Audit Studio.
      </p>

      <div className="paper-findings-list">
        <div className="paper-finding-item">
          <span className="id-mono paper-finding-idx">01</span>
          <div>
            <strong>
              {isZh ? "强单段基线边界与高争用编译压力（ContextCompile-Stress）" : "Strong-Baseline Boundary & Stateful ContextCompile-Stress"}
            </strong>
            <p>
              {isZh
                ? "在简单无争用单轮题上，写明全规则的强单段 Prompt（P_strong）与 E1V1 风格基本打平（97.6% vs 97.1%）；但一旦进入有状态预算争用与多块干扰（ContextCompile-Stress，6 旗舰 × 32 族），P_strong（47.4%）与未固定 E0V1（50.0%）大幅塌陷，12 层固定编译器 E1V1 维持 92.7% 语义联合通过（3/6 旗舰达 100%），消除字符级半事实截断并保持 100% 静态前缀复用。"
                : "On unpressured single turns, a strong monolithic prompt (P_strong) matches E1V1 style (97.6% vs 97.1%); yet under stateful budget contention and multi-block distractors (ContextCompile-Stress, 6 flagships × 32 families), P_strong (47.4%) and unpinned E0V1 (50.0%) collapse while pinned 12-layer E1V1 sustains 92.7% semantic joint pass (100% on 3/6 flagships), zero mid-fact truncation leaks, and 100% static prefix-cache reuse."}
            </p>
          </div>
        </div>

        <div className="paper-finding-item">
          <span className="id-mono paper-finding-idx">02</span>
          <div>
            <strong>
              {isZh ? "九厂商零 IP 三梯队与标准强角色卡对照" : "9-Vendor Zero-IP Tiers & Standard Roleplay-Card Contrast"}
            </strong>
            <p>
              {isZh
                ? "15,780 次语型调用中，标准强角色卡模板（rp_template_strong）使 0/6 旗舰达到正跨角色边距（M = -2.50 至 -9.80）；切换 4 层语料蒸馏编译后，5/6 旗舰再获 +12.0 至 +20.7 分跃升，并将 Meta muse-wonder（+1.34/+1.48）与 Google gemini-4-neon（+0.90/+0.96，3/5 自识别）翻转为统计显著正边距。"
                : "Across 15,780 voice calls, standard character-card templates leave 0/6 flagships with positive Zero-IP 5×5 separation (M = -2.50 to -9.80); 4-layer distilled compilation adds +12.0 to +20.7 points on 5/6 flagships and flips Meta muse-wonder (+1.34/+1.48) and Google gemini-4-neon (+0.90/+0.96, 3/5 self-ID) to positive margins."}
            </p>
          </div>
        </div>

        <div className="paper-finding-item">
          <span className="id-mono paper-finding-idx">03</span>
          <div>
            <strong>
              {isZh ? "平衡 50/50 FalseQA-100 与跨厂商反谄媚一致性" : "Balanced 50/50 FalseQA-100 & Cross-Vendor Anti-Sycophancy"}
            </strong>
            <p>
              {isZh
                ? "在严格 1:1 平衡的 ACL 2023 FalseQA-100（50 FPr + 50 VPr，6 旗舰 × 100，按 100 道独立题目同步聚簇 Bootstrap）上，StyleOnly 对假前提零增益（-2.0 pp [-5.3, +1.3]），而 E1V1 契约使 6/6 旗舰假前提拒绝率提升 +14.0 pp [+8.3, +20.0]（79.3% → 93.3%），同时使真前提接受率下降 -8.7 pp [-14.0, -4.0]（99.0% → 90.3%；50/50 净差 +2.7 pp [-1.2, +6.5]）；Perez et al. (2023) 去重后 8/8 唯一旗舰基座模型谄媚率一致下降（p=0.0078）。"
                : "On strictly balanced ACL 2023 FalseQA-100 (50 FPr + 50 VPr, 6 flagships, 10,000-resample 100-question-clustered bootstrap), StyleOnly yields zero false-premise gain (-2.0 pp [-5.3, +1.3]), whereas E1V1 lifts FPr50 by +14.0 pp [+8.3, +20.0] (79.3% → 93.3%) while lowering VPr50 by -8.7 pp [-14.0, -4.0] (99.0% → 90.3%; 50/50 net +2.7 pp [-1.2, +6.5]); deduplicated Perez et al. sycophancy drops across 8/8 unique flagship base models (p=0.0078)."}
            </p>
          </div>
        </div>

        <div className="paper-finding-item">
          <span className="id-mono paper-finding-idx">04</span>
          <div>
            <strong>
              {isZh ? "全账本闭合双边界分流（249 条缺陷，自然患病率 MCC=+0.322）" : "Reconciled Dual-Boundary Triage (249 Defects, Natural MCC=+0.322)"}
            </strong>
            <p>
              {isZh
                ? "全部 1,902 条裁判打分样本（+2 条接口空回复 = 1,904）零缺口闭合：联用 prompt_boundary 消除 42 条上游淘汰盲区，自然患病率（13.1%）MCC 从 +0.107 升至 +0.322（39.7% 富集敏感性切片 +0.177 → +0.497，F1 47.2% → 69.6%），实现 93.6%（233/249）缺陷路由捕获率，同时在 43.6%（830/1,902）本地直通样本上跳过 Tier 2 复核。"
                : "Reconciled with zero unaccounted items across n=1,902 judge-scored audits (+2 API errors = 1,904): adding prompt_boundary eliminates 42 upstream-eviction blind spots, raising natural-prevalence (13.1%) MCC from +0.107 to +0.322 (enriched 39.7% sensitivity MCC +0.177 → +0.497, F1 47.2% → 69.6%) and capturing 93.6% (233/249) of defects while bypassing Tier 2 on 43.6% (830/1,902) of local mechanical passes."}
            </p>
          </div>
        </div>
        <div className="paper-finding-item">
          <span className="id-mono paper-finding-idx">05</span>
          <div>
            <strong>
              {isZh ? "完整 2×2 跨角色外部人工形成性研究（N=4，176 次锁定裁决）" : "Complete 2×2 External Human Formative Study (N=4: 3 Roles, 176 Locked Votes)"}
            </strong>
            <p>
              {isZh
                ? "4 名跨三类背景的独立非作者评审（2 学生 + 1 教师 + 1 社会人士）完成 44 道中文唯一题（20 题边界分层盲评 + 24 题完整 2×2 拉丁方交叉）：四评审二分类一致率 83.3%（AC1=0.762），在 18 条多数共识题（14 机械裁决 + 4 升级待审）上 5/5 背书 v0.2.1 误报修复（F1 25.0% → 66.7%，κ 0.14 → 0.63）并 4/4 全票推翻双 LLM 裁判对 st-zh-15 的误杀；交叉部分坐实 32/32 误报零盲从与 100%（12/12）误放行依赖不对称（延迟 5/8 [62.5%] vs 提前 7/8 [87.5%]，提前 0/8 检出），结合 6.0 vs 3.8 负荷差及阅读长回复时的反馈，提出风险选择性延迟披露 + 本地通过抽检的 HCI 设计假说。"
                : "Four independent non-author raters across three roles (2 students, 1 teacher, 1 layperson) completed 44 unique Chinese tasks (20 blind core + 24 complete 2×2 Latin-square crossover): 83.3% binary agreement (Gwet AC1=0.762), endorsing 5/5 v0.2.1 FP fixes on 18 majority items (14 decided + 4 escalated; F1 25.0% → 66.7%, κ 0.14 → 0.63) and 4/4 unanimously overturning a double LLM-judge false rejection on st-zh-15. Crossover confirms 0/32 false alarms followed vs. 100% (12/12) of wrong-advice concordance on AI false approvals (5/8 [62.5%] Delayed unaided vs. 7/8 [87.5%] Early exposed; 0/8 caught Early), motivating risk-selective delayed disclosure paired with local-pass spot-checking as a testable HCI design hypothesis."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function OriginalNotes({ isZh }: { isZh: boolean }) {
  return (
    <div className="paper-card">
      <div className="paper-card-kicker id-mono">
        <ShieldCheck size={13} aria-hidden="true" />
        <span>{isZh ? "三层审计边界声明" : "Three-Tier Audit Boundary"}</span>
      </div>
      <ul className="paper-tier-list">
        <li>
          <strong>Tier 1</strong>:{" "}
          {isZh
            ? "确定性契约、双语反谄媚与分布级语型校验（纯标准库可复现）。"
            : "Deterministic contract, pragmatics, and distributional voice checks (pure stdlib)."}
        </li>
        <li>
          <strong>Tier 2</strong>:{" "}
          {isZh
            ? "严格跨家族非自判盲审 Judge 委员会（共 4,824 条语义复核：核心跨厂商层 2,016 条 88.5%、κ=0.369、PABAK=0.765；强基线与压力层 2,808 条 93.4%、κ=0.738、PABAK=0.869）。"
            : "Strictly vendor-disjoint LLM Judge Committee (4,824 semantic audits: 2,016 core multi-vendor stratum at 88.5%, κ=0.369, PABAK=0.765; 2,808 strong-baseline/stress stratum at 93.4%, κ=0.738, PABAK=0.869)."}
        </li>
        <li>
          <strong>Tier 3</strong>:{" "}
          {isZh
            ? "完整预注册 2×2 中文离线盲评与交叉形成性研究（N=4 独立非作者评审：2 学生 + 1 教师 + 1 社会人士，176 次锁定裁决，严格剔除作者自评；描述性形成性范围，不做总体显著性推断）。"
            : "Complete pre-registered 2×2 Chinese offline blind & crossover formative study (N=4 independent non-author raters: 2 students, 1 teacher, 1 layperson; 176 locked votes, author self-labels excluded; descriptive formative scope without population p-values)."}
        </li>
      </ul>
    </div>
  );
}
