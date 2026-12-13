"use client";

import React from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { CheckSquare, AlertCircle, FileText, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { notify } from "@/components/ui/feedback";

export default function ReviewerPortal() {
  const assigned = trpc.reviews.getAssigned.useQuery();
  const { data: reviews, isLoading } = assigned;
  const invitations = trpc.reviews.getPendingInvitations.useQuery();
  const respond = trpc.reviews.respondToInvitation.useMutation({
    onSuccess: async () => { await Promise.all([assigned.refetch(), invitations.refetch()]); },
    onError: (error) => notify(error.message),
  });

  const pendingReviews = reviews?.filter((r) => !r.isComplete && ["SUBMITTED", "DESK_REVIEW", "IN_REVIEW"].includes(r.submission.status)) || [];
  const completedReviews = reviews?.filter((r) => r.isComplete) || [];

  return (
    <div className="flex flex-col max-w-5xl gap-8 pb-12">
      <div className="mb-4">
         <h1 className="display-sm text-primary mb-2">Reviewer Portal</h1>
         <p className="body-md text-text-secondary border-l-2 border-secondary pl-3">
           Evaluate assigned manuscripts, submit peer-review scoring rubrics, and track your history.
         </p>
      </div>

      {invitations.error && <p role="alert" className="text-error">Review invitations could not load. Refresh this page to retry.</p>}
      {!!invitations.data?.length && <section aria-labelledby="pending-invitations" className="bg-surface-card border border-surface-dim rounded p-6 space-y-4">
        <h2 id="pending-invitations" className="heading-md text-primary">Pending invitations</h2>
        {invitations.data.map(invitation => <article key={invitation.id} className="border border-surface-dim rounded p-4 space-y-3">
          <h3 className="font-semibold text-primary">{invitation.submission.title}</h3>
          <p className="text-sm text-text-secondary">{invitation.submission.abstract}</p>
          {invitation.dueDate && <p className="text-xs text-text-muted">Due {format(new Date(invitation.dueDate), "MMM d, yyyy")}</p>}
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-primary" disabled={respond.isPending || !invitation.invitationToken} onClick={() => respond.mutate({ token: invitation.invitationToken!, accept: true })}>Accept Assignment</button>
            <button className="btn btn-secondary" disabled={respond.isPending || !invitation.invitationToken} onClick={() => respond.mutate({ token: invitation.invitationToken!, accept: false })}>Decline Assignment</button>
          </div>
        </article>)}
      </section>}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
         {/* Pending Reviews Box */}
         <div className="bg-surface border border-surface-dim shadow-sm rounded sharp p-6 md:col-span-1 flex flex-col items-center justify-center text-center">
            <span className="text-4xl font-serif font-bold text-secondary mb-1">
              {pendingReviews.length}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider font-work text-text-muted">Awaiting Action</span>
         </div>
         {/* History Box */}
         <div className="bg-surface border border-surface-dim shadow-sm rounded sharp p-6 md:col-span-1 flex flex-col items-center justify-center text-center">
            <span className="text-4xl font-serif font-bold text-primary mb-1">
              {completedReviews.length}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider font-work text-text-muted">Completed Reviews</span>
         </div>

         {/* Reviewers Code Callout */}
         <div className="md:col-span-2 bg-primary text-text-on-dark p-6 rounded sharp shadow-lg relative overflow-hidden">
            <CheckSquare className="absolute -right-6 -bottom-6 w-32 h-32 text-secondary opacity-10" />
            <div className="relative z-10">
               <h3 className="heading-sm mb-2 text-secondary">Reviewer&apos;s Code</h3>
               <p className="text-sm text-surface/80">Reviews should be objective, adhere to the double-blind policy, and generally be completed within 14 days of acceptance.</p>
            </div>
         </div>
      </div>

      <div className="bg-surface border border-surface-dim/60 shadow-sm rounded sharp overflow-hidden">
         <div className="p-5 border-b border-surface-dim/60 bg-surface-low">
            <h2 className="heading-sm text-primary flex items-center gap-2">
               <AlertCircle className="w-5 h-5 text-secondary" />
               Current Assignments
            </h2>
         </div>

         {isLoading ? (
            <div className="p-8 text-center text-text-muted">Loading assigned tasks...</div>
         ) : pendingReviews.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center">
               <div className="w-12 h-12 bg-surface-dim rounded-full flex items-center justify-center mb-4">
                 <CheckSquare className="w-6 h-6 text-text-muted opacity-50" />
               </div>
               <h3 className="heading-sm text-primary mb-2">No pending reviews</h3>
               <p className="text-sm text-text-secondary">You currently have no manuscripts awaiting your review.</p>
            </div>
         ) : (
            <ul className="divide-y divide-surface-dim/50">
              {pendingReviews.map((review) => (
                <li key={review.id} className="p-5 hover:bg-surface-low transition-colors group">
                   <div className="flex items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-1">
                          <span className="text-xs text-text-muted uppercase font-work font-bold tracking-wider">
                            Due {review.dueDate ? format(new Date(review.dueDate), "MMM d") : 'TBD'}
                          </span>
                          {review.dueDate && new Date(review.dueDate) < new Date() && (
                            <span className="tag text-[10px] bg-red-100 text-red-700">Overdue</span>
                          )}
                          {review.dueDate && new Date(review.dueDate) >= new Date() && (
                            <span className="tag text-[10px] bg-amber-100 text-amber-700">Pending</span>
                          )}
                        </div>
                        <h4 className="font-serif font-bold text-lg text-primary line-clamp-1">{review.submission.title}</h4>
                        <div className="flex items-center gap-2 text-sm text-text-secondary mt-1">
                           <FileText className="w-4 h-4" /> View abstract and full manuscript
                        </div>
                      </div>

                      <Link href={`/dashboard/reviews/${review.id}`} className="btn btn-secondary !px-4">
                         Start Review <ChevronRight className="w-4 h-4 ml-1" />
                      </Link>
                   </div>
                </li>
              ))}
            </ul>
         )}
      </div>

      {/* Completed Reviews Section */}
      {completedReviews.length > 0 && (
        <div className="bg-surface border border-surface-dim/60 shadow-sm rounded sharp overflow-hidden">
          <div className="p-5 border-b border-surface-dim/60 bg-surface-low">
            <h2 className="heading-sm text-primary flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-green-600" />
              Completed Reviews
            </h2>
          </div>
          <ul className="divide-y divide-surface-dim/50">
            {completedReviews.map((review) => (
              <li key={review.id} className="p-5 flex items-center justify-between gap-4 opacity-70">
                <div className="flex-1">
                  <h4 className="font-serif font-bold text-primary line-clamp-1">{review.submission.title}</h4>
                  <span className="text-xs text-text-muted">
                    Completed {review.completedAt ? format(new Date(review.completedAt), "MMM d, yyyy") : ''}
                  </span>
                </div>
                <span className="tag text-[10px] bg-green-100 text-green-700">Done</span>
              </li>
            ))}
          </ul>
        </div>
      )}

    </div>
  );
}
