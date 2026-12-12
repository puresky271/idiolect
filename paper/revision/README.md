# idiolect 论文修订候选稿

原题和五项贡献保留。旧稿仍在 [paper/main.pdf](../main.pdf)，[修订稿 PDF](main.pdf) 与 [LaTeX 源码](main.tex) 在本目录。图 2、3 复用原稿中的界面示意和双轴对照。图 1、4–7 按原图构图重绘，附录图 8 给出新增的预算、语型重加权与跨角色对照。所示研究对应留存实验，界面示意不能用来推断志愿者体验了全部工作台功能。

## 从聚合数据重绘

在仓库根目录运行。绘图使用 Matplotlib，排版需要 pdfLaTeX、BibTeX 及稿件所列 TeX 宏包。工具本身不增加第三方运行时依赖。

```powershell
py -X utf8 paper/revision/plot_results.py
py -X utf8 -m paper.revision.build
```

第二条会将本目录与上一级 figures 中实际引用的图汇入临时排版目录，运行 BibTeX 和三遍 pdfLaTeX。生成的独立归档只包含 main.tex、main.bbl 和八张图，再从归档内容重新编译并检查缺失引用、溢出版心和空输出。成功后更新本目录 PDF，归档在 `report/b-revision/idiolect-csHC-revision.tar.gz`。

## 数据口径

- [aggregates.json](aggregates.json) 保留统计量、分组计数、角色矩阵和来源指纹。双语模板敏感性分析把同领域同序号的两种语言视作一组。人评只含分组计数和匿名汇总。
- [voice_intervals.json](voice_intervals.json) 是 64 组语型点估计与 95% 区间。每组以话题为抽样单位，跨角色同步重抽 10,000 次，种子为 20261210。各臂重建画像后计算绝对保真度。图 5 的 Δ 表示点估计之差。
- 早期实验的重复记录按文件顺序选择最后一条可用生成、最后一条各裁判位记录。历史裁判缺少对应答复哈希，不能声称已精确还原原始配对。编译压力测试单独检查了重复判断是否改变结果。表 6 来源为留存的分流汇总，以原始计数重新计算显示百分比。
- [flat_followup.json](flat_followup.json) 是 12 月 12 日新增的 144 个扁平固定臂实测结果，样本来自 24 道题和 6 个模型标签。117 项风格与语义均通过。旧版 8 道无上限题共 48 格的消息可以复用，未并入新批次。表 10 仅比较相同的 24 道题，表 11 列出新批次各模型的计数。详见[预算对照与实验运行器](../../experiments/e2e_v0_2/budget-audit.md)。
- 主检验要求裁判直接返回 JSON。若把单个 Markdown 代码块包裹的原始首票也纳入，按是否需仲裁重新计算，联合通过为 119–120 项。新出现的一处分歧没有第三票，区间两端分别按未通过和通过计。未用这一事后口径替换主结果。
- 模型看到的辅助历史摘要与裁判获得的正式记录集合有差别。多块干扰中，有 42/48 格向模型传入了裁判参考中没有的旧摘要。词面检查使用预先列出的目标表达，统一宽窄字符、空白、大小写和伏特单位，数字前后不得紧接其他数字。出现目标表达无法证明语义正确。批次时间、裁判输入及抽样设置也会影响比较。

公开题目可直接复核编译和分配，无需密钥。

```powershell
py -X utf8 -m experiments.e2e_v0_2.budget_audit --write
py -X utf8 -m experiments.e2e_v0_2.flat_followup
```

## 在持有本地实验归档时复算

原始模型记录、外部题目和个人票据未附带。下列命令仅供持有原数据的作者使用，语型区间重建需要 NumPy。输出放在 report，避免覆盖随稿快照。

```powershell
py -X utf8 -m experiments.e2e_v0_2.revision_analysis --archive report
py -X utf8 -m paper.revision.voice_intervals --archive report
py -X utf8 -m experiments.e2e_v0_2.flat_report --run report/b-budget/flat-v1
Get-FileHash report/b-revision/analysis/aggregates.json,paper/revision/aggregates.json
Get-FileHash report/b-revision/voice/voice_intervals.json,paper/revision/voice_intervals.json
Get-FileHash report/b-budget/verified-summary.json,paper/revision/flat_followup.json
```

绘图检查参考 [Scientific Agent Skills](https://arxiv.org/abs/2609.00065) 的科学可视化流程，工具使用见论文附录。
