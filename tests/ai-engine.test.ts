import assert from "node:assert/strict";
import { test } from "node:test";
import { compareSearchAlgorithms, runAStar, runBFS, runDFS, runUCS } from "../lib/ai-engine/search";
import { solveReviewerAssignmentCsp } from "../lib/ai-engine/csp";
import { planEditorialWorkflow, runKbForwardChaining } from "../lib/ai-engine/planning-kb";
import { classifyResearchCluster } from "../lib/ai-engine/ml";

test("Search: BFS finds shortest hops, DFS finds valid path, UCS and A* find optimal cost with A* <= UCS expansions", () => {
  const bfs = runBFS("computer-vision", "cybersecurity");
  const dfs = runDFS("computer-vision", "cybersecurity");
  const ucs = runUCS("computer-vision", "cybersecurity");
  const astar = runAStar("computer-vision", "cybersecurity");

  assert.equal(bfs.found, true);
  assert.equal(dfs.found, true);
  assert.equal(ucs.found, true);
  assert.equal(astar.found, true);

  // Optimal weighted cost matches between UCS and admissible A*
  assert.equal(astar.totalCost, ucs.totalCost);
  assert.ok(astar.nodesExpanded <= ucs.nodesExpanded);
  // BFS hop count is <= any other path's hop count
  assert.ok(bfs.path.length <= dfs.path.length);

  const comparison = compareSearchAlgorithms("ai-ml", "bioinformatics");
  assert.equal(comparison.results.length, 4);
  assert.deepEqual(
    comparison.results.map((r) => r.algorithm),
    ["BFS", "DFS", "UCS", "A*"],
  );
});

test("CSP: assigns 2 distinct conflict-free reviewers within capacity limits", () => {
  const solution = solveReviewerAssignmentCsp(
    [
      {
        id: "sub-1",
        title: "Paper One",
        clusterSlug: "ai-ml",
        authorEmails: ["author@badya.edu"],
        existingReviewerIds: [],
        requiredReviewers: 2,
      },
      {
        id: "sub-2",
        title: "Paper Two",
        clusterSlug: "cybersecurity",
        authorEmails: ["rev1@badya.edu"],
        existingReviewerIds: [],
        requiredReviewers: 2,
      },
    ],
    [
      { id: "r1", name: "Rev 1", email: "rev1@badya.edu", isActive: true, currentLoad: 0, maxLoad: 2 },
      { id: "r2", name: "Rev 2", email: "rev2@badya.edu", isActive: true, currentLoad: 0, maxLoad: 2 },
      { id: "r3", name: "Rev 3", email: "rev3@badya.edu", isActive: true, currentLoad: 0, maxLoad: 2 },
      { id: "r4", name: "Author Rev", email: "author@badya.edu", isActive: true, currentLoad: 0, maxLoad: 2 },
    ],
  );

  assert.equal(solution.solved, true);
  assert.equal(solution.assignments.length, 2);
  // Paper One cannot be assigned r4 (conflict of interest)
  const sub1 = solution.assignments.find((a) => a.submissionId === "sub-1")!;
  assert.equal(sub1.reviewerIds.length, 2);
  assert.equal(new Set(sub1.reviewerIds).size, 2);
  assert.ok(!sub1.reviewerIds.includes("r4"));
  // Paper Two cannot be assigned r1 (conflict of interest)
  const sub2 = solution.assignments.find((a) => a.submissionId === "sub-2")!;
  assert.equal(sub2.reviewerIds.length, 2);
  assert.ok(!sub2.reviewerIds.includes("r1"));
});

test("CSP: cleanly reports unsatisfiable when reviewer pool violates capacity or COI", () => {
  const solution = solveReviewerAssignmentCsp(
    [
      {
        id: "sub-only",
        title: "Paper",
        clusterSlug: "ai-ml",
        authorEmails: ["r1@badya.edu"],
        existingReviewerIds: [],
        requiredReviewers: 2,
      },
    ],
    [
      { id: "r1", name: "Conflict", email: "r1@badya.edu", isActive: true, currentLoad: 0, maxLoad: 2 },
      { id: "r2", name: "Only Valid", email: "r2@badya.edu", isActive: true, currentLoad: 0, maxLoad: 2 },
    ],
  );

  assert.equal(solution.solved, false);
  assert.deepEqual(solution.unassignedSubmissionIds, ["sub-only"]);
});

test("Planning & KB: Propositional Logic forward-chaining and STRIPS workflow planning", () => {
  // Case 1: Submitted with 2 reviews and clean citations => EligibleForAcceptance
  const cleanKb = runKbForwardChaining({
    status: "IN_REVIEW",
    hasManuscriptPdf: true,
    hasMetadata: true,
    completedReviewsCount: 2,
    hasConflictOfInterest: false,
    hasCitationContradiction: false,
    hasLowCitationConfidence: false,
    isEditorInChief: true,
  });
  assert.ok(cleanKb.derivedFacts.includes("EligibleForAcceptance"));
  assert.ok(!cleanKb.derivedFacts.includes("RequiresCitationAudit"));

  // Case 2: Citation contradiction blocks acceptance and triggers RequiresCitationAudit
  const flaggedKb = runKbForwardChaining({
    status: "IN_REVIEW",
    hasManuscriptPdf: true,
    hasMetadata: true,
    completedReviewsCount: 2,
    hasConflictOfInterest: false,
    hasCitationContradiction: true,
    hasLowCitationConfidence: false,
    isEditorInChief: true,
  });
  assert.ok(flaggedKb.derivedFacts.includes("RequiresCitationAudit"));
  assert.ok(!flaggedKb.derivedFacts.includes("EligibleForAcceptance"));

  // STRIPS Planner from DRAFT to Published
  const draftPlan = planEditorialWorkflow({
    status: "DRAFT",
    hasManuscriptPdf: false,
    hasMetadata: true,
    completedReviewsCount: 0,
    hasConflictOfInterest: false,
    hasCitationContradiction: false,
    hasLowCitationConfidence: false,
    isEditorInChief: true,
  });
  assert.equal(draftPlan.goalReached, true);
  assert.deepEqual(
    draftPlan.steps.map((s) => s.name),
    [
      "UploadManuscriptPDF",
      "SubmitManuscript",
      "AssignAndCompleteBlindReviews",
      "AcceptManuscript",
      "PublishArticle",
    ],
  );
});

test("Intro ML: Multinomial Naive Bayes accurately classifies research clusters with normalized probabilities", () => {
  const aiRes = classifyResearchCluster(
    "Transformer Pruning for Neural Network Inference",
    "We evaluate deep learning classification and attention pruning on language model benchmarks.",
  );
  assert.equal(aiRes.topCluster.slug, "ai-ml");
  const probSum = aiRes.predictions.reduce((acc, p) => acc + p.probability, 0);
  assert.ok(Math.abs(probSum - 1) < 0.01);

  const secRes = classifyResearchCluster(
    "Zero Trust Intrusion Detection and Cryptographic Privacy",
    "We detect ransomware and phishing vulnerabilities using differential privacy and firewall telemetry.",
  );
  assert.equal(secRes.topCluster.slug, "cybersecurity");

  const bioRes = classifyResearchCluster(
    "Genomic RNA Sequencing and Protein Folding Diagnostics",
    "Computational biology methods for CRISPR gene expression and clinical trial biomarkers.",
  );
  assert.equal(bioRes.topCluster.slug, "bioinformatics");
});
