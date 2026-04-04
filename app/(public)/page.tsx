import React from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { ArticleCard } from "@/components/article-card";
import { ArrowRight, BookOpen, Brain, Database, Shield, Monitor, Eye, Cloud, Dna, Code } from "lucide-react";
import { FadeIn, FadeInScale } from "@/components/ui/animations";

const iconMap: Record<string, React.ReactNode> = {
  brain: <Brain className="w-8 h-8 md:w-10 md:h-10 text-secondary" />,
  database: <Database className="w-8 h-8 md:w-10 md:h-10 text-secondary" />,
  shield: <Shield className="w-8 h-8 md:w-10 md:h-10 text-secondary" />,
  code: <Code className="w-8 h-8 md:w-10 md:h-10 text-secondary" />,
  monitor: <Monitor className="w-8 h-8 md:w-10 md:h-10 text-secondary" />,
  eye: <Eye className="w-8 h-8 md:w-10 md:h-10 text-secondary" />,
  cloud: <Cloud className="w-8 h-8 md:w-10 md:h-10 text-secondary" />,
  dna: <Dna className="w-8 h-8 md:w-10 md:h-10 text-secondary" />,
};

// Next.js Server Component
export default async function Homepage() {
  // Fetch data directly on the server concurrently!
  const [featuredArticles, latestIssue, clusters] = await Promise.all([
    db.article.findMany({
      take: 4,
      orderBy: { viewCount: "desc" },
      include: {
        authors: { orderBy: { order: "asc" } },
        cluster: true,
      },
    }),
    db.issue.findFirst({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      include: {
        volume: true,
        articles: {
          include: {
            authors: { orderBy: { order: "asc" } },
            cluster: true,
          },
        },
      },
    }),
    db.researchCluster.findMany({
      include: { _count: { select: { articles: true } } },
      orderBy: { sortOrder: "asc" }
    })
  ]);

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-primary pt-20 pb-20 md:pt-32 md:pb-32">
        <div className="absolute inset-0 copper-wire-bg opacity-30"></div>
        <div className="container-page relative z-10 flex flex-col items-center text-center">
          <FadeIn delay={0}>
            <div className="flex items-center gap-3 mb-8 bg-surface/10 py-2 px-4 rounded-full border border-secondary/30 backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-secondary animate-pulse"></span>
              <span className="text-secondary tracking-widest uppercase text-xs font-bold font-work">Now Publishing Volume 2, Issue 1</span>
            </div>
          </FadeIn>
          
          <FadeIn as="h1" delay={0.1} className="display-xl text-text-on-dark max-w-4xl mx-auto leading-[1.1] mb-6 text-shadow-dark">
            Advance Your Research in <span className="text-secondary italic text-shadow-copper">Computing & Data Science</span>
          </FadeIn>
          
          <FadeIn as="p" delay={0.2} className="body-lg text-text-on-dark/80 max-w-2xl mx-auto mb-10 text-shadow-dark">
            SCDS Journal is a peer-reviewed, open-access publication platform committed to disseminating cutting-edge computing research from Badya University and globally.
          </FadeIn>
          
          <FadeIn delay={0.3} className="flex flex-col sm:flex-row items-center gap-4">
            <Link href="/browse" className="btn btn-secondary w-full sm:w-auto h-12 px-8 text-base shadow-lg shadow-secondary/20 hover:-translate-y-0.5 transition-transform">
              Browse Articles
            </Link>
            <Link href="/auth/register" className="btn bg-surface/10 border-surface/20 text-text-on-dark hover:bg-surface/20 w-full sm:w-auto h-12 px-8 text-base shadow-lg transition-transform hover:-translate-y-0.5">
              Submit Manuscript
            </Link>
          </FadeIn>
        </div>
      </section>

      {/* Featured Articles Section */}
      <section className="py-20 md:py-28 bg-surface">
        <div className="container-page">
          <div className="flex flex-col md:flex-row items-start md:items-end justify-between mb-12 gap-6">
            <div className="max-w-2xl">
              <h2 className="display-sm text-primary mb-4">Featured Research</h2>
              <p className="body-md text-text-secondary">
                Explore our most impactful and highly-read articles pushing the boundaries of technology and informatics.
              </p>
            </div>
            <Link href="/browse" className="flex items-center gap-2 text-secondary font-work font-bold uppercase tracking-wider text-sm hover:text-secondary-dark transition-colors group">
              View All Publications
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredArticles?.map((article: any, idx) => (
              <FadeIn delay={idx * 0.1} key={article.id} className="h-full">
                <ArticleCard article={{...article, issue: null, citations: []} as any} featured={idx === 0} />
              </FadeIn>
            ))}
          </div>
        </div>
      </section>

      {/* Research Clusters */}
      <section className="py-20 md:py-32 bg-surface-dim relative border-y border-surface-dim/40">
        <div className="container-page">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="display-md text-primary mb-6">Research Clusters</h2>
            <p className="body-lg text-text-secondary">
              Discover articles organized across our core strategic domains of computing research.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {clusters?.map((cluster, idx) => (
              <FadeInScale key={cluster.id} delay={idx * 0.05}>
                <Link 
                  href={`/browse?cluster=${cluster.slug}`}
                  className="bg-surface group p-8 rounded sharp shadow-card hover:shadow-card-hover transition-all flex flex-col items-center text-center h-full border border-transparent hover:border-secondary/20"
                >
                  <div className="bg-surface-dim w-20 h-20 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-primary/5 transition-transform">
                    {iconMap[cluster.iconKey as string] || <BookOpen className="w-10 h-10 text-secondary" />}
                  </div>
                  <h3 className="heading-md text-primary group-hover:text-secondary transition-colors mb-2">
                    {cluster.name}
                  </h3>
                  <span className="mt-auto tag bg-surface-dim group-hover:bg-secondary/10 group-hover:text-secondary transition-colors">
                    {cluster._count.articles} Articles
                  </span>
                </Link>
              </FadeInScale>
            ))}
          </div>
        </div>
      </section>

      {/* Latest Issue Highlight */}
      {latestIssue && (
        <section className="py-20 md:py-32 bg-surface overflow-hidden">
          <div className="container-page">
            <div className="bg-primary rounded lg:rounded-none relative -mx-4 sm:mx-0 px-6 py-12 md:p-16 lg:p-20 overflow-hidden shadow-2xl">
              <div className="absolute top-0 right-0 w-96 h-96 bg-secondary/20 blur-[100px] rounded-full pointer-events-none translate-x-1/3 -translate-y-1/3"></div>
              
              <div className="relative z-10 flex flex-col lg:flex-row gap-12 lg:items-center justify-between">
                <div className="max-w-xl">
                  <span className="tag text-secondary bg-secondary/10 border-secondary/30 mb-6 inline-block">
                    Current Issue
                  </span>
                  <h2 className="display-md text-text-on-dark mb-4">
                    Volume {latestIssue.volume?.number}, Issue {latestIssue.number}
                  </h2>
                  <h3 className="heading-lg text-text-on-dark/90 italic mb-6">
                    {latestIssue.title}
                  </h3>
                  <p className="body-lg text-text-on-dark/70 mb-8">
                    Explore the latest peer-reviewed research papers, case studies, and reviews directly from the SCDS community.
                  </p>
                  <Link href="/issue/current" className="btn btn-secondary h-12 px-8 inline-flex cursor-pointer transition-transform hover:-translate-y-1">
                    Read the Full Issue
                  </Link>
                </div>
                
                <div className="flex-1 w-full max-w-md bg-surface p-6 rounded sharp shadow-xl border border-surface-dim/20 lg:rotate-2">
                  <h4 className="font-work font-bold text-sm uppercase tracking-wider text-text-muted mb-4 border-b border-surface-dim/50 pb-4">In This Issue</h4>
                  <div className="space-y-4">
                    {latestIssue.articles.slice(0, 3).map((article: any) => (
                      <Link href={`/article/${encodeURIComponent(article.doi as string)}`} key={article.id} className="block group">
                        <h5 className="heading-sm text-primary group-hover:text-secondary line-clamp-2 transition-colors mb-1">
                          {article.title}
                        </h5>
                        <p className="text-xs text-text-muted truncate">
                          {article.authors.map((a: any) => a.name).join(", ")}
                        </p>
                      </Link>
                    ))}
                    {latestIssue.articles.length > 3 && (
                      <Link href="/issue/current" className="block text-sm text-secondary font-medium pt-2 hover:underline">
                        + {latestIssue.articles.length - 3} more articles
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
