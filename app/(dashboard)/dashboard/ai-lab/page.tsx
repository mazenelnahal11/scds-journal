"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import {
  Brain,
  Compass,
  GitBranch,
  ListChecks,
  Network,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";

type TabId = "search" | "csp" | "planning" | "learning";

export default function AiIntelligenceLabPage() {
  const [activeTab, setActiveTab] = useState<TabId>("search");
  const { data: labData, isLoading: loadingLab } = trpc.aiLab.getLabData.useQuery();

  // Tab 1: Search (BFS, DFS, UCS, A*)
  const [startId, setStartId] = useState("computer-vision");
  const [goalId, setGoalId] = useState("cybersecurity");
  const { data: searchComparison, isFetching: runningSearch } = trpc.aiLab.runSearch.useQuery(
    { startId, goalId },
    { enabled: activeTab === "search" },
  );

  // Tab 2: CSP (Blind Reviewer Assignment)
  const [maxLoad, setMaxLoad] = useState(3);
  const { data: cspResult, isFetching: runningCsp, refetch: refetchCsp } =
    trpc.aiLab.solveReviewerCsp.useQuery(
      { maxLoad },
      { enabled: activeTab === "csp" },
    );

  // Tab 3: Planning + KB / Propositional Logic
  const [selectedSubmissionId, setSelectedSubmissionId] = useState("");
  useEffect(() => {
    if (!selectedSubmissionId && labData?.submissions.length) {
      setSelectedSubmissionId(labData.submissions[0].id);
    }
  }, [labData, selectedSubmissionId]);

  const { data: kbEval, isFetching: runningKb } = trpc.aiLab.evaluateSubmission.useQuery(
    { submissionId: selectedSubmissionId },
    { enabled: activeTab === "planning" && Boolean(selectedSubmissionId) },
  );

  // Tab 4: Learning (Intro ML Naive Bayes + Live DeBERTa-v3)
  const [mlTitle, setMlTitle] = useState(
    "Adaptive Structured Pruning for Low-Latency Edge Transformers",
  );
  const [mlAbstract, setMlAbstract] = useState(
    "We propose a neural network structured pruning method that reduces transformer inference latency by 41 percent on edge GPUs while preserving classification accuracy and macro-F1 across benchmark datasets.",
  );
  const classifyMutation = trpc.aiLab.classifyCluster.useMutation();

  const handleClassify = (e: React.FormEvent) => {
    e.preventDefault();
    if (mlTitle.trim().length < 3 || mlAbstract.trim().length < 10) return;
    classifyMutation.mutate({ title: mlTitle.trim(), abstract: mlAbstract.trim() });
  };

  const tabs: Array<{ id: TabId; label: string; sub: string; icon: React.ReactNode }> = [
    { id: "search", label: "Search", sub: "BFS · DFS · UCS · A*", icon: <Compass className="w-4 h-4" /> },
    { id: "csp", label: "CSP Solver", sub: "Reviewer Assignment", icon: <Network className="w-4 h-4" /> },
    { id: "planning", label: "Planning & KB", sub: "Propositional Logic · STRIPS", icon: <ListChecks className="w-4 h-4" /> },
    { id: "learning", label: "Learning (ML)", sub: "Naive Bayes · DeBERTa-v3", icon: <Sparkles className="w-4 h-4" /> },
  ];

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* Header */}
      <div className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-work font-bold uppercase tracking-widest text-secondary mb-2 flex items-center gap-1.5">
              <Brain className="w-4 h-4" /> SCDS AI Component Suite
            </p>
            <h1 className="display-sm text-primary mb-2">AI Intelligence Lab</h1>
            <p className="body-sm text-text-secondary max-w-3xl">
              Live classical and modern AI engines integrated directly with the SCDS Journal database:
              Uninformed &amp; Heuristic Search (BFS, DFS, UCS, A*), Constraint Satisfaction (CSP),
              Knowledge Base &amp; Propositional Logic (KB/PL), STRIPS Planning, and Machine Learning
              (Multinomial Naive Bayes + live DeBERTa-v3 Citation Verification).
            </p>
          </div>
          <div className="flex flex-col gap-1 text-xs bg-surface-low border border-surface-dim rounded sharp p-3 min-w-[200px]">
            <div className="font-bold uppercase tracking-wider text-text-muted">Live System Status</div>
            <div className="flex items-center gap-2 text-primary font-medium">
              <span className={`w-2 h-2 rounded-full ${labData?.aiHealth.ready ? "bg-green-500" : "bg-amber-500"}`} />
              Citation AI: {labData?.aiHealth.ready ? "ready (live)" : labData?.aiHealth.state ?? "checking..."}
            </div>
            <div className="text-text-muted">
              {labData ? `${labData.submissions.length} submissions · ${labData.reviewersCount} reviewers` : "Loading DB..."}
            </div>
          </div>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" role="tablist" aria-label="AI Component Modules">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`p-4 rounded sharp border text-left transition-all ${
                active
                  ? "bg-primary text-white border-primary shadow-md"
                  : "bg-surface-card text-primary border-surface-dim hover:border-secondary"
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <span className={active ? "text-secondary-light" : "text-secondary"}>{tab.icon}</span>
                {tab.label}
              </div>
              <div className={`text-xs mt-1 ${active ? "text-white/75" : "text-text-muted"}`}>
                {tab.sub}
              </div>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SEARCH (BFS, DFS, UCS, A*) */}
      {activeTab === "search" && (
        <section className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8 space-y-6">
          <div>
            <h2 className="heading-md text-primary mb-1">
              Interdisciplinary Research Graph Search (BFS · DFS · UCS · A*)
            </h2>
            <p className="text-sm text-text-secondary">
              Compare uninformed search (BFS, DFS, UCS) against informed heuristic search (A* with admissible
              Euclidean semantic distance) across SCDS Journal&apos;s 8 Research Clusters.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-surface-low p-4 rounded sharp border border-surface-dim">
            <label className="text-sm font-medium text-primary">
              Start Research Cluster
              <select
                aria-label="Start Research Cluster"
                value={startId}
                onChange={(e) => setStartId(e.target.value)}
                className="input-field w-full mt-1"
              >
                {(labData?.nodes ?? []).map((n) => (
                  <option key={n.id} value={n.id}>{n.label}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-primary">
              Goal Research Cluster
              <select
                aria-label="Goal Research Cluster"
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="input-field w-full mt-1"
              >
                {(labData?.nodes ?? []).map((n) => (
                  <option key={n.id} value={n.id}>{n.label}</option>
                ))}
              </select>
            </label>
          </div>

          {runningSearch && !searchComparison ? (
            <p className="text-sm text-text-muted">Running search algorithms...</p>
          ) : searchComparison ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {searchComparison.results.map((res) => (
                <div
                  key={res.algorithm}
                  className={`p-5 rounded sharp border ${
                    res.algorithm === "A*" ? "border-secondary bg-secondary/5" : "border-surface-dim bg-surface"
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-bold text-base text-primary flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-secondary" />
                      {res.algorithm}
                    </span>
                    <div className="flex gap-2 text-xs">
                      <span className="px-2 py-0.5 bg-surface-low border border-surface-dim rounded font-mono">
                        Cost g(n): {res.totalCost}
                      </span>
                      <span className="px-2 py-0.5 bg-surface-low border border-surface-dim rounded font-mono">
                        Expanded: {res.nodesExpanded}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs mb-3">
                    {res.pathLabels.map((label, idx) => (
                      <React.Fragment key={`${res.algorithm}-${idx}`}>
                        <span className="px-2 py-1 bg-primary/10 text-primary font-medium rounded">
                          {label}
                        </span>
                        {idx < res.pathLabels.length - 1 && <ArrowRight className="w-3 h-3 text-text-muted" />}
                      </React.Fragment>
                    ))}
                  </div>
                  <p className="text-xs text-text-muted">
                    Visited order: <span className="font-mono">{res.visitedOrder.join(" → ")}</span>
                  </p>
                  {res.heuristicNote && (
                    <p className="text-xs text-secondary font-medium mt-2">{res.heuristicNote}</p>
                  )}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      )}

      {/* TAB 2: CSP (BLIND PEER-REVIEWER ASSIGNMENT) */}
      {activeTab === "csp" && (
        <section className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="heading-md text-primary mb-1">
                Constraint Satisfaction Problem (CSP) — Blind Reviewer Assignment
              </h2>
              <p className="text-sm text-text-secondary">
                Backtracking + Forward Checking + Minimum Remaining Values (MRV) over live pending manuscripts
                and registered reviewers in the database.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-primary flex items-center gap-2">
                Max workload / reviewer:
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={maxLoad}
                  onChange={(e) => setMaxLoad(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                  className="input-field w-16 !py-1 text-center"
                />
              </label>
              <button type="button" onClick={() => void refetchCsp()} className="btn btn-secondary !py-1.5 text-xs">
                Re-solve CSP
              </button>
            </div>
          </div>

          {runningCsp && !cspResult ? (
            <p className="text-sm text-text-muted">Solving CSP constraints...</p>
          ) : cspResult ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                <div className="bg-surface-low p-3 rounded border border-surface-dim">
                  <div className="text-xs text-text-muted">Status</div>
                  <div className={`font-bold ${cspResult.solution.solved ? "text-green-700" : "text-amber-700"}`}>
                    {cspResult.solution.solved ? "SATISFIED" : "UNSATISFIABLE"}
                  </div>
                </div>
                <div className="bg-surface-low p-3 rounded border border-surface-dim">
                  <div className="text-xs text-text-muted">Slot Variables</div>
                  <div className="font-bold text-primary">{cspResult.solution.variablesCount}</div>
                </div>
                <div className="bg-surface-low p-3 rounded border border-surface-dim">
                  <div className="text-xs text-text-muted">Constraints Checked</div>
                  <div className="font-bold text-primary">{cspResult.solution.constraintsChecked}</div>
                </div>
                <div className="bg-surface-low p-3 rounded border border-surface-dim">
                  <div className="text-xs text-text-muted">Backtracks</div>
                  <div className="font-bold text-primary">{cspResult.solution.backtracks}</div>
                </div>
              </div>

              <div className="bg-surface-low p-4 rounded sharp border border-surface-dim">
                <h3 className="text-xs font-bold uppercase tracking-wider text-text-muted mb-2">
                  Active Hard Constraints
                </h3>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs font-mono text-primary">
                  {cspResult.solution.hardConstraints.map((c) => (
                    <li key={c} className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" /> {c}
                    </li>
                  ))}
                </ul>
              </div>

              {cspResult.solution.assignments.length === 0 ? (
                <p className="text-sm text-text-muted">
                  {cspResult.pendingCount === 0
                    ? "All pending manuscripts already have their required reviewers assigned."
                    : "No valid assignment exists under the current max workload cap — try increasing max workload."}
                </p>
              ) : (
                <div className="space-y-3">
                  {cspResult.solution.assignments.map((a) => (
                    <div
                      key={a.submissionId}
                      className="p-4 bg-surface border border-surface-dim rounded sharp flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-sm text-primary">{a.submissionTitle}</div>
                        <div className="text-xs text-text-muted mt-1">
                          Assigned Reviewers:{" "}
                          <span className="font-semibold text-secondary">
                            {a.reviewerNames.length > 0 ? a.reviewerNames.join(" & ") : "Already fully staffed"}
                          </span>
                        </div>
                      </div>
                      <Link
                        href={`/dashboard/editorial/${a.submissionId}`}
                        className="text-xs font-semibold text-primary underline hover:text-secondary"
                      >
                        Open in Editorial Queue →
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : null}
        </section>
      )}

      {/* TAB 3: PLANNING & KB (PROPOSITIONAL LOGIC + STRIPS) */}
      {activeTab === "planning" && (
        <section className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8 space-y-6">
          <div>
            <h2 className="heading-md text-primary mb-1">
              Knowledge Base (Propositional Logic) &amp; STRIPS Editorial Planner
            </h2>
            <p className="text-sm text-text-secondary">
              Evaluate any live submission with forward-chaining Horn-clause inference (KB/PL) and synthesize
              the exact STRIPS action plan from its current state to <code className="font-mono">Published</code>.
            </p>
          </div>

          <div className="bg-surface-low p-4 rounded sharp border border-surface-dim">
            <label className="text-sm font-medium text-primary block">
              Select Live Manuscript from Database
              <select
                aria-label="Select Live Manuscript"
                value={selectedSubmissionId}
                onChange={(e) => setSelectedSubmissionId(e.target.value)}
                className="input-field w-full mt-1"
                disabled={loadingLab || !labData?.submissions.length}
              >
                {(labData?.submissions ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.status}] {s.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {runningKb && !kbEval ? (
            <p className="text-sm text-text-muted">Running KB forward-chaining &amp; STRIPS planner...</p>
          ) : kbEval ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Propositional Logic KB */}
              <div className="border border-surface-dim rounded sharp p-5 bg-surface space-y-4">
                <h3 className="font-bold text-primary text-sm uppercase tracking-wider">
                  1. Knowledge Base — Propositional Logic (PL)
                </h3>
                <div>
                  <div className="text-xs font-semibold text-text-muted mb-1.5">Initial True Atoms</div>
                  <div className="flex flex-wrap gap-1.5">
                    {kbEval.kb.initialFacts.map((fact) => (
                      <span key={fact} className="px-2 py-0.5 text-xs font-mono bg-primary/10 text-primary rounded">
                        {fact}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-text-muted mb-1.5">Derived Conclusions</div>
                  <div className="flex flex-wrap gap-1.5">
                    {kbEval.kb.derivedFacts.length === 0 ? (
                      <span className="text-xs text-text-muted">No new atoms derived.</span>
                    ) : (
                      kbEval.kb.derivedFacts.map((fact) => (
                        <span
                          key={fact}
                          className={`px-2 py-0.5 text-xs font-mono rounded font-semibold ${
                            fact === "RequiresCitationAudit"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-green-100 text-green-800"
                          }`}
                        >
                          ⊢ {fact}
                        </span>
                      ))
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-semibold text-text-muted mb-1.5">Forward-Chaining Proof Trace</div>
                  <ol className="space-y-1.5 text-xs font-mono bg-surface-low p-3 rounded border border-surface-dim">
                    {kbEval.kb.proofTrace.map((line, i) => (
                      <li key={i} className="text-text-secondary">
                        {i + 1}. {line}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              {/* STRIPS Planner */}
              <div className="border border-surface-dim rounded sharp p-5 bg-surface space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-primary text-sm uppercase tracking-wider">
                    2. STRIPS Editorial Workflow Plan
                  </h3>
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-secondary/10 text-secondary font-bold">
                    Goal: Published
                  </span>
                </div>
                {kbEval.plan.steps.length === 0 ? (
                  <div className="p-4 bg-green-50 border border-green-200 rounded text-sm text-green-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Goal state <code className="font-mono">Published</code> is already satisfied!
                  </div>
                ) : (
                  <ol className="space-y-3">
                    {kbEval.plan.steps.map((step, idx) => (
                      <li key={step.name} className="p-3 bg-surface-low border border-surface-dim rounded sharp">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-primary font-mono">
                            Step {idx + 1}: {step.name}()
                          </span>
                        </div>
                        <p className="text-xs text-text-secondary mt-1">{step.description}</p>
                        <div className="text-[11px] font-mono text-text-muted mt-2 space-y-0.5">
                          <div>Pre: {step.preconditions.join(" ∧ ")}</div>
                          <div className="text-green-700">Add: +{step.addEffects.join(", +")}</div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          ) : null}
        </section>
      )}

      {/* TAB 4: LEARNING (INTRO ML NAIVE BAYES + LIVE DEBERTA-V3) */}
      {activeTab === "learning" && (
        <section className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div>
                <h2 className="heading-md text-primary mb-1">
                  Intro ML — Multinomial Naive Bayes Cluster Classifier
                </h2>
                <p className="text-sm text-text-secondary">
                  Supervised text classification with Laplace smoothing (α = 1.0) trained on SCDS Journal&apos;s
                  8 Research Clusters and live published articles.
                </p>
              </div>
              <form onSubmit={handleClassify} className="space-y-3">
                <label className="block text-sm font-medium text-primary">
                  Manuscript Title
                  <input
                    value={mlTitle}
                    onChange={(e) => setMlTitle(e.target.value)}
                    className="input-field w-full mt-1"
                    required
                    minLength={3}
                  />
                </label>
                <label className="block text-sm font-medium text-primary">
                  Manuscript Abstract
                  <textarea
                    rows={4}
                    value={mlAbstract}
                    onChange={(e) => setMlAbstract(e.target.value)}
                    className="input-field w-full mt-1"
                    required
                    minLength={10}
                  />
                </label>
                <button
                  type="submit"
                  disabled={classifyMutation.isPending}
                  className="btn btn-primary"
                >
                  {classifyMutation.isPending ? "Classifying..." : "Classify Research Cluster (Naive Bayes)"}
                </button>
              </form>

              {classifyMutation.data && (
                <div className="border border-surface-dim rounded sharp p-4 bg-surface space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs uppercase font-bold text-text-muted">Top Prediction</div>
                      <div className="text-base font-bold text-primary">
                        {classifyMutation.data.topCluster.name}
                      </div>
                    </div>
                    <span className="text-xs font-mono px-2.5 py-1 bg-secondary/10 text-secondary font-bold rounded">
                      {(classifyMutation.data.topCluster.probability * 100).toFixed(1)}% confidence
                    </span>
                  </div>
                  <div className="space-y-2">
                    {classifyMutation.data.predictions.slice(0, 5).map((pred) => (
                      <div key={pred.slug} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-primary">{pred.name}</span>
                          <span className="font-mono text-text-muted">
                            {(pred.probability * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="w-full bg-surface-dim/40 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-secondary h-2 rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(2, pred.probability * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-text-muted">
                    Model: {classifyMutation.data.model} · Tokens analyzed: {classifyMutation.data.tokensAnalyzed}
                    {classifyMutation.data.topCluster.matchedTerms.length > 0 && (
                      <> · Matched terms: <span className="font-mono">{classifyMutation.data.topCluster.matchedTerms.join(", ")}</span></>
                    )}
                  </p>
                </div>
              )}
            </div>

            {/* Deep Learning Companion Card */}
            <div className="bg-surface-low border border-surface-dim rounded sharp p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-secondary">
                  Deep Learning (Live Microservice)
                </div>
                <h3 className="font-bold text-primary">DeBERTa-v3 Citation Evidence Verifier</h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  In addition to classical Naive Bayes classification, the Editorial Dashboard runs a live
                  transformer NLI/FEVER model (<code className="font-mono">MoritzLaurer/DeBERTa-v3-base-mnli-fever-anli</code>)
                  that extracts citations from uploaded PDFs, retrieves passages via BM25, scores
                  support/contradiction &amp; citation validity, and computes UTF-16 omission explanations.
                </p>
                <div className="flex items-center gap-2 text-xs font-medium">
                  {labData?.aiHealth.ready ? (
                    <span className="text-green-700 flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Microservice Online &amp; Ready
                    </span>
                  ) : (
                    <span className="text-amber-700 flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4" /> Status: {labData?.aiHealth.state ?? "offline"}
                    </span>
                  )}
                </div>
              </div>
              <Link href="/dashboard/editorial" className="btn btn-secondary text-xs w-full text-center">
                Open Editorial Citation Checks →
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
