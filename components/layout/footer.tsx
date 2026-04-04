import React from "react";
import Link from "next/link";
import { BookOpen, Globe, Mail } from "lucide-react";

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-primary text-text-on-dark pt-16 pb-8">
      <div className="container-page">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 lg:gap-8 mb-16">
          {/* Brand & Mission */}
          <div className="lg:col-span-2 max-w-sm">
            <a href="https://badyauni.edu.eg" target="_blank" rel="noreferrer" className="mb-8 block">
              <img 
                src="https://upload.wikimedia.org/wikipedia/commons/d/da/Badya-University-Logo-Modified-Beige-PNG.png" 
                alt="Badya University" 
                className="h-12 w-auto brightness-0 invert opacity-90 hover:opacity-100 transition-opacity"
              />
            </a>
            <Link href="/" className="flex items-center gap-3 mb-6">
              <div className="bg-surface p-1.5 rounded sharp">
                <BookOpen className="w-6 h-6 text-primary" />
              </div>
              <div className="flex flex-col">
                <span className="font-serif font-bold text-xl text-surface leading-tight">
                  SCDS Journal
                </span>
                <span className="text-xs font-work text-surface/70 tracking-wider uppercase">
                  Badya University
                </span>
              </div>
            </Link>
            <p className="body-sm text-surface/80 leading-relaxed mb-6">
              The premier open-access platform for peer-reviewed academic research in Computing and Data Science, fostering innovation and global knowledge exchange.
            </p>
            <div className="flex items-center gap-4">
              <a href="https://badyauni.edu.eg" target="_blank" rel="noreferrer" className="text-surface/60 hover:text-secondary transition-colors">
                <Globe className="w-5 h-5" />
              </a>
              <a href="mailto:contact@scds.badyauni.edu.eg" className="text-surface/60 hover:text-secondary transition-colors">
                <Mail className="w-5 h-5" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-work text-sm font-bold uppercase tracking-wider text-surface mb-6">
              Platform
            </h4>
            <ul className="space-y-4">
              <li>
                <Link href="/browse" className="text-sm text-surface/70 hover:text-secondary transition-colors">
                  Browse Articles
                </Link>
              </li>
              <li>
                <Link href="/issue/current" className="text-sm text-surface/70 hover:text-secondary transition-colors">
                  Current Issue
                </Link>
              </li>
              <li>
                <Link href="/issue/archive" className="text-sm text-surface/70 hover:text-secondary transition-colors">
                  Past Issues
                </Link>
              </li>
              <li>
                <Link href="/clusters" className="text-sm text-surface/70 hover:text-secondary transition-colors">
                  Research Clusters
                </Link>
              </li>
            </ul>
          </div>

          {/* Information */}
          <div>
            <h4 className="font-work text-sm font-bold uppercase tracking-wider text-surface mb-6">
              Information
            </h4>
            <ul className="space-y-4">
              <li>
                <Link href="/about" className="text-sm text-surface/70 hover:text-secondary transition-colors">
                  About the Journal
                </Link>
              </li>
              <li>
                <Link href="/editorial-board" className="text-sm text-surface/70 hover:text-secondary transition-colors">
                  Editorial Board
                </Link>
              </li>
              <li>
                <Link href="/guidelines" className="text-sm text-surface/70 hover:text-secondary transition-colors">
                  Author Guidelines
                </Link>
              </li>
              <li>
                <Link href="/ethics" className="text-sm text-surface/70 hover:text-secondary transition-colors">
                  Ethics & Policies
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-surface/10 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-surface/50 font-work text-center md:text-left">
            &copy; {currentYear} School of Computing and Data Science, Badya University. <br className="md:hidden" />
            Developed by Callisto Labs, All Rights Reserved.
          </p>
          <div className="flex items-center gap-6 text-xs text-surface/50 font-work">
            <Link href="/privacy" className="hover:text-surface transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-surface transition-colors">Terms of Service</Link>
            <Link href="/accessibility" className="hover:text-surface transition-colors">Accessibility</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
