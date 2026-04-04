"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle, Mail, AlertCircle, ArrowRight } from "lucide-react";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered") === "true";
  const token = searchParams.get("token");

  if (registered && !token) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center max-w-sm mx-auto">
        <div className="w-16 h-16 bg-surface-dim/40 rounded-full flex items-center justify-center mb-6">
           <Mail className="w-8 h-8 text-secondary" />
        </div>
        <h1 className="heading-lg text-primary mb-2">Check Your Email</h1>
        <p className="body-md text-text-secondary mb-6">
          We've sent a verification link to your email address. Please click it to activate your account.
        </p>
        <div className="text-sm text-text-muted">
          Didn't receive it? <button className="text-secondary font-medium hover:underline">Resend email</button>
        </div>
      </div>
    );
  }

  // Token Verification Logic would go here (or be handled by server component)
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
