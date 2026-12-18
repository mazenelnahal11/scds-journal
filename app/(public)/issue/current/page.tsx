import { issueArticleOrder, publishedArticleFilter } from "@/lib/publication-filter";
import type { Prisma } from "@prisma/client";
import React from "react";
export const dynamic = "force-dynamic";
import Link from "next/link";
import { format } from "date-fns";
import { db } from "@/lib/db";
import { 
  FileText, 
  Download, 
  Calendar, 
  ArrowLeft, 
  Layers, 
  ArrowUpRight, 
  CheckCircle2,
  Bookmark
} from "lucide-react";
import { FadeIn } from "@/components/ui/animations";

export default async function CurrentIssuePage() {
  let issue: Prisma.IssueGetPayload<{ include: { volume: true; articles: { include: { authors: true; cluster: true } } } }> | null = null;
  let allIssues: Prisma.IssueGetPayload<{ include: { volume: true; _count: { select: { articles: true } } } }>[] = [];

  try {
    const [latestIssue, issuesList] = await Promise.all([
      db.issue.findFirst({
        where: { status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        include: {
          volume: true,
          articles: {
            where: publishedArticleFilter,
            include: {
              authors: { orderBy: { order: "asc" } },
              cluster: true,
            },
            orderBy: issueArticleOrder,
          },
        },
      }),
      db.issue.findMany({
        where: { status: "PUBLISHED" },
        orderBy: [{ volume: { number: "desc" } }, { number: "desc" }],
        include: {
          volume: true,
          _count: { select: { articles: { where: publishedArticleFilter } } },
        },
        take: 6,
      }),
    ]);

    if (latestIssue) issue = latestIssue;
    if (issuesList) allIssues = issuesList;
  } catch (err) {
    console.warn("Current issue fetch fallback:", (err as Error).message);
  }

  if (!issue) return (
    <div className="container-page py-24 max-w-3xl text-center">
      <h1 className="display-md mb-4">Current issue unavailable</h1>
      <p className="body-lg text-text-secondary mb-8">There is no published issue available to display right now. Please check back shortly or explore the article collection.</p>
      <Link href="/browse" className="btn btn-primary">Browse articles</Link>
    </div>
  );
  const currentIssue = issue;

  return (
    <div className="w-full bg-surface min-h-screen pb-24">
      {/* ─── 1. ISSUE HEADER BANNER ─── */}
      <section className="bg-primary text-white pt-32 pb-16 relative overflow-hidden hero-mesh-gradient">
        <div className="absolute inset-0 pattern-grid opacity-10 pointer-events-none"></div>
        <div className="container-page relative z-10">
          <div className="flex items-center gap-2 text-xs text-white/60 mb-6 font-work">
            <Link href="/" className="hover:text-white flex items-center gap-1 transition-colors">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
            </Link>
            <span>/</span>
            <span className="text-secondary-light font-semibold uppercase">Current Issue</span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded glass-pill text-secondary-light text-xs font-work font-bold uppercase tracking-wider mb-4">
                <Bookmark className="w-3.5 h-3.5" />
                Volume {currentIssue.volume?.number || 1}, Issue {currentIssue.number} ({currentIssue.volume?.year || 2026})
              </div>

              <h1 className="display-md text-white mb-4 font-serif leading-tight">
                {currentIssue.title}
              </h1>

              <p className="body-lg text-white/80 leading-relaxed mb-6">
                {currentIssue.description || "The authoritative compilation of peer-reviewed articles published by Badya University School of Computing & Data Science."}
              </p>

              <div className="flex flex-wrap items-center gap-6 text-xs text-white/70 font-work">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-secondary-light" />
                  <span>Published: {format(new Date(currentIssue.publishedAt || new Date()), "MMMM d, yyyy")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-secondary-light" />
                  <span>{currentIssue.articles?.length || 0} Peer-Reviewed Articles</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-secondary-light" />
                  <span>Open Access (CC-BY 4.0)</span>
                </div>
              </div>
            </div>

            <div className="card-academic bg-white/10 border border-white/20 text-white p-6 rounded-lg backdrop-blur-md shrink-0 lg:w-72">
              <span className="text-[11px] font-work uppercase tracking-wider text-secondary-light font-bold block mb-2">
                Journal Metadata
              </span>
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-white/60 block">Publisher:</span>
                  <span className="font-semibold text-white">Badya University</span>
                </div>
                <div>
                  <span className="text-white/60 block">Faculty:</span>
                  <span className="font-semibold text-white">School of Computing & Data Science</span>
                </div>
                <div>
                  <span className="text-white/60 block">Format:</span>
                  <span className="font-semibold text-white">Online Open Access (PDF & HTML)</span>
                </div>
              </div>

              <Link 
                href="/dashboard/submit" 
                className="btn btn-primary w-full h-10 text-xs font-semibold mt-6 shadow-md"
              >
                Submit to Next Issue
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 2. TABLE OF CONTENTS / ARTICLES IN THIS ISSUE ─── */}
      <section className="py-16">
        <div className="container-page">
          <div className="flex flex-col lg:flex-row gap-12">
            {/* Main Articles List */}
            <div className="flex-1">
              <div className="flex items-center justify-between pb-6 border-b border-surface-dim/60 mb-8">
                <div>
                  <h2 className="heading-xl text-primary font-serif">Table of Contents</h2>
                  <p className="body-sm text-text-secondary">
                    Articles published in Volume {currentIssue.volume?.number || 1}, Issue {currentIssue.number}
                  </p>
                </div>
                <span className="tag bg-surface-low text-primary text-xs font-semibold px-3 py-1">
                  {currentIssue.articles?.length || 0} Articles
                </span>
              </div>

              <div className="space-y-6">
                {currentIssue.articles?.map((article, index: number) => (
                  <FadeIn key={article.id || index} delay={index * 0.05}>
                    <div className="card-academic p-6 flex flex-col md:flex-row md:items-start justify-between gap-6 hover:border-secondary/40 transition-all">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="tag bg-surface-low text-primary text-[10px] font-semibold">
                            {article.cluster?.name || "Computing & Data Science"}
                          </span>
                          <span className="text-text-muted text-[11px] font-work uppercase tracking-wider">
                            {article.articleType?.replace(/_/g, " ") || "Research Article"}
                          </span>
                        </div>

                        <Link 
                          href={`/article/${encodeURIComponent(article.doi || article.id)}`}
                          className="block group"
                        >
                          <h3 className="heading-md text-primary group-hover:text-secondary transition-colors mb-2 font-serif">
                            {article.title}
                          </h3>
                        </Link>

                        <p className="body-sm text-text-secondary mb-4 line-clamp-2 leading-relaxed">
                          {article.abstract}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-primary font-medium mb-3">
                          {article.authors?.map((author, aIdx: number) => (
                            <span key={aIdx} className="flex items-center">
                              {author.name}
                              {author.affiliation && (
                                <span className="text-text-muted font-normal ml-1">({author.affiliation})</span>
                              )}
                              {aIdx < (article.authors.length - 1) && <span className="text-text-muted ml-2">&bull;</span>}
                            </span>
                          ))}
                        </div>

                        {article.doi && (
                          <div className="text-[11px] font-mono text-secondary">
                            DOI: {article.doi}
                          </div>
                        )}
                      </div>

                      <div className="flex md:flex-col items-center md:items-end justify-between md:justify-start gap-3 shrink-0 pt-2 border-t md:border-t-0 border-surface-dim/40">
                        <Link 
                          href={`/article/${encodeURIComponent(article.doi || article.id)}`}
                          className="btn btn-primary h-9 px-4 text-xs font-semibold"
                        >
                          Read Article
                        </Link>
                        <Link 
                          href={`/api/download?doi=${encodeURIComponent(article.doi || '')}`}
                          className="btn btn-secondary h-9 px-3 text-xs flex items-center gap-1.5"
                          title="Download PDF"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </Link>
                      </div>
                    </div>
                  </FadeIn>
                ))}
              </div>
            </div>

            {/* Sidebar — Other Volumes & Issues */}
            <div className="w-full lg:w-80 shrink-0">
              <div className="card-academic p-6 sticky top-28">
                <div className="flex items-center gap-2 mb-4 pb-3 border-b border-surface-dim/50">
                  <Layers className="w-4 h-4 text-secondary" />
                  <h3 className="heading-sm text-primary font-serif">Issues Archive</h3>
                </div>

                <div className="space-y-3 mb-6">
                  {allIssues && allIssues.length > 0 ? (
                    allIssues.map((iss) => (
                      <Link 
                        key={iss.id}
                        href={`/issue/${iss.id}`}
                        className={`block p-3 rounded text-xs transition-colors ${
                          iss.id === currentIssue.id 
                            ? "bg-primary text-white font-semibold" 
                            : "hover:bg-surface-low text-primary"
                        }`}
                      >
                        <div className="font-work font-bold uppercase tracking-wider">
                          Vol. {iss.volume?.number}, Issue {iss.number}
                        </div>
                        <div className={`text-[11px] mt-0.5 ${iss.id === currentIssue.id ? "text-white/70" : "text-text-muted"}`}>
                          {iss.title || `${iss._count?.articles || 0} Articles`}
                        </div>
                      </Link>
                    ))
                  ) : (
                    <div className="text-xs text-text-muted">
                      No previous archived volumes.
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-surface-dim/50">
                  <Link 
                    href="/browse" 
                    className="flex items-center justify-between text-xs font-work font-bold text-secondary hover:text-primary transition-colors"
                  >
                    <span>Browse All Publications</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
