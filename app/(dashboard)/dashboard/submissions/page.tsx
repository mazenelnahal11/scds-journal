"use client";

import React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { trpc } from "@/lib/trpc";
import { FileText, Plus, Clock, CheckCircle } from "lucide-react";
import { format } from "date-fns";

export default function MySubmissionsPage() {
  const searchParams = useSearchParams();
  const showSuccess = searchParams.get("success") === "true";

  const { data: mySubmissions, isLoading } = trpc.submissions.getMySubmissions.useQuery();

  return (
    <div className="flex flex-col max-w-5xl gap-8 pb-12">
      {showSuccess && (
        <div className="bg-green-50 border border-green-200 text-green-800 p-4 rounded sharp flex items-start gap-3 shadow-sm">
          <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-sm text-green-800">Manuscript Submitted Successfully</h3>
            <p className="text-sm text-green-700 opacity-90 mt-1">
              Your submission has been received and is now pending editorial desk review. You can track its status below.
            </p>
          </div>
        </div>
      )}

      <div className="flex items-end justify-between border-b border-surface-dim pb-4">
        <div>
          <h1 className="display-sm text-primary mb-2">My Submissions</h1>
          <p className="body-md text-text-secondary">
             Track the progress and peer-review status of all your manuscripts.
          </p>
        </div>
        <Link href="/dashboard/submit" className="btn btn-primary h-10 shadow-sm shrink-0">
          <Plus className="w-4 h-4" /> New Submission
        </Link>
      </div>

      <div className="bg-surface border border-surface-dim/60 shadow-sm rounded sharp overflow-hidden">
        {isLoading ? (
          <div className="p-16 text-center text-text-muted">Loading submissions...</div>
        ) : !mySubmissions || mySubmissions.length === 0 ? (
          <div className="p-16 text-center flex flex-col items-center">
             <div className="w-16 h-16 bg-surface-dim rounded-full flex items-center justify-center mb-4">
               <FileText className="w-8 h-8 text-text-muted opacity-50" />
             </div>
             <h3 className="heading-sm text-primary mb-2">No active submissions</h3>
             <p className="text-sm text-text-secondary mb-6">You haven&apos;t submitted any manuscripts to the journal yet.</p>
             <Link href="/dashboard/submit" className="btn btn-secondary">
                Begin a new Submission
             </Link>
          </div>
        ) : (
          <table className="w-full text-sm text-left">
             <thead className="bg-surface-low text-text-secondary font-work uppercase tracking-wider text-[10px]">
               <tr>
                 <th className="px-6 py-4 font-bold border-b border-surface-dim">Manuscript Details</th>
                 <th className="px-6 py-4 font-bold border-b border-surface-dim">Status</th>
                 <th className="px-6 py-4 font-bold border-b border-surface-dim hidden md:table-cell">Last Updated</th>
               </tr>
             </thead>
             <tbody className="divide-y divide-surface-dim/50">
               {mySubmissions.map((sub) => (
                 <tr key={sub.id} className="hover:bg-surface-low transition-colors cursor-pointer" onClick={() => window.location.href = `/dashboard/submissions/${sub.id}`}>
                    <td className="px-6 py-4 max-w-md">
                      <h4 className="font-serif font-bold text-base text-primary mb-1 line-clamp-1">{sub.title}</h4>
                      <div className="text-[10px] text-text-muted font-work uppercase tracking-wider font-bold">
                         {sub.articleType ? sub.articleType.replace(/_/g, ' ') : 'RESEARCH ARTICLE'} • {sub.cluster?.name}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className={`tag rounded justify-center capitalize tracking-wide text-xs ${
                        sub.status === 'DRAFT' ? 'badge-draft' :
                        sub.status === 'IN_REVIEW' ? 'badge-in-review' :
                        sub.status === 'ACCEPTED' ? 'badge-accepted' : 'badge-submitted'
                      }`}>
                        {sub.status.replace(/_/g, ' ')}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs text-text-muted hidden md:table-cell">
                      <div className="flex items-center gap-1.5 border border-surface-dim rounded px-2 py-1 w-fit bg-surface">
                         <Clock className="w-3 h-3 text-secondary" /> {format(new Date(sub.updatedAt), "MMM d, yyyy")}
                      </div>
                    </td>
                 </tr>
               ))}
             </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
