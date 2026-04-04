"use client";

import React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { trpc } from "@/lib/trpc";
import { FileText, Plus, CheckCircle, Clock, AlertCircle, ArrowRight } from "lucide-react";
import { format } from "date-fns";

export default function DashboardOverview() {
  const { data: session } = useSession();
  const userName = session?.user?.name || "Researcher";
  const role = session?.user?.role || "AUTHOR";

  const isReviewer = role === "REVIEWER" || role === "SECTION_EDITOR" || role === "EDITOR_IN_CHIEF";
  const isEditor = role === "SECTION_EDITOR" || role === "EDITOR_IN_CHIEF";

  // Fire off queries
  // (In a real app, you might use Suspense or trpc.useQueries)
  const { data: mySubmissions, isLoading: loadingSubmissions } = trpc.submissions.getMySubmissions.useQuery();

  return (
    <div className="flex flex-col max-w-5xl gap-8 pb-12">
      {/* Header Area */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-surface-dim/50 pb-6">
        <div>
          <h1 className="display-sm text-primary mb-2">Welcome back, {userName.split(" ")[0]}</h1>
          <p className="body-md text-text-secondary">
             Track your manuscripts, manage reviews, or discover new publications.
          </p>
        </div>
        <div className="flex shrink-0">
          <Link href="/dashboard/submit" className="btn btn-primary shadow-lg shadow-primary/10 transition-transform hover:-translate-y-0.5">
            <Plus className="w-4 h-4" /> New Submission
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Feed: Active Submissions */}
        <div className="lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <h2 className="heading-md text-primary flex items-center gap-2">
               <FileText className="w-5 h-5 text-secondary" />
               My Submissions
            </h2>
            <Link href="/dashboard/submissions" className="text-secondary text-sm font-medium hover:underline flex items-center gap-1">
               View All <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="bg-surface border border-surface-dim/60 shadow-sm rounded sharp overflow-hidden">
             {loadingSubmissions ? (
                <div className="p-8 text-center text-text-muted">Loading submissions...</div>
             ) : !mySubmissions || mySubmissions.length === 0 ? (
                <div className="p-12 text-center flex flex-col items-center">
                   <div className="w-16 h-16 bg-surface-dim rounded-full flex items-center justify-center mb-4">
                     <FileText className="w-8 h-8 text-text-muted opacity-50" />
                   </div>
                   <h3 className="heading-sm text-primary mb-2">No active submissions</h3>
                   <p className="text-sm text-text-secondary mb-6">You haven't submitted any manuscripts to the journal yet.</p>
                   <Link href="/dashboard/submit" className="btn btn-secondary">
                      Begin a new Submission
                   </Link>
                </div>
             ) : (
                <ul className="divide-y divide-surface-dim/50">
                  {mySubmissions.map((sub: any) => (
                    <li key={sub.id} className="p-5 hover:bg-surface-low transition-colors block">
                       <div className="flex items-start justify-between gap-4">
                          <div>
                            <h4 className="font-serif font-bold text-lg text-primary mb-1 line-clamp-1">{sub.title}</h4>
                            <div className="text-xs text-text-secondary font-medium tracking-wide uppercase font-work mb-3">
                               {sub.articleType ? sub.articleType.replace(/_/g, ' ') : 'RESEARCH ARTICLE'}
                            </div>
                            <div className="flex items-center gap-4 text-xs text-text-muted">
                               <span className="flex items-center gap-1">
                                 <Clock className="w-3 h-3" /> Last updated {format(new Date(sub.updatedAt), "MMM d, yyyy")}
                               </span>
                            </div>
                          </div>
                          
                          {/* Status Badge */}
                          <div className={`tag rounded min-w-[100px] justify-center capitalize tracking-wide text-xs ${
                            sub.status === 'DRAFT' ? 'badge-draft' :
                            sub.status === 'UNDER_REVIEW' ? 'badge-in-review' :
                            sub.status === 'ACCEPTED' ? 'badge-accepted' : 'badge-submitted'
                          }`}>
                            {sub.status.replace(/_/g, ' ')}
                          </div>
                       </div>
                    </li>
                  ))}
                </ul>
             )}
          </div>
        </div>

        {/* Action Center / Quick Stats */}
        <div className="flex flex-col gap-6">
          <h2 className="heading-md text-primary mb-1">Action Center</h2>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-surface-card p-4 rounded sharp border border-surface-dim shadow-sm flex flex-col items-center text-center">
               <span className="text-3xl font-bold font-serif text-primary mb-1">{mySubmissions?.filter((s: any) => s.status === 'DRAFT').length || 0}</span>
               <span className="text-[10px] font-bold font-work uppercase tracking-wider text-text-muted">Drafts</span>
            </div>
            <div className="bg-surface-card p-4 rounded sharp border border-surface-dim shadow-sm flex flex-col items-center text-center">
               <span className="text-3xl font-bold font-serif text-primary mb-1">{mySubmissions?.filter((s: any) => s.status !== 'DRAFT').length || 0}</span>
               <span className="text-[10px] font-bold font-work uppercase tracking-wider text-text-muted">Submitted</span>
            </div>
          </div>

          {isReviewer && (
             <div className="bg-primary p-6 rounded sharp text-text-on-dark shadow-lg relative overflow-hidden mt-4 text-center">
               <div className="absolute top-0 right-0 w-32 h-32 bg-secondary opacity-20 blur-[30px] rounded-full translate-x-1/2 -translate-y-1/2"></div>
               <AlertCircle className="w-6 h-6 text-secondary mx-auto mb-3" />
               <h3 className="heading-sm mb-2 relative z-10">Pending Reviews</h3>
               <p className="text-xs text-surface/80 mb-4 relative z-10">You have new review requests awaiting your attention.</p>
               <Link href="/dashboard/reviews" className="btn bg-surface hover:bg-surface-low w-full text-primary border-none shadow-lg relative z-10">
                 View Tasks
               </Link>
             </div>
          )}
        </div>
      </div>
    </div>
  );
}
