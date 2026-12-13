import React from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Eye, Download, Quote, ArrowUpRight, FileCheck } from "lucide-react";
import type { Article, ArticleAuthor, ResearchCluster } from "@prisma/client";

type ArticleWithRelations = Article & {
  authors: ArticleAuthor[];
  cluster: ResearchCluster | null;
};

interface ArticleCardProps {
  article: ArticleWithRelations;
  featured?: boolean;
}

export function ArticleCard({ article, featured = false }: ArticleCardProps) {
  return (
    <div className={`card-academic group flex flex-col p-6 h-full relative ${featured ? 'border-secondary/40 shadow-lg' : ''}`}>
      {featured && (
        <div className="absolute -top-3 left-6 bg-secondary text-white text-[10px] font-work font-bold uppercase tracking-wider px-2.5 py-0.5 rounded shadow-sm flex items-center gap-1">
          <FileCheck className="w-3 h-3" /> Featured Paper
        </div>
      )}

      <div className="flex items-center justify-between gap-2 mb-4 mt-1">
        {/* Cluster Badge */}
        <Link
          href={`/browse?cluster=${article.cluster?.slug || ''}`}
          className="tag bg-surface-low text-primary text-[11px] font-semibold group-hover:bg-primary group-hover:text-white transition-colors"
        >
          {article.cluster?.name || 'General'}
        </Link>
        <span className="text-text-muted text-[11px] font-work font-medium uppercase tracking-wider">
          {article.articleType?.replace(/_/g, " ") || 'Research Article'}
        </span>
      </div>

      <Link href={`/article/${encodeURIComponent(article.doi || article.id)}`} className="block group/link mb-4 flex-1">
        <h3 className="heading-md text-primary group-hover/link:text-secondary transition-colors mb-2.5 line-clamp-2 font-serif">
          {article.title}
        </h3>
        <p className={`body-sm text-text-secondary ${featured ? 'line-clamp-4' : 'line-clamp-3'} leading-relaxed`}>
          {article.abstract}
        </p>
      </Link>

      <div className="mt-auto pt-4 border-t border-surface-dim/50 flex flex-col gap-3">
        {/* Authors */}
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          {article.authors?.slice(0, 3).map((author, idx) => (
            <span key={author.id || idx} className="text-xs text-primary font-medium flex items-center">
              {author.name}
              {idx < Math.min((article.authors?.length || 0) - 1, 2) && <span className="text-text-muted ml-2">&bull;</span>}
            </span>
          ))}
          {(article.authors?.length || 0) > 3 && (
            <span className="text-xs text-text-muted font-medium italic">
              + {(article.authors?.length || 0) - 3} more
            </span>
          )}
        </div>

        {/* Metrics & Date */}
        <div className="flex items-center justify-between pt-1 text-xs text-text-muted font-work">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1" title="Views">
              <Eye className="w-3.5 h-3.5 text-secondary" />
              {(article.viewCount || 0).toLocaleString()}
            </span>
            <span className="flex items-center gap-1" title="Downloads">
              <Download className="w-3.5 h-3.5 text-secondary" />
              {(article.downloadCount || 0).toLocaleString()}
            </span>
            {(article.citationCount || 0) > 0 && (
              <span className="flex items-center gap-1" title="Citations">
                <Quote className="w-3.5 h-3.5 text-secondary" />
                {article.citationCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span>
              {article.publishedAt ? format(new Date(article.publishedAt), "MMM yyyy") : '2026'}
            </span>
            <Link
              href={`/article/${encodeURIComponent(article.doi || article.id)}`}
              className="text-secondary hover:text-primary transition-colors p-1"
              title="View Article"
            >
              <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
