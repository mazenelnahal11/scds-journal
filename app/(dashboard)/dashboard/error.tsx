"use client";

import React from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import Link from "next/link";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
      <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mb-6 border-2 border-red-100">
        <AlertTriangle className="w-10 h-10 text-red-500" />
      </div>

      <h2 className="display-sm text-primary mb-3">Something Went Wrong</h2>
      <p className="body-md text-text-secondary max-w-md mb-2">
        An unexpected error occurred while loading this page. This has been logged for investigation.
      </p>

      {error?.message && (
        <div className="bg-red-50 border border-red-200 rounded sharp px-4 py-2 mt-2 mb-6 max-w-lg">
          <p className="text-sm text-red-700 font-mono break-all">{error.message}</p>
        </div>
      )}

      <div className="flex items-center gap-3 mt-4">
        <button
          onClick={reset}
          className="btn btn-primary flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
        <Link href="/dashboard" className="btn bg-surface border border-surface-dim text-primary hover:bg-surface-dim/50">
          <Home className="w-4 h-4" /> Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
