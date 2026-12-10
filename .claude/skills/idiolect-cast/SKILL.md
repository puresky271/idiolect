---
name: idiolect-cast
description: "Author and wire a DomainPack or character package in idiolect v0.2.1: declarative pack.json/pack.toml or code-backed DomainPack with four-layer prompts, turn_logic, post-processing boundaries, and mandatory gates."
---

# idiolect-cast：构建与挂载领域包（`DomainPack`）

v0.2.1 将所有领域角色与规则封装在独立的 `DomainPack` 中，核心运行时保持领域中立。插件规范见 [`docs/plugins-and-versioning.md`](../../../docs/plugins-and-versioning.md)，多角色动态场景与后处理细节见 [`packs/mygo/docs/turn-logic-and-voice-check.md`](../../../packs/mygo/docs/turn-logic-and-voice-check.md)。

## 1. 两种构建形态

- **声明式领域包（推荐起步）**：提供符合 `idiolect/schemas/pack.v1.schema.json` 的 `pack.json` 或 `pack.toml`（声明 `canon`、`voice`、`style_target`、`concrete_lexicon`、可选场景与 `voice_baseline`），通过 `--pack-dir <dir>` 即可挂载。
- **代码型领域包（多角色复杂逻辑）**：参考 [`packs/mygo/`](../../../packs/mygo/README.zh-CN.md) 实现 `idiolect.packs.DomainPack` 并在独立 `pyproject.toml` 注册 `[project.entry-points."idiolect.packs"]`。

核心原则：

- 外部代码只经 `idiolect/packs.py` 与 `idiolect/registry.py` 访问角色，禁止按角色名硬编码 `if/elif`。
- 未加载目标领域包时请求对应角色，必须抛出 `PackNotLoadedError`。
- 诊断函数（如 `layer_sizes`）统一在 `idiolect/scene_engine.py::isolated_session_state()` 中运行，不得推进真实会话状态。

## 2. 两条文字红线

1. **禁止可整句照抄的例句**：示例行碎片不超过口癖长度（≤4 字），档案引用改写为「从档案中取」。
2. **角色可见文本禁止元叙述**：「语料」「实测」「中位」「p90」「基线」「lift」「频次」「统计」等不得出现在 `canon` / `voice` / `style_target` / `turn_logic` 四个面。

## 3. 验收与 prompt 变更证据

```powershell
# 改动前留基线（代码对比一律用 --phase current，不用开关消融的 before/after）
$env:IDIOLECT_REPORT_DIR = "report/cast_change/before"
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
# 修改后
$env:IDIOLECT_REPORT_DIR = "report/cast_change/after"
py -X utf8 -m idiolect --pack-dir packs/mygo dump prompt --all --matrix --phase current
Remove-Item Env:\IDIOLECT_REPORT_DIR

# 门禁与触发词核验
py -X utf8 -m idiolect gate meta
py -X utf8 -m idiolect --pack-dir packs/mygo distill verify-triggers
py -X utf8 -m idiolect doctor --with-mygo
py -X utf8 -m ruff check .
py -X utf8 -m idiolect gate style
```

---

相关：[`docs/plugins-and-versioning.md`](../../../docs/plugins-and-versioning.md) ｜ [`packs/mygo/docs/turn-logic-and-voice-check.md`](../../../packs/mygo/docs/turn-logic-and-voice-check.md) ｜ [`packs/mygo/docs/features-and-scenes.md`](../../../packs/mygo/docs/features-and-scenes.md)
