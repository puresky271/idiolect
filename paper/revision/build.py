"""Typeset the revision and verify its standalone TeX archive without touching the original paper."""

from __future__ import annotations

import gzip
import io
import os
import re
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path

from idiolect.paths import report_dir

HERE = Path(__file__).resolve().parent
TEX = ("pdflatex", "-no-shell-escape", "-interaction=nonstopmode", "-halt-on-error", "-file-line-error", "main.tex")


def run(directory, args, name):
    # Resolve inputs only in the isolated working directory and the standard system tree.
    env = {k: v for k, v in os.environ.items() if k not in {"TEXINPUTS", "BIBINPUTS"}}
    env.setdefault("SOURCE_DATE_EPOCH", "1797024000")
    with (directory / name).open("wb") as log:
        subprocess.run(args, cwd=directory, env=env, stdout=log, stderr=subprocess.STDOUT, check=True)


def typeset(folder):
    run(folder, TEX, "initial.log")
    if (folder / "references.bib").exists():
        run(folder, ("bibtex", "main"), "bibtex.log")
    run(folder, TEX, "references.log")
    run(folder, TEX, "final.log")
    log = (folder / "final.log").read_text("utf8", errors="replace")
    if re.search(r"Overfull|undefined|multiply defined|Rerun to get", log):
        raise RuntimeError(f"Check the TeX diagnostics in {folder}")
    if not (folder / "main.pdf").stat().st_size:
        raise RuntimeError("Empty output PDF")


def collect():
    source = (HERE / "main.tex").read_text("utf8").replace(r"\graphicspath{{./}{../}}", "")
    figures = re.findall(r"\\includegraphics\[[^]]*\]\{(figures/[\w.-]+\.pdf)\}", source)
    if len(figures) != source.count(r"\includegraphics") or len(set(figures)) != 8:
        raise ValueError("Unexpected figure count or reference")
    files = {"main.tex": source.encode("utf8")}
    for name in figures:
        figure = next(p / name for p in (HERE, HERE.parent) if (p / name).is_file())
        files[name] = figure.read_bytes()
    return files


def build():
    work = report_dir() / "b-revision"
    work.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="typeset-", dir=work))
    print(f"TeX logs: {folder}")
    files = collect()
    for name, body in files.items():
        dest = folder / name
        dest.parent.mkdir(exist_ok=True)
        dest.write_bytes(body)
    shutil.copyfile(HERE / "references.bib", folder / "references.bib")
    typeset(folder)
    files["main.bbl"] = (folder / "main.bbl").read_bytes()
    if not files["main.bbl"].count(b"\\bibitem"):
        raise ValueError("No bibliography entries")
    package = folder / "idiolect-csHC-revision.tar.gz"
    with package.open("wb") as f, gzip.GzipFile(fileobj=f, mode="wb", filename="", mtime=0) as gz:
        with tarfile.open(mode="w", fileobj=gz) as tf:
            for name, body in sorted(files.items()):
                info = tarfile.TarInfo(name)
                info.size = len(body)
                tf.addfile(info, io.BytesIO(body))
    standalone = folder / "standalone"
    standalone.mkdir()
    with tarfile.open(package, "r:gz") as tf:
        if set(tf.getnames()) != set(files):
            raise RuntimeError("Unexpected archive contents")
        for name, body in files.items():
            check = tf.extractfile(name).read()
            if check != body:
                raise ValueError(f"Archive mismatch for {name}")
            dest = standalone / name
            dest.parent.mkdir(exist_ok=True)
            dest.write_bytes(check)
    typeset(standalone)
    shutil.copyfile(standalone / "main.pdf", HERE / "main.pdf")
    shutil.copyfile(package, work / package.name)
    print(HERE / "main.pdf")
    print(work / package.name)


if __name__ == "__main__":
    build()
