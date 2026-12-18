import { createHash } from "node:crypto";
import { CITATION_LABELS, VALIDITY_LABELS, citationFlags, citationResult, type CitationInput } from "./citation-contract";
import defaultManifest from "../services/citation-ai/model_manifest.json";
import openManifest from "../services/citation-ai/open_manifest.json";
import legacy from "../services/citation-ai/legacy_manifest.json";
import auditedBf16 from "../services/citation-ai/audited_bf16_profile.json";
import frozenFp32 from "../services/citation-ai/frozen_fp32_profile.json";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { citationMode } from "./citation-mode";

const profileCore = z.object({ schema_version: z.literal("2"), model_id: z.string().min(1).max(120),
  artifact_id: z.string().regex(/^[a-f0-9]{64}$/), confidence_threshold: z.number().min(0).max(1),
  relation_temperature: z.number().positive(), citation_temperature: z.number().positive(),
  citation_member: z.literal("42_selected"), training_artifact_id: z.string().regex(/^[a-f0-9]{64}$/), precision_profile: z.string().min(1) });
// A configured operator-owned profile permits model releases independently of the web build.
const manifest = citationMode() === "live" && process.env.CITATION_AI_MANIFEST_PATH
  ? { ...defaultManifest, ...profileCore.parse(JSON.parse(readFileSync(process.env.CITATION_AI_MANIFEST_PATH, "utf8"))) }
  : defaultManifest;

export const citationModel = manifest;
export const legacyCitationModel = legacy;
export const auditedBf16Model = auditedBf16;
type Profile = typeof manifest | typeof legacy | typeof frozenFp32;
export function citationServiceConfigured() {
  if (citationMode() !== "live") return false;
  const token = process.env.CITATION_AI_TOKEN || "";
  if (token.length < 32 || !/^[\x20-\x7e]+$/.test(token)) return false;
  try {
    const url = new URL(process.env.CITATION_AI_SERVICE_URL || "");
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password && !url.search && !url.hash;
  } catch { return false; }
}
export function citationRequestHash(input: CitationInput, manuscriptKey: string) {
  return createHash("sha256").update(JSON.stringify({ ...input, manuscriptKey, artifact: manifest.artifact_id })).digest("hex");
}
function validateHead(labels: readonly string[], head: { probabilities: Record<string, number>; confidence: number; verdict: string; temperature: number }, temperature: number) {
  const sum = labels.reduce((total, label) => total + head.probabilities[label], 0);
  const predicted = labels.reduce((best, label) => head.probabilities[label] > head.probabilities[best] ? label : best, labels[0]);
  if (Math.abs(sum - 1) > 1e-6 || predicted !== head.verdict || Math.abs(head.confidence - head.probabilities[predicted]) > 1e-6 || Math.abs(head.temperature - temperature) > 1e-9) throw new Error("Invalid model probabilities or calibration.");
}
// Explicit profiles are used only for historical/recorded data; new inference always uses the active manifest.
export function validateCitationResponse(raw: unknown, requestId: string, evidence: string, profile: Profile = manifest) {
  const result = citationResult.parse(raw);
  if (result.request_id !== requestId || result.source_sha256 !== createHash("sha256").update(evidence).digest("hex") || result.model_id !== profile.model_id || result.artifact_id !== profile.artifact_id) throw new Error("Model response failed provenance validation.");
  const quote = (s: { start_utf16: number; end_utf16: number; text: string }) => {
    if (s.end_utf16 <= s.start_utf16 || s.end_utf16 > evidence.length || evidence.slice(s.start_utf16, s.end_utf16) !== s.text) throw new Error("Invalid source quotation.");
  };
  if (result.schema_version === "1") {
    if (!("temperature" in profile)) throw new Error("Wrong model schema.");
    validateHead(CITATION_LABELS, { ...result, temperature: result.calibration_temperature }, profile.temperature);
    if (result.order_audit.disagreement !== (result.order_audit.canonical_agreement_count < 6)) throw new Error("Invalid historical order audit.");
    result.influential_spans.forEach(quote);
  } else {
    if (!("relation_temperature" in profile) || result.training_artifact_id !== profile.training_artifact_id || result.citation_member !== profile.citation_member) throw new Error("Wrong branch provenance.");
    validateHead(CITATION_LABELS, result.relation, profile.relation_temperature);
    validateHead(VALIDITY_LABELS, result.citation_validity, profile.citation_temperature);
    const flags = citationFlags(result, profile.confidence_threshold);
    if (JSON.stringify(flags) !== JSON.stringify(result.flags) || result.recommended_action !== (flags.length ? "REVIEW_FLAGGED" : "EDITOR_REVIEW")) throw new Error("Invalid uncertainty flags.");
    const e = result.explanation; const measurements = e.citation_deletion_measurements || [];
    const sufficiency = e.citation_sufficiency_measurements || [];
    [...e.relation_influential_spans, ...e.citation_influential_spans, ...measurements, ...sufficiency, ...(e.citation_sufficiency_spans || [])].forEach(quote);
    if (sufficiency.some((s) => Math.abs(s.probabilities[0] + s.probabilities[1] - 1) > 1e-6)) throw new Error("Invalid sentence-only probabilities.");
    const target = VALIDITY_LABELS.indexOf(result.citation_validity.verdict);
    for (const s of [...e.citation_influential_spans, ...measurements]) {
      if (Math.abs(s.omitted_probabilities[0] + s.omitted_probabilities[1] - 1) > 1e-6 || Math.abs(s.target_probability_drop - (result.citation_validity.confidence - s.omitted_probabilities[target])) > 1e-6) throw new Error("Invalid deletion sensitivity.");
    }
    if (e.method === "not_requested") {
      if (measurements.length || sufficiency.length || (e.citation_sufficiency_spans?.length || 0) || e.relation_influential_spans.length || e.citation_influential_spans.length || (e.interventions || 0)) throw new Error("Unexpected explanation measurements.");
    } else {
      if (e.relation_interventions === undefined || e.citation_interventions !== measurements.length || (e.citation_sufficiency_interventions || 0) !== sufficiency.length || e.interventions !== e.relation_interventions + measurements.length + sufficiency.length) throw new Error("Invalid explanation counts.");
      const expected = measurements.filter((s) => s.target_probability_drop > 0).sort((a, b) => b.target_probability_drop - a.target_probability_drop).slice(0, 3);
      if (JSON.stringify(expected) !== JSON.stringify(e.citation_influential_spans)) throw new Error("Invalid influential passage ranking.");
      if (JSON.stringify([...sufficiency].sort((a, b) => b.probabilities[1] - a.probabilities[1]).slice(0, 3)) !== JSON.stringify(e.citation_sufficiency_spans || [])) throw new Error("Invalid sentence-only ranking.");
    }
  }
  return result;
}
export function validateStoredCitationResponse(raw: unknown, evidence: string) {
  const parsed = citationResult.parse(raw);
  const profile = [manifest, openManifest, legacy, auditedBf16, frozenFp32].find((p) => p.artifact_id === parsed.artifact_id);
  if (!profile) throw new Error("Unrecognized historical model.");
  return validateCitationResponse(parsed, parsed.request_id, evidence, profile);
}
export async function assessCitation(input: CitationInput, requestId: string) {
  if (!citationServiceConfigured()) throw new Error("Citation service is not configured.");
  const url = new URL(process.env.CITATION_AI_SERVICE_URL!);
  const timeout = Math.min(180000, Math.max(1000, Number(process.env.CITATION_AI_TIMEOUT_MS) || 120000));
  const response = await fetch(new URL("/v2/citation/check", url), {
    method: "POST", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(timeout),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.CITATION_AI_TOKEN}` },
    body: JSON.stringify({ request_id: requestId, claim: input.claim, evidence: input.evidence, explain: input.explain ?? true }),
  });
  if (!response.ok) throw new Error("Citation service could not complete this check.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty citation service response.");
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const part = await reader.read(); if (part.done) break;
      size += part.value.byteLength;
      if (size > 256000) throw new Error("Citation service response exceeded the size limit.");
      chunks.push(part.value);
    }
  } finally { await reader.cancel(); }
  const result = validateCitationResponse(JSON.parse(Buffer.concat(chunks).toString("utf8")), requestId, input.evidence);
  if (result.schema_version !== "2" || ((input.explain ?? true) && result.explanation.method === "not_requested")) throw new Error("Expected the requested model assessment.");
  return result;
}

const jobResponse = z.object({
  job_id: z.string().regex(/^[a-f0-9]{64}$/), request_id: z.string().min(1).max(128),
  state: z.enum(["queued", "running", "complete", "failed"]), queue_position: z.number().int().nonnegative(),
  artifact_id: z.string(), result: z.unknown().nullable(), error: z.string().nullable(),
});
async function serviceJson(path: string, init: RequestInit = {}, maximum = 256000, timeout = 10000) {
  if (!citationServiceConfigured()) throw new Error("Configure the citation service connection.");
  const response = await fetch(new URL(path, process.env.CITATION_AI_SERVICE_URL), {
    ...init, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(timeout),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.CITATION_AI_TOKEN}` },
  });
  if (!response.ok) throw new Error(response.status === 429 ? "The citation queue is full. Try again shortly." : "The citation service is unavailable.");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Empty service response.");
  const chunks: Uint8Array[] = []; let size = 0;
  try {
    while (true) {
      const chunk = await reader.read(); if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > maximum) throw new Error("Service response exceeded its limit.");
      chunks.push(chunk.value);
    }
  } finally { await reader.cancel(); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
export async function enqueueCitation(input: CitationInput, requestId: string) {
  const job = jobResponse.parse(await serviceJson("/v2/citation/jobs", { method: "POST", body: JSON.stringify({
    request_id: requestId, claim: input.claim, evidence: input.evidence, explain: input.explain ?? false,
  }) }));
  if (job.request_id !== requestId || job.artifact_id !== manifest.artifact_id) throw new Error("Unexpected queued model or request.");
  return job;
}
export async function citationJob(jobId: string, requestId: string) {
  if (!/^[a-f0-9]{64}$/.test(jobId)) throw new Error("Invalid job identifier.");
  const job = jobResponse.parse(await serviceJson(`/v2/citation/jobs/${jobId}`));
  if (job.job_id !== jobId || job.request_id !== requestId || job.artifact_id !== manifest.artifact_id) throw new Error("Job provenance mismatch.");
  return job;
}
export async function citationServiceHealth() {
  if (citationMode() === "concept") return { ready: false, state: "concept" };
  if (!citationServiceConfigured()) return { ready: false, state: "unconfigured" };
  try {
    const health = z.object({ ready: z.boolean(), state: z.string(), artifact_id: z.string() }).parse(await serviceJson("/health"));
    if (health.artifact_id !== manifest.artifact_id) return { ready: false, state: "model_mismatch" };
    return { ready: health.ready, state: health.state };
  } catch { return { ready: false, state: "unreachable" }; }
}
const retrievedPassages = z.object({ evidence: z.string().max(12000),
  retrieved_sentences: z.array(z.object({ index: z.number().int().nonnegative(), text: z.string(), score: z.number().nonnegative() })).max(8),
  source_sentence_count: z.number().int().nonnegative(), method: z.literal("bm25_sentence") });
const extractedPdf = z.object({ text: z.string().max(60000), title: z.string().max(500),
  document_sha256: z.string().regex(/^[a-f0-9]{64}$/), page_count: z.number().int().min(1).max(100),
  extracted_pages: z.number().int().min(1).max(100), text_truncated: z.boolean(),
  citation_contexts: z.array(z.object({ claim: z.string().max(2000), citation_markers: z.array(z.string()) })).max(100),
  retrieval: retrievedPassages.optional() });
export async function extractCitationPdf(pdfBase64: string, claim?: string) {
  return extractedPdf.parse(await serviceJson("/v2/documents/extract", { method: "POST", body: JSON.stringify({ pdf_base64: pdfBase64, claim }) }, 1000000, 50000));
}
export async function retrieveCitationPassages(text: string, claim: string) {
  return retrievedPassages.parse(await serviceJson("/v2/documents/retrieve", { method: "POST", body: JSON.stringify({ text, claim }) }, 256000, 10000));
}
