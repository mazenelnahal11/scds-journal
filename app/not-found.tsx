import React from "react";
import Link from "next/link";
import { Search, Home, FileText } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";

export default function GlobalNotFound() {
  return (
    <div className="flex flex-col min-h-screen relative bg-surface overflow-hidden">
      <Navbar />
      
      <main className="flex-1 pt-32 pb-24 flex flex-col items-center justify-center relative z-10 px-4">
         <div className="relative mb-8">
            <div className="absolute inset-0 bg-primary opacity-5 blur-[60px] rounded-full scale-150 pointer-events-none"></div>
            <h1 className="text-[150px] leading-none font-bold font-serif text-primary opacity-20 select-none">
              404
            </h1>
            <div className="absolute inset-0 flex items-center justify-center">
              <Search className="w-16 h-16 text-secondary bg-surface p-2 rounded-full shadow-lg" />
            </div>
         </div>

         <div className="text-center max-w-lg mx-auto mb-10">
            <h2 className="display-sm text-primary mb-4">Page Not Found</h2>
            <p className="body-lg text-text-secondary">
               The directory or manuscript you are looking for has been moved, deleted, or never existed in the SCDS Journal database.
            </p>
         </div>

         <div className="flex flex-col sm:flex-row items-center gap-4">
            <Link href="/" className="btn btn-primary h-12 px-8 shadow-lg w-full sm:w-auto">
               <Home className="w-5 h-5 mr-2" /> Return Home
            </Link>
            <Link href="/browse" className="btn btn-secondary h-12 px-8 w-full sm:w-auto bg-surface-card border-surface-dim hover:border-secondary">
               <FileText className="w-5 h-5 mr-2" /> Browse Articles
            </Link>
         </div>
      </main>

      <Footer />
    </div>
  );
}
