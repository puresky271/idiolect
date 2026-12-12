"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  Maximize2,
  X,
} from "lucide-react";
import { SegmentedControl } from "@idiolect/workbench";
import { useSite } from "../../components/SiteContext";
import { SiteHeader } from "../../components/SiteHeader";

import { originalFigures, type FigureItem } from "./figures";
import { OriginalNotes, OriginalSummary } from "./OriginalSummary";
import { revisedFigures } from "./revision/figures";
import { RevisionNotes, RevisionSummary } from "./revision/Summary";

type PaperTab = "pdf" | "figures" | "summary";
type Edition = "original" | "revision";

const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";
const EDITIONS = {
  original: {
    href: "/paper/",
    file: "idiolect_v0_2_technical_report.pdf",
    figureList: originalFigures,
    refs: 30,
    tables: 8,
    label: "Original",
    labelZh: "原稿",
  },
  revision: {
    href: "/paper/revision/",
    file: "idiolect_v0_2_revision.pdf",
    figureList: revisedFigures,
    refs: 32,
    tables: 11,
    label: "Revised",
    labelZh: "修订稿",
  },
};

export default function PaperView({ edition }: { edition: Edition }) {
  const paper = EDITIONS[edition];
  const revised = edition === "revision";
  const pdfUrl = `${BASE_PATH}/paper/${paper.file}`;
  const bibtex = `@misc{huang2026idiolect${revised ? "Revised" : ""},
  title  = {idiolect: Dual-Boundary Context Compilation, Non-Compensatory Evaluation, and Delayed-Disclosure Blind Auditing for Conversational AI},
  author = {Huang, HanTao},
  year   = {2026},
  month  = dec,
  note   = {${paper.label} manuscript},
  url    = {https://puresky271.github.io/idiolect${paper.href}}
}`;
  const { lang } = useSite();
  const isZh = lang === "zh";
  const [tab, setTab] = useState<PaperTab>("pdf");
  const [copiedBib, setCopiedBib] = useState(false);
  const [lightbox, setLightbox] = useState<FigureItem | null>(null);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  const copyBibtex = async () => {
    try {
      await navigator.clipboard.writeText(bibtex);
      setCopiedBib(true);
      setTimeout(() => setCopiedBib(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <>
      <SiteHeader solid />

      <main className="paper-page">
        <div className="site-container">
          <div className="paper-breadcrumb">
            <Link href="/" className="paper-back-link">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>{isZh ? "返回首页" : "Back to overview"}</span>
            </Link>
            <nav className="paper-editions" aria-label={isZh ? "论文版本" : "Manuscript version"}>
              {Object.values(EDITIONS).map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item === paper ? "page" : undefined}
                  scroll={false}
                >
                  {isZh ? item.labelZh : item.label}
                </Link>
              ))}
            </nav>
          </div>

          <header className="paper-header">
            <h1 className="paper-title">
              idiolect: Dual-Boundary Context Compilation, Non-Compensatory Evaluation, and
              Delayed-Disclosure Blind Auditing for Conversational AI
            </h1>
            {isZh && (
              <p className="paper-subtitle-zh">
                面向对话式 AI 的双边界上下文编译、非补偿式评测与延迟披露盲审
              </p>
            )}

            <div className="paper-authors-row">
              <span>
                <strong>HanTao Huang</strong> · Future Technology College, Northeastern University, Shenyang, 110819, China · December 2026
              </span>
              <span className="paper-stat-strip id-mono">
                {isZh ? paper.labelZh : paper.label} · {isZh ? "15 页" : "15 pages"} · {paper.figureList.length} {isZh ? "幅图" : "figures"} · {paper.tables} {isZh ? "张表" : "tables"} · {paper.refs} {isZh ? "条参考文献" : "references"}
              </span>
            </div>

            <div className="paper-actions">
              <a
                href={pdfUrl}
                download={paper.file}
                className="site-pill-primary"
              >
                <Download size={14} aria-hidden="true" />
                <span>{isZh ? "下载 PDF" : "Download PDF"}</span>
              </a>
              <a
                href={pdfUrl}
                target="_blank"
                rel="noreferrer"
                className="site-pill-ghost"
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>{isZh ? "在新标签页打开" : "Open PDF"}</span>
              </a>
              <a
                href={revised
                  ? "https://github.com/puresky271/idiolect/tree/main/paper/revision"
                  : "https://github.com/puresky271/idiolect/tree/main/paper"}
                target="_blank"
                rel="noreferrer"
                className="site-pill-ghost"
              >
                <FileCode2 size={14} aria-hidden="true" />
                <span>{isZh ? "LaTeX 源码" : "LaTeX Source"}</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
              <button type="button" className="site-pill-ghost" onClick={copyBibtex}>
                {copiedBib ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
                <span>{copiedBib ? (isZh ? "已复制 BibTeX" : "Copied BibTeX") : "Copy BibTeX"}</span>
              </button>
            </div>
          </header>

          <div className="paper-toolbar">
            <SegmentedControl<PaperTab>
              value={tab}
              onChange={setTab}
              ariaLabel={isZh ? "阅读方式" : "Paper preview mode"}
              options={[
                { value: "pdf", label: isZh ? "PDF 预览" : "PDF Preview" },
                { value: "figures", label: paper.figureList.length + (isZh ? " 幅图" : " Figures") },
                { value: "summary", label: isZh ? "概要与引用" : "Summary & BibTeX" },
              ]}
            />
            <Link href="/#leaderboard" className="paper-link-inline">
              <span>{isZh ? "查看交互式实测榜单" : "Interactive Leaderboard"}</span>
              <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          </div>

          {tab === "pdf" && (
            <section className="paper-viewer-vessel" aria-label="Embedded technical report PDF">
              <div className="paper-viewer-bar">
                <div className="paper-viewer-bar-left">
                  <FileText size={14} aria-hidden="true" />
                  <span className="id-mono">{paper.file}</span>
                </div>
                <div className="paper-viewer-bar-right">
                  <a href={pdfUrl} target="_blank" rel="noreferrer" className="paper-link-inline">
                    <span>{isZh ? "全屏阅读" : "Full-screen PDF"}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </div>
              </div>
              <div className="paper-pdf-stage">
                <iframe
                  src={`${pdfUrl}#view=FitH`}
                  title={"idiolect — " + (isZh ? paper.labelZh : paper.label) + " PDF"}
                  className="paper-pdf-frame"
                />
              </div>
              <div className="paper-viewer-fallback">
                <span>
                  {isZh
                    ? "如果浏览器无法预览 PDF，请在新标签页打开，或查看本版图表与概要。"
                    : "If the preview is unavailable, open the PDF in a new tab or browse this edition’s figures and summary."}
                </span>
              </div>
            </section>
          )}

          {tab === "figures" && (
            <section className="paper-fig-grid" aria-label="Publication figures gallery">
              {paper.figureList.map((fig) => {
                const imgSrc = `${BASE_PATH}/paper/figures/${fig.file}`;
                return (
                  <article key={fig.id} className="paper-fig-card">
                    <div className="paper-fig-card-head">
                      <span className="id-mono paper-fig-kicker">
                        {isZh ? fig.labelZh : fig.labelEn}
                      </span>
                      <button
                        type="button"
                        className="paper-fig-zoom-btn"
                        onClick={() => setLightbox(fig)}
                        aria-label={isZh ? "放大查看图表" : "Enlarge figure"}
                      >
                        <Maximize2 size={13} aria-hidden="true" />
                        <span>{isZh ? "放大" : "Zoom"}</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      className="paper-fig-matte"
                      onClick={() => setLightbox(fig)}
                      aria-label={isZh ? fig.titleZh : fig.titleEn}
                    >
                      <img src={imgSrc} alt={isZh ? fig.titleZh : fig.titleEn} loading="lazy" />
                    </button>
                    <h2 className="paper-fig-title">{isZh ? fig.titleZh : fig.titleEn}</h2>
                    <p className="paper-fig-caption">{isZh ? fig.captionZh : fig.captionEn}</p>
                  </article>
                );
              })}
            </section>
          )}

          {tab === "summary" && (
            <section className="paper-summary-grid" aria-label="Paper summary and citation">
              {revised ? <RevisionSummary isZh={isZh} /> : <OriginalSummary isZh={isZh} />}
              <div className="paper-side-col">
                {revised ? <RevisionNotes isZh={isZh} /> : <OriginalNotes isZh={isZh} />}
                <div className="paper-card">
                  <div className="paper-bib-head">
                    <span className="paper-card-kicker id-mono">BibTeX</span>
                    <button type="button" className="id-btn" onClick={copyBibtex}>
                      {copiedBib ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}
                      <span>{copiedBib ? (isZh ? "已复制" : "Copied") : "Copy"}</span>
                    </button>
                  </div>
                  <pre className="id-code-well" style={{ margin: 0 }}>{bibtex}</pre>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {lightbox && (
        <div
          className="paper-lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={isZh ? lightbox.titleZh : lightbox.titleEn}
          onClick={() => setLightbox(null)}
        >
          <div className="paper-lightbox-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="paper-lightbox-head">
              <div>
                <div className="id-mono paper-fig-kicker">
                  {isZh ? lightbox.labelZh : lightbox.labelEn}
                </div>
                <div className="paper-lightbox-title">
                  {isZh ? lightbox.titleZh : lightbox.titleEn}
                </div>
              </div>
              <button
                type="button"
                className="site-icon-pill"
                onClick={() => setLightbox(null)}
                aria-label={isZh ? "关闭放大视图" : "Close preview"}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="paper-lightbox-matte">
              <img
                src={`${BASE_PATH}/paper/figures/${lightbox.file}`}
                alt={isZh ? lightbox.titleZh : lightbox.titleEn}
              />
            </div>
            <p className="paper-fig-caption" style={{ margin: 0 }}>
              {isZh ? lightbox.captionZh : lightbox.captionEn}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
