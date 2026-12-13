import { unstable_cache } from "next/cache";
import { loadHomepageData } from "@/lib/homepage-data";
import { CitationConcept } from "@/components/citation-concept";
import React from "react";
export const dynamic = "force-dynamic";
import Link from "next/link";
import { db } from "@/lib/db";
import { ArticleCard } from "@/components/article-card";
import {
  ArrowRight,
  BookOpen,
  Brain,
  Database,
  Shield,
  Monitor,
  Eye,
  Cloud,
  Dna,
  Code,
  Search,
  CheckCircle2,
  Sparkles,
  Globe2,
  Clock4,
  FileText,
  Award,
  Layers,
} from "lucide-react";
import { FadeIn, FadeInScale } from "@/components/ui/animations";

const clusterIconMap: Record<string, React.ReactNode> = {
  brain: <Brain className="w-7 h-7 text-secondary" />,
  database: <Database className="w-7 h-7 text-secondary" />,
  shield: <Shield className="w-7 h-7 text-secondary" />,
  code: <Code className="w-7 h-7 text-secondary" />,
  monitor: <Monitor className="w-7 h-7 text-secondary" />,
  eye: <Eye className="w-7 h-7 text-secondary" />,
  cloud: <Cloud className="w-7 h-7 text-secondary" />,
  dna: <Dna className="w-7 h-7 text-secondary" />,
};

const clusterKeywords: Record<string, string> = {
  "ai-ml": "Deep Learning • LLMs • Neural Networks • Robotics",
  "data-science": "Big Data Analytics • Data Mining • Visualization",
  cybersecurity: "Zero-Trust • Cryptography • Network Defense • Privacy",
  "software-engineering": "Distributed Systems • DevOps • Agile Architecture",
  hci: "UX Design • AR/VR Interfaces • Cognitive Computing",
  "computer-vision": "Image Processing • Object Recognition • Generative AI",
  "cloud-computing": "Serverless • Edge Computing • Kubernetes • IoT",
  bioinformatics: "Genomics • Molecular Modeling • Healthcare AI",
};

const readHomepage = unstable_cache(
  () => loadHomepageData(db),
  ["journal-home-v2"],
  { revalidate: 60, tags: ["journal-public"] },
);

export default async function Homepage() {
  let dataAvailable = false;
  let featuredArticles: Awaited<
    ReturnType<typeof loadHomepageData>
  >["articles"] = [];
  let latestIssue: Awaited<ReturnType<typeof loadHomepageData>>["issue"] = null;
  let clusters: Awaited<ReturnType<typeof loadHomepageData>>["clusters"] = [];
  try {
    const data = await readHomepage();
    featuredArticles = data.articles;
    latestIssue = data.issue;
    clusters = data.clusters;
    dataAvailable = true;
  } catch {
    console.warn("The public journal catalogue is temporarily unavailable.");
  }

  return (
    <div className="w-full">
      {/* ─── 1. HERO SECTION WITH ATMOSPHERIC LIGHTING & SEARCH ─── */}
      <section className="relative overflow-hidden hero-mesh-gradient text-text-on-dark pt-24 pb-24 md:pt-36 md:pb-36">
        {/* Subtle decorative grid overlay */}
        <div className="absolute inset-0 pattern-grid opacity-15 pointer-events-none"></div>
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-secondary/20 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-primary-dark/80 rounded-full blur-3xl pointer-events-none"></div>

        <div className="container-page relative z-10 flex flex-col items-center text-center">
          {/* Issue / Status Badge */}
          <FadeIn delay={0}>
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full glass-pill mb-8 text-xs font-work font-medium tracking-wide">
              <span className="w-2 h-2 rounded-full bg-secondary-light animate-pulse"></span>
              <span className="text-secondary-light font-semibold uppercase tracking-widest text-[11px]">
                {latestIssue
                  ? `Volume ${latestIssue.volume?.number || 1}, Issue ${latestIssue.number} • Now Published`
                  : "Official University Publication • Accepting Submissions"}
              </span>
            </div>
          </FadeIn>

          {/* Main Title */}
          <FadeIn
            as="h1"
            delay={0.1}
            className="display-lg text-text-on-dark max-w-5xl mx-auto leading-[1.1] mb-6 text-shadow-dark font-serif"
          >
            Advancing Global Research in <br className="hidden sm:inline" />
            <span className="copper-gradient-text italic">
              Computing & Data Science
            </span>
          </FadeIn>

          {/* Subtitle */}
          <FadeIn
            as="p"
            delay={0.2}
            className="body-lg text-text-on-dark/80 max-w-2xl mx-auto mb-10 text-shadow-dark"
          >
            The authoritative, open-access academic journal of{" "}
            <strong>Badya University</strong>. Publishing high-impact,
            peer-reviewed computational methodologies and innovations.
          </FadeIn>

          {/* Interactive Search Input */}
          <FadeIn delay={0.25} className="w-full max-w-2xl mx-auto mb-8">
            <form
              action="/browse"
              method="GET"
              className="relative flex items-center bg-white/10 backdrop-blur-md border border-white/20 rounded-lg p-1.5 shadow-2xl focus-within:border-secondary-light focus-within:ring-2 focus-within:ring-secondary/30 transition-all"
            >
              <Search className="w-5 h-5 text-white/60 ml-3 shrink-0" />
              <input
                type="text"
                name="q"
                placeholder="Search by keywords, title, author, or DOI..."
                aria-label="Search articles"
                className="w-full bg-transparent border-none text-white placeholder-white/50 text-sm px-3 py-2 outline-none"
              />
              <button
                type="submit"
                className="btn btn-primary h-10 px-6 text-xs font-semibold rounded shrink-0 shadow-md"
              >
                Search
              </button>
            </form>

            {/* Quick Topic Shortcuts */}
            <div className="flex flex-wrap items-center justify-center gap-2 mt-3 text-xs text-white/70">
              <span className="font-work text-white/50">Popular:</span>
              {[
                { name: "Artificial Intelligence", slug: "ai-ml" },
                { name: "Cybersecurity", slug: "cybersecurity" },
                { name: "Big Data Analytics", slug: "data-science" },
                { name: "Cloud Computing", slug: "cloud-computing" },
              ].map((topic) => (
                <Link
                  key={topic.slug}
                  href={`/browse?cluster=${topic.slug}`}
                  className="bg-white/5 hover:bg-white/15 px-2.5 py-1 rounded-full text-white/80 hover:text-white transition-colors border border-white/10 text-[11px]"
                >
                  {topic.name}
                </Link>
              ))}
            </div>
          </FadeIn>

          {/* Action Buttons */}
          <FadeIn
            delay={0.3}
            className="flex flex-col sm:flex-row items-center gap-4 mb-12"
          >
            <Link
              href="/browse"
              className="btn bg-secondary hover:bg-secondary-dark text-white w-full sm:w-auto h-12 px-8 text-sm shadow-xl shadow-secondary/25 hover:-translate-y-0.5 transition-all"
            >
              Browse Articles
            </Link>
            <Link
              href="/dashboard/submit"
              className="btn bg-white/10 border border-white/20 text-white hover:bg-white/20 w-full sm:w-auto h-12 px-8 text-sm backdrop-blur-sm transition-all hover:-translate-y-0.5"
            >
              Submit Your Manuscript
            </Link>
          </FadeIn>

          {/* Trust Badges */}
          <FadeIn
            delay={0.35}
            className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-8 pt-8 border-t border-white/10 w-full max-w-4xl text-left"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-secondary-light shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-white">Double-Blind Review</div>
                <div className="text-white/60 text-[11px]">
                  Strict Academic Rigor
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Globe2 className="w-5 h-5 text-secondary-light shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-white">100% Open Access</div>
                <div className="text-white/60 text-[11px]">
                  Free Worldwide Reach
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <FileText className="w-5 h-5 text-secondary-light shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-white">
                  Persistent Article Identifiers
                </div>
                <div className="text-white/60 text-[11px]">
                  Permanent Identifiers
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <Clock4 className="w-5 h-5 text-secondary-light shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-white">Editorial Workflow</div>
                <div className="text-white/60 text-[11px]">
                  Track Your Submission
                </div>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>
      {/* ─── 2. JOURNAL IMPACT & METRICS HIGHLIGHT BAR ─── */}
      <section className="py-12 bg-surface-low border-b border-surface-dim/60">
        <div className="container-page">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="stat-card p-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-work font-bold uppercase tracking-wider text-text-muted">
                  Faculty & Publisher
                </span>
                <Award className="w-5 h-5 text-secondary" />
              </div>
              <div className="text-2xl font-bold font-serif text-primary mb-1">
                Badya University
              </div>
              <div className="text-xs text-text-secondary">
                School of Computing & Data Science
              </div>
            </div>

            <div className="stat-card p-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-work font-bold uppercase tracking-wider text-text-muted">
                  Strategic Domains
                </span>
                <Layers className="w-5 h-5 text-secondary" />
              </div>
              <div className="text-2xl font-bold font-serif text-primary mb-1">
                {dataAvailable
                  ? `${clusters.length} Research Clusters`
                  : "Research Areas"}
              </div>
              <div className="text-xs text-text-secondary">
                Covering core computing frontiers
              </div>
            </div>

            <div className="stat-card p-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-work font-bold uppercase tracking-wider text-text-muted">
                  Licensing Standard
                </span>
                <Globe2 className="w-5 h-5 text-secondary" />
              </div>
              <div className="text-2xl font-bold font-serif text-primary mb-1">
                CC-BY 4.0 Open
              </div>
              <div className="text-xs text-text-secondary">
                Authors retain full copyright
              </div>
            </div>

            <div className="stat-card p-6">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-work font-bold uppercase tracking-wider text-text-muted">
                  Review Process
                </span>
                <Clock4 className="w-5 h-5 text-secondary" />
              </div>
              <div className="text-2xl font-bold font-serif text-primary mb-1">
                Peer Reviewed
              </div>
              <div className="text-xs text-text-secondary">
                Track each stage in your dashboard
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* ─── 3. STRATEGIC RESEARCH CLUSTERS SHOWCASE ─── */}
      <section className="py-20 md:py-28 bg-surface relative">
        <div className="container-page">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-4">
            <div className="max-w-2xl">
              <span className="text-secondary font-work font-bold uppercase tracking-wider text-xs block mb-2">
                Knowledge Taxonomy
              </span>
              <h2 className="display-sm text-primary mb-3">
                <span id="research-clusters" className="scroll-mt-28" />
                Research Clusters
              </h2>
              <p className="body-md text-text-secondary">
                Our journal publishes across eight core computing and data
                science specializations. Explore articles and submit work within
                your domain.
              </p>
            </div>
            <Link
              href="/browse"
              className="inline-flex items-center gap-2 text-secondary font-work font-bold uppercase tracking-wider text-sm hover:text-secondary-dark transition-colors group"
            >
              Explore All Clusters
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          {!clusters.length && (
            <p
              className="rounded-lg border border-surface-dim bg-surface-low p-6 text-text-secondary"
              role="status"
            >
              {dataAvailable
                ? "Research areas have not been published yet."
                : "Research areas are temporarily unavailable. Please try again later."}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {clusters?.map((cluster, idx) => (
              <FadeInScale key={cluster.id} delay={idx * 0.04}>
                <Link
                  href={`/browse?cluster=${cluster.slug}`}
                  className="card-academic group p-6 flex flex-col h-full relative"
                >
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-14 h-14 rounded-lg bg-surface-low flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                      {clusterIconMap[cluster.iconKey as string] || (
                        <BookOpen className="w-7 h-7 text-secondary" />
                      )}
                    </div>
                    <span className="tag bg-surface-low text-primary group-hover:bg-secondary group-hover:text-white transition-colors text-xs font-semibold">
                      {dataAvailable
                        ? `${cluster._count.articles} ${cluster._count.articles === 1 ? "Article" : "Articles"}`
                        : "Explore domain"}
                    </span>
                  </div>

                  <h3 className="heading-md text-primary group-hover:text-secondary transition-colors mb-2 font-serif">
                    {cluster.name}
                  </h3>

                  <p className="text-xs text-text-muted mb-6 leading-relaxed line-clamp-2">
                    {clusterKeywords[cluster.slug] ||
                      "Advanced methodologies and cutting-edge publications."}
                  </p>

                  <div className="mt-auto pt-4 border-t border-surface-dim/40 flex items-center justify-between text-xs font-work font-bold text-secondary">
                    <span>Browse Research</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1.5 transition-transform" />
                  </div>
                </Link>
              </FadeInScale>
            ))}
          </div>
        </div>
      </section>
      {/* ─── 4. FEATURED PUBLICATIONS SECTION ─── */}
      <section className="py-20 md:py-28 bg-surface-low border-y border-surface-dim/50">
        <div className="container-page">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
            <div className="max-w-2xl">
              <span className="text-secondary font-work font-bold uppercase tracking-wider text-xs block mb-2">
                Curated Content
              </span>
              <h2 className="display-sm text-primary mb-3">
                Featured Articles
              </h2>
              <p className="body-md text-text-secondary">
                High-impact, peer-reviewed computational methodologies and
                research insights published in SCDS Journal.
              </p>
            </div>
            <Link
              href="/browse"
              className="flex items-center gap-2 text-secondary font-work font-bold uppercase tracking-wider text-sm hover:text-secondary-dark transition-colors group"
            >
              View All Publications
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          {featuredArticles && featuredArticles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {featuredArticles.map((article, idx) => (
                <FadeIn delay={idx * 0.1} key={article.id} className="h-full">
                  <ArticleCard article={article} featured={idx === 0} />
                </FadeIn>
              ))}
            </div>
          ) : (
            <div className="card-academic p-10 text-center max-w-xl mx-auto">
              <BookOpen className="w-12 h-12 text-secondary/60 mx-auto mb-4" />
              <h3 className="heading-md text-primary mb-2">
                Research Collection
              </h3>
              <p className="body-sm text-text-secondary mb-6">
                Published articles will appear here when available. Authors can
                submit manuscripts through the journal portal.
              </p>
              <Link
                href="/dashboard/submit"
                className="btn btn-primary text-xs"
              >
                Submit a Manuscript
              </Link>
            </div>
          )}
        </div>
      </section>
      {/* ─── 5. AUTHOR JOURNEY & PUBLICATION WORKFLOW ─── */}
      <section className="py-20 md:py-28 bg-surface">
        <div className="container-page">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-secondary font-work font-bold uppercase tracking-wider text-xs block mb-2">
              For Authors & Researchers
            </span>
            <h2 className="display-sm text-primary mb-4">
              The Publication Journey
            </h2>
            <p className="body-md text-text-secondary">
              A transparent, rigorous, and streamlined four-stage editorial
              workflow designed for rapid scientific dissemination.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative">
            <div className="card-academic p-6 flex flex-col items-start relative">
              <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm mb-4">
                1
              </div>
              <h3 className="heading-md text-primary mb-2">
                Online Submission
              </h3>
              <p className="body-sm text-text-secondary leading-relaxed">
                Upload your manuscript, abstract, and author affiliations
                through our single-step author portal.
              </p>
            </div>

            <div className="card-academic p-6 flex flex-col items-start relative">
              <div className="w-10 h-10 rounded-full bg-secondary text-white flex items-center justify-center font-bold text-sm mb-4">
                2
              </div>
              <h3 className="heading-md text-primary mb-2">
                Double-Blind Review
              </h3>
              <p className="body-sm text-text-secondary leading-relaxed">
                Evaluated by at least two independent international domain
                specialists to ensure objectivity and quality.
              </p>
            </div>

            <div className="card-academic p-6 flex flex-col items-start relative">
              <div className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center font-bold text-sm mb-4">
                3
              </div>
              <h3 className="heading-md text-primary mb-2">
                Editorial Decision
              </h3>
              <p className="body-sm text-text-secondary leading-relaxed">
                Receive comprehensive feedback and rapid revision timelines
                monitored directly by Section Editors.
              </p>
            </div>

            <div className="card-academic p-6 flex flex-col items-start relative">
              <div className="w-10 h-10 rounded-full bg-secondary text-white flex items-center justify-center font-bold text-sm mb-4">
                4
              </div>
              <h3 className="heading-md text-primary mb-2">
                Publication & DOI Assignment
              </h3>
              <p className="body-sm text-text-secondary leading-relaxed">
                Accepted manuscripts are prepared for publication with an
                assigned DOI and open-access article page.
              </p>
            </div>
          </div>
        </div>
      </section>
      {/* ─── 6. CALL FOR PAPERS & SPECIAL ISSUES BANNER ─── */}
      <section className="py-16 bg-primary text-white relative overflow-hidden">
        <div className="absolute inset-0 copper-wire-bg opacity-20 pointer-events-none"></div>
        <div className="container-page relative z-10">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8 bg-white/5 border border-white/15 rounded-xl p-8 md:p-12 backdrop-blur-md">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-secondary/20 border border-secondary/40 text-secondary-light text-xs font-semibold uppercase tracking-wider mb-4">
                <Sparkles className="w-3.5 h-3.5" /> For Prospective Authors
              </div>
              <h2 className="display-sm text-white mb-4">
                Submit Your Next Research Breakthrough
              </h2>
              <p className="body-md text-white/80">
                Join international researchers publishing in SCDS Journal. We
                welcome original research papers, reviews, short communications,
                and technical notes.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 shrink-0">
              <Link
                href="/guidelines"
                className="btn bg-white/10 hover:bg-white/20 border border-white/20 text-white px-6 h-12 text-xs"
              >
                Author Guidelines
              </Link>
              <Link
                href="/dashboard/submit"
                className="btn bg-secondary hover:bg-secondary-dark text-white px-8 h-12 text-xs shadow-xl shadow-secondary/30"
              >
                Submit Manuscript
              </Link>
            </div>
          </div>
        </div>
      </section>{" "}
      <div className="container-page py-12 md:py-16">
        <CitationConcept />
      </div>
    </div>
  );
}
