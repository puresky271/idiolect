const findings = [
  {
    en: ["Delivery under a hard limit", "On the same 24 tasks across six model labels, structured prompts passed 139/144 under a soft target and 62/144 when 78 requests were blocked. Compact notes passed 117/144 in a later batch."],
    zh: ["硬上限下的交付", "在 24 项任务和六个模型标签上，结构化提示按软目标通过 139/144 项，拦截 78 个超限请求后通过 62/144 项。后续批次的紧凑笔记通过 117/144 项。"],
  },
  {
    en: ["Different successes behind equal totals", "The strong single-block prompt and full system each passed 217/240 Hard-40 tests. They shared 202 successes, with another 15 unique to each arm."],
    zh: ["相同总数背后的差异", "在 Hard-40 上，强单块提示与完整系统均通过 217/240 项。两者共同通过 202 项，另各有 15 项仅一方通过。"],
  },
  {
    en: ["Character voice", "Four-layer prompts matched target distributions more closely than role cards on five of six models. Removing length and sentence features narrowed those gains."],
    zh: ["角色语型", "在六个模型中的五个上，四层提示的语型分布比角色卡更接近目标画像。去掉长度和句子特征后，优势缩小。"],
  },
  {
    en: ["Review coverage", "The local screen referred 233 of 249 judge-labeled defects. Of the 830 items that passed locally, 16 carried a defect label."],
    zh: ["复核覆盖", "本地筛查将裁判标出的 249 项缺陷中的 233 项转交复核。本地通过的 830 项中，16 项带有缺陷标签。"],
  },
  {
    en: ["Advice timing", "Four volunteers each reviewed 44 replies. On four disputed approvals, first-vote approval rates differed by disclosure timing, with opposite directions across the two blocks."],
    zh: ["建议披露时机", "四名志愿者各自复核了 44 条回复。在四项有争议的通过建议中，两种披露条件下的首票通过率之差在两个区组中方向相反。"],
  },
];

export function RevisionSummary({ isZh }: { isZh: boolean }) {
  return (
    <div className="paper-card">
      <div className="paper-card-kicker id-mono">{isZh ? "修订稿概要" : "Revision overview"}</div>
      <p className="paper-abstract-text">
        {isZh
          ? "模型因缺少记录而合理地选择不作答时，组装提示词的系统仍可能未能交付证据。idiolect 追踪模型实际收到的记录、回复所满足的要求，以及评审者首次判断时可见的建议。修订稿重新分析了 26,132 个历史生成任务，并加入硬上限下的 144 条新回复。"
          : "A model can appropriately abstain after losing a record during prompt assembly. idiolect traces what reached the model, which requirements the reply met and what advice a reviewer saw when voting. This edition reanalyzes 26,132 archived generation allocations and adds 144 replies under a hard input limit."}
      </p>
      <div className="paper-findings-list">
        {findings.map((finding, i) => {
          const [title, text] = isZh ? finding.zh : finding.en;
          return (
            <div className="paper-finding-item" key={finding.en[0]}>
              <span className="id-mono paper-finding-idx">{String(i + 1).padStart(2, "0")}</span>
              <div><strong>{title}</strong><p>{text}</p></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RevisionNotes({ isZh }: { isZh: boolean }) {
  return (
    <div className="paper-card">
      <div className="paper-card-kicker id-mono">{isZh ? "版本说明" : "About this edition"}</div>
      <ul className="paper-tier-list">
        <li>{isZh ? "表 10–11 分开列出历史回放与新批次。新批次的运行时间和裁判协议有所不同。" : "Tables 10–11 separate historical replay from the new batch, which used a different collection period and judge protocol."}</li>
        <li>{isZh ? "图 8 展示预算和语型的敏感性分析。第 6 节集中说明证据范围与局限。" : "Figure 8 adds budget and voice sensitivity checks. Section 6 discusses the limits of the evidence."}</li>
      </ul>
    </div>
  );
}
