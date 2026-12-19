/**
 * Constraint Satisfaction Problem (CSP) Solver for Blind Peer-Reviewer Assignment.
 * Uses Backtracking + Forward Checking + Minimum Remaining Values (MRV).
 */

export interface CspSubmission {
  id: string;
  title: string;
  clusterSlug: string | null;
  authorEmails: string[];
  existingReviewerIds: string[];
  requiredReviewers: number;
}

export interface CspReviewer {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  currentLoad: number;
  maxLoad: number;
  expertiseSlugs?: string[];
}

export interface CspAssignment {
  submissionId: string;
  submissionTitle: string;
  reviewerIds: string[];
  reviewerNames: string[];
  constraintsSatisfied: string[];
}

export interface CspSolution {
  solved: boolean;
  assignments: CspAssignment[];
  unassignedSubmissionIds: string[];
  variablesCount: number;
  constraintsChecked: number;
  backtracks: number;
  hardConstraints: string[];
}

interface SlotVariable {
  key: string;
  submissionId: string;
  submissionTitle: string;
  slotIndex: number;
  clusterSlug: string | null;
  authorEmails: Set<string>;
  existingReviewerIds: Set<string>;
}

export function solveReviewerAssignmentCsp(
  submissions: CspSubmission[],
  reviewers: CspReviewer[],
): CspSolution {
  const hardConstraints = [
    "ActiveReviewer: reviewer.isActive == true",
    "NoConflictOfInterest: reviewer.email ∉ submission.authorEmails",
    "DistinctReviewers: all assigned reviewers for a submission are unique",
    "WorkloadCapacity: reviewer.currentLoad + newAssignments <= reviewer.maxLoad",
  ];

  const variables: SlotVariable[] = [];
  for (const sub of submissions) {
    const needed = Math.max(0, sub.requiredReviewers - sub.existingReviewerIds.length);
    for (let slot = 0; slot < needed; slot++) {
      variables.push({
        key: `${sub.id}#${slot}`,
        submissionId: sub.id,
        submissionTitle: sub.title,
        slotIndex: slot,
        clusterSlug: sub.clusterSlug,
        authorEmails: new Set(sub.authorEmails.map((e) => e.toLowerCase())),
        existingReviewerIds: new Set(sub.existingReviewerIds),
      });
    }
  }

  const reviewerById = new Map(reviewers.map((r) => [r.id, r]));
  const assignedPerSubmission = new Map<string, Set<string>>();
  const loadDelta = new Map<string, number>();
  const chosen = new Map<string, string>();
  let constraintsChecked = 0;
  let backtracks = 0;

  function isConsistent(variable: SlotVariable, reviewer: CspReviewer): boolean {
    constraintsChecked++;
    if (!reviewer.isActive) return false;
    if (variable.authorEmails.has(reviewer.email.toLowerCase())) return false;
    if (variable.existingReviewerIds.has(reviewer.id)) return false;
    const subSet = assignedPerSubmission.get(variable.submissionId);
    if (subSet?.has(reviewer.id)) return false;
    const used = reviewer.currentLoad + (loadDelta.get(reviewer.id) ?? 0);
    if (used >= reviewer.maxLoad) return false;
    return true;
  }

  function legalDomain(variable: SlotVariable): CspReviewer[] {
    return reviewers
      .filter((r) => isConsistent(variable, r))
      .sort((a, b) => {
        // Prefer expertise match, then lowest load
        const aMatch = variable.clusterSlug && a.expertiseSlugs?.includes(variable.clusterSlug) ? 1 : 0;
        const bMatch = variable.clusterSlug && b.expertiseSlugs?.includes(variable.clusterSlug) ? 1 : 0;
        if (bMatch !== aMatch) return bMatch - aMatch;
        const aLoad = a.currentLoad + (loadDelta.get(a.id) ?? 0);
        const bLoad = b.currentLoad + (loadDelta.get(b.id) ?? 0);
        return aLoad - bLoad;
      });
  }

  function backtrack(unassigned: SlotVariable[]): boolean {
    if (unassigned.length === 0) return true;

    // MRV (Minimum Remaining Values): pick the variable with the fewest legal reviewers
    let bestIdx = 0;
    let bestDomain = legalDomain(unassigned[0]);
    for (let i = 1; i < unassigned.length; i++) {
      const dom = legalDomain(unassigned[i]);
      if (dom.length < bestDomain.length) {
        bestIdx = i;
        bestDomain = dom;
      }
    }

    if (bestDomain.length === 0) return false;

    const current = unassigned[bestIdx];
    const remaining = unassigned.filter((_, i) => i !== bestIdx);

    for (const reviewer of bestDomain) {
      chosen.set(current.key, reviewer.id);
      if (!assignedPerSubmission.has(current.submissionId)) {
        assignedPerSubmission.set(current.submissionId, new Set());
      }
      assignedPerSubmission.get(current.submissionId)!.add(reviewer.id);
      loadDelta.set(reviewer.id, (loadDelta.get(reviewer.id) ?? 0) + 1);

      // Forward Checking: ensure every remaining variable still has at least one legal reviewer
      const forwardOk = remaining.every((v) => reviewers.some((r) => isConsistent(v, r)));
      if (forwardOk && backtrack(remaining)) return true;

      // Undo assignment (backtrack)
      backtracks++;
      chosen.delete(current.key);
      assignedPerSubmission.get(current.submissionId)!.delete(reviewer.id);
      loadDelta.set(reviewer.id, (loadDelta.get(reviewer.id) ?? 1) - 1);
    }
    return false;
  }

  const solved = backtrack(variables);

  const assignments: CspAssignment[] = [];
  const unassignedSubmissionIds: string[] = [];

  for (const sub of submissions) {
    const newIds = Array.from(assignedPerSubmission.get(sub.id) ?? []);
    const needed = Math.max(0, sub.requiredReviewers - sub.existingReviewerIds.length);
    if (solved && newIds.length === needed) {
      assignments.push({
        submissionId: sub.id,
        submissionTitle: sub.title,
        reviewerIds: newIds,
        reviewerNames: newIds.map((id) => reviewerById.get(id)?.name ?? id),
        constraintsSatisfied: hardConstraints,
      });
    } else if (needed > 0) {
      unassignedSubmissionIds.push(sub.id);
    }
  }

  return {
    solved,
    assignments,
    unassignedSubmissionIds,
    variablesCount: variables.length,
    constraintsChecked,
    backtracks,
    hardConstraints,
  };
}
