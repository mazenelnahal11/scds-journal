"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { BookOpen, Search, Menu, X, User } from "lucide-react";
import { useSession, signOut } from "next-auth/react";

export function Navbar() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [mobileMenuOpen]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { name: "Browse Articles", href: "/browse" },
    { name: "Current Issue", href: "/issue/current" },
    { name: "About", href: "/about" },
    { name: "For Authors", href: "/guidelines" },
  ];

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? "bg-surface/95 backdrop-blur-md shadow-sm py-3 border-b border-surface-dim/40"
          : "bg-surface py-5"
      }`}
    >
      <div className="container-page flex items-center justify-between">
        {/* Brand */}
        <Link
          href="/"
          aria-label="SCDS Journal — Badya University home"
          className="flex shrink-0 items-center gap-2 md:gap-3 group"
        >
          <span className="bg-primary p-1.5 md:p-2 rounded sharp transition-transform group-hover:scale-105">
            <BookOpen className="w-5 h-5 md:w-6 md:h-6 text-secondary" />
          </span>
          <span className="flex flex-col items-start gap-1">
            <span className="font-serif font-bold text-lg md:text-xl text-primary leading-tight whitespace-nowrap">
              SCDS Journal
            </span>
            {/* Show only the official PNG wordmark, preserving the university's lettering. */}
            <span className="relative block overflow-hidden w-[100px] md:w-[112px] aspect-[1220/302]">
              <Image
                src="/images/brand/badya-logo.png"
                alt="Badya University"
                width={2000}
                height={572}
                priority
                unoptimized
                className="absolute brightness-0 opacity-80"
                style={{
                  width: "163.9344%",
                  maxWidth: "none",
                  height: "auto",
                  left: "-63.9344%",
                  top: "-89.404%",
                }}
              />
            </span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <div className="hidden lg:flex items-center gap-8">
          <ul className="flex items-center gap-6">
            {navLinks.map((link) => {
              const isActive =
                pathname === link.href ||
                (link.href !== "/" && pathname.startsWith(link.href));

              return (
                <li key={link.name} className="relative">
                  <Link
                    href={link.href}
                    className={`relative px-2 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "text-secondary after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-secondary"
                        : "text-primary hover:text-secondary"
                    }`}
                  >
                    {link.name}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-4">
            <Link
              href="/browse?tab=search"
              className="text-text-secondary hover:text-secondary p-2 transition-colors"
              title="Search Articles"
            >
              <Search className="w-5 h-5" />
            </Link>

            <div className="w-px h-6 bg-surface-dim mx-1"></div>

            {status === "loading" ? (
              <div className="w-20 h-9 bg-surface-dim animate-pulse rounded sharp"></div>
            ) : session ? (
              <div className="flex items-center gap-4">
                <Link
                  href="/dashboard"
                  className="flex items-center gap-2 text-sm font-medium text-primary hover:text-secondary transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <span className="hidden xl:block">{session.user.name}</span>
                </Link>
                <button
                  onClick={() => signOut()}
                  className="text-xs uppercase tracking-wider font-bold text-text-muted hover:text-red-500 transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/auth/login"
                  className="btn btn-secondary !py-2 !px-4"
                >
                  Log In
                </Link>
                <Link
                  href="/auth/register"
                  className="btn btn-primary !py-2 !px-4"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Toggle */}
        <div className="flex items-center gap-4 lg:hidden">
          <Link
            href="/browse?tab=search"
            className="text-text-secondary"
            aria-label="Search articles"
          >
            <Search className="w-5 h-5" />
          </Link>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-navigation"
            className="text-primary p-1"
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div
          id="public-mobile-navigation"
          className="absolute top-full left-0 right-0 bg-surface border-b border-surface-dim shadow-xl p-4 lg:hidden"
        >
          <ul className="flex flex-col space-y-4 mb-6">
            {navLinks.map((link) => (
              <li key={link.name}>
                <Link
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`block text-lg font-medium ${
                    pathname === link.href ? "text-secondary" : "text-primary"
                  }`}
                >
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>

          <div className="pt-4 border-t border-surface-dim">
            {session ? (
              <div className="flex flex-col gap-4">
                <Link
                  href="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 text-primary font-medium p-2 bg-primary/5 rounded sharp"
                >
                  <User className="w-5 h-5" />
                  Dashboard ({session.user.name})
                </Link>
                <button
                  onClick={() => signOut()}
                  className="btn border border-surface-dim w-full"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <Link
                  href="/auth/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-primary w-full text-center"
                >
                  Register
                </Link>
                <Link
                  href="/auth/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-secondary w-full text-center"
                >
                  Log In
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
