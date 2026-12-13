"use client";

import React, { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle, Mail, ArrowRight } from "lucide-react";
import { trpc } from "@/lib/trpc";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered") === "true";
  const token = searchParams.get("token");
  const [email, setEmail] = useState("");
  const verify = trpc.auth.verifyEmail.useMutation();
  const resend = trpc.auth.resendVerification.useMutation();

  if (registered && !token) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm mx-auto">
        <div className="w-16 h-16 bg-surface-dim/40 rounded-full flex items-center justify-center mb-6">
           <Mail className="w-8 h-8 text-secondary" />
        </div>
        <h1 className="heading-lg text-primary mb-2">Check Your Email</h1>
        <p className="body-md text-text-secondary mb-6">
          Please open the verification link in your inbox to activate your account. You can request another link below.
        </p>
        <form className="w-full text-left space-y-4" onSubmit={event => { event.preventDefault(); resend.mutate({ email }); }}>
          <label htmlFor="resend-email" className="input-label">Email address</label>
          <input id="resend-email" type="email" autoComplete="email" required className="input-field" value={email} onChange={event => setEmail(event.target.value)} />
          <button className="btn btn-secondary w-full" disabled={resend.isPending}>Resend verification link</button>
          {resend.isSuccess && <p role="status" className="text-sm text-success">If your account needs verification, a link has been requested.</p>}
          {resend.error && <p role="alert" className="text-sm text-error">{resend.error.message}</p>}
        </form>
      </div>
    );
  }

  if (!verify.isSuccess) return <div className="p-8 text-center max-w-sm mx-auto">
    <Mail className="w-12 h-12 text-secondary mx-auto mb-6" />
    <h1 className="heading-lg mb-3">{token ? "Verify your email" : "Verification link required"}</h1>
    <p className="body-md text-text-secondary mb-6">{token ? "Confirm your email address to activate your journal account." : "Open the link in your email or request a new verification link."}</p>
    {verify.error && <p role="alert" className="text-error mb-4">{verify.error.message}</p>}
    {token && <button className="btn btn-primary w-full" disabled={verify.isPending} onClick={() => verify.mutate({ token })}>{verify.isPending ? "Verifying…" : "Verify email address"}</button>}
    <Link href="/auth/verify-email?registered=true" className="block mt-4 text-secondary underline">Request a new link</Link>
  </div>;
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm mx-auto">
      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6">
         <CheckCircle className="w-8 h-8 text-green-600" />
      </div>
      <h1 className="heading-lg text-primary mb-2">Email Verified!</h1>
      <p className="body-md text-text-secondary mb-8">
        Your email has been successfully verified. You can now access your dashboard.
      </p>
      <Link href="/auth/login" className="btn btn-primary w-full shadow-lg">
        Proceed to Login <ArrowRight className="w-4 h-4 ml-1" />
      </Link>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="bg-surface-card border border-surface-dim rounded sharp shadow-card my-12 py-10">
      <Suspense fallback={<div className="p-8 text-center text-text-muted">Loading...</div>}>
         <VerifyEmailContent />
      </Suspense>
    </div>
  );
}
