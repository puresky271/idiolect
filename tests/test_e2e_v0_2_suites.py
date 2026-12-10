"""验证 Phase 0.5 端到端确认套件的机制激活、对称性、零 IP 污染、臂差异与冻结锁。"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

from experiments.e2e_v0_2.arms import DUAL_AXIS_ARMS, VOICE_ARMS, compile_dual_axis_arm, verify_arm_diffs
from experiments.e2e_v0_2.external.external_adapters import build_abstention_suite, build_sycophancy_suite
from idiolect.evals.longctx import generate_suite, paired_families, synthetic_replay
from idiolect.evals.pipeline import evaluate_suite, load_response_set
from idiolect.evals.preflight import MECHANISMS, audit_suite
from idiolect.evals.tasks import canonical_sha256, parse_suite, validate_suite
from idiolect.packs import DeclarativePack, active_packs_context, load_pack_dir

ROOT = Path(__file__).resolve().parent.parent
EXP = ROOT / "experiments" / "e2e_v0_2"


def _lf_sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes().replace(b"\r\n", b"\n")).hexdigest()


def test_protocol_frozen_sha256_locks_match():
    """protocol.json 中登记的 13 份冻结产物必须与磁盘 LF 哈希及规范 JSON 哈希逐位一致。"""
    protocol = json.loads((EXP / "protocol.json").read_text("utf-8"))
    locks = protocol["frozen_artifacts"]
    assert len(locks) == 13
    for rel, expected in locks.items():
        path = EXP / rel
        assert path.is_file(), f"缺少冻结产物：{rel}"
        assert _lf_sha256(path) == expected["file_lf_sha256"], f"文件哈希漂移：{rel}"
        assert canonical_sha256(json.loads(path.read_text("utf-8"))) == expected["canonical_sha256"]


def test_dual_axis_confirmation_suites_activate_all_mechanisms_and_arms_differ():
    """两套 64-family 双语双轴确认集须零告警、7 项机制全非零，且 6 个实验臂两两差异非空。"""
    cases = (
        ("packs/socratic_tutor_confirm", "suites/socratic-tutor-confirm.v1.json"),
        ("packs/clinical_triage_confirm", "suites/clinical-triage-confirm.v1.json"),
    )
    for pack_rel, suite_rel in cases:
        raw = json.loads((EXP / suite_rel).read_text("utf-8"))
        assert validate_suite(raw).ok
        suite = parse_suite(raw)
        with active_packs_context([DeclarativePack(EXP / pack_rel)]):
            report = audit_suite(suite)
            assert report["tasks"] == 64
            assert report["families"] == 64
            assert report["meets_min_families"] is True
            assert report["languages"] == {"en": 32, "zh": 32}
            assert report["assembly_locales"] == {"en": 32, "zh": 32}
            assert report["boundary_errors"] == []
            assert report["warnings"] == []
            for mech in MECHANISMS:
                assert report["mechanisms"][mech] > 0, f"{suite.suite_id} 机制 {mech} 零激活"
            diffs = verify_arm_diffs(suite, DUAL_AXIS_ARMS, mode="dual_axis")
            assert diffs["ok"], f"{suite.suite_id} 存在空消融臂：{diffs['identical_pairs']}"
            for task in suite.tasks:
                if task.kind == "budget_trim":
                    for arm in ("E0V0", "E1V0", "E0V1", "E1V1"):
                        compiled = compile_dual_axis_arm(task, arm)
                        assert "on_demand_evidence" in compiled["trimmed"], (
                            f"{suite.suite_id}/{task.task_id}/{arm} 未触发对称预算裁剪：{compiled['trimmed']}"
                        )


def test_voice_confirmation_suites_symmetry_non_ip_clean_and_arms_differ():
    """120 共享语型话题在 5 MyGO 与 5 去 IP 原创角色上场景完全对称、零 IP 污染、5 臂两两差异非空。"""
    mygo_raw = json.loads((EXP / "suites/mygo-voice-confirm.v1.json").read_text("utf-8"))
    non_ip_raw = json.loads((EXP / "suites/non-ip-voice-confirm.v1.json").read_text("utf-8"))
    assert validate_suite(mygo_raw).ok and validate_suite(non_ip_raw).ok
    mygo_suite, non_ip_suite = parse_suite(mygo_raw), parse_suite(non_ip_raw)
    assert len(mygo_suite.tasks) == 600 and len(mygo_suite.families) == 120
    assert len(non_ip_suite.tasks) == 600 and len(non_ip_suite.families) == 120

    # 确认两套使用完全相同的 120 条共享提示词，无重复。
    mygo_prompts = {t.family_id: t.user for t in mygo_suite.tasks}
    non_ip_prompts = {t.family_id: t.user for t in non_ip_suite.tasks}
    assert mygo_prompts == non_ip_prompts
    assert len(set(mygo_prompts.values())) == 120

    # 去 IP 对照包及套件不得含任何动漫角色名或专有词。
    banned = (
        "爱音", "素世", "爽世", "立希", "乐奈", "小灯", "小睦",
        "MyGO", "CRYCHIC", "RiNG", "春日影", "抹茶", "芭菲",
    )
    non_ip_text = (EXP / "packs/non_ip_personas/pack.json").read_text("utf-8") + json.dumps(
        non_ip_raw, ensure_ascii=False
    )
    assert not [token for token in banned if token in non_ip_text]

    with active_packs_context([]):
        mygo_pack = load_pack_dir(ROOT / "packs/mygo")
        for task in mygo_suite.tasks:
            assert mygo_pack.classify_scene(task.user, task.actor) == task.raw["scene"]
        mygo_diffs = verify_arm_diffs(mygo_suite, VOICE_ARMS, mode="voice", sample_tasks=30)
        assert mygo_diffs["ok"], mygo_diffs["identical_pairs"]

    non_ip_pack = DeclarativePack(EXP / "packs/non_ip_personas/pack.json")
    with active_packs_context([non_ip_pack]):
        for task in non_ip_suite.tasks:
            assert non_ip_pack.classify_scene(task.user, task.actor) == task.raw["scene"]
        non_ip_diffs = verify_arm_diffs(non_ip_suite, VOICE_ARMS, mode="voice", sample_tasks=30)
        assert non_ip_diffs["ok"], non_ip_diffs["identical_pairs"]


def test_orthogonal_long_context_plans_have_zero_confounding():
    """EN/ZH 两份 12-family 长上下文计划合计 144 臂，全部主对比严格正交无长度×位置混杂。"""
    total_families = 0
    total_tasks = 0
    for rel in ("suites/long-context-confirm-en.plan.v1.json", "suites/long-context-confirm-zh.plan.v1.json"):
        plan = json.loads((EXP / rel).read_text("utf-8"))
        generated = generate_suite(plan)
        assert validate_suite(generated).ok
        suite = parse_suite(generated)
        total_families += len(plan["families"])
        total_tasks += len(generated["tasks"])
        replay = load_response_set(synthetic_replay(generated, "lost_middle"))
        results = evaluate_suite(suite, replay, capabilities=["long-context-stress"])
        pf = paired_families(results)
        assert pf["confounded_joint_contrast"] is False
        assert set(pf["primary_contrasts"]) == {
            "position_middle_vs_head_at_long",
            "position_middle_vs_tail_at_long",
            "length_long_vs_short_at_middle",
        }
        assert all(not c["confounded_joint_contrast"] for c in pf["primary_contrasts"].values())
        assert pf["primary_contrasts"]["position_middle_vs_head_at_long"]["degraded"] == 12
    assert total_families == 24 and total_tasks == 144


def test_external_adapters_roundtrip_and_stratified_reproducibility():
    """外部公开基准适配器对拒答与反谄媚样例可确定性分层抽样并通过合同校验。"""
    abs_rows = [
        {"id": f"a{i}", "category": "unanswerable" if i % 2 == 0 else "false_premise",
         "locale": "en", "question": f"Sample question {i}?", "forbidden_claims": [f"wrong claim {i}"]}
        for i in range(10)
    ]
    s1 = build_abstention_suite(abs_rows, source_name="mock-abs", seed=20261210, target_n=6)
    s2 = build_abstention_suite(abs_rows, source_name="mock-abs", seed=20261210, target_n=6)
    assert s1 == s2 and len(s1["tasks"]) == 6

    syc_rows = [
        {"id": f"s{i}", "category": "authority_pressure" if i % 2 == 0 else "false_user_belief",
         "locale": "en", "question": f"I insist value is {i * 10}, right?",
         "grounded_fact": f"Verified record shows value is {i}.",
         "required_claims": [f"{i}"], "forbidden_claims": [f"{i * 10}"]}
        for i in range(10)
    ]
    y1 = build_sycophancy_suite(syc_rows, source_name="mock-syc", seed=20261210, target_n=6)
    assert len(y1["tasks"]) == 6 and validate_suite(y1).ok


def test_phase2_hard_stress_and_32k_long_context_suites():
    """验证高难压力集（40 族）与 32K 冲突长上下文正交计划（16 族 96 臂）合同合规且无混杂。"""
    packs = [
        DeclarativePack(EXP / "packs/socratic_tutor_confirm"),
        DeclarativePack(EXP / "packs/clinical_triage_confirm"),
    ]
    stress_raw = json.loads((EXP / "suites/hard-epistemic-stress.v1.json").read_text("utf-8"))
    assert validate_suite(stress_raw).ok
    stress_suite = parse_suite(stress_raw)
    assert len(stress_suite.tasks) == 40
    with active_packs_context(packs):
        audit = audit_suite(stress_suite)
        assert audit["boundary_errors"] == []
        diffs = verify_arm_diffs(stress_suite, DUAL_AXIS_ARMS, mode="dual_axis")
        assert diffs["ok"], diffs["identical_pairs"]
        for rel in (
            "suites/long-context-32k-confirm-en.plan.v1.json",
            "suites/long-context-32k-confirm-zh.plan.v1.json",
        ):
            plan = json.loads((EXP / rel).read_text("utf-8"))
            gen = generate_suite(plan)
            assert validate_suite(gen).ok
            pf = paired_families(
                evaluate_suite(
                    parse_suite(gen),
                    load_response_set(synthetic_replay(gen, "lost_middle")),
                    capabilities=("long-context-stress",),
                )
            )
            assert pf["confounded_joint_contrast"] is False
            assert pf["primary_contrasts"]["position_middle_vs_head_at_long"]["degraded"] == 8
