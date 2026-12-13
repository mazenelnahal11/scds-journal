"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { trpc } from "@/lib/trpc";
// passwordSchema is used for type-safety only in the query? No, let's remove if unused.

export default function RegisterPage() {
  const router = useRouter();

  // Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [affiliation, setAffiliation] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  // Complexity Helper from Shared Schema
  const getPasswordRequirements = (pw: string) => ({
    min: pw.length >= 8,
    upper: /[A-Z]/.test(pw),
    lower: /[a-z]/.test(pw),
    num: /[0-9]/.test(pw),
    special: /[^A-Za-z0-9]/.test(pw),
  });

  const requirements = getPasswordRequirements(password);
  const isPasswordValid = Object.values(requirements).every(Boolean);

  // Mutation
  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: async (data, credentials) => {
      if (data.requiresEmailVerification) {
        router.push("/auth/verify-email?registered=true");
        return;
      }
      try {
        const result = await signIn("credentials", { email: credentials.email, password: credentials.password, redirect: false });
        if (result?.error) { setLocalError("Your account is ready. Sign in to continue."); return; }
        router.replace("/dashboard");
        router.refresh();
      } catch { setLocalError("Your account is ready. Sign in to continue."); }
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    if (!isPasswordValid) {
      setLocalError("Please meet all password requirements before registering.");
      return;
    }

    registerMutation.mutate({
      name,
      email,
      password,
      affiliation,
    });
  };

  return (
    <div className="w-full">
      <div className="mb-8">
        <h2 className="heading-lg text-primary mb-2">Create an Account</h2>
        <p className="body-sm text-text-muted">
          Register to submit manuscripts and participate in peer review.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {(registerMutation.error || localError) && (
          <div className="p-3 bg-red-50 text-red-700 text-sm rounded sharp border border-red-200">
            {localError || (() => {
              const err = registerMutation.error!;
              if (err.data?.zodError?.fieldErrors) {
                const fieldErrors = err.data.zodError.fieldErrors as Record<string, string[]>;
                return Object.entries(fieldErrors).map(([field, msgs]) => (
                  <div key={field} className="mb-1">
                    <strong className="capitalize">{field}:</strong> {(msgs as string[]).join(', ')}
                  </div>
                ));
              }
              if ((err instanceof Error ? err.message : "Please try again.").includes('Email already registered')) {
                return 'An account with this email already exists. Please sign in instead.';
              }
              return (err instanceof Error ? err.message : "Please try again.") || 'Registration failed. Please try again.';
            })()}
          </div>
        )}

        <div>
          <label className="input-label" htmlFor="name">
            Full Name
          </label>
          <input
            id="name"
            type="text"
            required
            className="input-field"
            placeholder="Your full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={registerMutation.isPending}
          />
        </div>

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
            disabled={registerMutation.isPending}
            autoComplete="new-email"
          />
        </div>

        <div>
           <label className="input-label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            className="input-field"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={registerMutation.isPending}
            autoComplete="new-password"
          />

          <div className="mt-3 p-3 bg-surface-muted rounded sharp border border-border-light space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-text-muted mb-2">Password Requirements</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {[
                { label: "8+ Characters", met: requirements.min },
                { label: "Uppercase", met: requirements.upper },
                { label: "Lowercase", met: requirements.lower },
                { label: "Number", met: requirements.num },
                { label: "Special Char", met: requirements.special },
              ].map((req) => (
                <div key={req.label} className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${req.met ? 'bg-green-500' : 'bg-text-muted/30'}`} />
                  <span className={`text-[11px] ${req.met ? 'text-green-700 font-medium' : 'text-text-muted'}`}>{req.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div>
           <label className="input-label" htmlFor="confirmPassword">
            Confirm Password
          </label>
          <input
            id="confirmPassword"
            type="password"
            required
            className={`input-field ${confirmPassword && password !== confirmPassword ? 'border-red-300 ring-1 ring-red-100' : ''}`}
            placeholder="••••••••"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={registerMutation.isPending}
            autoComplete="new-password"
          />
          {confirmPassword && password !== confirmPassword && (
            <p className="text-[11px] text-red-600 mt-1 font-medium italic">Passwords do not match</p>
          )}
        </div>

        <div>
          <label className="input-label" htmlFor="affiliation">
            Primary Affiliation/Institution
          </label>
          <input
            id="affiliation"
            type="text"
            required
            className="input-field"
            placeholder="University or Research Institute"
            value={affiliation}
            onChange={(e) => setAffiliation(e.target.value)}
            disabled={registerMutation.isPending}
          />
        </div>

        <button
          type="submit"
          disabled={registerMutation.isPending}
          className="btn btn-primary w-full mt-6"
        >
          {registerMutation.isPending ? "Registering..." : "Create Account"}
        </button>
      </form>

      <p className="text-center text-sm text-text-secondary mt-8">
        Already have an account?{" "}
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
