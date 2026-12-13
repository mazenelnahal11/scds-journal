"use client";

import React, { useState } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { JOURNAL_EMAIL } from "@/lib/journal";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const policy = trpc.auth.registrationPolicy.useQuery();
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const requestReset = trpc.auth.requestPasswordReset.useMutation({
    onSuccess: () => {
      setSuccess(true);
      setError("");
    },
    onError: (err) => {
      setError((err instanceof Error ? err.message : "Please try again.") || "An unexpected error occurred.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    requestReset.mutate({ email });
  };

  if (policy.isPending) return <p role="status" className="body-sm">Loading account options...</p>;
  if (policy.data?.emailEnabled === false) return <div className="w-full space-y-5">
    <h2 className="heading-lg text-primary">Password assistance</h2>
    <p className="body-sm text-text-muted">Contact the journal administrator to reset your password.</p>
    <a className="text-secondary underline" href={`mailto:${JOURNAL_EMAIL}`}>{JOURNAL_EMAIL}</a>
    <Link href="/auth/login" className="btn btn-secondary w-full">Return to Sign In</Link>
  </div>;

  if (success) {
    return (
      <div className="w-full">
        <div className="mb-8 text-center">
          <h2 className="heading-lg text-primary mb-2">Check your email</h2>
          <p className="body-sm text-text-muted mt-4">
            If an account exists for <span className="font-medium text-text-primary">{email}</span>, we have sent a password reset link.
          </p>
          <p className="body-sm text-text-muted mt-2">
            Please check your inbox and spam folder. The link will expire in 1 hour.
          </p>
        </div>
        <div className="mt-8 text-center">
          <Link href="/auth/login" className="btn btn-secondary w-full text-center">
            Return to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-8">
        <h2 className="heading-lg text-primary mb-2">Reset Password</h2>
        <p className="body-sm text-text-muted">
          Enter your email address and we&apos;ll send you a link to reset your password.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-3 bg-red-50 text-red-700 text-sm rounded sharp border border-red-200">
            {error}
          </div>
        )}

        <div>
          <label className="input-label" htmlFor="email">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            required
            className="input-field"
            placeholder="name@institution.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={requestReset.isPending}
          />
        </div>

        <button
          type="submit"
          disabled={requestReset.isPending}
          className="btn btn-primary w-full"
        >
          {requestReset.isPending ? "Sending link..." : "Send Reset Link"}
        </button>
      </form>

      <p className="text-center text-sm text-text-secondary mt-8">
        Remember your password?{" "}
        <Link
          href="/auth/login"
          className="font-work font-medium text-secondary hover:text-secondary-dark transition-colors"
        >
          Sign in here
        </Link>
      </p>
    </div>
  );
}
