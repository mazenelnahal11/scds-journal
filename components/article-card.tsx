import React from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Eye, Download, Quote, ChevronRight } from "lucide-react";
import type { Article, ArticleAuthor, ResearchCluster } from "@prisma/client";

type ArticleWithRelations = Article & {
  authors: ArticleAuthor[];
  cluster: ResearchCluster;
};

interface ArticleCardProps {
  article: ArticleWithRelations;
  featured?: boolean;
}

export function ArticleCard({ article, featured = false }: ArticleCardProps) {
  return (
    <div className={`article-card group flex flex-col ${featured ? 'border-primary ring-1 ring-primary/20' : ''}`}>
      <div className="flex items-center gap-3 mb-3">
        {/* Cluster Badge */}
        <Link 
          href={`/browse?cluster=${article.cluster.slug}`}
          className="tag tag-primary !text-[11px] group-hover:bg-primary group-hover:text-text-on-dark transition-colors"
        >
          {article.cluster.name}
        </Link>
        <span className="text-text-muted text-xs font-medium uppercase font-work tracking-wider">
          {article.articleType.replace(/_/g, " ")}
        </span>
      </div>

      <Link href={`/article/${encodeURIComponent(article.doi)}`} className="block group/link mb-4 flex-1">
        <h3 className={`heading-md text-primary group-hover/link:text-secondary transition-colors mb-2 line-clamp-2`}>
          {article.title}
        </h3>
        <p className={`body-sm text-text-secondary ${featured ? 'line-clamp-4' : 'line-clamp-3'}`}>
          {article.abstract}
        </p>
      </Link>

      <div className="mt-auto pt-4 border-t border-surface-dim/40 flex flex-col gap-4">
        {/* Authors */}
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          {article.authors.slice(0, 3).map((author, idx) => (
            <span key={author.id} className="text-xs text-primary font-medium flex items-center">
              {author.name}
              {idx < Math.min(article.authors.length - 1, 2) && <span className="text-text-muted ml-2">&bull;</span>}
            </span>
          ))}
          {article.authors.length > 3 && (
            <span className="text-xs text-text-muted font-medium italic">
              + {article.authors.length - 3} more
            </span>
          )}
        </div>

        {/* Metrics & Date */}
        <div className="flex items-center justify-between mt-1">
          <div className="flex items-center gap-4 text-text-muted text-xs font-work">
            <span className="flex items-center gap-1.5" title="Views">
              <Eye className="w-3.5 h-3.5" />
              {article.viewCount.toLocaleString()}
            </span>
            <span className="flex items-center gap-1.5" title="Downloads">
              <Download className="w-3.5 h-3.5" />
              {article.downloadCount.toLocaleString()}
            </span>
            <span className="flex items-center gap-1.5" title="Citations">
              <Quote className="w-3.5 h-3.5" />
              {article.citationCount.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted font-work">
              {format(new Date(article.publishedAt), "MMM d, yyyy")}
            </span>
            <Link 
              href={`/article/${encodeURIComponent(article.doi)}`}
              className="text-secondary bg-surface-dim hover:bg-secondary hover:text-text-on-dark p-1.5 rounded transition-colors"
              title="Read Article"
            >
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
