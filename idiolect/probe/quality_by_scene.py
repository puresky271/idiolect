"""按场景统计**质量信号**（助手腔/越界/复读），而不是长度比值。

动机：长度偏差多是参照物错配（钩子类问题天然更长），
挑「该补哪个场景」要看**有没有真的出戏**。这里用确定性检测器：
  · idiolect.tone.detect —— 存在宣言 / 元叙述 / 心理归因 / 对仗 / 客服腔 / 视觉声称
  · 结构复读 —— 同一夹具 N 次生成里，起手词/句式高度重复（单轮检测器抓不到的病灶）
"""
from __future__ import annotations

import argparse
import collections
import json
import re

from idiolect.paths import REPORT
from idiolect.tone import detect

LABELS = ('rest_scenes', 'prod_scene', 'life_hooks', 'prod_playalong')

# 起手 2 字，用来量「同一夹具多次生成是否同质」
def head2(t: str) -> str:
    """去除句首标点后取前两个字符。"""
    t = re.sub(r"^[\s·…。，、！？~～—（(]+", "", str(t or ""))
    return t[:2]


def main(argv=None) -> int:
    """按场景汇总助手腔和句首复读。"""
    argparse.ArgumentParser(description=__doc__.splitlines()[0]).parse_args(argv)
    per_scene = collections.defaultdict(lambda: collections.Counter())
    for lab in LABELS:
        p = REPORT / f'probe_{lab}.jsonl'
        if not p.exists():
            continue
        rows = [json.loads(l) for l in p.read_text(encoding='utf-8').splitlines() if l.strip()]
        rows = [r for r in rows if r.get('reply') and not r.get('error')]
        for r in rows:
            scene = r.get('scene') or '(全局)'
            key = (r['char'], scene)
            hits = detect(r['reply'], r['char'])
            per_scene[key]['n'] += 1
            if hits:
                per_scene[key]['tone'] += 1
                for k in hits:
                    per_scene[key][k] += 1

    print('=== 助手腔命中率（按 角色×场景，仅列有命中的）===')
    rowsout = []
    for (char, scene), c in per_scene.items():
        if c['tone']:
            rowsout.append((c['tone'] / c['n'], char, scene, c['tone'], c['n'], dict(c)))
    for rate, char, scene, hit, n, c in sorted(rowsout, reverse=True):
        kinds = {k: v for k, v in c.items() if k not in ('n', 'tone')}
        print(f'  {char:4} {scene:14} {hit:3}/{n:3} = {rate:5.1%}   {kinds}')

    print()
    print('=== 结构复读：同一夹具 N 次生成里最常见起手占比 ===')
    rep = []
    for lab in LABELS:
        p = REPORT / f'probe_{lab}.jsonl'
        if not p.exists():
            continue
        by = collections.defaultdict(list)
        for l in p.read_text(encoding='utf-8').splitlines():
            if not l.strip():
                continue
            r = json.loads(l)
            if r.get('reply') and not r.get('error'):
                by[(r['char'], r['scenario'], r.get('scene') or '(全局)')].append(r['reply'])
        for (char, scen, scene), reps in by.items():
            if len(reps) < 6:
                continue
            c = collections.Counter(head2(t) for t in reps)
            top, cnt = c.most_common(1)[0]
            rep.append((cnt / len(reps), char, scen, scene, top, cnt, len(reps)))
    for rate, char, scen, scene, top, cnt, n in sorted(rep, reverse=True)[:12]:
        print(f'  {rate:5.1%}  {char:4} {scen:24} 起手「{top}」×{cnt}/{n}  scene={scene}')
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
