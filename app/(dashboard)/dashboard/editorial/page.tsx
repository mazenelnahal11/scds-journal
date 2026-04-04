"use client";

import React, { useState } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { Search, Filter, BookOpen, Clock, AlertCircle, ArrowRight, UserCircle } from "lucide-react";
import { format } from "date-fns";

export default function EditorialQueuePage() {
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  
  // Use the established getQueue router
  const { data: queue, isLoading } = trpc.editorial.getQueue.useQuery({
    status: statusFilter === "ALL" ? undefined : statusFilter,
  });

  return (
    <div className="flex flex-col max-w-6xl gap-8 pb-12">
      <div className="mb-4">
        <h1 className="display-sm text-primary mb-2">Editorial Queue</h1>
        <p className="body-md text-text-secondary border-l-2 border-secondary pl-3">
          Manage submitted manuscripts, assign peer reviewers, and record final publication decisions.
        </p>
      </div>

      <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp overflow-hidden">
        
        {/* Controls Bar */}
        <div className="p-4 md:p-6 border-b border-surface-dim bg-surface-low/50 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-text-muted" />
            <span className="text-sm font-bold tracking-wider uppercase font-work text-text-secondary">Filter by Status</span>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {["ALL", "SUBMITTED", "UNDER_REVIEW", "REVISION_REQUESTED", "ACCEPTED"].map(status => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-bold rounded cursor-pointer transition-colors ${
                  statusFilter === status 
                    ? "bg-primary text-text-on-dark shadow-sm" 
                    : "bg-surface text-text-secondary border border-surface-dim hover:border-secondary/50"
                }`}
              >
                {status.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="overflow-x-auto min-h-[400px]">
          {isLoading ? (
            <div className="p-12 text-center text-text-muted flex flex-col items-center">
              <Clock className="w-8 h-8 opacity-20 mb-4 animate-spin" />
              Loading editorial queue...
            </div>
          ) : !queue || queue.length === 0 ? (
            <div className="p-16 text-center flex flex-col items-center">
               <div className="w-16 h-16 bg-surface-dim rounded-full flex items-center justify-center mb-4">
                 <AlertCircle className="w-8 h-8 text-text-muted opacity-50" />
               </div>
               <h3 className="heading-sm text-primary mb-2">No Submissions Found</h3>
               <p className="text-sm text-text-secondary">There are currently no manuscripts matching this criteria.</p>
            </div>
          ) : (
            <table className="w-full text-sm text-left">
              <thead className="bg-primary text-text-on-dark font-work uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-4 font-bold">Manuscript</th>
                  <th className="px-6 py-4 font-bold hidden md:table-cell">Corresponding Author</th>
                  <th className="px-6 py-4 font-bold">Status</th>
                  <th className="px-6 py-4 font-bold hidden lg:table-cell">Timestamps</th>
                  <th className="px-6 py-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-dim/60">
                {queue.map((sub: any) => (
                  <tr key={sub.id} className="hover:bg-surface-low transition-colors group">
                    <td className="px-6 py-4 max-w-[300px]">
                      <div className="font-serif text-primary font-bold text-base line-clamp-2 mb-1">
                        {sub.title}
                      </div>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-[10px] bg-surface-dim/50 border border-surface-dim text-text-secondary px-2 py-0.5 rounded font-work font-bold uppercase tracking-wide">
                          {sub.cluster?.name || "Uncategorized"}
                        </span>
                      </div>
                    </td>
                    
                    <td className="px-6 py-4 hidden md:table-cell">
                      <div className="flex items-center gap-2">
                        <UserCircle className="w-4 h-4 text-text-muted" />
                        <span className="font-medium text-text-secondary line-clamp-1">
                          {sub.authors?.[0]?.name || sub.submittedBy?.name || "Unknown"}
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className={`tag text-[10px] w-full justify-center ${
                        sub.status === 'SUBMITTED' ? 'badge-in-review' :
                        sub.status === 'UNDER_REVIEW' ? 'badge-revision bg-blue-100 text-blue-800' :
                        sub.status === 'ACCEPTED' ? 'badge-accepted' : 'badge-draft'
                      }`}>
                        {sub.status.replace(/_/g, ' ')}
                      </div>
                      {sub.status === 'UNDER_REVIEW' && (
                        <div className="text-[10px] text-center mt-1 text-text-muted font-bold">
                          {sub._count?.reviews || 0} Reviews
                        </div>
                      )}
                    </td>

                    <td className="px-6 py-4 hidden lg:table-cell text-[11px] text-text-muted">
                      <div><span className="font-medium text-text-secondary">Submitted:</span> {format(new Date(sub.createdAt), "MMM d, yyyy")}</div>
                      <div><span className="font-medium text-text-secondary">Updated:</span> {format(new Date(sub.updatedAt), "MMM d, yyyy")}</div>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <Link 
                        href={`/dashboard/editorial/${sub.id}`} 
                        className="inline-flex items-center gap-1 btn btn-secondary !px-4 h-9 !text-xs"
                      >
                        Manage <ArrowRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
