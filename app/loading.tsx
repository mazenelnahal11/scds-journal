import React from "react";
import { Navbar } from "@/components/layout/navbar";

export default function GlobalLoading() {
  return (
    <div className="flex flex-col min-h-screen bg-surface">
      <Navbar />
      
      <main className="flex-1 flex flex-col pt-32 px-4 container-page w-full mx-auto">
        
        {/* Animated Skeleton Header */}
        <div className="flex items-center gap-4 mb-12">
           <div className="w-16 h-16 bg-surface-dim/40 rounded-full animate-pulse border border-surface-dim"></div>
           <div className="flex flex-col gap-2">
             <div className="h-8 w-64 bg-surface-dim/30 rounded animate-pulse"></div>
             <div className="h-4 w-48 bg-surface-dim/20 rounded animate-pulse"></div>
           </div>
        </div>

        {/* Skeleton Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
           {[1, 2, 3, 4, 5, 6].map(i => (
             <div key={i} className="h-64 bg-surface-dim/20 rounded sharp border border-surface-dim/50 animate-pulse flex flex-col p-6">
                <div className="h-4 w-1/4 bg-surface-dim/40 rounded mb-4"></div>
                <div className="h-6 w-3/4 bg-surface-dim/30 rounded mb-6"></div>
                <div className="flex-1"></div>
                <div className="h-3 w-1/2 bg-surface-dim/20 rounded mb-2"></div>
                <div className="h-3 w-1/3 bg-surface-dim/20 rounded"></div>
             </div>
           ))}
        </div>
      </main>
    </div>
  );
}
