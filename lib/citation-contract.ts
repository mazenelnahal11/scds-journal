import { z } from "zod";

export const CITATION_LABELS = ["SUPPORT", "CONTRADICT", "NOINFO"] as const;
export const VALIDITY_LABELS = ["NOT_ACCURATE", "ACCURATE"] as const;
export const REVIEW_FLAGS = ["LOW_RELATION_CONFIDENCE", "LOW_CITATION_CONFIDENCE", "POSSIBLE_CITATION_MISREPRESENTATION", "POSSIBLE_CONTRADICTION", "INSUFFICIENT_SUPPORT_IN_PROVIDED_PASSAGE", "HEAD_DISAGREEMENT", "LOW_ANSWER_FORMAT_MASS"] as const;
const probability = z.number().min(0).max(1);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const relationProbabilities = z.object({ SUPPORT: probability, CONTRADICT: probability, NOINFO: probability }).strict();
const validityProbabilities = z.object({ NOT_ACCURATE: probability, ACCURATE: probability }).strict();
const span = z.object({ start_utf16: z.number().int().nonnegative(), end_utf16: z.number().int().positive(), text: z.string().min(1).max(12000), target_probability_drop: z.number().min(-1).max(1) });
const deletion = span.extend({ omitted_probabilities: z.tuple([probability, probability]) });
const sufficiency = z.object({ start_utf16: z.number().int().nonnegative(), end_utf16: z.number().int().positive(), text: z.string().min(1).max(12000), probabilities: z.tuple([probability, probability]), answer_token_mass: probability });
const sourceUrl = z.string().trim().max(1000).url().refine((value) => /^https?:\/\//i.test(value), "Use an HTTP or HTTPS source URL.");
export const citationInput = z.object({
  submissionId: z.string().min(1), manuscriptKey: z.string().min(1).max(1000), claim: z.string().trim().min(10).max(2000),
  sourceTitle: z.string().trim().min(2).max(500), sourceUrl: z.union([sourceUrl, z.literal("")]).optional(), evidence: z.string().trim().min(50).max(12000),
  explain: z.boolean().optional(),
  sourceDocumentSha256: hash.optional(),
});
export type CitationInput = z.infer<typeof citationInput>;
const common = z.object({ request_id: z.string().min(1).max(128), model_id: z.string().min(1).max(120), artifact_id: hash, source_sha256: hash, source_status: z.literal("EDITOR_SUPPLIED_UNVERIFIED") });
export const legacyCitationResult = common.extend({
  schema_version: z.literal("1"), verdict: z.enum(CITATION_LABELS), probabilities: relationProbabilities,
  confidence: probability, calibration_temperature: z.number().positive(),
  order_audit: z.object({ orders_tested: z.literal(6), canonical_agreement_count: z.number().int().min(1).max(6), disagreement: z.boolean() }),
  influential_spans: z.array(span).max(3),
});
export const dualCitationResult = common.extend({
  input_provenance: z.object({ document_sha256: hash, source: z.literal("editor_uploaded_pdf") }).optional(),
  schema_version: z.literal("2"), citation_member: z.literal("42_selected"), training_artifact_id: hash,
  relation: z.object({ verdict: z.enum(CITATION_LABELS), probabilities: relationProbabilities, confidence: probability, temperature: z.number().positive() }),
  citation_validity: z.object({ verdict: z.enum(VALIDITY_LABELS), probabilities: validityProbabilities, confidence: probability, temperature: z.number().positive(), answer_token_mass: probability }),
  flags: z.array(z.enum(REVIEW_FLAGS)).max(REVIEW_FLAGS.length), recommended_action: z.enum(["EDITOR_REVIEW", "REVIEW_FLAGGED"]),
  explanation: z.object({
    method: z.enum(["leave_one_contiguous_fragment_group_out", "leave_one_fragment_group_out_with_empty_marker", "not_requested"]), offset_encoding: z.literal("UTF-16"),
    relation_influential_spans: z.array(span).max(3), citation_influential_spans: z.array(deletion).max(3),
    citation_deletion_measurements: z.array(deletion).max(8).optional(),
    citation_sufficiency_measurements: z.array(sufficiency).max(8).optional(),
    citation_sufficiency_spans: z.array(sufficiency).max(3).optional(),
    citation_sufficiency_interventions: z.number().int().min(0).max(8).optional(),
    source_fragment_count: z.number().int().nonnegative(), warning: z.string().max(2000).optional(),
    relation_interventions: z.number().int().min(0).max(30).optional(), citation_interventions: z.number().int().min(0).max(8).optional(),
    interventions: z.number().int().min(0).max(38).optional(),
  }),
  capabilities: z.object({ relation: z.literal(true), citation_validity: z.literal(true), answer_order_audit: z.literal(false), reference_identity_verification: z.literal(false) }).strict(),
  scope: z.string().min(1).max(2000),
  timing: z.object({ primary_ms: z.number().nonnegative(), explanation_ms: z.number().nonnegative(), relation_total_ms: z.number().nonnegative(), citation_total_ms: z.number().nonnegative(), total_ms: z.number().nonnegative() }),
});
export const citationResult = z.discriminatedUnion("schema_version", [legacyCitationResult, dualCitationResult]);
export type CitationResult = z.infer<typeof citationResult>;
export type DualCitationResult = z.infer<typeof dualCitationResult>;
export function citationFlags(result: CitationResult, threshold = 0.9): string[] {
  if (result.schema_version === "1") return [
    ...(result.confidence < 0.89 ? ["LOW_CONFIDENCE"] : []),
    ...(result.order_audit.disagreement ? ["OPTION_ORDER_DISAGREEMENT"] : []),
  ];
  const r = result.relation; const c = result.citation_validity;
  return [
    ...(r.confidence < threshold ? ["LOW_RELATION_CONFIDENCE"] : []),
    ...(c.confidence < threshold ? ["LOW_CITATION_CONFIDENCE"] : []),
    ...(c.probabilities.NOT_ACCURATE >= threshold ? ["POSSIBLE_CITATION_MISREPRESENTATION"] : []),
    ...(r.probabilities.CONTRADICT >= threshold ? ["POSSIBLE_CONTRADICTION"] : []),
    ...(r.probabilities.NOINFO >= threshold ? ["INSUFFICIENT_SUPPORT_IN_PROVIDED_PASSAGE"] : []),
    ...(c.verdict === "ACCURATE" && c.confidence >= threshold && r.verdict !== "SUPPORT" && r.confidence >= threshold ? ["HEAD_DISAGREEMENT"] : []),
    ...(c.answer_token_mass < 0.1 ? ["LOW_ANSWER_FORMAT_MASS"] : []),
  ];
}
export function relationOf(result: CitationResult) { return result.schema_version === "2" ? result.relation : result; }
export function summarizeCitationChecks(results: CitationResult[], threshold = 0.9) {
  const dual = results.filter((r): r is DualCitationResult => r.schema_version === "2");
  const artifacts = Array.from(new Set(results.map((r) => r.artifact_id)));
  return {
    checkedPairs: results.length, citationEvaluatedPairs: dual.length, historicalRelationOnly: results.length - dual.length,
    suggestedSupport: results.filter((r) => relationOf(r).verdict === "SUPPORT").length,
    suggestedContradiction: results.filter((r) => relationOf(r).verdict === "CONTRADICT").length,
    insufficientEvidence: results.filter((r) => relationOf(r).verdict === "NOINFO").length,
    citationReview: dual.filter((r) => r.citation_validity.verdict === "NOT_ACCURATE").length,
    lowCitationConfidence: dual.filter((r) => r.citation_validity.confidence < threshold).length,
    highCitationConfidence: dual.filter((r) => r.citation_validity.confidence >= threshold).length,
    flaggedForAttention: results.filter((r) => citationFlags(r, threshold).length > 0).length,
    modelArtifactIds: artifacts, mixedModelVersions: artifacts.length > 1,
  };
}
