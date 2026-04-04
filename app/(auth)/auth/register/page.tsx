"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc";

export default function RegisterPage() {
  const router = useRouter();
  
  // Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [affiliation, setAffiliation] = useState("");
  
  // Mutation
  const registerMutation = trpc.auth.register.useMutation({
    onSuccess: () => {
      router.push("/auth/verify-email?registered=true");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
        {registerMutation.error && (
          <div className="p-3 bg-red-50 text-red-700 text-sm rounded sharp border border-red-200">
            {(() => {
              const err = registerMutation.error;
              // Check for Zod validation errors from tRPC
              if (err.data?.zodError?.fieldErrors) {
                const fieldErrors = err.data.zodError.fieldErrors as Record<string, string[]>;
                return Object.entries(fieldErrors).map(([field, msgs]) => (
                  <div key={field} className="mb-1">
                    <strong className="capitalize">{field}:</strong> {(msgs as string[]).join(', ')}
                  </div>
                ));
              }
              // Fallback to plain message
              if (err.message.includes('Email already registered')) {
                return 'An account with this email already exists. Please sign in instead.';
              }
              return err.message || 'Registration failed. Please try again.';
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
            placeholder="Dr. Jane Doe"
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
            minLength={8}
            className="input-field"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={registerMutation.isPending}
            autoComplete="new-password"
          />
          <p className="input-error-text !text-text-muted mt-2">
            Must be at least 8 characters long.
          </p>
        </div>

        <div>
          <label className="input-label" htmlFor="affiliation">
            Primary Affiliation (Optional)
          </label>
          <input
            id="affiliation"
            type="text"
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
