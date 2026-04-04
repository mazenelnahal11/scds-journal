"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";

export function SignOutButton() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/" })}
      className="flex items-center justify-center gap-2 w-full py-2.5 px-4 bg-transparent border border-surface-dim hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-sm font-medium text-text-secondary transition-colors rounded"
    >
      <LogOut className="w-4 h-4" />
      Sign Out
    </button>
  );
}
