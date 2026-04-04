import React from "react";
import { Loader2 } from "lucide-react";

export default function DashboardLoading() {
  return (
    <div className="flex flex-col h-[60vh] items-center justify-center">
      <div className="relative">
         <div className="absolute inset-0 bg-secondary blur-xl opacity-20 rounded-full animate-pulse"></div>
         <Loader2 className="w-12 h-12 text-secondary animate-spin relative z-10" />
      </div>
      <p className="mt-4 text-sm font-bold text-text-muted uppercase tracking-wider font-work animate-pulse">
        Fetching secure payload...
      </p>
    </div>
  );
}
