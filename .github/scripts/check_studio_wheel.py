"""在已安装的核心 wheel 中逐个打开 Studio 首页引用的脚本和样式。"""
from __future__ import annotations

from html.parser import HTMLParser
from importlib.resources import files
from pathlib import PurePosixPath
from urllib.parse import urlsplit


class _Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ("src", "href") and value:
                path = PurePosixPath(urlsplit(value).path.lstrip("/"))
                if path.suffix in (".js", ".css"):
                    self.paths.append(path)


def check_assets(root):
    """确认入口引用了 JS 与 CSS，且两类资源均可从包中读取。"""
    parser = _Assets()
    parser.feed(root.joinpath("index.html").read_text(encoding="utf-8"))
    if {p.suffix for p in parser.paths} != {".css", ".js"}:
        raise ValueError("Studio 首页缺少 JS 或 CSS 引用")
    for path in parser.paths:
        if not root.joinpath(*path.parts).is_file():
            raise FileNotFoundError(str(path))
    return len(parser.paths)


if __name__ == "__main__":
    count = check_assets(files("idiolect").joinpath("studio_dist"))
    print(f"Studio wheel 资源通过，共 {count} 项")
