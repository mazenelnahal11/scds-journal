import React from "react";
import { BookOpen } from "lucide-react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-surface flex flex-col md:flex-row">
      {/* Visual Context Panel (Hidden on mobile) */}
      <div className="hidden md:flex md:w-1/2 bg-primary relative overflow-hidden flex-col justify-between p-12 lg:p-20">
        <div className="absolute inset-0 copper-wire-bg opacity-30"></div>
        
        <div className="relative z-10 flex items-center gap-3 text-text-on-dark">
          <BookOpen className="w-8 h-8 text-secondary" />
          <span className="font-serif font-bold text-xl tracking-wide">
            SCDS Journal
          </span>
        </div>

        <div className="relative z-10 max-w-md mt-20">
          <h1 className="display-md text-text-on-dark mb-6">
            Advancing Research in
            <br />
            <span className="text-secondary italic">
              Computing & Data Science
            </span>
          </h1>
          <p className="body-lg text-text-on-dark opacity-80">
            The authoritative platform for peer-reviewed academic publication at Badya University.
          </p>
        </div>

        <div className="relative z-10 text-xs text-text-on-dark opacity-60 mt-auto pt-16">
          © {new Date().getFullYear()} School of Computing and Data Science · Badya University
        </div>
      </div>

      {/* Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12 lg:p-24 relative overflow-y-auto">
        <div className="w-full max-w-[420px]">
          {/* Mobile Logo */}
          <div className="md:hidden flex items-center gap-3 mb-12">
            <div className="bg-primary p-2 rounded sharp">
              <BookOpen className="w-6 h-6 text-secondary" />
            </div>
            <span className="font-serif font-bold text-xl text-primary">
              SCDS Journal
            </span>
          </div>

          <div className="bg-surface-card rounded sharp shadow-card p-8">
            {children}
          </div>
        </div>
      </div>
    </main>
  );
}
