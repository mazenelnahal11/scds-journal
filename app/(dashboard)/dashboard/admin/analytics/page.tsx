"use client";

import React from "react";
import { trpc } from "@/lib/trpc";
import { 
  Users, 
  FileText, 
  Eye, 
  Clock, 
  Download, 
  Activity 
} from "lucide-react";

export default function AnalyticsDashboardPage() {
  const { data: metrics, isLoading, error } = trpc.admin.getDashboardMetrics.useQuery();

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !metrics) {
    return (
      <div className="p-4 bg-red-50 text-red-600 rounded">
        Failed to load analytics data: {error?.message}
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      <div>
        <h1 className="heading-xl text-primary mb-2">Analytics & Reporting</h1>
        <p className="body-md text-text-muted">Real-time journal performance and operational metrics.</p>
      </div>

      {/* KPI Cards */}
      <div className={`rounded-lg border p-4 ${metrics.emailQueue.failed ? "border-error bg-red-50" : "border-surface-dim bg-surface-card"}`} role="status">
        <p className="font-semibold text-primary">{metrics.emailQueue.enabled ? "Email delivery" : "Email delivery paused"}</p>
        {metrics.emailQueue.enabled ? <p className="text-sm text-text-secondary">{metrics.emailQueue.pending} messages awaiting delivery · {metrics.emailQueue.failed} failed after repeated attempts</p> : <p className="text-sm text-text-secondary">New accounts sign in immediately. Review invitations appear in the reviewer portal.</p>}
        {metrics.emailQueue.enabled && metrics.emailQueue.failed > 0 && <p className="text-sm text-error mt-2">An administrator should check the email provider and scheduler configuration.</p>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* KPI 1: Active Users */}
        <div className="bg-surface-card border border-border-light rounded sharp p-5 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-start justify-between mb-2">
             <h3 className="text-sm font-semibold text-text-muted uppercase tracking-wider">Active Users</h3>
             <Users className="w-5 h-5 text-secondary" />
          </div>
          <div className="text-3xl font-work font-bold text-primary">{metrics.users.totalActive}</div>
          <div className="text-xs text-text-muted mt-2">Registered across all roles</div>
        </div>

        {/* KPI 2: Total Submissions */}
        <div className="bg-surface-card border border-border-light rounded sharp p-5 shadow-sm hover:shadow-md transition-shadow">
           <div className="flex items-start justify-between mb-2">
             <h3 className="text-sm font-semibold text-text-muted uppercase tracking-wider">Submissions</h3>
             <FileText className="w-5 h-5 text-secondary" />
          </div>
          <div className="text-3xl font-work font-bold text-primary">{metrics.submissions.total}</div>
          <div className="text-xs text-text-muted mt-2">Total manuscripts received</div>
        </div>

        {/* KPI 3: Avg Turnaround */}
        <div className="bg-surface-card border border-border-light rounded sharp p-5 shadow-sm hover:shadow-md transition-shadow">
           <div className="flex items-start justify-between mb-2">
             <h3 className="text-sm font-semibold text-text-muted uppercase tracking-wider">Avg Turnaround</h3>
             <Clock className="w-5 h-5 text-secondary" />
          </div>
          <div className="text-3xl font-work font-bold text-primary">{metrics.reviews.averageTurnaroundDays} <span className="text-lg">days</span></div>
          <div className="text-xs text-text-muted mt-2">Submission to final review</div>
        </div>

        {/* KPI 4: Article Views */}
        <div className="bg-surface-card border border-border-light rounded sharp p-5 shadow-sm hover:shadow-md transition-shadow">
           <div className="flex items-start justify-between mb-2">
             <h3 className="text-sm font-semibold text-text-muted uppercase tracking-wider">Total Views</h3>
             <Eye className="w-5 h-5 text-secondary" />
          </div>
          <div className="text-3xl font-work font-bold text-primary">{metrics.articles.totalViews}</div>
          <div className="flex items-center text-xs text-text-muted mt-2">
            <Download className="w-3 h-3 mr-1" /> {metrics.articles.totalDownloads} downloads
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
        
        {/* Submissions by Status Chart (Tailwind Native) */}
        <div className="bg-surface-card border border-border-light rounded sharp p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="heading-md text-primary flex items-center gap-2">
              <Activity className="w-5 h-5 text-secondary" />
              Submissions Pipeline
            </h2>
          </div>
          
          <div className="space-y-4">
            {Object.entries(metrics.submissions.byStatus).map(([status, count]) => {
              // Calculate percentage for width
              const percentage = metrics.submissions.total > 0 
                ? Math.round((count as number / metrics.submissions.total) * 100) 
                : 0;

              return (
                <div key={status} className="relative">
                  <div className="flex justify-between items-end mb-1">
                    <span className="text-sm font-medium text-primary capitalize">{status.replace(/_/g, ' ').toLowerCase()}</span>
                    <span className="text-sm font-bold text-secondary">{count as number} <span className="font-normal text-text-muted text-xs">({percentage}%)</span></span>
                  </div>
                  <div className="w-full bg-surface-muted rounded-full h-2">
                    <div 
                      className="bg-secondary h-2 rounded-full transition-all duration-1000 ease-out" 
                      style={{ width: `${percentage}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
            
            {Object.keys(metrics.submissions.byStatus).length === 0 && (
              <div className="text-sm text-text-muted italic py-4 text-center">No submission data available to chart.</div>
            )}
          </div>
        </div>

        {/* Users Distribution List */}
        <div className="bg-surface-card border border-border-light rounded sharp p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="heading-md text-primary flex items-center gap-2">
              <Users className="w-5 h-5 text-secondary" />
              Role Distribution
            </h2>
          </div>

          <div className="space-y-4">
             {Object.entries(metrics.users.byRole).sort((a,b) => (b[1] as number) - (a[1] as number)).map(([role, count]) => {
                const percentage = metrics.users.totalActive > 0 
                  ? Math.round((count as number / metrics.users.totalActive) * 100) 
                  : 0;

                return (
                  <div key={role} className="flex items-center p-3 hover:bg-surface-muted rounded transition-colors group border border-transparent hover:border-border-light">
                     <div className="w-8 h-8 rounded bg-primary/10 text-primary flex items-center justify-center font-bold text-xs mr-4 shrink-0">
                       {role.charAt(0)}
                     </div>
                     <div className="flex-1">
                       <h4 className="text-sm font-semibold text-primary capitalize">{role.replace(/_/g, ' ').toLowerCase()}</h4>
                       <div className="w-full bg-surface-main rounded-full h-1.5 mt-2">
                          <div 
                            className="bg-primary/60 h-1.5 rounded-full transition-all duration-1000 ease-out" 
                            style={{ width: `${percentage}%` }}
                          ></div>
                        </div>
                     </div>
                     <div className="ml-4 text-right">
                       <span className="text-lg font-bold text-primary block">{count as number}</span>
                       <span className="text-xs text-text-muted">users</span>
                     </div>
                  </div>
                )
             })}
          </div>
        </div>

      </div>

    </div>
  );
}
