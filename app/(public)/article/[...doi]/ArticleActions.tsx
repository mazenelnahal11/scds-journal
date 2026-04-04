"use client";

import React, { useEffect } from "react";
import { Download, Quote, Share2 } from "lucide-react";
import { trpc } from "@/lib/trpc";

export function ArticleActions({ articleId, pdfUrl, title }: { articleId: string; pdfUrl: string; title: string }) {
  // Fire and forget view increment on mount
  const incrementView = trpc.articles.incrementView.useMutation();
  const incrementDownload = trpc.articles.incrementDownload.useMutation();

  useEffect(() => {
    incrementView.mutate({ articleId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [articleId]);

  const handleDownload = () => {
    incrementDownload.mutate({ articleId });
    window.open(`/api/download?key=${encodeURIComponent(pdfUrl)}`, "_blank");
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title, url: window.location.href });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert("Link copied to clipboard!");
    }
  };

  return (
    <div className="bg-surface-card rounded sharp shadow-card p-6 border-t-4 border-secondary flex flex-col gap-4">
       <button 
         onClick={handleDownload}
         className="btn btn-primary w-full flex items-center justify-center gap-2 h-12 shadow-lg shadow-primary/20"
       >
          <Download className="w-5 h-5" /> Download PDF
       </button>
       <div className="grid grid-cols-2 gap-3">
         <button 
           onClick={handleShare}
           className="btn btn-secondary bg-surface-dim !text-text-primary hover:bg-surface-dark border-none w-full flex items-center justify-center gap-2"
         >
            <Share2 className="w-4 h-4" /> Share
         </button>
         <button className="btn btn-secondary bg-surface-dim !text-text-primary hover:bg-surface-dark border-none w-full flex items-center justify-center gap-2">
            <Quote className="w-4 h-4" /> Cite
         </button>
       </div>
    </div>
  );
}
