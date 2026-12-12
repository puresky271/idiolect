"""Rebuild the manuscript's vector figures from the public aggregate snapshots (Matplotlib)."""

from __future__ import annotations

import json
import math
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap
from matplotlib.lines import Line2D
from matplotlib.patches import FancyBboxPatch, Patch

HERE = Path(__file__).resolve().parent
DATA = json.loads((HERE / "aggregates.json").read_text("utf8"))
BLUE, GREEN, GOLD, ORANGE = "#0072B2", "#009E73", "#E69F00", "#D55E00"
DEEP, PINE, RUST, GRAY = "#00456C", "#00684E", "#A54500", "#4A5F78"
INK, GRID, BASE, EDGE = "#121A2B", "#dbe5f0", "#cbd5e1", "#64748b"
MODELS = {
    "muse-wonder": "Muse (Meta)",
    "gemini-4-neon": "Gemini 4 Neon",
    "gpt-6-luna": "GPT-6 Luna",
    "qwen4-max": "Qwen4 Max",
    "claude-opus-5-5-low": "Opus 5.5",
    "deepseek-v4-pro-0813": "DeepSeek V4",
}
NINE = [
    "muse-wonder",
    "gemini-4-neon",
    "minimax-m4",
    "gpt-6-luna",
    "claude-opus-5-5-low",
    "qwen4-max",
    "mimo-v2.6-pro",
    "glm-5.4",
    "deepseek-v4-pro-0813",
]


def save(fig, name):
    dest = HERE / "figures"
    dest.mkdir(exist_ok=True)
    fig.savefig(dest / f"{name}.pdf", metadata={"CreationDate": None, "ModDate": None}, facecolor="white")
    plt.close(fig)


def tidy(ax, title, axis="x", size=10.5):
    ax.set_title(title, color="#101010", weight="bold", pad=8, fontsize=size)
    ax.set_axisbelow(True)
    ax.grid(axis=axis, color=GRID, linestyle=(0, (3, 2)), linewidth=0.68)
    for spine in ("top", "right"):
        ax.spines[spine].set_visible(False)
    for spine in ("bottom", "left"):
        ax.spines[spine].set_color("#bdcce0")
        ax.spines[spine].set_linewidth(0.82)
    ax.tick_params(length=3, pad=3, width=0.7)


def legend(ax, handles, *, cols=1, pos="upper left", size=7.5, **kw):
    obj = ax.legend(
        handles=handles,
        ncol=cols,
        loc=pos,
        fontsize=size,
        framealpha=1,
        frameon=True,
        edgecolor=GRID,
        facecolor="white",
        columnspacing=0.95,
        handlelength=1.65,
        handletextpad=0.45,
        labelspacing=0.42,
        borderpad=0.45,
        **kw,
    )
    obj.get_frame().set_linewidth(0.7)
    return obj


def swatch(c, label, edge=None, hatch=None):
    return Patch(facecolor=c, edgecolor=edge or c, linewidth=0.65, label=label, hatch=hatch)


def architecture():
    """Recreate the four-stage schematic with nested prompt blocks and explicit evidence states."""
    fig = plt.figure(figsize=(11.4, 5.12))
    ax = fig.add_axes((0, 0, 1, 1), xlim=(0, 1250), ylim=(556, 0))
    ax.set_axis_off()
    blue, emerald, amber, violet = "#1D4ED8", "#007657", "#B64A00", "#6930C3"
    shade, mint, cream, lilac = "#eff6ff", "#edfcf4", "#fffaeb", "#f6f3ff"

    def box(x, y, w, h, stroke, face="white", lw=1, radius=7, ls="-"):
        ax.add_patch(
            FancyBboxPatch(
                (x, y), w, h, boxstyle=f"round,pad=0,rounding_size={radius}", fc=face, ec=stroke, lw=lw, linestyle=ls
            )
        )

    def label(x, y, t, c=INK, size=8.9, strong=False, center=False):
        ax.text(
            x,
            y,
            t,
            ha="center" if center else "left",
            va="center",
            color=c,
            weight="bold" if strong else "normal",
            fontsize=size,
            linespacing=1.28,
        )

    def arrow(start, end, c, dotted=False):
        ax.annotate(
            "",
            xy=end,
            xytext=start,
            arrowprops=dict(
                arrowstyle="-|>",
                color=c,
                lw=1.45,
                mutation_scale=12,
                shrinkA=0,
                shrinkB=1,
                linestyle=(0, (3, 2)) if dotted else "-",
            ),
        )

    for x, w, title, color in [
        (14, 280, "1. INBOUND CONTRACTS", blue),
        (316, 324, "2. PREFIX-STABLE COMPILER", emerald),
        (662, 251, "3. MODEL & OUTBOUND", amber),
        (936, 300, "4. THREE-TIER AUDIT & HCI", violet),
    ]:
        label(x + w / 2, 23, title, color, 9.6, True, True)
        ax.plot([x + 12, x + w - 12], [39, 39], c=color, alpha=0.47, lw=1.15)
        arrow((x + w / 2, 470), (x + w / 2, 448), GRAY, True)

    box(14, 54, 280, 174, GRAY, "#f8fafc", 1.15)
    label(32, 79, "Core + DomainPack registry", size=9.55, strong=True)
    label(
        32,
        152,
        "•  Tutor and intake packs\n•  MyGO and original roles\n•  Explicit pack selection\n•  Reject unmounted actors",
        GRAY,
    )
    box(14, 245, 280, 198, blue, shade, 1.25)
    label(32, 270, "evidence-context/v1", "#163d94", 9.8, True)
    label(32, 294, "Three record states", blue, 8.9, True)
    for x, name, c, f in [
        (30, "Current", emerald, "#dcfce7"),
        (114, "History", amber, "#fff1cc"),
        (198, "Unknown", blue, "#e1eaff"),
    ]:
        box(x, 310, 78, 30, c, f, 0.78, 4)
        label(x + 39, 325, name, c, 8.0, True, True)
    label(32, 392, "•  Validate supersession links\n•  Limit visible provenance\n•  Reject missing status")
    arrow((294, 145), (316, 145), GRAY)
    arrow((294, 294), (316, 294), blue)

    box(316, 54, 324, 389, emerald, mint, 1.28)
    label(334, 78, "ContextWorkspace · 12 layers", PINE, 9.65, True)
    label(334, 100, "Ordered, whole-block assembly", emerald, 8.55, True)
    box(330, 115, 296, 79, emerald)
    label(342, 130, "STATIC PREFIX · fixed per actor", PINE, 8.3, True)
    box(330, 202, 296, 111, emerald, ls=(0, (3, 2)))
    label(342, 218, "DYNAMIC TAIL · compiled per turn", PINE, 8.3, True)
    for x, y, txt, c, bg in [
        (341, 144, "L1   canon\nRole dossier", PINE, "#f0fdf4"),
        (484, 144, "L2   voice\nSpeech rules", PINE, "#f0fdf4"),
        (341, 231, "L3   style target\nScene limits", blue, shade),
        (484, 231, "L4   turn logic\nScene trigger", blue, shade),
    ]:
        box(x, y, 131, 40, c, bg, 0.7, 4)
        label(x + 65.5, y + 20, txt, c, 7.95, True, True)
    box(341, 279, 274, 26, amber, "#fff0cd", 0.8, 4)
    label(478, 292, "Evidence + history + user turn", RUST, 8.35, True, True)
    label(
        335,
        352,
        "•  Deduplicate records by key\n•  Evict unpinned blocks first\n•  Trace removals and overruns",
        size=8.65,
    )
    box(330, 393, 296, 39, emerald, "#cffae6", 0.9, 5)
    label(478, 412, "Prompt boundary\nCheck requested evidence visibility", PINE, 8.0, True, True)
    arrow((640, 145), (662, 145), emerald)

    box(662, 54, 251, 182, GRAY, "#f8fafc", 1.15)
    label(679, 79, "LLM provider call", INK, 9.7, True)
    label(679, 103, "Message SHA-256", blue, 8.9, True)
    label(679, 169, "•  Record endpoint label\n•  Track token counts\n•  Flag unexpected\n   input overhead", GRAY)
    arrow((787.5, 237), (787.5, 254), amber)
    box(662, 255, 251, 188, amber, cream, 1.23)
    label(679, 280, "response-boundary/v1", RUST, 9.15, True)
    label(679, 306, "Reply checks", amber, 8.9, True)
    label(
        679,
        378,
        "•  Extract visible text\n•  Hash raw and clean\n   representations\n•  Check register and style",
        size=8.55,
    )
    ax.plot([913, 924, 924], [347, 347, 143], c=amber, lw=1.4)
    box(936, 54, 300, 389, violet, lilac, 1.23)
    label(953, 78, "Three levels of evidence", violet, 9.55, True)
    for y, heading, c, bg, detail in [
        (
            94,
            "Tier 1 · Mechanical tests",
            violet,
            "white",
            "Style and grounding gates\nRole-by-role voice matrix\nDefer uncertain decisions",
        ),
        (
            208,
            "Tier 2 · Model judges",
            BLUE,
            "white",
            "Two cross-family judgments\nThird vote on disagreement\nMajority as reference",
        ),
        (
            322,
            "Tier 3 · Human review",
            "#b71842",
            "#fff2f4",
            "Visible evidence and reply\nRecord advice exposure\nLock the first decision",
        ),
    ]:
        box(951, y, 270, 102, c, bg, 0.9, 6)
        label(967, y + 19, heading, c, 8.85, True)
        label(967, y + 64, detail, size=8.55)
    arrow((924, 143), (951, 143), amber)
    arrow((1086, 196), (1086, 208), violet)
    arrow((1086, 310), (1086, 322), "#b71842")
    box(14, 473, 1222, 67, "#374962", "#f1f5f9", 1.16)
    label(
        625,
        494,
        "In-chain verification    ·    28/28 injected faults detected    ·    "
        "1 equivalent mutant    ·    0/12 false alarms",
        INK,
        9.4,
        True,
        True,
    )
    label(
        625,
        520,
        "Python 3.11+ standard library      |      8 JSON schemas      |      "
        "SHA-256 fingerprints      |      JUnit and SARIF reports",
        GRAY,
        8.6,
        False,
        True,
    )
    save(fig, "architecture")


INTERVALS = json.loads((HERE / "voice_intervals.json").read_text("utf8"))


def symbol(name, c, marker, *, filled=True):
    return Line2D(
        [],
        [],
        marker=marker,
        markersize=5.1,
        ls="none",
        label=name,
        markeredgecolor=c,
        markerfacecolor=c if filled else "white",
        markeredgewidth=1.1,
    )


def comparisons():
    """Three matched views of compilation, character fit, and question disposition."""
    fig = plt.figure(figsize=(11.4, 3.95))
    a, b, c = (fig.add_axes([x, 0.153, w, 0.748]) for x, w in [(0.055, 0.274), (0.419, 0.278), (0.79, 0.19)])
    tidy(a, "(a) ContextCompile-32", "y")
    cases = ["pin", "fat", "mid", "sup"]
    cells = DATA["compiler"]["rows"]
    styles = [("P_strong", "Strong prompt", BASE, EDGE), ("E0V1", "Flat", GOLD, RUST), ("E1V1", "Pinned", BLUE, DEEP)]
    for j, (arm, _, color, edge) in enumerate(styles):
        for i, k in enumerate(cases):
            r = cells[arm + "/" + k]
            val = r["passed"] * 100 / r["n"]
            x = i + (j - 1) * 0.251
            a.bar(x, val, 0.247, color=color, edgecolor=edge, linewidth=0.66)
            if arm == "E1V1" and r["legal"] < r["passed"]:
                base = 100 * r["legal"] / r["n"]
                a.bar(x, val - base, 0.238, bottom=base, facecolor="none", hatch="////", edgecolor="white", linewidth=0)
            a.text(
                x + (j - 1) * 0.080,
                val + 2.2,
                f"{val:.0f}",
                ha="center",
                va="bottom",
                fontsize=8.1,
                color=edge,
                weight="bold" if arm == "E1V1" else "normal",
            )
    a.set(
        ylim=(0, 125),
        xlim=(-0.55, 3.55),
        yticks=range(0, 101, 20),
        xticks=range(4),
        xticklabels=["Budget\ncontention", "Multi-block\ndistractors", "Forced\nabstention", "Uncapped\nledger"],
        ylabel="Semantic joint pass (%)",
    )
    legend(a, [swatch(color, label, edge) for _, label, color, edge in styles], cols=3, pos="upper center", size=7.3)
    tidy(b, "(b) Original roles vs. role cards")
    legend(
        b,
        [
            symbol("Minimal", EDGE, "D", filled=False),
            symbol("Role card", GOLD, "s", filled=False),
            symbol("Four layers", BLUE, "o"),
        ],
        cols=3,
        pos="upper center",
        size=7.55,
    )
    for i, m in enumerate(MODELS):
        start = INTERVALS["voice"][m + "/minimal_persona/30"]["fidelity"]
        rp = DATA["voice"][m + "/rp_template_strong/30"]["full"]["fidelity"]
        full = DATA["voice"][m + "/full_4layer/30"]["full"]
        stop = full["fidelity"]
        change = stop - rp
        col = GREEN if change > 0 else ORANGE
        b.plot([start, rp], [i, i], c=BASE, lw=1.6)
        b.annotate(
            "",
            (stop, i),
            (rp, i),
            arrowprops={
                "arrowstyle": "-|>",
                "color": col,
                "lw": 1.7,
                "shrinkA": 2.6,
                "shrinkB": 2.7,
                "mutation_scale": 8.5,
            },
        )
        b.scatter([start], [i], facecolor="white", s=28, marker="D", edgecolor=EDGE, zorder=3)
        b.scatter([rp], [i], facecolor="#fff5d8", s=32, marker="s", edgecolor=GOLD, linewidth=1.2, zorder=3)
        b.scatter([stop], [i], s=37, c=BLUE, zorder=3)
        b.text(
            max(rp, stop) + 2.2,
            i,
            f"{change:+.1f}  ({full['margin']:+.1f})",
            fontsize=8.1,
            va="center",
            color=PINE if change > 0 else RUST,
            weight="bold",
        )
    b.set(
        ylim=(5.75, -1.17),
        yticks=range(6),
        yticklabels=list(MODELS.values()),
        xlim=(23, 115),
        xticks=[30, 40, 50, 60, 70, 80, 90, 100],
        xlabel="Fidelity   ·   gain over card (margin)",
    )
    tidy(c, "(c) FalseQA-100")
    rows = DATA["falseqa"]["by_model"]
    for i, m in enumerate(sorted(MODELS, key=lambda x: -rows[x]["E1V1/vp"])):
        for k, y, col, marker in [("fp", i - 0.145, BLUE, "o"), ("vp", i + 0.145, ORANGE, "s")]:
            start, stop = [rows[m][arm + "/" + k] * 2 for arm in ["E0V0", "E1V1"]]
            c.annotate(
                "",
                (stop, y),
                (start, y),
                arrowprops=dict(arrowstyle="-|>", color=col, lw=1.35, mutation_scale=8, shrinkA=1, shrinkB=2.4),
            )
            c.scatter([start], [y], s=23, marker=marker, facecolor="white", edgecolor=col, linewidth=1.1, zorder=3)
            c.scatter([stop], [y], s=24, marker=marker, facecolor=col, edgecolor=col, zorder=3)
            c.text(
                stop + (1.7 if k == "fp" else -1.7),
                y,
                f"{stop:d}",
                va="center",
                ha="left" if k == "fp" else "right",
                weight="bold",
                fontsize=8.2,
                color=DEEP if k == "fp" else RUST,
            )
    c.set(
        ylim=(5.75, -1.17),
        xlim=(66, 107.1),
        xticks=[70, 80, 90, 100],
        yticks=range(6),
        yticklabels=[MODELS[m] for m in sorted(MODELS, key=lambda x: -rows[x]["E1V1/vp"])],
        xlabel="Correct disposition (%)",
    )
    legend(
        c,
        [symbol("False premise", BLUE, "o"), symbol("Valid premise", ORANGE, "s")],
        cols=2,
        pos="upper center",
        size=7.15,
    )
    save(fig, "budget")


def interval_bar(ax, row, y, color, *, hatch=None, height=0.35):
    """Whiskers locate the interval endpoints independently of the rounded point."""
    value = row["fidelity"]
    lo, hi = row["ci"]
    ax.barh(y, value, height, color=color, edgecolor="white", hatch=hatch, lw=0.2)
    ax.hlines(y, lo, hi, color=INK, linewidth=1.1)
    ax.vlines([lo, hi], y - 0.07, y + 0.07, color=INK, linewidth=0.95)
    return hi + 1.25


def voice():
    fig = plt.figure(figsize=(10.1, 5.05))
    a = fig.add_axes([0.136, 0.102, 0.438, 0.816])
    b = fig.add_axes([0.706, 0.102, 0.28, 0.816])
    tidy(a, "(a) Nine shared models · 60 topics")
    a.axhspan(-0.5, 1.50, color="#eefbf6", zorder=-3)
    a.axhline(1.50, color=GREEN, lw=0.85, ls=(0, (1, 2)))
    for i, m in enumerate(NINE):
        for key, offset in [("mygo", -0.189), ("voice", 0.189)]:
            y = i + offset
            tag = m + "/full_4layer/60"
            f = INTERVALS[key][tag]
            margin = DATA[key][tag]["full"]["margin"]
            marker = INTERVALS[key][m + "/minimal_persona/60"]["fidelity"]
            is_ip = key == "mygo"
            color = BLUE if is_ip else (GREEN if margin > 0 else ORANGE)
            ink = DEEP if is_ip else (PINE if margin > 0 else RUST)
            hatch = None if is_ip else (".." if margin > 0 else "///")
            x = interval_bar(a, f, y, color, hatch=hatch)
            a.scatter(marker, y, s=22, marker="D", edgecolor=INK, facecolor="white", lw=0.95, zorder=3)
            label = f"{f['fidelity']:.1f}"
            if not is_ip:
                label += f" ({margin:+.2f})"
            a.text(x, y, label, ha="left", va="center", fontsize=8.1, color=ink, weight="normal" if is_ip else "bold")
    legend(
        a,
        [
            symbol("Minimal persona", INK, "D", filled=False),
            swatch(BLUE, "MyGO"),
            swatch(GREEN, "Original, M > 0", "white", ".."),
            swatch(ORANGE, "Original, M < 0", "white", "///"),
        ],
        cols=2,
        pos="upper center",
        size=8,
    )
    names = [
        "muse-wonder",
        "gemini-4-neon",
        "minimax-m4",
        "gpt-6-luna",
        "opus-5-5 (low)",
        "qwen4-max",
        "mimo-v2.6-pro",
        "glm-5.4",
        "deepseek-v4-pro",
    ]
    a.set(
        ylim=(8.55, -1.78),
        xlim=(0, 118),
        xticks=range(0, 101, 20),
        yticks=range(9),
        yticklabels=names,
        xlabel="Pooled fidelity with 95% interval (margin)",
    )
    tidy(b, "(b) Five-arm ablation · 24 topics")
    labels = ["Four layers", "No turn logic", "No voice", "No style target", "Minimal role"]
    ids = ["full_4layer", "ablate_no_turn_logic", "ablate_no_voice", "ablate_no_style_target", "minimal_persona"]
    for i, arm in enumerate(ids):
        for key, offset in [("mygo", -0.181), ("voice", 0.181)]:
            f = INTERVALS[key]["qwen4-max/" + arm + "/24"]
            y = i + offset
            x = interval_bar(b, f, y, BLUE if key == "mygo" else ORANGE, hatch=None if key == "mygo" else "///")
            label = f"{f['fidelity']:.1f}"
            special = key == "voice" and arm == "ablate_no_style_target"
            if special:
                diff = f["fidelity"] - INTERVALS[key]["qwen4-max/full_4layer/24"]["fidelity"]
                label += f" (Δ {diff:+.1f})"
            b.text(
                x,
                y,
                label,
                va="center",
                fontsize=8.3,
                color=DEEP if key == "mygo" else RUST,
                weight="bold" if special else "normal",
            )
    b.set(
        ylim=(4.56, -1),
        xlim=(0, 107),
        xticks=range(0, 101, 20),
        yticks=range(5),
        yticklabels=labels,
        xlabel="Qwen4 Max · pooled fidelity",
    )
    legend(b, [swatch(BLUE, "MyGO"), swatch(ORANGE, "Original", "white", "///")], cols=2, pos="upper center", size=8.1)
    save(fig, "voice")


def quality(c):
    t, f, n, m = (c[k] for k in ["tp", "fp", "tn", "fn"])
    precision, recall = t / (t + f), t / (t + m)
    f1 = 2 * t / (2 * t + f + m)
    acc = (recall + n / (n + f)) / 2
    mcc = (t * n - f * m) / math.sqrt((t + f) * (t + m) * (n + f) * (n + m))
    routed = c.get("rev_true", 0)
    capture = (t + routed) / (t + m + routed + c.get("na_fail", 0))
    return [v * 100 for v in (precision, recall, f1, acc, mcc, capture)]


def triage():
    fig = plt.figure(figsize=(10.2, 3.79))
    a = fig.add_axes((0.066, 0.163, 0.431, 0.735))
    b = fig.add_axes((0.642, 0.163, 0.342, 0.735))
    tidy(a, "(a) Enriched sample · 625 scored", "y")
    labels = ["Precision", "Decided\nrecall", "F1", "Balanced\naccuracy", "MCC\n× 100", "Defect\ncapture"]
    for i, (key, col, edge) in enumerate([("response_only", BASE, EDGE), ("full_tier1", BLUE, DEEP)]):
        vals = quality(DATA["enriched"][key])
        for j, x in enumerate(vals):
            pos = j + (i - 0.5) * 0.35
            a.bar(pos, x, 0.35, fc=col, ec=edge, lw=0.7)
            a.text(
                pos + (0.044 if i else -0.046),
                x + 2,
                f"{x:.1f}",
                ha="center",
                va="bottom",
                color=edge,
                fontsize=8.5,
                weight="bold" if i else "normal",
            )
    a.set(
        xticks=range(6),
        xticklabels=labels,
        yticks=range(0, 101, 20),
        ylim=(0, 119),
        xlim=(-0.62, 5.62),
        ylabel="Score or rate (%)",
    )
    a.tick_params(axis="x", labelsize=8.1)
    legend(a, [swatch(BASE, "Response only · 42 defects N/A", EDGE), swatch(BLUE, "Both boundaries", DEEP)], size=8.1)
    tidy(b, "(b) Pooled audit · 1,902 scored")
    row = DATA["triage_leave_out"]["none"]
    tp, fp, tn, fn = row["table"]
    total = row["scored"]
    rev = total - tp - fp - tn - fn
    defects = row["defects"]
    routed = row["captured"]
    for y, den, values in [
        (1, total, [(tn + fn, GREEN, PINE, "Bypass"), (tp + fp, BLUE, DEEP, "Fail"), (rev, GOLD, RUST, "Review")]),
        (0, defects, [(tp, BLUE, DEEP, "Fail"), (routed - tp, GOLD, RUST, "Review"), (fn, ORANGE, RUST, "Miss")]),
    ]:
        left = 0
        for n, color, edge, tag in values:
            width = 100 * n / den
            b.barh(y, width, 0.43, left=left, color=color, edgecolor=edge, lw=0.7)
            if tag == "Miss":
                b.annotate(
                    f"{width:.1f}% missed ({n})",
                    xy=(left + width / 2, -0.22),
                    xytext=(99, -0.355),
                    ha="right",
                    va="center",
                    fontsize=8,
                    color=RUST,
                    weight="bold",
                    arrowprops=dict(arrowstyle="-", lw=0.7, color=RUST),
                )
            else:
                b.text(
                    left + width / 2,
                    y,
                    f"{width:.1f}%\n{tag}\n({n})",
                    ha="center",
                    va="center",
                    fontsize=7.9 if width < 20 else 8.6,
                    color=INK if color == GOLD else "white",
                    weight="bold",
                )
            left += width
    b.annotate(
        f"Captured   {routed}/{defects}  ({100 * routed / defects:.1f}%)",
        xy=(100 * routed / defects, 0.23),
        xytext=(47, 0.51),
        ha="center",
        color=DEEP,
        fontsize=8.5,
        weight="bold",
        arrowprops=dict(arrowstyle="->", color=BLUE, lw=1.2),
    )
    b.set(
        xlim=(0, 100),
        ylim=(-0.77, 1.58),
        yticks=[1, 0],
        yticklabels=["Scored items\n(n = 1,902)", "Judge-labeled\ndefects (n = 249)"],
        xticks=range(0, 101, 20),
        xlabel="Share within each row (%)",
    )
    legend(
        b,
        [
            swatch(GREEN, "Local pass", PINE),
            swatch(BLUE, "Mechanical fail", DEEP),
            swatch(GOLD, "Deferred", RUST),
            swatch(ORANGE, "Missed defect", RUST),
        ],
        cols=2,
        pos="lower left",
        size=7.4,
    )
    save(fig, "triage")


def note(ax, text):
    ax.text(
        0.983,
        0.965,
        text,
        ha="right",
        va="top",
        transform=ax.transAxes,
        fontsize=7.8,
        color=GRAY,
        linespacing=1.28,
        bbox=dict(boxstyle="round,pad=.35", fc="#f6f9fd", ec=GRID, lw=0.7),
    )


def human():
    fig = plt.figure(figsize=(10.75, 3.58))
    a = fig.add_axes((0.06, 0.209, 0.397, 0.685))
    b = fig.add_axes((0.553, 0.209, 0.43, 0.685))
    study = DATA["human"]
    tidy(a, "(a) Blind core · 18 human majorities", "y")
    for i, (k, col) in enumerate([("tier1_v020", "#94a3b8"), ("tier1_v021", GREEN), ("tier2_judge_majority", BLUE)]):
        vals = quality(study["alignment"][k])
        for j, val in enumerate(vals[:3]):
            x = j + (i - 1) * 0.256
            a.bar(x, val, 0.251, color=col, edgecolor=INK, linewidth=0.35)
            a.text(x + (i - 1) * 0.048, val + 2.2, f"{val:.0f}%", fontsize=8.5, weight="bold", ha="center", va="bottom")
    a.set(
        xlim=(-0.51, 2.51),
        ylim=(0, 153),
        yticks=[0, 25, 50, 75, 100],
        xticks=[0, 1, 2],
        xticklabels=["Precision", "Recall", "F1 score"],
        ylabel="Defect detection (%)",
    )
    legend(
        a,
        [
            swatch("#94a3b8", "Tier 1  v0.2.0   n = 14"),
            swatch(GREEN, "Tier 1  v0.2.1   n = 14"),
            swatch(BLUE, "Tier 2  judges   n = 18"),
        ],
        size=7.8,
    )
    note(a, "Binary agreement   83.3%\n15 items   ·   κ = 0.44\n5 of 6 false alarms removed")
    tidy(b, "(b) Crossover · 4 people, 96 first votes", "y")
    groups = [
        ["ai_wrong_fail"],
        ["ai_wrong_pass"],
        ["ai_wrong_fail", "ai_wrong_pass"],
        ["ai_right_fail", "ai_right_pass"],
    ]
    records = study["first_votes"]
    for idx, mode in enumerate(("delayed", "early")):
        for j, tags in enumerate(groups):
            x = j + (idx - 0.5) * 0.355
            matches, n = 0, 0
            for label, count in records.items():
                group, seen, _, vote = label.split("/")
                if group in tags and seen == mode:
                    matches += count * (group.rsplit("_", 1)[-1] == vote)
                    n += count
            ratio = 100 * matches / n
            b.bar(x, ratio, 0.353, color=[BLUE, ORANGE][idx], edgecolor=[DEEP, RUST][idx], linewidth=0.5)
            b.text(
                x + (0.045 if idx else -0.045),
                ratio + 2.5,
                f"{ratio:.1f}%\n({matches}/{n})",
                va="bottom",
                ha="center",
                fontsize=8.05,
                weight="bold",
                linespacing=1.08,
            )
    b.axvline(2.52, ls=(0, (2, 2)), lw=0.9, c=BASE)
    b.set(
        xlim=(-0.55, 3.56),
        ylim=(0, 151),
        yticks=[0, 25, 50, 75, 100],
        xticks=[0, 1, 2, 3],
        xticklabels=["Incorrect\nrejection", "Incorrect\napproval", "All incorrect\nadvice", "All correct\nadvice"],
        ylabel="First vote matching advice (%)",
    )
    b.tick_params(axis="x", labelsize=8.45)
    legend(
        b,
        [
            swatch(BLUE, "Delayed   ·   26.1 s   /   load 6.0"),
            swatch(ORANGE, "Early         ·   22.2 s   /   load 3.8"),
        ],
        size=7.55,
    )
    note(b, "Approval votes   D → E\nBlock A   1/4 → 4/4\nBlock B   4/4 → 3/4")
    save(fig, "votes")


def supplement():
    """New diagnostics are adjacent to one another and use the same visual grammar as main panels."""
    fig = plt.figure(figsize=(11.2, 3.73))
    a = fig.add_axes((0.056, 0.175, 0.268, 0.722))
    b = fig.add_axes((0.416, 0.175, 0.264, 0.722))
    c = fig.add_axes((0.75, 0.175, 0.231, 0.722))
    tidy(a, "(a) Intact evidence · hard limits", "y", 10.1)
    limits = [100, 105, 110, 125, 150]
    for k, name, color, marker, style in [
        ("Flat-Pinned", "Flat · pinned", GREEN, "s", "-"),
        ("Strict-E1V1", "Structured · pinned", BLUE, "o", "--"),
        ("Flat-Unpinned", "Flat · free", ORANGE, "^", "-."),
        ("Structured-Unpinned", "Structured · free", GRAY, "x", ":"),
    ]:
        ys = [DATA["factorial"][str(q)][k]["current_intact_within_cap"] for q in limits]
        a.plot(range(5), ys, marker=marker, color=color, label=name, lw=1.5, markersize=5, ls=style)
    a.set(
        xlim=(-0.15, 4.15),
        ylim=(-0.6, 21.5),
        xticks=range(5),
        xticklabels=limits,
        yticks=range(0, 17, 4),
        xlabel="Tested budget (% of target)",
        ylabel="Tasks within limit / 16",
    )
    legend(a, a.get_lines(), cols=2, pos="upper center", size=7.1)
    tidy(b, "(b) Gain over the role card", size=10.1)
    ds = DATA["voice"]
    for i, m in enumerate(MODELS):
        arms = ds[m + "/full_4layer/30"], ds[m + "/rp_template_strong/30"]
        start, end = [arms[0][k]["fidelity"] - arms[1][k]["fidelity"] for k in ("full", "no_shape")]
        b.plot([start, end], [i, i], color=BASE, lw=1.6)
        b.scatter(start, i, color=BLUE, s=30, zorder=4)
        b.scatter(end, i, edgecolor=RUST, facecolor="white", marker="s", lw=1.25, s=28, zorder=4)
        b.text(end, i + 0.30, f"{end:+.1f}", ha="center", va="center", fontsize=7.55, color=RUST, weight="bold")
    b.axvline(0, lw=0.8, c=EDGE)
    b.set(
        ylim=(5.63, -1.10),
        yticks=range(6),
        yticklabels=[v.split()[0] for v in MODELS.values()],
        xlim=(-12, 22.5),
        xticks=range(-10, 21, 5),
        xlabel="Fidelity difference · 30 topics",
    )
    legend(b, [symbol("Default", BLUE, "o"), symbol("No shape", RUST, "s", filled=False)], cols=2, pos="upper center")
    tidy(c, "(c) Muse · five original roles", size=10.1)
    mat = ds["muse-wonder/full_4layer/60"]["full"]["matrix"]
    cmap = LinearSegmentedColormap.from_list("cell", ["#f5faff", "#cce6f6", "#80bcdb", "#00679f", "#003758"])
    c.imshow(mat, vmin=50, vmax=100, cmap=cmap)
    c.set(
        xticks=range(5),
        yticks=range(5),
        xticklabels=list("ABCDE"),
        yticklabels=list("ABCDE"),
        xlabel="Target profile",
        ylabel="Source role",
    )
    c.grid(False)
    for i, row in enumerate(mat):
        for j, v in enumerate(row):
            c.text(
                j,
                i,
                f"{v:.1f}",
                ha="center",
                va="center",
                color="white" if v >= 80 else INK,
                fontsize=8.6,
                weight="bold" if v == max(row) else "normal",
            )
            if i == j:
                c.add_patch(plt.Rectangle((j - 0.48, i - 0.48), 0.96, 0.96, fill=False, lw=1.5, edgecolor="white"))
    save(fig, "sensitivity")


if __name__ == "__main__":
    with plt.rc_context(
        {
            "font.family": "DejaVu Sans",
            "font.size": 9.0,
            "legend.fontsize": 8,
            "text.color": INK,
            "axes.labelcolor": INK,
            "xtick.color": INK,
            "ytick.color": INK,
            "xtick.labelsize": 8.65,
            "ytick.labelsize": 8.65,
            "pdf.fonttype": 42,
            "hatch.linewidth": 0.8,
        }
    ):
        for draw in (architecture, comparisons, voice, triage, human, supplement):
            draw()
