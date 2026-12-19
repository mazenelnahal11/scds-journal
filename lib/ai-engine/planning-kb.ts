/**
 * Knowledge Base (KB) + Propositional Logic (PL) Forward-Chaining Inference Engine
 * AND STRIPS-style Editorial Workflow Planner.
 */

export interface PropositionalRule {
  id: string;
  formula: string;
  premises: string[];
  negatedPremises?: string[];
  conclusion: string;
  explanation: string;
}

export interface SubmissionFactsInput {
  status: string;
  hasManuscriptPdf: boolean;
  hasMetadata: boolean;
  completedReviewsCount: number;
  hasConflictOfInterest: boolean;
  hasCitationContradiction: boolean;
  hasLowCitationConfidence: boolean;
  isEditorInChief: boolean;
}

export interface KbInferenceResult {
  initialFacts: string[];
  firedRules: Array<{ id: string; formula: string; conclusion: string; explanation: string }>;
  derivedFacts: string[];
  proofTrace: string[];
}

export interface StripsAction {
  name: string;
  preconditions: string[];
  addEffects: string[];
  deleteEffects: string[];
  description: string;
}

export interface PlanResult {
  goalReached: boolean;
  initialState: string[];
  goalState: string[];
  steps: StripsAction[];
}

/** Formal SCDS Journal Editorial Policy Knowledge Base (Propositional Horn Clauses). */
export const EDITORIAL_KB_RULES: PropositionalRule[] = [
  {
    id: "R1",
    formula: "HasManuscriptPdf ∧ HasMetadata → Submittable",
    premises: ["HasManuscriptPdf", "HasMetadata"],
    conclusion: "Submittable",
    explanation: "Manuscript has both a verified PDF and complete metadata, so it can be submitted.",
  },
  {
    id: "R2",
    formula: "Submitted ∧ ¬PeerReviewQuorumMet → NeedsReviewerAssignment",
    premises: ["Submitted"],
    negatedPremises: ["PeerReviewQuorumMet"],
    conclusion: "NeedsReviewerAssignment",
    explanation: "Submitted manuscript has fewer than 2 completed blind reviews.",
  },
  {
    id: "R3",
    formula: "CitationContradiction → RequiresCitationAudit",
    premises: ["CitationContradiction"],
    conclusion: "RequiresCitationAudit",
    explanation: "Live Citation AI detected a potential contradiction with a cited source.",
  },
  {
    id: "R4",
    formula: "LowCitationConfidence → RequiresCitationAudit",
    premises: ["LowCitationConfidence"],
    conclusion: "RequiresCitationAudit",
    explanation: "Citation verification confidence fell below threshold and needs human editorial inspection.",
  },
  {
    id: "R5",
    formula: "Submitted ∧ PeerReviewQuorumMet ∧ ¬ConflictOfInterest ∧ ¬RequiresCitationAudit → EligibleForAcceptance",
    premises: ["Submitted", "PeerReviewQuorumMet"],
    negatedPremises: ["ConflictOfInterest", "RequiresCitationAudit"],
    conclusion: "EligibleForAcceptance",
    explanation: "Two independent blind reviews are complete with no conflict of interest or unresolved citation audit flags.",
  },
  {
    id: "R6",
    formula: "Accepted ∧ EditorInChiefAuthority → ReadyForPublication",
    premises: ["Accepted", "EditorInChiefAuthority"],
    conclusion: "ReadyForPublication",
    explanation: "Accepted manuscript can be published globally by the Editor-in-Chief.",
  },
  {
    id: "R7",
    formula: "Published → PubliclyIndexed",
    premises: ["Published"],
    conclusion: "PubliclyIndexed",
    explanation: "Article is live in the public catalog with permalink and downloadable PDF.",
  },
];

export function extractPropositionalFacts(input: SubmissionFactsInput): string[] {
  const facts: string[] = [];
  if (input.hasManuscriptPdf) facts.push("HasManuscriptPdf");
  if (input.hasMetadata) facts.push("HasMetadata");
  if (["SUBMITTED", "DESK_REVIEW", "IN_REVIEW", "REVISION_REQUESTED", "ACCEPTED", "PUBLISHED"].includes(input.status)) {
    facts.push("Submitted");
  }
  if (input.status === "ACCEPTED" || input.status === "PUBLISHED") facts.push("Accepted");
  if (input.status === "PUBLISHED") facts.push("Published");
  if (input.completedReviewsCount >= 2) facts.push("PeerReviewQuorumMet");
  if (input.hasConflictOfInterest) facts.push("ConflictOfInterest");
  if (input.hasCitationContradiction) facts.push("CitationContradiction");
  if (input.hasLowCitationConfidence) facts.push("LowCitationConfidence");
  if (input.isEditorInChief) facts.push("EditorInChiefAuthority");
  return facts;
}

/** Propositional Logic Forward-Chaining Inference Engine (fixed-point closure). */
export function runKbForwardChaining(input: SubmissionFactsInput): KbInferenceResult {
  const initialFacts = extractPropositionalFacts(input);
  const known = new Set<string>(initialFacts);
  const firedRules: KbInferenceResult["firedRules"] = [];
  const proofTrace: string[] = [`Initial KB atoms: { ${initialFacts.join(", ") || "∅"} }`];

  let changed = true;
  while (changed) {
    changed = false;
    for (const rule of EDITORIAL_KB_RULES) {
      if (known.has(rule.conclusion)) continue;
      const posOk = rule.premises.every((p) => known.has(p));
      const negOk = (rule.negatedPremises ?? []).every((n) => !known.has(n));
      if (posOk && negOk) {
        known.add(rule.conclusion);
        firedRules.push({
          id: rule.id,
          formula: rule.formula,
          conclusion: rule.conclusion,
          explanation: rule.explanation,
        });
        proofTrace.push(`Fired ${rule.id} (${rule.formula}) ⇒ derived ${rule.conclusion}`);
        changed = true;
      }
    }
  }

  const derivedFacts = Array.from(known).filter((f) => !initialFacts.includes(f));
  return { initialFacts, firedRules, derivedFacts, proofTrace };
}

/** STRIPS operators modeling the SCDS Journal publication lifecycle. */
const STRIPS_OPERATORS: StripsAction[] = [
  {
    name: "UploadManuscriptPDF",
    preconditions: ["HasMetadata"],
    addEffects: ["HasManuscriptPdf"],
    deleteEffects: [],
    description: "Author uploads a verified PDF manuscript to signed storage.",
  },
  {
    name: "SubmitManuscript",
    preconditions: ["HasMetadata", "HasManuscriptPdf"],
    addEffects: ["Submitted"],
    deleteEffects: ["Draft"],
    description: "Author commits the immutable manuscript version to the editorial queue.",
  },
  {
    name: "ResolveRevisionAndResubmit",
    preconditions: ["RevisionRequested"],
    addEffects: ["Submitted"],
    deleteEffects: ["RevisionRequested"],
    description: "Author uploads revised manuscript & response letter addressing reviewer feedback.",
  },
  {
    name: "AssignAndCompleteBlindReviews",
    preconditions: ["Submitted"],
    addEffects: ["PeerReviewQuorumMet"],
    deleteEffects: [],
    description: "Editor assigns 2 conflict-free reviewers (via CSP) who submit blind evaluations.",
  },
  {
    name: "ResolveCitationAudit",
    preconditions: ["RequiresCitationAudit"],
    addEffects: ["CitationAuditCleared"],
    deleteEffects: ["RequiresCitationAudit"],
    description: "Editor reviews flagged citation passages using live DeBERTa-v3 Citation AI.",
  },
  {
    name: "AcceptManuscript",
    preconditions: ["Submitted", "PeerReviewQuorumMet", "CitationAuditCleared"],
    addEffects: ["Accepted"],
    deleteEffects: [],
    description: "Editor-in-Chief issues formal acceptance decision letter.",
  },
  {
    name: "PublishArticle",
    preconditions: ["Accepted"],
    addEffects: ["Published"],
    deleteEffects: [],
    description: "Editor-in-Chief assigns issue/optional DOI and publishes to the public catalog.",
  },
];

/** Forward BFS state-space STRIPS Planner from current submission state to goal ["Published"]. */
export function planEditorialWorkflow(input: SubmissionFactsInput): PlanResult {
  const initial = new Set<string>();
  if (input.hasMetadata) initial.add("HasMetadata");
  if (input.hasManuscriptPdf) initial.add("HasManuscriptPdf");
  if (input.status === "DRAFT") initial.add("Draft");
  if (input.status === "REVISION_REQUESTED") initial.add("RevisionRequested");
  if (["SUBMITTED", "DESK_REVIEW", "IN_REVIEW", "ACCEPTED", "PUBLISHED"].includes(input.status)) {
    initial.add("Submitted");
  }
  if (input.completedReviewsCount >= 2) initial.add("PeerReviewQuorumMet");
  if (input.hasCitationContradiction || input.hasLowCitationConfidence) {
    initial.add("RequiresCitationAudit");
  } else {
    initial.add("CitationAuditCleared");
  }
  if (input.status === "ACCEPTED" || input.status === "PUBLISHED") initial.add("Accepted");
  if (input.status === "PUBLISHED") initial.add("Published");

  const goal = ["Published"];
  const keyOf = (s: Set<string>) => Array.from(s).sort().join("|");

  const queue: Array<{ state: Set<string>; plan: StripsAction[] }> = [{ state: initial, plan: [] }];
  const visited = new Set<string>([keyOf(initial)]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (goal.every((g) => current.state.has(g))) {
      return {
        goalReached: true,
        initialState: Array.from(initial).sort(),
        goalState: goal,
        steps: current.plan,
      };
    }
    for (const op of STRIPS_OPERATORS) {
      if (!op.preconditions.every((p) => current.state.has(p))) continue;
      const next = new Set(current.state);
      for (const del of op.deleteEffects) next.delete(del);
      for (const add of op.addEffects) next.add(add);
      const k = keyOf(next);
      if (!visited.has(k)) {
        visited.add(k);
        queue.push({ state: next, plan: [...current.plan, op] });
      }
    }
  }

  return {
    goalReached: false,
    initialState: Array.from(initial).sort(),
    goalState: goal,
    steps: [],
  };
}
