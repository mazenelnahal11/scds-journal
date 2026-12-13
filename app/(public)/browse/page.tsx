"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc";
import { ArticleCard } from "@/components/article-card";
import { Search, Filter, Loader2, X } from "lucide-react";

const ARTICLE_TYPES = [
  "RESEARCH_ARTICLE", "REVIEW_ARTICLE", "SHORT_COMMUNICATION",
  "CASE_STUDY", "EDITORIAL", "TECHNICAL_NOTE"
] as const;

export default function BrowsePage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // State from URL
  const initQuery = searchParams.get("q") || "";
  const initCluster = searchParams.get("cluster") || "";
  const initType = searchParams.get("type") || "";
  const initPage = Math.max(1, parseInt(searchParams.get("page") || "1") || 1);

  const [query, setQuery] = useState(initQuery);
  const [searchInput, setSearchInput] = useState(initQuery);
  const [clusterId, setClusterId] = useState(initCluster);
  const [articleType, setArticleType] = useState<string>(initType);
  const [page, setPage] = useState(initPage);

  // Update URL function
  const updateUrl = (newQuery: string, newCluster: string, newType: string, newPage: number) => {
    const params = new URLSearchParams();
    if (newQuery) params.set("q", newQuery);
    if (newCluster) params.set("cluster", newCluster);
    if (newType) params.set("type", newType);
    if (newPage > 1) params.set("page", newPage.toString());

    router.push(`/browse?${params.toString()}`);
  };

  // Sync state back from URL
  useEffect(() => {
    setSearchInput(searchParams.get("q") || "");
    setQuery(searchParams.get("q") || "");
    setClusterId(searchParams.get("cluster") || "");
    setArticleType(searchParams.get("type") || "");
    setPage(Math.max(1, parseInt(searchParams.get("page") || "1") || 1));
  }, [searchParams]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    updateUrl(searchInput, clusterId, articleType, 1);
  };

  const handleFilterChange = (type: "cluster" | "type", value: string) => {
    setPage(1);
    if (type === "cluster") updateUrl(query, value, articleType, 1);
    if (type === "type") updateUrl(query, clusterId, value, 1);
  };

  const clearFilters = () => {
    setSearchInput("");
    updateUrl("", "", "", 1);
  };

  // Data fetching
  const { data: clusters, isPending: clustersPending } = trpc.clusters.getAll.useQuery();
  const { data, isLoading, isFetching, error, refetch } = trpc.articles.search.useQuery(
    {
      query: query || undefined,
      clusterId: clusters?.find(cluster => cluster.id === clusterId || cluster.slug === clusterId)?.id,
      articleType: ARTICLE_TYPES.find(type => type === articleType),
      page,
      limit: 12,
    },
    { enabled: !clusterId || !clustersPending, placeholderData: (previous) => previous },
  );

  return (
    <div className="bg-surface min-h-screen pb-20">
      {/* Header */}
      <div className="bg-primary text-text-on-dark pt-12 pb-24 relative overflow-hidden">
         <div className="absolute inset-0 copper-wire-bg opacity-20"></div>
         <div className="container-page relative z-10">
           <h1 className="display-lg mb-4">Browse Research</h1>
           <p className="body-lg text-surface/80 max-w-2xl">
             Explore our open-access archive spanning computing algorithms,
             system architectures, and cutting-edge data science methodologies.
           </p>
         </div>
      </div>

      <div className="container-page relative z-20 -mt-12">
        {/* Search Bar */}
        <div className="bg-surface rounded sharp shadow-xl p-4 md:p-6 mb-8 border border-surface-dim">
          <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted w-5 h-5" />
              <input
                type="text"
                placeholder="Search by title, abstract, or keywords..."
                aria-label="Search published articles"
                className="input-field !pl-12 !h-12 text-lg"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary h-12 px-8">
              Search
            </button>
          </form>

          {/* Filters */}
          <div className="flex flex-col md:flex-row gap-4 mt-4 pt-4 border-t border-surface-dim/40">
            <div className="flex items-center gap-2 text-sm font-medium text-text-secondary mr-2">
              <Filter className="w-4 h-4" /> Filters:
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
              <select
                className="input-field !py-2 !text-sm"
                value={clusterId}
                aria-label="Filter by research cluster"
                onChange={(e) => handleFilterChange("cluster", e.target.value)}
              >
                <option value="">All Research Clusters</option>
                {clusters?.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <select
                className="input-field !py-2 !text-sm"
                value={articleType}
                aria-label="Filter by article type"
                onChange={(e) => handleFilterChange("type", e.target.value)}
              >
                <option value="">All Article Types</option>
                {ARTICLE_TYPES.map(t => (
                  <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
                ))}
              </select>
            </div>

            {(query || clusterId || articleType) && (
              <button
                onClick={clearFilters}
                className="btn bg-surface-dim hover:bg-surface-dark text-text-secondary h-10 md:w-auto"
              >
                <X className="w-4 h-4 mr-1" /> Clear
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="heading-md text-primary">
            {isLoading ? "Searching..." : `${data?.total || 0} Results Found`}
          </h2>
          {isFetching && !isLoading && (
            <div className="flex items-center text-sm text-text-muted">
              <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Updating...
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[1,2,3,4,5,6,7,8].map(i => (
              <div key={i} className="h-64 bg-surface-dim animate-pulse rounded sharp"></div>
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="text-center py-16 bg-surface-card rounded-lg border border-surface-dim">
            <h2 className="heading-md mb-3">Articles temporarily unavailable</h2>
            <p className="body-md text-text-secondary mb-6">We could not load the research collection. Please try again shortly.</p>
            <button className="btn btn-secondary" onClick={() => refetch()}>Try again</button>
          </div>
        ) : data?.articles.length === 0 ? (
          <div className="text-center py-24 bg-surface-dim rounded sharp">
             <Search className="w-12 h-12 text-text-muted mx-auto mb-4 opacity-50" />
             <h3 className="heading-md text-primary mb-2">No research papers found</h3>
             <p className="text-text-secondary">Try adjusting your search query or removing filters.</p>
             <button onClick={clearFilters} className="mt-6 text-secondary hover:underline font-medium">
               Clear all filters
             </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {data?.articles.map(article => (
                <ArticleCard key={article.id} article={article} />
              ))}
            </div>

            {/* Pagination */}
            {data && data.totalPages > 1 && (
              <div className="flex justify-center mt-12 gap-2">
                <button
                  onClick={() => updateUrl(query, clusterId, articleType, page - 1)}
                  disabled={page === 1}
                  className="btn bg-surface-dim disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="flex items-center px-4 font-medium text-primary">
                  Page {page} of {data.totalPages}
                </span>
                <button
                  onClick={() => updateUrl(query, clusterId, articleType, page + 1)}
                  disabled={page === data.totalPages}
                  className="btn bg-surface-dim disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
