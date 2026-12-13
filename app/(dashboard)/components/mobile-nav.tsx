"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

interface MobileNavProps {
  links: { href: string; label: string; icon: React.ReactNode }[];
  userName: string;
  role: string;
}

export function MobileNav({ links, userName, role }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const trigger = button.current;
    const focusable = () =>
      Array.from(
        panel.current?.querySelectorAll<HTMLElement>(
          "a[href],button:not([disabled])",
        ) || [],
      );
    focusable()[0]?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
      }
      if (event.key === "Tab") {
        const targets = focusable();
        const first = targets[0];
        const last = targets[targets.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        onClick={() => setOpen(!open)}
        className="p-2 rounded text-primary hover:bg-surface-dim/50 transition-colors"
        aria-label="Toggle navigation menu"
        aria-expanded={open}
        aria-controls="dashboard-mobile-navigation"
      >
        {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Overlay */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation"
          className="fixed inset-0 z-50 md:hidden"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-primary/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />

          {/* Slide-in Panel */}
          <nav
            ref={panel}
            id="dashboard-mobile-navigation"
            className="absolute left-0 top-0 bottom-0 w-72 max-w-full bg-surface shadow-2xl flex flex-col animate-slide-in"
            aria-label="Dashboard navigation"
          >
            {/* Header */}
            <div className="h-16 flex items-center justify-between px-5 border-b border-surface-dim/50">
              <span className="font-serif font-bold text-lg text-primary">
                SCDS
              </span>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded hover:bg-surface-dim/50 text-text-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* User info */}
            <div className="p-5 border-b border-surface-dim/30">
              <div className="font-bold text-sm text-primary truncate">
                {userName}
              </div>
              <div className="text-[10px] uppercase font-work font-bold text-secondary tracking-wider">
                {role.replace(/_/g, " ")}
              </div>
            </div>

            {/* Links */}
            <div className="flex-1 overflow-y-auto py-4 px-3 flex flex-col gap-1">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 px-3 py-3 rounded font-medium text-sm text-text-secondary hover:text-primary hover:bg-surface-dim/30 transition-colors"
                >
                  <span className="text-text-muted flex-shrink-0">
                    {link.icon}
                  </span>
                  {link.label}
                </Link>
              ))}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
