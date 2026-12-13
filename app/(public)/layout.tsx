import React from "react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col min-h-screen">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 z-[100] btn btn-primary">Skip to content</a>
      <Navbar />
      <main id="main-content" className="flex-1 pt-24 md:pt-[104px]">
        {children}
      </main>
      <Footer />
    </div>
  );
}
