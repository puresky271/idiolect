# `fixtures/` —— 探针夹具

夹具是「角色收到的最后一份上下文」：一个 messages 数组，探针把最后一条 user 换成本轮要测的问题，system 段与历史保持不动。这样改动前后两臂的差异只可能来自被改的那一层。

## 占位夹具

仓库自带五份占位夹具（对应可选包 `packs/mygo` 的五名角色），system 为空、只有一条说明性 user。配合 `--assemble` 与 `--pack-dir packs/mygo` 可开箱运行探针：

```bash
py -X utf8 -m idiolect --pack-dir packs/mygo probe run --label run1 \
    --assemble --turn-logic --registry --cats 通用场景 --runs 3
```

`--assemble` 会通过 `idiolect.assemble` 按本轮 user 现场装配四层 system。**不加这个参数**，模型收到的是空 system，测到的是没有角色 prompt 的裸模型——因此探针在 system 段短于 1000 字符时会直接报错退出。

## 替换为真实运行时 dump

将真实运行时导出的 messages 数组（含当天记忆、日程、世界状态）放入本目录，命名 `messages_<角色>_<时间戳>.json` 即可，探针优先取最新一份，占位夹具自动让位。

## 夹具可测性的两个条件

1. **有可指代的上文**：依赖上文的场景（如「你刚才那句什么意思」）需要真实历史上下文，空历史夹具测出的分数不可作为证据。
2. **system 段完整**：要么夹具自带真实 prompt，要么传 `--assemble`。

夹具与评测口径详见 [`docs/voice-evaluation.md`](../docs/voice-evaluation.md)。
