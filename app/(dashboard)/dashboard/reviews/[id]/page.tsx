"use client";
import { notify } from "@/components/ui/feedback";

import React, { useState } from "react";
import { useParams } from "next/navigation";
import { trpc } from "@/lib/trpc";
import { ArrowLeft, CheckCircle, FileText, AlertTriangle, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

export default function ReviewEvaluationForm() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  // We actually don't have a getReviewById in trpc. Let's use getAssigned and filter.
  // Wait, trpc.reviews doesn't have getById either. We can just use the submission ID directly or fetch all user's assignments and find this one.
  const { data: assignments, isLoading } = trpc.reviews.getAssigned.useQuery();
  const review = assignments?.find(r => r.id === params.id);

  const submitReviewMut = trpc.reviews.submitReview.useMutation();

  const [decision, setDecision] = useState<string>("MINOR_REVISION");
  const [commentsToAuthor, setCommentsToAuthor] = useState("");
  const [confidentialComments, setConfidentialComments] = useState("");
  const [scores, setScores] = useState({
    originality: 3,
    technicalQuality: 3,
    clarity: 3,
    significance: 3,
    references: 3,
  });

  if (isLoading) return <div className="p-12 text-center text-text-muted">Loading review matrix...</div>;
  if (!review) return <div className="p-12 text-center text-red-500">Assignment not found or unauthorized.</div>;
  if (review.isComplete) return <div className="p-12 text-center text-green-600 font-bold">This review has already been submitted.</div>;
  if (!["SUBMITTED", "DESK_REVIEW", "IN_REVIEW"].includes(review.submission.status)) return <div className="p-12 text-center text-text-secondary">This review assignment is closed while the manuscript is {review.submission.status.toLowerCase().replaceAll("_", " ")}.</div>;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (commentsToAuthor.length < 50) {
       notify("Please provide at least 50 characters of constructive feedback for the authors.");
       return;
    }

    try {
      await submitReviewMut.mutateAsync({
        reviewId: review.id,
        decision: decision as "ACCEPT" | "MINOR_REVISION" | "MAJOR_REVISION" | "REJECT",
        commentsToAuthor,
        confidentialComments,
        scores,
      });
      notify("Review submitted successfully.", "success");
      router.push("/dashboard/reviews");
    } catch {
      notify("Failed to submit review. Please try again.");
    }
  };

  const handleScoreChange = (param: keyof typeof scores, value: number) => {
    setScores(prev => ({ ...prev, [param]: value }));
  };

  return (
    <div className="flex flex-col gap-8 max-w-4xl mx-auto pb-12">
      <div className="flex items-center gap-2 mb-2">
        <Link href="/dashboard/reviews" className="text-sm font-medium text-text-muted hover:text-primary flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back to Assignments
        </Link>
      </div>

      <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp overflow-hidden">
         <div className="bg-primary text-text-on-dark p-6 md:p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-surface/10 rounded-full blur-[20px] translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>
            <div className="relative z-10 flex flex-col gap-2">
               <span className="text-xs uppercase font-work font-bold tracking-wider text-secondary">
                 Review Assignment: {review.submission.articleType.replace(/_/g, ' ')}
               </span>
               <h1 className="heading-xl">{review.submission.title}</h1>
               <div className="text-sm text-surface/80 flex items-center gap-4 mt-2">
                  <span>Due: {review.dueDate ? format(new Date(review.dueDate), "MMM d, yyyy") : "No due date"}</span>
                  <span className="w-1.5 h-1.5 bg-secondary rounded-full"></span>
                  <span className="uppercase text-[10px] tracking-wider font-bold">Double-Blind</span>
               </div>
            </div>
         </div>
         <div className="p-6 md:p-8 bg-surface-low border-b border-surface-dim">
           <h3 className="text-sm font-bold text-primary mb-2 flex items-center gap-2">
             <FileText className="w-4 h-4 text-secondary" /> Abstract
           </h3>
           <p className="text-sm text-text-secondary leading-relaxed bg-surface border border-surface-dim p-4 rounded sharp">
              {review.submission.abstract}
           </p>
         </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
         {/* Quantitative Scoring */}
         <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
            <h2 className="heading-md text-primary mb-2">Quantitative Assessment</h2>
            <p className="text-sm text-text-muted mb-6">Rate the following aspects from 1 (Poor) to 5 (Excellent).</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               {[
                 { key: "originality", label: "Originality & Novelty" },
                 { key: "technicalQuality", label: "Technical & Methodological Quality" },
                 { key: "clarity", label: "Clarity of Presentation" },
                 { key: "significance", label: "Significance to Field" },
                 { key: "references", label: "Relevance of References" },
               ].map(metric => (
                 <div key={metric.key} className="flex flex-col gap-2">
                   <label className="text-sm font-medium text-text-secondary">{metric.label}</label>
                   <div className="flex items-center gap-2">
                     {[1, 2, 3, 4, 5].map(val => (
                       <button
                         key={val}
                         type="button"
                         onClick={() => handleScoreChange(metric.key as keyof typeof scores, val)}
                         className={`w-10 h-10 rounded sharp border flex items-center justify-center font-bold transition-colors ${
                           scores[metric.key as keyof typeof scores] === val
                             ? "bg-primary text-text-on-dark border-primary"
                             : "bg-surface-low text-text-muted border-surface-dim hover:border-secondary"
                         }`}
                       >
                         {val}
                       </button>
                     ))}
                   </div>
                 </div>
               ))}
            </div>
         </div>

         {/* Qualitative Feedback */}
         <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
            <h2 className="heading-md text-primary mb-6">Qualitative Feedback</h2>

            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-1">
                <label className="input-label flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-secondary" /> Comments to Authors (Visible to Authors)
                </label>
                <textarea
                  required
                  rows={8}
                  className="input-field resize-y bg-surface-low p-3 rounded"
                  placeholder="Provide constructive feedback, critique methodology, and suggest improvements..."
                  value={commentsToAuthor}
                  onChange={e => setCommentsToAuthor(e.target.value)}
                />
                <span className="text-[10px] text-text-muted mt-1 text-right">{commentsToAuthor.length} / 50 min chars</span>
              </div>

              <div className="flex flex-col gap-1 mt-4 point">
                <label className="input-label flex items-center gap-2 text-indigo-700">
                  <AlertTriangle className="w-4 h-4 text-indigo-500" /> Confidential Comments (Visible to Editors Only)
                </label>
                <textarea
                  rows={4}
                  className="input-field resize-y border-indigo-200 focus:border-indigo-500 bg-indigo-50 p-3 rounded"
                  placeholder="Private notes to the editorial board regarding suspicion of plagiarism, severe methodological flaws, etc..."
                  value={confidentialComments}
                  onChange={e => setConfidentialComments(e.target.value)}
                />
              </div>
            </div>
         </div>

         {/* Final Recommendation */}
         <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
            <h2 className="heading-md text-primary mb-6">Final Recommendation</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { val: "ACCEPT", label: "Accept Submission", color: "border-green-600 bg-green-50 text-green-800" },
                { val: "MINOR_REVISION", label: "Minor Revision", color: "border-blue-600 bg-blue-50 text-blue-800" },
                { val: "MAJOR_REVISION", label: "Major Revision", color: "border-orange-600 bg-orange-50 text-orange-800" },
                { val: "REJECT", label: "Reject Submission", color: "border-red-600 bg-red-50 text-red-800" },
              ].map(opt => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setDecision(opt.val)}
                  className={`p-4 rounded border-2 font-bold text-center transition-all ${
                    decision === opt.val ? `${opt.color} shadow-sm ring-2 ring-offset-2 ring-primary` : "border-surface-dim bg-surface text-text-muted hover:border-text-muted"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="mt-10 pt-6 border-t border-surface-dim flex justify-end">
               <button type="submit" disabled={submitReviewMut.isPending} className="btn btn-primary h-12 px-10 text-lg shadow-lg">
                 {submitReviewMut.isPending ? "Submitting..." : <><CheckCircle className="w-5 h-5 mr-2" /> Finalize & Submit Review</>}
               </button>
            </div>
         </div>
      </form>
    </div>
  );
}
