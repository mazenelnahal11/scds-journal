"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertOctagon, RotateCcw } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log the error to an error reporting service
    console.error("Global Application Crash Captured:", error);
  }, [error]);

  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Navbar />
      
      <main className="flex-1 flex items-center justify-center p-6">
         <div className="bg-surface-card border-x-4 border-l-red-500 border-r-surface-dim border-y border-y-surface-dim p-8 md:p-12 max-w-xl w-full rounded sharp shadow-card relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-red-500 opacity-5 blur-[40px] pointer-events-none"></div>
            
            <div className="flex items-center gap-4 mb-6">
              <div className="w-16 h-16 bg-red-50 text-red-600 rounded-full flex items-center justify-center shrink-0">
                 <AlertOctagon className="w-8 h-8" />
              </div>
              <div>
                 <h1 className="heading-lg text-primary">System Exception</h1>
                 <p className="text-sm font-work uppercase tracking-wider font-bold text-text-muted mt-1">Runtime Crash Detected</p>
              </div>
            </div>

            <p className="body-md text-text-secondary mb-8">
               We apologize, but an unexpected error occurred while processing this interface. The engineering team has been notified.
            </p>

            <div className="bg-surface-low p-4 rounded text-xs font-mono text-text-muted border border-surface-dim overflow-x-auto mb-8 break-all max-h-32">
               {error.message || "Unknown rendering exception"}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
               <button 
                 onClick={() => reset()} 
                 className="btn bg-primary text-text-on-dark flex-1 shadow-lg hover:bg-primary-dark"
               >
                  <RotateCcw className="w-4 h-4 mr-2" /> Try Again
               </button>
               <Link href="/" className="btn btn-secondary flex-1 bg-surface-card border-surface-dim">
                  Return Safely to Home
               </Link>
            </div>
         </div>
      </main>
    </div>
  );
}
