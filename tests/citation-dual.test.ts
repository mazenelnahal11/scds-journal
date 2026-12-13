import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { createHash } from "node:crypto";
import { citationFlags, summarizeCitationChecks } from "../lib/citation-contract";
import { assessCitation, auditedBf16Model, citationModel, citationRequestHash, validateCitationResponse, validateStoredCitationResponse } from "../lib/citation-ai";
import current from "./fixtures/citation-service.json";
import measured from "./fixtures/citation-dual-gpu-smoke.json";
import scores from "./fixtures/citation-fp32-head-scores.json";
import historical from "./fixtures/citation-service-real-smoke.json";

for (const record of measured.records) test(`recorded GPU dual-model response ${record.public_dataset_pair_id} preserves both heads and explanations`, () => {
  assert.equal(measured.source_return_sha256, "853fc30bf436b11142b87ec2c665ae5c407b2c78ba3dad3430d28aa6091703a1");
  const r = validateCitationResponse(record.response, record.payload.request_id, record.payload.evidence, auditedBf16Model);
  assert.equal(r.schema_version, "2");
  assert.deepEqual(citationFlags(r), record.response.flags);
  assert.equal(r.capabilities?.reference_identity_verification, false);
  assert.throws(() => validateCitationResponse(record.response, record.payload.request_id, record.payload.evidence));
});
test("recorded FP32 GPU head scores reproduce calibrated predictions and zero high-confidence coverage", () => {
  assert.equal(scores.records.length, 86);
  let correct = 0; let accepted = 0; const matrix = [[0, 0], [0, 0]];
  for (const r of scores.records) {
    const margin = (r.logits[1] - r.logits[0]) / scores.temperature;
    const yes = 1 / (1 + Math.exp(-margin));
    assert.ok(Math.abs(yes - r.probabilities[1]) < 1e-12);
    const predicted = yes > 0.5 ? 1 : 0;
    matrix[r.gold][predicted]++; if (predicted === r.gold) correct++;
    if (Math.max(...r.probabilities) >= citationModel.confidence_threshold) accepted++;
  }
  assert.equal(correct, 63); assert.equal(accepted, 0); assert.deepEqual(matrix, [[32, 11], [12, 31]]);
});
test("history keeps earlier relation-only checks separate from citation accuracy counts", () => {
  const old = historical.records[0];
  const a = validateStoredCitationResponse(old.response, old.payload.evidence);
  const b = validateStoredCitationResponse(current.response, current.payload.evidence);
  const summary = summarizeCitationChecks([a, b]);
  assert.equal(summary.checkedPairs, 2); assert.equal(summary.citationEvaluatedPairs, 1);
  assert.equal(summary.historicalRelationOnly, 1); assert.equal(summary.lowCitationConfidence, 1);
  assert.equal(summary.mixedModelVersions, true);
  assert.throws(() => validateStoredCitationResponse({ ...old.response, artifact_id: "f".repeat(64) }, old.payload.evidence));
});
test("current responses reject independent citation-head, flag, capability and deletion corruption", () => {
  for (const corrupt of [
    (r: typeof current.response) => { r.citation_validity.probabilities.ACCURATE = 1; },
    (r: typeof current.response) => { r.citation_validity.temperature = 1; },
    (r: typeof current.response) => { r.training_artifact_id = "f".repeat(64); },
    (r: typeof current.response) => { r.flags = []; },
    (r: typeof current.response) => { r.capabilities.reference_identity_verification = true; },
    (r: typeof current.response) => { r.explanation.citation_deletion_measurements[0].target_probability_drop = 0.5; },
    (r: typeof current.response) => { r.explanation.citation_influential_spans.reverse(); },
    (r: typeof current.response) => { r.explanation.citation_interventions++; },
  ]) {
    const r = structuredClone(current.response); corrupt(r);
    assert.throws(() => validateCitationResponse(r, current.payload.request_id, current.payload.evidence));
  }
});
test("cache identity changes with model artifact even when manuscript and inputs agree", () => {
  const input = { submissionId: "paper", manuscriptKey: "version1", sourceTitle: "Synthetic source", claim: current.payload.claim, evidence: current.payload.evidence };
  const oldHash = createHash("sha256").update(JSON.stringify({ ...input, manuscriptKey: "version1", artifact: auditedBf16Model.artifact_id })).digest("hex");
  assert.notEqual(citationRequestHash(input, "version1"), oldHash);
});
test("the journal calls authenticated v2 with explanations and rejects a BF16 model under the FP32 contract", async () => {
  const saved = { url: process.env.CITATION_AI_SERVICE_URL, token: process.env.CITATION_AI_TOKEN };
  process.env.CITATION_AI_SERVICE_URL = "http://127.0.0.1:8083";
  process.env.CITATION_AI_TOKEN = "synthetic-test-only-" + "x".repeat(32);
  const fetch = mock.method(globalThis, "fetch", async (url: string | URL | Request, options?: RequestInit) => {
    assert.equal(String(url), "http://127.0.0.1:8083/v2/citation/check");
    assert.equal(new Headers(options?.headers).get("Authorization"), `Bearer ${process.env.CITATION_AI_TOKEN}`);
    const request = JSON.parse(String(options?.body)); assert.equal(request.explain, true);
    const parent = measured.records[0].response;
    return new Response(JSON.stringify({ ...parent, request_id: request.request_id }));
  });
  try {
    const row = measured.records[0].payload;
    await assert.rejects(assessCitation({ ...row, submissionId: "paper", manuscriptKey: "v1", sourceTitle: "Public source" }, "request"));
  } finally {
    fetch.mock.restore();
    if (saved.url === undefined) delete process.env.CITATION_AI_SERVICE_URL; else process.env.CITATION_AI_SERVICE_URL = saved.url;
    if (saved.token === undefined) delete process.env.CITATION_AI_TOKEN; else process.env.CITATION_AI_TOKEN = saved.token;
  }
});
