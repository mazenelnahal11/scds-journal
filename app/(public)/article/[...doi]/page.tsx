import React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  Eye,
  Download,
  Quote,
  ArrowLeft,
  BookOpen,
  ChevronRight,
} from "lucide-react";
import { getPublicArticle } from "@/lib/publications";
import { serializeJsonLd } from "@/lib/seo";
import { parseJsonArray } from "@/lib/sql-helpers";
import { ArticleActions } from "./ArticleActions";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ doi: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const decodedDoi = (await params).doi.join("/");
  const { article, unavailable } = await getPublicArticle(decodedDoi);

  if (unavailable)
    return {
      title: "Article temporarily unavailable",
      robots: { index: false },
    };
  if (!article) return { title: "Article Not Found | SCDS Journal" };

  return {
    title: `${article.title} | SCDS Journal`,
    description: article.abstract.substring(0, 160) + "...",
    openGraph: {
      title: article.title,
      description: article.abstract.substring(0, 160) + "...",
      type: "article",
      publishedTime: article.publishedAt.toISOString(),
      authors: article.authors.map((a) => a.name),
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.abstract.substring(0, 160) + "...",
    },
  };
}

export default async function ArticleDetailPageServer({ params }: Props) {
  const decodedDoi = (await params).doi.join("/");
  const { article, unavailable } = await getPublicArticle(decodedDoi);

  if (unavailable)
    return (
      <div className="container-page py-24 text-center">
        <h1 className="display-sm mb-4">Article temporarily unavailable</h1>
        <p className="body-md mb-8">
          We could not load this article. Please try again shortly.
        </p>
        <Link href="/browse" className="btn btn-secondary">
          Browse articles
        </Link>
      </div>
    );
  if (!article) notFound();

  const canonicalArticleUrl = new URL(
    `/article/${encodeURIComponent(article.doi || article.id)}`,
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  ).toString();
  const articleLink = article.doi
    ? `https://doi.org/${article.doi}`
    : canonicalArticleUrl;

  // Generate Google Scholar JSON-LD Schema
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ScholarlyArticle",
    headline: article.title,
    description: article.abstract,
    datePublished: article.publishedAt.toISOString(),
    publisher: {
      "@type": "Organization",
      name: "School of Computing and Data Science, Badya University",
    },
    identifier: article.doi || undefined,
    url: canonicalArticleUrl,
    author: article.authors.map((author) => ({
      "@type": "Person",
      name: author.name,
      affiliation: {
        "@type": "Organization",
        name: author.affiliation || "Unknown",
      },
    })),
    keywords: parseJsonArray(article.keywords).join(", "),
  };

  return (
    <div className="bg-surface min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      {/* Top Bar Navigation */}
      <div className="bg-surface-dim border-b border-surface-dim/40 py-3">
        <div className="container-page flex items-center gap-2 text-sm text-text-muted font-work">
          <Link
            href="/browse"
            className="hover:text-secondary flex items-center gap-1"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Search
          </Link>
          <ChevronRight className="w-4 h-4 mx-2 text-surface-dim/60" />
          <Link
            href={`/browse?cluster=${article.cluster?.slug || ""}`}
            className="hover:text-primary"
          >
            {article.cluster?.name || "General"}
          </Link>
          <ChevronRight className="w-4 h-4 mx-2 text-surface-dim/60" />
          <span className="truncate max-w-[200px] text-text-secondary">
            {article.doi || "Article"}
          </span>
        </div>
      </div>

      <article className="container-page py-12 md:py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-8 xl:col-span-9 flex flex-col">
            <div className="mb-8 border-b border-surface-dim/40 pb-8">
              <div className="flex flex-wrap items-center gap-3 mb-6">
                <span className="tag tag-primary !text-xs">
                  {article.articleType.replace(/_/g, " ")}
                </span>
                <span className="tag bg-surface-dim border-none !text-xs font-work">
                  {article.issue
                    ? `Vol ${article.issue.volume.number}, Issue ${article.issue.number}`
                    : "Online first"}
                </span>
                <span className="text-sm font-medium text-text-muted">
                  Published:{" "}
                  {format(new Date(article.publishedAt), "MMMM d, yyyy")}
                </span>
              </div>

              <h1 className="display-sm text-primary mb-6 leading-tight">
                {article.title}
              </h1>

              {/* Authors */}
              <div className="flex flex-col gap-4 bg-surface-dim/30 p-6 rounded sharp">
                <h3 className="font-work font-bold text-xs uppercase tracking-wider text-text-muted mb-2 border-b border-surface-dim/40 pb-2">
                  Authors
                </h3>
                <div className="flex flex-col gap-3">
                  {article.authors.map((author) => (
                    <div key={author.id} className="flex flex-col">
                      <span className="font-serif font-bold text-lg text-primary flex items-center gap-2">
                        {author.name}
                        {author.isCorresponding && (
                          <span className="bg-secondary/10 text-secondary text-[10px] uppercase font-work px-1.5 py-0.5 rounded tracking-wide">
                            Corresponding
                          </span>
                        )}
                      </span>
                      <span className="text-sm text-text-secondary">
                        {author.affiliation}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Abstract */}
            <div className="mb-12">
              <h2 className="heading-lg text-primary mb-6 flex items-center gap-3">
                <BookOpen className="w-5 h-5 text-secondary" /> Abstract
              </h2>
              <div className="body-lg text-text-secondary leading-relaxed bg-surface rounded p-1">
                {article.abstract.split("\n").map((paragraph, idx) => (
                  <p key={idx} className="mb-4">
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>

            {/* Keywords */}
            <div className="mb-12">
              <h3 className="font-work font-bold text-xs uppercase tracking-wider text-text-muted mb-4">
                Keywords
              </h3>
              <div className="flex flex-wrap gap-2">
                {parseJsonArray(article.keywords).map(
                  (keyword: string, idx: number) => (
                    <Link
                      key={idx}
                      href={`/browse?q=${encodeURIComponent(keyword)}`}
                      className="tag bg-surface-dim hover:bg-primary hover:text-text-on-dark transition-colors"
                    >
                      {keyword}
                    </Link>
                  ),
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 xl:col-span-3">
            <div className="sticky top-32 flex flex-col gap-6">
              {/* Embedded Client Component for interactivity */}
              <ArticleActions
                articleId={article.id}
                pdfUrl={article.pdfUrl}
                title={article.title}
                citation={`${article.authors.map((author) => author.name).join(", ")} (${article.publishedAt.getFullYear()}). ${article.title}. SCDS Journal. ${articleLink}`}
              />

              {/* Metrics */}
              <div className="bg-surface rounded sharp shadow-sm border border-surface-dim p-6">
                <h3 className="font-work font-bold text-xs uppercase tracking-wider text-text-muted mb-6 pb-2 border-b border-surface-dim text-center">
                  Article Metrics
                </h3>
                <div className="grid grid-cols-3 gap-2 text-center divide-x divide-surface-dim">
                  <div className="flex flex-col items-center">
                    <Eye className="w-5 h-5 text-secondary mb-2" />
                    <span className="font-bold text-xl text-primary">
                      {article.viewCount.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-text-muted uppercase font-work font-bold tracking-widest mt-1">
                      Views
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <Download className="w-5 h-5 text-secondary mb-2" />
                    <span className="font-bold text-xl text-primary">
                      {article.downloadCount.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-text-muted uppercase font-work font-bold tracking-widest mt-1">
                      Dwnlds
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <Quote className="w-5 h-5 text-secondary mb-2" />
                    <span className="font-bold text-xl text-primary">
                      {article.citationCount.toLocaleString()}
                    </span>
                    <span className="text-[10px] text-text-muted uppercase font-work font-bold tracking-widest mt-1">
                      Cites
                    </span>
                  </div>
                </div>
              </div>

              <div className="bg-surface-dim p-5 rounded sharp border border-surface-dim/40 break-words">
                <h3 className="font-work font-bold text-[10px] uppercase tracking-wider text-text-muted mb-1">
                  {article.doi ? "Digital Object Identifier (DOI)" : "Article link"}
                </h3>
                <a
                  href={articleLink}
                  target="_blank"
                  rel="noreferrer"
                  className="text-secondary hover:underline body-sm font-medium"
                >
                  {articleLink}
                </a>
              </div>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
