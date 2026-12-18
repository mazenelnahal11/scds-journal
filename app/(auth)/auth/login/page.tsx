"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getProviders, signIn } from "next-auth/react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  useEffect(() => {
    setReady(true);
    getProviders().then((providers) => setGoogleEnabled(!!providers?.google)).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const result = await signIn("credentials", {
        redirect: false,
        email,
        password,
      });

      if (result?.error) {
        if (result.code === "EMAIL_NOT_VERIFIED") {
          setError("Please verify your email address before signing in. Check your inbox for the verification link.");
        } else if (result.code === "RATE_LIMITED") {
          setError("Too many login attempts. Your account has been temporarily locked for 15 minutes. Please try again later.");
        } else if (result.code === "ACCOUNT_DEACTIVATED") {
          setError("Your account has been deactivated. Please contact the editorial office.");
        } else {
          setError("Invalid email or password.");
        }
        setIsLoading(false);
      } else {
        const requested = new URLSearchParams(window.location.search).get("returnTo");
        const destination = new URL(requested?.startsWith("/dashboard") ? requested : "/dashboard", window.location.origin);
        const allowed = destination.origin === window.location.origin &&
          (destination.pathname === "/dashboard" || destination.pathname.startsWith("/dashboard/"));
        router.push(allowed ? destination.pathname + destination.search + destination.hash : "/dashboard");
        router.refresh();
      }
    } catch {
      setError("An unexpected error occurred. Please try again.");
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="mb-8">
        <h2 className="heading-lg text-primary mb-2">Welcome Back</h2>
        <p className="body-sm text-text-muted">
          Sign in to access your dashboard, track submissions, and review
          assigned manuscripts.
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
            disabled={isLoading || !ready}
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="input-label" htmlFor="password">
              Password
            </label>
            <Link
              href="/auth/forgot-password"
              className="text-xs font-work font-medium text-secondary hover:text-secondary-dark transition-colors"
            >
              Forgot Password?
            </Link>
          </div>
          <input
            id="password"
            type="password"
            required
            className="input-field"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading || !ready}
          />
        </div>

        <button
          type="submit"
          disabled={isLoading || !ready}
          className="btn btn-primary w-full"
        >
          {isLoading ? "Signing in..." : "Sign In"}
        </button>
      </form>

      {/* Optional Google SSO per spec */}
      {googleEnabled && <div className="mt-8">
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-surface-dim"></div>
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-surface-card px-2 text-text-muted uppercase font-work font-medium tracking-wide">
              Or continue with
            </span>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary w-full mt-6"
          onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
        >
          <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
            <path
              fill="currentColor"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="currentColor"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="currentColor"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="currentColor"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Google
        </button>
      </div>}

      <p className="text-center text-sm text-text-secondary mt-8">
        Don&apos;t have an account?{" "}
        <Link
          href="/auth/register"
          className="font-work font-medium text-secondary hover:text-secondary-dark transition-colors"
        >
          Register here
        </Link>
      </p>
    </div>
  );
}
