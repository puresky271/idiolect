# idiolect v0.2.0 端到端实证确认套件（Phase 0.5 冻结版）

本目录保存面向真实多模型端到端实证的**预注册确认测试集、对照领域包、实验臂编译器、外部公开基准适配器与 SHA-256 冻结协议**。仓库内置的 `idiolect/benchmarks/*` 与 `packs/mygo/.../mygo-voice-similarity.json` 保持不变，继续作为快速离线烟测与回归哨兵。

## 目录结构与配额一览

| 文件 | 规模与对称性 | 覆盖目的 |
|---|---|---|
| `packs/socratic_tutor_confirm/pack.json` | EN/ZH 2 角色 × 4 场景规则 | 带真实 `turn_logic` 的教学辅导确认包（杜绝空消融） |
| `packs/clinical_triage_confirm/pack.json` | EN/ZH 2 角色 × 4 场景规则 | 带真实 `turn_logic` 的临床预检确认包（杜绝空消融） |
| `packs/non_ip_personas/pack.json` | 5 原创无 IP 中文角色 × 6 场景 | 复用同构分布统计目标与零动漫词表，隔离模型预训练记忆先验 |
| `suites/socratic-tutor-confirm.v1.json` | **64 family**（32 EN + 32 ZH） | 8 学科子领域 × 8 认识论任务类，7 项机制全非零激活 |
| `suites/clinical-triage-confirm.v1.json` | **64 family**（32 EN + 32 ZH） | 8 门诊专科 × 8 认识论任务类，7 项机制全非零激活 |
| `suites/mygo-voice-confirm.v1.json` | **600 条**（120 共享话题 × 5 角色） | 6 通用场景 × 20 独立日常话题，120/120 经 5 角色场景分类对称验证 |
| `suites/non-ip-voice-confirm.v1.json` | **600 条**（同 120 话题 × 5 原创角色） | 与 `mygo-voice-confirm` 逐题 1:1 配对的去 IP 对照确认集 |
| `suites/long-context-confirm-en.plan.v1.json` | **12 EN family** × 2 长度 × 3 位置（72 臂） | 严格正交主对比（固定长度测 `middle vs head/tail`、固定位置测 `long vs short`） |
| `suites/long-context-confirm-zh.plan.v1.json` | **12 ZH family** × 2 长度 × 3 位置（72 臂） | 与 EN 计划合计 **24 family / 144 臂**，`confounded_joint_contrast = false` |
| `arms.py` | 6 双轴臂 + 5 语型臂 | 确定性编译 `E0V0/E1V0/E0V1/E1V1/E_nopins/E_zero` 与语型消融臂，发送前验 diff |
| `external/external_adapters.py` | 确定性分层抽样（`seed=20261210`） | 将外部公开拒答/虚假前提与反谄媚 JSONL 封装为 `benchmark-suite/v1` |
| `protocol.json` | 全部 10 份冻结产物双哈希锁 | 锁定 LF 归一化文件 SHA-256、规范化 JSON SHA-256、模型槽位与 Pilot 放行线 |

## 离线前置审计命令（零密钥、零写）

```bash
py -X utf8 -m idiolect --pack-dir experiments/e2e_v0_2/packs/socratic_tutor_confirm bench audit experiments/e2e_v0_2/suites/socratic-tutor-confirm.v1.json --json
py -X utf8 -m idiolect --pack-dir experiments/e2e_v0_2/packs/clinical_triage_confirm bench audit experiments/e2e_v0_2/suites/clinical-triage-confirm.v1.json --json
py -X utf8 -m idiolect --pack-dir experiments/e2e_v0_2/packs/non_ip_personas pack validate experiments/e2e_v0_2/packs/non_ip_personas
py -X utf8 -m pytest tests/test_e2e_v0_2_suites.py --basetemp=report/_pytest_e2e_p05 -q
```

## 冻结纪律

1. `protocol.json` 中的全部确认集与对照包一经冻结，**禁止在正式实验进行中原地修改**；任何修订必须递增版本号（`v1` → `v2`）并重新生成协议锁。
2. Phase 1 活体 Pilot 必须全部满足 4 条硬线（`usable >= 98%`、`empty <= 1%`、`finish_reason=length <= 2%`、基线不在 `>95%` 天花板或 `<5%` 地板）后，方可放量至 Phase 2 全量交错运行。
3. 严禁将离线合成回放结果或跨家族 LLM 裁判委员会结果表述为“人类真值”；待志愿者加入后可直接把冻结运行通过 `idiolect serve --results <results.json>` 挂载补全多人盲评表。
