"use client";
import { notify } from "@/components/ui/feedback";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Rocket, CheckCircle, FileText, Link as LinkIcon, Book } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function PublishArticlePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data: submission, isLoading } = trpc.submissions.getById.useQuery({ id: params.id });
  const { data: issues } = trpc.issues.getForPublication.useQuery();
  const publishMutation = trpc.editorial.publishArticle.useMutation();

  const [doi, setDoi] = useState("");
  const [issueId, setIssueId] = useState("");
  // Default to the original manuscript URL if they don't provide a production PDF link
  const [pdfUrl, setPdfUrl] = useState("");

  if (isLoading) return <div className="p-12 text-center text-text-muted">Loading protocol...</div>;
  if (!submission || submission.status !== "ACCEPTED") {
    return <div className="p-12 text-center text-red-500">Invalid submission or not in ACCEPTED state.</div>;
  }

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const published = await publishMutation.mutateAsync({
        submissionId: submission.id,
        doi: doi || undefined,
        issueId: issueId || undefined,
        pdfUrl: pdfUrl || submission.manuscriptUrl || "",
      });
      notify("Article published successfully.", "success");
      router.push(`/article/${encodeURIComponent(published.doi || published.id)}`);
    } catch (err) {
       console.error("Publish error:", err);
       notify("Failed to publish the article. Please try again.");
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl pb-12 mx-auto">
      <div className="flex items-center gap-2 mb-2">
        <Link href={`/dashboard/editorial/${submission.id}`} className="text-sm font-medium text-text-muted hover:text-primary flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to Manuscript
        </Link>
      </div>

      <div className="text-center mb-8">
         <div className="w-16 h-16 bg-primary text-secondary rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-surface-dim">
            <Rocket className="w-8 h-8" />
         </div>
         <h1 className="display-sm text-primary mb-2">Production Release</h1>
         <p className="body-md text-text-secondary">
            Map the finalized manuscript into the public index.
         </p>
      </div>

      <div className="bg-surface border border-surface-dim shadow-sm rounded sharp overflow-hidden">
         <div className="p-6 md:p-8 bg-surface-low border-b border-surface-dim/50">
            <h2 className="heading-sm text-primary mb-1 line-clamp-2">{submission.title}</h2>
            <div className="text-sm text-text-muted flex gap-2 items-center font-work uppercase tracking-wider font-bold text-[10px]">
               <span>{submission.articleType.replace(/_/g, " ")}</span>
               <span>•</span>
               <span>{submission.cluster?.name}</span>
            </div>
         </div>

         <form onSubmit={handlePublish} className="p-6 md:p-8 flex flex-col gap-6">

            <div className="flex flex-col gap-1">
              <label className="input-label flex items-center gap-2"><LinkIcon className="w-4 h-4 text-secondary"/> Digital Object Identifier (DOI, optional)</label>
              <input
                type="text"
                className="input-field"
                placeholder="Enter the registered DOI"
                aria-label="Registered DOI"
                value={doi}
                onChange={e => setDoi(e.target.value)}
              />
              <span className="text-[10px] text-text-muted mt-1">Enter a registered DOI, or leave this field blank to publish using the article link.</span>
            </div>

            <div className="flex flex-col gap-1">
              <label className="input-label flex items-center gap-2"><Book className="w-4 h-4 text-secondary"/> Assign to Issue</label>
              <select
                aria-label="Publication issue"
                className="input-field py-2"
                value={issueId}
                onChange={e => setIssueId(e.target.value)}
              >
                <option value="">Online first — assign an issue later</option>
                {issues?.map(issue => (
                   <option key={issue.id} value={issue.id}>
                     Volume {issue.volume.number}, Issue {issue.number} — {issue.title}
                   </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="input-label flex items-center gap-2"><FileText className="w-4 h-4 text-secondary"/> Formatted Production PDF (URL)</label>
              <input
                type="text"
                className="input-field"
                placeholder="https://... / leave blank to use originally uploaded manuscript"
                aria-label="Production PDF URL"
                value={pdfUrl}
                onChange={e => setPdfUrl(e.target.value)}
              />
              <span className="text-[10px] text-text-muted mt-1">If blank, the system will use the author&apos;s originally uploaded PDF layout.</span>
            </div>

            <div className="mt-8 pt-6 border-t border-surface-dim flex justify-end">
               <button type="submit" disabled={publishMutation.isPending} className="btn btn-primary h-12 px-8 shadow-lg w-full md:w-auto">
                 {publishMutation.isPending ? "Publishing..." : <><CheckCircle className="w-5 h-5 mr-2"/> Publish Article Globally</>}
               </button>
            </div>
         </form>
      </div>
    </div>
  );
}
