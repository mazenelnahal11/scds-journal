"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { trpc } from "@/lib/trpc";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const resetMutation = trpc.auth.resetPassword.useMutation({
    onSuccess: () => {
      setSuccess(true);
      setError("");
    },
    onError: (err) => {
      setError((err instanceof Error ? err.message : "Please try again.") || "Failed to reset password. The link might be expired.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Reset token is missing from the URL. Please use the link from your email.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    resetMutation.mutate({ token, password });
  };

  if (success) {
    return (
      <div className="w-full">
        <div className="mb-8 text-center">
          <h2 className="heading-lg text-primary mb-2">Password Reset Successful</h2>
          <p className="body-sm text-text-muted mt-4">
            Your password has been successfully updated. You can now sign in with your new credentials.
          </p>
        </div>
        <div className="mt-8">
          <button
            onClick={() => {
              router.push("/auth/login");
              router.refresh();
            }}
            className="btn btn-primary w-full"
          >
            Go to Sign In
          </button>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="w-full text-center">
        <div className="p-4 bg-red-50 text-red-700 text-sm rounded sharp border border-red-200 mb-6">
          Missing reset token. Please ensure you clicked the full link in your email.
        </div>
        <Link href="/auth/forgot-password" className="btn btn-secondary w-full text-center">
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="mb-8">
        <h2 className="heading-lg text-primary mb-2">Create New Password</h2>
        <p className="body-sm text-text-muted">
          Your new password must be at least 8 characters long and include an uppercase letter, a lowercase letter, a number, and a special character.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-3 bg-red-50 text-red-700 text-sm rounded sharp border border-red-200">
            {error}
          </div>
        )}

        <div>
          <label className="input-label" htmlFor="password">
            New Password
          </label>
          <input
            id="password"
            type="password"
            required
            className="input-field"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={resetMutation.isPending}
          />
        </div>

        <div>
          <label className="input-label" htmlFor="confirmPassword">
            Confirm New Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            className="input-field"
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={resetMutation.isPending}
          />
        </div>

        <button
          type="submit"
          disabled={resetMutation.isPending}
          className="btn btn-primary w-full"
        >
          {resetMutation.isPending ? "Resetting..." : "Reset Password"}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="text-center py-10 text-text-muted">Loading...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
