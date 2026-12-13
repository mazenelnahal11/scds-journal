"use client";

import React, { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { trpc } from "@/lib/trpc";
import { CheckCircle, XCircle, Clock } from "lucide-react";
import Link from "next/link";

function InviteResponse() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  

  const [error, setError] = useState("");
  const [successStatus, setSuccessStatus] = useState<"ACCEPTED" | "REJECTED" | null>(null);

  const respondMutation = trpc.reviews.respondToInvitation.useMutation({
    onSuccess: (data) => {
      setSuccessStatus(data.status as "ACCEPTED" | "REJECTED");
      setError("");
    },
    onError: (err) => {
      setError((err instanceof Error ? err.message : "Please try again.") || "Failed to respond to invitation.");
    },
  });

  const handleResponse = (accept: boolean) => {
    if (!token) return;
    respondMutation.mutate({ token, accept });
  };

  if (!token) {
    return (
      <div className="max-w-2xl mx-auto py-12 text-center">
        <h1 className="heading-md text-primary mb-4">Invalid Invitation</h1>
        <p className="body-md text-text-muted mb-8">
          The invitation link appears to be broken or missing the secure token. Please ensure you clicked the full link from your email.
        </p>
        <Link href="/dashboard" className="btn btn-primary">Return to Dashboard</Link>
      </div>
    );
  }

  if (successStatus) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <div className="flex justify-center mb-6">
          {successStatus === "ACCEPTED" ? (
            <CheckCircle className="w-16 h-16 text-green-600" />
          ) : (
            <XCircle className="w-16 h-16 text-red-600" />
          )}
        </div>
        <h1 className="heading-md text-primary mb-4">
          Invitation {successStatus === "ACCEPTED" ? "Accepted" : "Declined"}
        </h1>
        <p className="body-md text-text-muted mb-8">
          {successStatus === "ACCEPTED" 
            ? "Thank you for agreeing to review this manuscript. It has now been added to your Active Reviews queue." 
            : "We have notified the editorial team of your decision to decline this review invitation. Thank you for letting us know."}
        </p>
        <Link href="/dashboard" className="btn btn-primary">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-12">
      <h1 className="heading-md text-primary mb-2">Peer Review Invitation</h1>
      <p className="body-md text-text-secondary mb-8 pb-6 border-b border-surface-dim">
        You have been invited to perform a peer review for a submitted manuscript. 
        Please indicate whether you are available to complete this assignment.
      </p>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded mb-8">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-4 justify-center mt-8">
        <button
          onClick={() => handleResponse(true)}
          disabled={respondMutation.isPending}
          className="btn bg-green-600 hover:bg-green-700 text-white flex-1 py-3 justify-center items-center gap-2 font-bold"
        >
          {respondMutation.isPending ? <Clock className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-5 h-5" />}
          Accept Assignment
        </button>
        <button
          onClick={() => handleResponse(false)}
          disabled={respondMutation.isPending}
          className="btn bg-red-600 hover:bg-red-700 text-white flex-1 py-3 justify-center items-center gap-2 font-bold"
        >
          {respondMutation.isPending ? <Clock className="w-4 h-4 animate-spin" /> : <XCircle className="w-5 h-5" />}
          Decline Assignment
        </button>
      </div>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-text-muted">Loading invitation...</div>}>
      <InviteResponse />
    </Suspense>
  );
}
