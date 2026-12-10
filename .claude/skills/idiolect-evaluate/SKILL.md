---
name: idiolect-evaluate
description: "Run and interpret idiolect v0.2.1 evaluations: mutation selftest, dual-axis epistemic/style evaluation, voice-similarity N x N scoring, live probes, manifest comparability locks, and delayed-disclosure blind adjudication."
---

# idiolect-evaluate：执行评测并守住结论边界

权威参考：[`docs/evidence-grounding.md`](../../../docs/evidence-grounding.md)（双轴与自测）、[`docs/voice-evaluation.md`](../../../docs/voice-evaluation.md)（语型相似度与探针）与 [`docs/cli-reference.md`](../../../docs/cli-reference.md)。

## 1. 先验链路自身再评模型

```bash
py -X utf8 -m idiolect clock                  # 确认评测时钟已固定在默认白天
py -X utf8 -m idiolect selftest               # 28/28 缺陷变异体 + 1 等价 M19 + 0/12 反控制误报
py -X utf8 -m idiolect doctor --with-mygo
```

## 2. 双轴评测与可比性锁

```bash
# 离线验证内置套件
py -X utf8 -m idiolect eval --suite socratic-tutor --responses builtin:socratic-tutor.healthy --capabilities style,epistemic --html

# 真实模型调用：先 --dry-run 估算，再显式确认上限
py -X utf8 -m idiolect run --suite socratic-tutor --capabilities style,epistemic --dry-run
py -X utf8 -m idiolect run --suite socratic-tutor --capabilities style,epistemic --yes --max-calls 12

# 跨批次比较（自动校验 manifest 可比性锁与 family 配对统计）
py -X utf8 -m idiolect compare report/experiments/<exp_a> report/experiments/<exp_b>
```

## 3. 角色语型相似度与传统探针

```bash
# 统一 voice-similarity 引擎（合成回放或真实探针 JSONL）
py -X utf8 -m idiolect --pack-dir packs/mygo voice score --suite mygo-voice-similarity --responses builtin:mygo-voice-similarity.healthy
py -X utf8 -m idiolect --pack-dir packs/mygo voice score --probe-jsonl report/probe_run1.jsonl

# 探针 + 四件套报告 + 池化 / 功效 / 验收门禁
py -X utf8 -m idiolect --pack-dir packs/mygo probe fixtures
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label dry --dry-run --assemble --registry --runs 1
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label run1 --assemble --turn-logic --registry --cats 通用场景 --runs 3 --intervention prompt
py -X utf8 -m idiolect --pack-dir packs/mygo score report --label run1 --scenes crisis,comfort --cat 通用场景
py -X utf8 -m idiolect --pack-dir packs/mygo score pool off_arm on_arm1,on_arm2
py -X utf8 -m idiolect --pack-dir packs/mygo score power
py -X utf8 -m idiolect --pack-dir packs/mygo gate accept --before base_arm --after new_arm
```

## 4. 延迟披露人工盲审与 IRR

开放改写触发 `INCONCLUSIVE`（退出码 3）时，启动本地工作台进行盲审并计算精确有理数一致性：

```bash
py -X utf8 -m idiolect serve --port 8787 --results report/experiments/<exp_id>/results.json
py -X utf8 -m idiolect review irr rater1.json rater2.json
py -X utf8 -m idiolect review align consensus.json report/experiments/<exp_id>/results.json
```

## 5. 不得下结论的红线

- 单臂每格样本过小或 family 数低于预注册下限（`underpowered`）→ 只能作线索；
- `idiolect compare` 判 `blocked` / `incomparable` → 禁止池化或宣称提升；
- 仅看 `fidelity` 或忽略空回复/复读/越界 → 无效结论；
- 合成回放与干跑仅验证链路，不能表述为真实模型表现。

---

相关：[`docs/voice-evaluation.md`](../../../docs/voice-evaluation.md) ｜ [`docs/evidence-grounding.md`](../../../docs/evidence-grounding.md) ｜ [`docs/engineering-lessons.md`](../../../docs/engineering-lessons.md)
