import { publishedArticleFilter } from "@/lib/publication-filter";
import Link from "next/link";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function IssueArchive() {
  const issues = await db.issue.findMany({ where: { status: "PUBLISHED" }, include: { volume: true, _count: { select: { articles: { where: publishedArticleFilter } } } }, orderBy: [{ volume: { number: "desc" } }, { number: "desc" }] }).catch(() => null);
  return <div className="container-page py-16 min-h-[60vh]">
    <h1 className="display-md mb-4">Issue archive</h1>
    <p className="body-lg text-text-secondary mb-10">Explore published volumes of SCDS Journal.</p>
    {!issues ? <p role="status">The issue archive is temporarily unavailable. Please try again shortly.</p> : !issues.length ? <p>No issues have been published yet.</p> : <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{issues.map(issue => <Link key={issue.id} href={`/issue/${issue.id}`} className="card-academic p-6">
      <p className="text-secondary text-sm mb-3">Volume {issue.volume.number} · Issue {issue.number} · {issue.volume.year}</p>
      <h2 className="heading-md mb-4">{issue.title || `Volume ${issue.volume.number}, Issue ${issue.number}`}</h2>
      <p className="text-sm text-text-secondary">{issue._count.articles} published articles</p>
    </Link>)}</div>}
  </div>;
}
