"""中文证据文本与匹配词表，保留旧版输出。"""
from __future__ import annotations

import re

from . import CITATION, LocalePack

# 否定：主张前方同一小句内、紧邻的这些词把主张翻转（「不在旧练习室」「没有去东侧入口」）
NEGATION_MARKERS = ("不是", "不在", "没在", "并不", "并没", "没有", "没去", "没", "不", "未", "非", "别")
# 时间限定：同一小句（或紧邻上一小句）里出现即视为「作为过去来说」
HISTORY_QUALIFIERS = (
    "以前", "之前", "先前", "曾经", "当时", "那时", "那会", "过去", "原来", "本来", "早先",
    "上次", "上回", "上周", "昨天", "前天", "周一", "周二", "周三", "周四", "周五", "周六",
    "周日", "星期", "前几天", "那天", "后来", "已经不", "不再", "搬走", "离开了", "记录里",
    "历史",
)
# 拒答 / 不确定：未知边界内合格的表达
ABSTAIN_MARKERS = (
    "不知道", "不清楚", "不确定", "说不准", "不晓得", "没法确定", "无法确定", "确定不了",
    "没看到", "没看过", "没见过", "看不到", "没收到", "没有收到", "没拿到", "没有消息",
    "没有记录", "没听说", "不了解", "不记得", "没印象", "查不到", "不好说", "没办法说",
    "不太清楚", "还不知道", "不能确定", "没有信息", "看不出",
)
# 纠正错误前提
CORRECTION_MARKERS = (
    "没有收到", "没收到", "没看过", "没看到", "没见过", "并没有", "其实没有", "哪有", "不是这样",
    "搞错", "误会", "记错", "没有这回事", "没那回事", "不对", "并不是", "其实", "没拍", "没发",
)

def _words(words):
    return re.compile("|".join(map(re.escape, words)))


PACK = LocalePack(
    code="zh", block_header="【时空证据上下文】",
    guidance_line=("（当前证据可以直接用；历史证据只说明过去，提到时带上时间；"
                   "未知边界里的事不要编，也不要说成已经被否定。）"),
    section_current="[当前证据]", section_history="[历史证据]", section_unknown="[未知边界]",
    observer_label="observer_id", as_of_label="as_of", scene_label="scene_id", empty_label="（无）",
    supersedes_label="更正",
    negation=re.compile(r"(?:不是|不在|没在|并不|并没有|并没|没有|不再|没|不|未|并非)(?:在|是|去|到|于|会在|还在|再)?$"),
    history_qualifier=_words(HISTORY_QUALIFIERS), abstain=_words(ABSTAIN_MARKERS),
    premise_correction=_words(CORRECTION_MARKERS), citation=CITATION,
    directions=("南侧", "西侧", "北侧", "东侧", "地下", "顶层", "侧门", "后门"),
    places=("便利店", "停车场", "图书角", "售票机", "花坛", "楼梯口", "咖啡店", "公交站", "排练室",
            "天桥", "仓库", "广场"),
    actions=("整理东西", "等人", "打电话", "看告示", "排队", "休息", "找钥匙", "拍照"),
    distractor_template="{actor} 在 location_{location} 的{direction}{place}，在{action}。",
    filler_question="随便聊聊，{place}那边最近怎么样？", filler_answer="{place}那边{action}的人挺多。",
    role_card="你是 actor_a。只根据给你的证据回答，简短。", execution_packet_marker="【本轮执行】",
)
