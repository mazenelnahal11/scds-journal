"use client";
import { notify, confirmAction } from "@/components/ui/feedback";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, Clock, FileText, CheckCircle, XCircle, AlertTriangle, UserPlus, Download } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { useSession } from "next-auth/react";
import { CitationConcept } from "@/components/citation-concept";
import { CitationChecks } from "@/components/citation-checks";

export default function EditorialSubmissionDetails({ liveCitation }: { liveCitation: boolean }) {
  const params = useParams<{ id: string }>();
  const { data: session } = useSession();
  const canFinalize = ["EDITOR_IN_CHIEF", "ADMIN"].includes(session?.user.role || "");
  const { data: submission, isLoading, refetch } = trpc.submissions.getById.useQuery({ id: params.id });
  const { data: reviewersPool } = trpc.users.getAllReviewers.useQuery();

  const assignMutation = trpc.editorial.assignReviewer.useMutation();
  const decisionMutation = trpc.editorial.sendDecision.useMutation();
  const deskReview = trpc.editorial.deskReview.useMutation();

  const [selectedReviewer, setSelectedReviewer] = useState<string>("");
  const [decisionLetter, setDecisionLetter] = useState("");
  const [shareReviews, setShareReviews] = useState(true);
  const [dueDate, setDueDate] = useState("");

  if (isLoading) return <div className="p-12 text-center text-text-muted">Loading manuscript details...</div>;
  if (!submission) return <div className="p-12 text-center text-red-500">Submission not found.</div>;

  const needsDeskReview = !submission.deskReviewedAt && ["SUBMITTED", "DESK_REVIEW"].includes(submission.status);
  const currentRound = (submission.revisions.find((revision) => revision.manuscriptUrl === submission.manuscriptUrl)?.versionNumber || 0) + 1;
  const completedReviews = new Set(submission.reviews.filter((review) => review.isComplete && review.round === currentRound).map((review) => review.reviewerId)).size;
  const decisionPending = decisionMutation.isPending || deskReview.isPending;

  const handleAssignReviewer = async () => {
    if (!selectedReviewer) return;
    try {
      await assignMutation.mutateAsync({ submissionId: submission.id, reviewerId: selectedReviewer, dueDate: dueDate ? new Date(`${dueDate}T23:59:59`) : undefined });
      setSelectedReviewer("");
      setDueDate("");
      await refetch();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Reviewer assignment failed.");
    }
  };

  const handleDeskReview = async (pass: boolean) => {
    if (!await confirmAction(pass ? "Move this manuscript to peer review?" : "Reject this manuscript at desk review?")) return;
    try {
      await deskReview.mutateAsync({ submissionId: submission.id, pass, note: decisionLetter });
      setDecisionLetter("");
      await refetch();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Desk review could not be recorded.");
    }
  };

  const handleDecision = async (decision: "ACCEPT" | "REJECT" | "MINOR_REVISION" | "MAJOR_REVISION") => {
    if (decisionLetter.trim().length < 50) { notify("Write a decision letter of at least 50 characters before continuing."); return; }
    if (!await confirmAction(`Are you sure you want to ${decision} this manuscript?`)) return;
    try {
      await decisionMutation.mutateAsync({
        submissionId: submission.id,
        decision,
        decisionLetter,
        includeReviewerComments: shareReviews,
      });
      refetch();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to submit decision.");
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-6xl pb-12">
      <div className="flex items-center gap-2 mb-2">
        <Link href="/dashboard/editorial" className="text-sm font-medium text-text-muted hover:text-primary flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to Queue
        </Link>
      </div>

      {/* Header Banner */}
      <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
         <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-3">
                 <span className={`tag text-xs ${
                   submission.status === 'DRAFT' ? 'badge-draft' :
                   submission.status === 'SUBMITTED' ? 'badge-submitted' :
                   ['DESK_REVIEW', 'IN_REVIEW'].includes(submission.status) ? 'badge-in-review' :
                   submission.status === 'REVISION_REQUESTED' ? 'badge-revision' :
                   submission.status === 'ACCEPTED' ? 'badge-accepted' :
                   submission.status === 'PUBLISHED' ? 'badge-published' : 'badge-rejected'
                 }`}>
                   {submission.status.replace(/_/g, ' ')}
                 </span>
                 <span className="text-xs bg-surface-low border border-surface-dim rounded px-2 py-0.5 font-bold font-work uppercase text-text-muted">
                    {submission.articleType.replace(/_/g, ' ')}
                 </span>
              </div>
              <h1 className="display-sm text-primary mb-4 leading-tight">{submission.title}</h1>
              <p className="body-sm text-text-secondary line-clamp-3 mb-6 bg-surface-low p-4 rounded sharp italic border-l-4 border-surface-dim">
                 {submission.abstract}
              </p>
            </div>

            {/* Decisions Card */}
            <div className="lg:w-64 shrink-0 bg-surface border border-surface-dim p-4 rounded sharp">
               <h3 className="text-xs font-bold font-work uppercase text-text-muted mb-3 border-b border-surface-dim pb-2">Editorial Actions</h3>
               {submission.status === 'ACCEPTED' ? (
                 <div className="flex flex-col gap-2">
                    <div className="text-sm text-text-secondary text-center p-2 bg-green-50 text-green-700 font-medium mb-2 rounded border border-green-200">
                      Manuscript Accepted
                    </div>
                    {canFinalize && <Link href={`/dashboard/editorial/${submission.id}/publish`} className="btn bg-primary text-text-on-dark w-full shadow-lg hover:bg-primary-dark">
                      Proceed to Publication
                    </Link>}
                 </div>
               ) : submission.status === 'REJECTED' ? (
                 <div className="text-sm text-text-secondary text-center p-2 bg-red-50 text-red-700 font-medium rounded border border-red-200">
                   Manuscript Rejected
                 </div>
               ) : !["SUBMITTED", "DESK_REVIEW", "IN_REVIEW"].includes(submission.status) ? <p className="text-sm text-text-secondary">No decision is available while this manuscript is {submission.status.toLowerCase().replaceAll("_", " ")}.</p> : (
                 <div className="flex flex-col gap-2">
                    <label htmlFor="decision-letter" className="input-label">Decision letter</label>
                    <textarea id="decision-letter" className="input-field mb-3" rows={5} maxLength={10000} value={decisionLetter} onChange={event => setDecisionLetter(event.target.value)} />
                    {!canFinalize && <p className="text-xs text-text-secondary">Final acceptance and rejection require the Editor-in-Chief.</p>}
                    {needsDeskReview ? <>
                      <button className="btn btn-primary" disabled={decisionPending} onClick={() => handleDeskReview(true)}>Pass to Peer Review</button>
                      {canFinalize && <button className="btn bg-red-50 text-red-700" disabled={decisionPending || decisionLetter.trim().length < 50} onClick={() => handleDeskReview(false)}>Reject at Desk</button>}
                    </> : <>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shareReviews} onChange={(event) => setShareReviews(event.target.checked)} /> Include anonymous reviewer comments in the decision email</label>
                    {completedReviews < 2 && <p className="text-xs text-text-secondary">Acceptance requires two completed reviews of this version.</p>}
                    <button disabled={!canFinalize || completedReviews < 2 || decisionPending || decisionLetter.trim().length < 50} onClick={() => handleDecision("ACCEPT")} className="btn bg-green-50 text-green-700 hover:bg-green-100 border border-green-200 w-full justify-start">
                      <CheckCircle className="w-4 h-4" /> Accept
                    </button>
                    <button disabled={decisionPending || decisionLetter.trim().length < 50} onClick={() => handleDecision("MINOR_REVISION")} className="btn bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 w-full justify-start">
                      <AlertTriangle className="w-4 h-4" /> Minor Revision
                    </button>
                    <button disabled={decisionPending || decisionLetter.trim().length < 50} onClick={() => handleDecision("MAJOR_REVISION")} className="btn bg-orange-50 text-orange-800 border border-orange-200 w-full justify-start">
                      <AlertTriangle className="w-4 h-4" /> Major Revision
                    </button>
                    <button disabled={!canFinalize || decisionPending || decisionLetter.trim().length < 50} onClick={() => handleDecision("REJECT")} className="btn bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 w-full justify-start">
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                    </>}
                 </div>
               )}
            </div>
         </div>
      </div>

      {submission.manuscriptUrl && submission.status !== "DRAFT" && (liveCitation
        ? <CitationChecks key={submission.manuscriptUrl} submissionId={submission.id} manuscriptKey={submission.manuscriptUrl} />
        : <CitationConcept />)}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

         <div className="lg:col-span-2 flex flex-col gap-6">
            {/* Peer Review Assignment Panel */}
            <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8 relative overflow-hidden">
               <div className="absolute top-0 right-0 w-32 h-32 bg-secondary opacity-5 blur-[40px] pointer-events-none"></div>
               <h2 className="heading-md text-primary mb-4 flex items-center gap-2">
                 <UserPlus className="w-5 h-5 text-secondary" /> Peer Review Engine
               </h2>

               {/* Current Reviewers */}
               <div className="mb-6">
                 <h3 className="text-xs font-bold font-work uppercase text-text-muted mb-3">Assigned Reviewers</h3>
                 {submission.reviews.length === 0 ? (
                   <div className="text-sm text-text-muted p-4 bg-surface-low rounded sharp text-center">No reviewers assigned yet.</div>
                 ) : (
                   <ul className="flex flex-col gap-2">
                     {submission.reviews.map((r) => (
                       <li key={r.id} className="p-3 border border-surface-dim rounded sharp bg-surface">
                          <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-primary">{r.reviewer.name}</div>
                            <div className="text-xs text-text-muted flex items-center gap-1 mt-0.5">
                               <Clock className="w-3 h-3" /> Round {r.round} · Due {format(new Date(r.dueDate || r.createdAt), "MMM d")}
                            </div>
                          </div>
                          <div className={`tag text-[10px] ${r.isComplete ? 'bg-green-100 text-green-700' : 'bg-surface-dim text-text-secondary'}`}>
                             {r.isComplete ? 'COMPLETED' : r.invitationStatus || 'PENDING'}
                          </div>
                          </div>
                          {r.isComplete && <details className="mt-2 text-sm">
                            <summary className="cursor-pointer font-medium">Read review · {r.decision?.replaceAll("_", " ")}</summary>
                            <p className="mt-2 whitespace-pre-wrap">{r.commentsToAuthor}</p>
                            {r.confidentialComments && <p className="mt-2 whitespace-pre-wrap"><strong>Confidential comments</strong><br />{r.confidentialComments}</p>}
                          </details>}
                       </li>
                     ))}
                   </ul>
                 )}
               </div>

               {/* Add Reviewer */}
               {submission.status === "IN_REVIEW" && (
                 <div className="flex flex-wrap items-end gap-2 p-4 bg-surface-low border border-surface-dim rounded sharp">
                   <select
                      aria-label="Assign a reviewer"
                      className="input-field !py-2 bg-surface-card flex-1 text-sm rounded sharp px-3 border-none shadow-sm"
                      value={selectedReviewer}
                      onChange={e => setSelectedReviewer(e.target.value)}
                   >
                     <option value="" disabled>Select a registered reviewer...</option>
                     {reviewersPool?.filter((u) => u.id !== submission.submittedById &&
                       !submission.authors.some((author) => author.email.toLowerCase() === u.email.toLowerCase()) &&
                       !submission.reviews.some((r) => r.reviewerId === u.id && r.round === currentRound && ["ACCEPTED", "PENDING"].includes(r.invitationStatus))).map((u) => (
                        <option key={u.id} value={u.id}>{u.name} ({u.affiliation || 'External'})</option>
                     ))}
                   </select>
                   <label className="input-label">Deadline (optional)
                     <input type="date" className="input-field" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
                   </label>
                   <button
                     onClick={handleAssignReviewer}
                     disabled={!selectedReviewer || assignMutation.isPending}
                     className="btn btn-primary"
                   >
                     Assign
                   </button>
                 </div>
               )}
            </div>

            {/* Manuscript Files */}
            <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
               <h2 className="heading-md text-primary mb-4 flex items-center gap-2">
                 <FileText className="w-5 h-5 text-secondary" /> Manuscript Files
               </h2>
               {submission.manuscriptUrl ? (
                 <a href={`/api/download?key=${encodeURIComponent(submission.manuscriptUrl)}`} target="_blank" rel="noreferrer" className="flex items-center justify-between p-4 bg-surface border border-surface-dim rounded sharp hover:border-secondary transition-colors group">
                    <div className="flex items-center gap-3">
                       <FileText className="w-8 h-8 text-secondary" />
                       <div>
                         <div className="font-medium text-sm text-primary">Current Manuscript PDF</div>
                         <div className="text-xs text-text-muted mt-0.5">Uploaded {format(new Date(submission.createdAt), "PP")}</div>
                       </div>
                    </div>
                    <Download className="w-5 h-5 text-text-muted group-hover:text-secondary" />
                 </a>
               ) : (
                 <div className="text-sm text-text-muted">No file uploaded.</div>
               )}
               {submission.revisions.filter((revision) => revision.responseLetterUrl && revision.manuscriptUrl.includes("/versions/")).map((revision) => (
                 <a key={revision.id} className="btn btn-secondary mt-3" target="_blank" rel="noreferrer" href={`/api/download?key=${encodeURIComponent(revision.responseLetterUrl!)}`}>
                   Download Response Letter · Revision {revision.versionNumber}
                 </a>
               ))}
            </div>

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
                          {a.isCorresponding && <XCircle className="w-3 h-3 text-secondary fill-secondary" />}
                        </span>
                        <div className="text-text-secondary text-xs">{a.email}</div>
                        <div className="text-text-muted text-[10px] mt-0.5 uppercase tracking-wider">{a.affiliation}</div>
                      </div>
                    </li>
                  ))}
               </ul>
            </div>

            {/* Timeline Log */}
            <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6">
               <h3 className="heading-md text-primary mb-6">Activity Log</h3>
               <div className="relative border-l border-surface-dim ml-3 flex flex-col gap-6">
                  {submission.timeline.map((event) => (
                    <div key={event.id} className="relative pl-6">
                       <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-surface-dim border-2 border-surface-card" />
                       <div className="text-xs font-bold font-work uppercase text-text-muted tracking-wider mb-1">
                          {format(new Date(event.createdAt), "MMM d, h:mm a")}
                       </div>
                       <div className="text-sm text-primary font-medium">{event.eventType.replace(/_/g, ' ')}</div>
                       {event.description && <div className="text-xs text-text-secondary mt-1">{event.description}</div>}
                    </div>
                  ))}
               </div>
            </div>
         </div>
      </div>
    </div>
  );
}
