import React from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import Link from "next/link";
import { BookOpen, BookCopy, Home, FileText, CheckSquare, Settings, User as UserIcon, ShieldAlert, BarChart3 } from "lucide-react";
import { SignOutButton } from "./components/sign-out-button";
import { MobileNav } from "./components/mobile-nav";

// Dashboard Sidebar Navigation based on Role
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/auth/login");
  }

  const role = session.user.role;
  const isEditorial = ["SECTION_EDITOR", "EDITOR_IN_CHIEF", "ADMIN"].includes(role);
  const isReviewer = role === "REVIEWER" || isEditorial;
  const isEIC = role === "EDITOR_IN_CHIEF" || role === "ADMIN";


  // Build mobile nav links array from role
  const mobileLinks: { href: string; label: string; icon: React.ReactNode }[] = [
    { href: "/dashboard", label: "Overview", icon: <Home className="w-4 h-4" /> },
    { href: "/dashboard/submissions", label: "My Submissions", icon: <FileText className="w-4 h-4" /> },
    { href: "/dashboard/profile", label: "Profile", icon: <UserIcon className="w-4 h-4" /> },
  ];
  if (isReviewer) {
    mobileLinks.push({ href: "/dashboard/reviews", label: "Review Tasks", icon: <CheckSquare className="w-4 h-4" /> });
  }
  if (isEditorial) {
    mobileLinks.push({ href: "/dashboard/editorial", label: "Editorial Queue", icon: <Settings className="w-4 h-4" /> });
  }
  if (isEIC) {
    mobileLinks.push({ href: "/dashboard/issues", label: "Manage Issues", icon: <BookCopy className="w-4 h-4" /> });
    mobileLinks.push({ href: "/dashboard/admin", label: "User Management", icon: <ShieldAlert className="w-4 h-4" /> });
    mobileLinks.push({ href: "/dashboard/admin/analytics", label: "Analytics", icon: <BarChart3 className="w-4 h-4" /> });
  }

  return (
    <div className="flex h-screen bg-surface-low overflow-hidden">
      {/* Sidebar Navigation */}
      <aside className="w-64 bg-surface border-r border-surface-dim/50 flex flex-col hidden md:flex z-10 shadow-[2px_0_10px_rgba(15,25,60,0.02)]">
        {/* Brand */}
        <div className="h-20 flex items-center px-6 border-b border-surface-dim/50">
          <Link href="/" className="flex items-center gap-3 w-full group">
            <div className="bg-primary p-1.5 rounded sharp group-hover:scale-105 transition-transform">
              <BookOpen className="w-5 h-5 text-secondary" />
            </div>
            <span className="font-serif font-bold text-lg text-primary truncate">
              SCDS Platform
            </span>
          </Link>
        </div>

        {/* User Info */}
        <div className="p-6 pb-2 border-b border-surface-dim/30">
           <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
                <UserIcon className="w-5 h-5 text-primary" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-sm text-primary truncate">{session.user.name}</span>
                <span className="text-[10px] uppercase font-work font-bold text-secondary tracking-wider truncate">{role.replace(/_/g, ' ')}</span>
              </div>
           </div>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto py-6 px-4 flex flex-col gap-1">
          <SidebarLink href="/dashboard" icon={<Home className="w-4 h-4" />}>
            Overview
          </SidebarLink>

          <div className="mt-6 mb-2 px-3 text-[10px] font-bold text-text-muted uppercase tracking-wider font-work">
            Author
          </div>
          <SidebarLink href="/dashboard/submissions" icon={<FileText className="w-4 h-4" />}>
            My Submissions
          </SidebarLink>
          <SidebarLink href="/dashboard/profile" icon={<UserIcon className="w-4 h-4" />}>
            Profile
          </SidebarLink>

          {isReviewer && (
            <>
              <div className="mt-6 mb-2 px-3 text-[10px] font-bold text-text-muted uppercase tracking-wider font-work">
                Peer Review
              </div>
              <SidebarLink href="/dashboard/reviews" icon={<CheckSquare className="w-4 h-4" />}>
                Review Tasks
              </SidebarLink>
            </>
          )}

          {isEditorial && (
            <>
              <div className="mt-6 mb-2 px-3 text-[10px] font-bold text-text-muted uppercase tracking-wider font-work">
                Editorial
              </div>
              <SidebarLink href="/dashboard/editorial" icon={<Settings className="w-4 h-4" />}>
                Editorial Queue
              </SidebarLink>
            </>
          )}

          {isEIC && (
            <>
              <div className="mt-6 mb-2 px-3 text-[10px] font-bold text-text-muted uppercase tracking-wider font-work">
                System
              </div>
              <SidebarLink href="/dashboard/issues" icon={<BookCopy className="w-4 h-4" />}>
                Manage Issues
              </SidebarLink>
              <SidebarLink href="/dashboard/admin" icon={<ShieldAlert className="w-4 h-4" />}>
                User Management
              </SidebarLink>
              <SidebarLink href="/dashboard/admin/analytics" icon={<BarChart3 className="w-4 h-4" />}>
                Analytics
              </SidebarLink>
            </>
          )}
        </nav>

        {/* Footer Actions */}
        <div className="p-4 border-t border-surface-dim/50">
           <SignOutButton />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-surface-low">
         {/* Mobile Header */}
         <header className="h-16 md:hidden bg-surface border-b border-surface-dim/50 flex items-center justify-between px-4 z-10">
           <Link href="/dashboard" className="font-serif font-bold text-primary">SCDS Dashboard</Link>
           <MobileNav links={mobileLinks} userName={session.user.name || "User"} role={role} />
         </header>

         {/* Page Content Scrollable Area */}
         <div className="flex-1 overflow-auto p-4 md:p-8 lg:p-10 relative">
            <div className="max-w-6xl mx-auto relative z-10">
              {children}
            </div>
         </div>
      </main>
    </div>
  );
}

// Helper Server Component for Nav Links
function SidebarLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-3 py-2.5 rounded font-medium text-sm text-text-secondary hover:text-primary hover:bg-surface-dim/30 transition-colors"
    >
      <span className="text-text-muted flex-shrink-0">{icon}</span>
      {children}
    </Link>
  );
}
