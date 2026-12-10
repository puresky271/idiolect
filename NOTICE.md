# NOTICE

## 代码许可

本仓库的核心代码、前端工作台、JSON Schema、文档与测试（`idiolect/`、`packs/`、`web/`、`docs/`、`tests/`）以 **Apache-2.0 License** 发布，见 [`LICENSE`](LICENSE)。

## 可选领域包（`packs/mygo`）与第三方作品权利

`idiolect` 核心运行时是领域中立的上下文契约编译与对话评测基础设施，默认仅加载内置双语参考包（`socratic-tutor`、`clinical-triage`）。

仓库在可选领域包 [`packs/mygo/`](packs/mygo/README.zh-CN.md) 中保留了项目早期 v0.1 起源的五角色语型参考包与 RP 彩蛋。其中出现的角色名、角色设定与世界观属于原作品权利方：

- 《BanG Dream! It's MyGO!!!!!》及其角色（高松灯、千早爱音、要乐奈、長崎そよ、椎名立希等）
- 权利归属：**Bushiroad / Craft Egg 及原作相关权利方**

本项目与上述权利方没有任何关联，未获得授权、认可或背书。可选包内的角色档案（`packs/mygo/idiolect_pack_mygo/characters/*/canon.py`）由作者依据公开资料整理，仅用于技术研究与语型基准测试。

## 不分发原作文本

仓库及全部发行包**严禁包含任何原作文本**（游戏剧本、动画台词、歌词等）或音频素材。随 `packs/mygo/` 分发的仅有：

- 从外部本地语料统计得出的**聚合数值**（字数分布、句数、标点出现率、自称率、口癖频次等），位于 `packs/mygo/data/*.json`；
- 供使用者自行获取语料并重算的**脚本**（`packs/mygo/tools/corpus/` 与 `idiolect/distill/`）。

`packs/mygo/data/` 下的文件不包含任何原作原句。使用者自行获取外部语料时，须自行遵守来源站点条款与所在地区法律法规。

## 明确边界

本项目不做角色微调（fine-tuning），不训练也不分发任何基于原作品训练的模型权重；全部方法仅作用于无状态 prompt 装配、契约校验、行为评测与出站边界处理。
