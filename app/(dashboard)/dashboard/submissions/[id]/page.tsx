"use client";
import { notify, confirmAction } from "@/components/ui/feedback";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { trpc } from "@/lib/trpc";
import { parseJsonArray, parseJsonObject } from "@/lib/sql-helpers";
import { ArrowLeft, Clock, FileText, CheckCircle, XCircle, AlertTriangle, Download, MessageSquare, UploadCloud, Loader2 } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700 border-gray-200",
  SUBMITTED: "bg-amber-50 text-amber-700 border-amber-200",
  DESK_REVIEW: "bg-blue-50 text-blue-700 border-blue-200",
  IN_REVIEW: "bg-indigo-50 text-indigo-700 border-indigo-200",
  REVISION_REQUESTED: "bg-orange-50 text-orange-700 border-orange-200",
  ACCEPTED: "bg-green-50 text-green-700 border-green-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
  PUBLISHED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  WITHDRAWN: "bg-gray-100 text-gray-500 border-gray-200",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  DRAFT: <FileText className="w-4 h-4" />,
  SUBMITTED: <Clock className="w-4 h-4" />,
  ACCEPTED: <CheckCircle className="w-4 h-4" />,
  REJECTED: <XCircle className="w-4 h-4" />,
  REVISION_REQUESTED: <AlertTriangle className="w-4 h-4" />,
  PUBLISHED: <CheckCircle className="w-4 h-4" />,
};

export default function SubmissionDetailPage() {
  const params = useParams<{ id: string }>();
  const { data: submission, isLoading, refetch } = trpc.submissions.getById.useQuery({ id: params.id });
  const withdrawMutation = trpc.submissions.withdraw.useMutation();

  if (isLoading) {
    return (
      <div className="p-16 text-center text-text-muted flex flex-col items-center">
        <Clock className="w-8 h-8 opacity-20 mb-4 animate-spin" />
        Loading submission details...
      </div>
    );
  }

  if (!submission) {
    return (
      <div className="p-16 text-center">
        <h2 className="heading-md text-primary mb-2">Submission Not Found</h2>
        <p className="text-sm text-text-secondary mb-6">This manuscript may have been removed or you don&apos;t have permission to view it.</p>
        <Link href="/dashboard/submissions" className="btn btn-primary">Back to Submissions</Link>
      </div>
    );
  }

  const handleWithdraw = async () => {
    if (!await confirmAction("Are you sure you want to withdraw this manuscript? This action cannot be undone.")) return;
    try {
      await withdrawMutation.mutateAsync({ submissionId: submission.id });
      refetch();
    } catch {
      notify("Failed to withdraw submission.");
    }
  };

  const canWithdraw = ["DRAFT", "SUBMITTED", "IN_REVIEW"].includes(submission.status);
  const showRevisionUpload = submission.status === "REVISION_REQUESTED";

  return (
    <div className="flex flex-col gap-6 max-w-5xl pb-12">
      <Link href="/dashboard/submissions" className="text-sm font-medium text-text-muted hover:text-primary flex items-center gap-1 w-fit">
        <ArrowLeft className="w-4 h-4" /> Back to My Submissions
      </Link>

      {submission.status === "DRAFT" && <Link href={`/dashboard/submit?draft=${submission.id}`} className="btn btn-primary w-fit">Resume draft</Link>}
      {/* Header Card */}
      <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className={`tag text-xs border ${STATUS_COLORS[submission.status] || "badge-draft"}`}>
                {STATUS_ICONS[submission.status]} {submission.status.replace(/_/g, " ")}
              </span>
              <span className="text-xs bg-surface-low border border-surface-dim rounded px-2 py-0.5 font-bold font-work uppercase text-text-muted">
                {submission.articleType.replace(/_/g, " ")}
              </span>
              {submission.cluster && (
                <span className="text-xs bg-surface-low border border-surface-dim rounded px-2 py-0.5 font-bold font-work text-text-muted">
                  {submission.cluster.name}
                </span>
              )}
            </div>
            <h1 className="display-sm text-primary mb-4 leading-tight">{submission.title}</h1>
            <div className="text-xs text-text-muted flex items-center gap-4 flex-wrap">
              {submission.submittedAt && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Submitted: {format(new Date(submission.submittedAt), "PPP")}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" /> Created: {format(new Date(submission.createdAt), "PPP")}
              </span>
            </div>
          </div>

          {/* Action Sidebar */}
          <div className="md:w-56 shrink-0 flex flex-col gap-2">
            {submission.manuscriptUrl && (
              <a
                href={`/api/download?key=${encodeURIComponent(submission.manuscriptUrl)}`}
                target="_blank"
                rel="noreferrer"
                className="btn bg-surface border border-surface-dim hover:border-secondary text-primary w-full justify-center"
              >
                <Download className="w-4 h-4" /> Download PDF
              </a>
            )}
            {canWithdraw && (
              <button
                onClick={handleWithdraw}
                disabled={withdrawMutation.isPending}
                className="btn bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 w-full justify-center"
              >
                {withdrawMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                Withdraw Submission
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Revision Upload Form */}
      {showRevisionUpload && (
        <RevisionUploadCard submissionId={submission.id} onSuccess={() => refetch()} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 flex flex-col gap-6">

          {/* Abstract */}
          <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
            <h2 className="heading-md text-primary mb-4">Abstract</h2>
            <p className="body-sm text-text-secondary leading-relaxed bg-surface-low p-4 rounded sharp border-l-4 border-surface-dim italic">
              {submission.abstract}
            </p>
            {submission.keywords && (
              <div className="mt-4 flex flex-wrap gap-2">
                {parseJsonArray(submission.keywords).map((kw: string, i: number) => (
                  <span key={i} className="tag text-[10px] bg-surface border border-surface-dim">
                    {kw}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Reviewer Feedback (blind review — names redacted by backend) */}
          {submission.reviews && submission.reviews.length > 0 && (
            <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
              <h2 className="heading-md text-primary mb-4 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-secondary" /> Peer Review Feedback
              </h2>
              <div className="flex flex-col gap-4">
                {submission.reviews.map((review, idx: number) => (
                  <div key={review.id} className="border border-surface-dim rounded sharp p-4 bg-surface">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-sm font-bold text-primary">Reviewer {idx + 1}</span>
                      <span className={`tag text-[10px] ${review.isComplete ? "bg-green-100 text-green-700" : "bg-surface-dim text-text-muted"}`}>
                        {review.isComplete ? review.decision?.replace(/_/g, " ") || "COMPLETED" : "PENDING"}
                      </span>
                    </div>
                    {review.isComplete && review.commentsToAuthor && (
                      <div className="text-sm text-text-secondary whitespace-pre-wrap bg-surface-low p-3 rounded border border-surface-dim">
                        {review.commentsToAuthor}
                      </div>
                    )}
                    {review.isComplete && review.scores && (
                      <div className="mt-3 grid grid-cols-5 gap-2 text-center">
                        {Object.entries(parseJsonObject<Record<string, number>>(review.scores) ?? {}).map(([key, val]) => (
                          <div key={key} className="bg-surface-low rounded p-2 border border-surface-dim">
                            <div className="text-lg font-bold text-primary">{val}/5</div>
                            <div className="text-[9px] font-work uppercase text-text-muted tracking-wider">{key}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    {!review.isComplete && (
                      <p className="text-xs text-text-muted italic">This review is still in progress.</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-6">
          {/* Contributors */}
          <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6">
            <h3 className="heading-md text-primary mb-4">Contributors</h3>
            <ul className="flex flex-col gap-4 text-sm">
              {submission.authors.map((a) => (
                <li key={a.id} className="flex gap-3 items-start border-l-2 border-surface-dim pl-3">
                  <div>
                    <span className="font-bold text-primary flex items-center gap-2">
                      {a.name}
                      {a.isCorresponding && (
                        <span className="tag text-[8px] bg-secondary/10 text-secondary border-secondary/20">Corresponding</span>
                      )}
                    </span>
                    <div className="text-text-secondary text-xs">{a.email}</div>
                    {a.affiliation && <div className="text-text-muted text-[10px] mt-0.5 uppercase tracking-wider">{a.affiliation}</div>}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Activity Timeline */}
          {submission.timeline && submission.timeline.length > 0 && (
            <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6">
              <h3 className="heading-md text-primary mb-6">Activity Log</h3>
              <div className="relative border-l border-surface-dim ml-3 flex flex-col gap-6">
                {submission.timeline.map((event) => (
                  <div key={event.id} className="relative pl-6">
                    <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-surface-dim border-2 border-surface-card" />
                    <div className="text-xs font-bold font-work uppercase text-text-muted tracking-wider mb-1">
                      {format(new Date(event.createdAt), "MMM d, h:mm a")}
                    </div>
                    <div className="text-sm text-primary font-medium">{event.eventType.replace(/_/g, " ")}</div>
                    {event.description && <div className="text-xs text-text-secondary mt-1">{event.description}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Self-contained revision upload card */
function RevisionUploadCard({ submissionId, onSuccess }: { submissionId: string; onSuccess: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [responseLetter, setResponseLetter] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);

  const submitRevision = trpc.submissions.submitRevision.useMutation();
  const confirmUpload = trpc.submissions.confirmRevisionUpload.useMutation();

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    setUploading(true);
    try {
      if ([file, responseLetter].some((pdf) => pdf && (pdf.size <= 0 || pdf.size > 25 * 1024 * 1024))) {
        throw new Error("Each PDF must be between 1 byte and 25 MB.");
      }
      const { uploadUrl, revisionId, responseLetterUploadUrl } = await submitRevision.mutateAsync({ submissionId, includeResponseLetter: !!responseLetter });
      const upload = async (url: string, pdf: File) => {
        const result = await fetch(url, { method: "PUT", body: pdf, headers: { "Content-Type": "application/pdf" } });
        if (!result.ok) throw new Error(`Upload failed for ${pdf.name}.`);
      };
      await Promise.all([
        upload(uploadUrl, file),
        responseLetter && responseLetterUploadUrl ? upload(responseLetterUploadUrl, responseLetter) : undefined,
      ]);
      await confirmUpload.mutateAsync({ submissionId, revisionId });

      setUploadDone(true);
      onSuccess();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Revision upload failed.");
    } finally {
      setUploading(false);
    }
  };

  if (uploadDone) {
    return (
      <div className="bg-green-50 border border-green-200 rounded sharp p-6 flex items-center gap-4">
        <CheckCircle className="w-6 h-6 text-green-600 shrink-0" />
        <div>
          <h3 className="font-bold text-green-800 mb-1">Revision Submitted Successfully</h3>
          <p className="text-sm text-green-700">Your revised manuscript has been uploaded and sent back to the editorial board for re-review.</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleUpload} className="bg-orange-50 border border-orange-200 rounded sharp p-6">
      <div className="flex items-start gap-4 mb-4">
        <AlertTriangle className="w-6 h-6 text-orange-600 shrink-0 mt-0.5" />
        <div>
          <h3 className="font-bold text-orange-800 mb-1">Revision Requested</h3>
          <p className="text-sm text-orange-700">
            The editorial board has requested revisions. Review the feedback below, then upload your revised manuscript.
          </p>
        </div>
      </div>

      <div className="bg-white border border-orange-200 rounded sharp p-4 mt-4">
        <div className="border-2 border-dashed border-orange-200 hover:border-orange-400 transition-colors rounded p-6 flex flex-col items-center text-center">
          <UploadCloud className="w-10 h-10 text-orange-400 mb-3" />
          <input
            type="file"
            aria-label="Revised manuscript PDF"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-text-muted file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-work file:font-bold file:uppercase file:bg-orange-600 file:text-white hover:file:bg-orange-700 cursor-pointer"
          />
          <p className="text-xs text-text-muted mt-2">PDF format only</p>
        </div>

        {file && (
          <div className="mt-3 p-2 bg-orange-50 border border-orange-200 rounded text-sm text-orange-700 flex items-center gap-2">
            <FileText className="w-4 h-4" />
            {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
          </div>
        )}

        <label className="input-label mt-4 block">
          Response letter PDF (optional)
          <input type="file" accept="application/pdf" className="input-field mt-1" onChange={(event) => setResponseLetter(event.target.files?.[0] || null)} />
        </label>

        <button
          type="submit"
          disabled={!file || uploading}
          className="btn bg-orange-600 text-white hover:bg-orange-700 w-full mt-4 justify-center disabled:opacity-50"
        >
          {uploading ? (
            <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Uploading Revision...</>
          ) : (
            <><UploadCloud className="w-4 h-4 mr-2" /> Submit Revised Manuscript</>
          )}
        </button>
      </div>
    </form>
  );
}
