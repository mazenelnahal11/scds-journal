import assert from "node:assert/strict";
import { test, mock } from "node:test";
import type { PrismaClient } from "@prisma/client";
import { citationsRouter } from "../server/routers/citations";
import { citationInput, summarizeCitationChecks } from "../lib/citation-contract";
import { citationModel, citationRequestHash, validateCitationResponse } from "../lib/citation-ai";
import fixture from "./fixtures/citation-service.json";
import historical from "./fixtures/citation-service-real-smoke.json";

const input = { submissionId: "paper", manuscriptKey: "submissions/paper/versions/v1/manuscript.pdf", claim: fixture.payload.claim, evidence: fixture.payload.evidence, sourceTitle: "Synthetic test source", sourceUrl: "https://example.org/source" };
const valid = () => structuredClone(fixture.response);
const queuedId = "c".repeat(64);
function queuedReply(_url: string | URL | Request, options?: RequestInit) {
  const payload = options?.body ? JSON.parse(String(options.body)) : null;
  const requestId = payload?.request_id || "";
  return Promise.resolve(new Response(JSON.stringify({ job_id: queuedId, request_id: requestId,
    state: "queued", queue_position: 0, artifact_id: citationModel.artifact_id, result: null, error: null }), { status: 202 }));
}
let sequence = 0;
function context(options: { role?: "AUTHOR" | "SECTION_EDITOR" | "EDITOR_IN_CHIEF"; coauthor?: boolean; area?: boolean; cached?: boolean; changed?: boolean; stored?: { id: string; resultJson: string; evidenceText: string }[] } = {}) {
  const calls: { created?: unknown; listWhere?: unknown; lookups: number } = { lookups: 0 };
  const manuscript = { id: "paper", submittedById: "author", clusterId: "ai", deletedAt: null, status: "SUBMITTED", manuscriptUrl: "submissions/paper/versions/v1/manuscript.pdf" };
  const db = {
    submission: { findUnique: async () => { calls.lookups++; return { ...manuscript, manuscriptUrl: options.changed && calls.lookups > 1 ? "submissions/paper/versions/v2/manuscript.pdf" : manuscript.manuscriptUrl }; } },
    submissionAuthor: { count: async () => options.coauthor ? 1 : 0 },
    sectionEditorArea: { findFirst: async () => options.area ? { id: "area" } : null },
    citationCheck: {
      findUnique: async () => options.cached ? { id: "existing-check" } : null,
      findMany: async (args: { where: unknown }) => { calls.listWhere = args.where; return options.stored || []; },
      create: async (args: { data: unknown }) => { calls.created = args.data; return { id: "new-check" }; },
    },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  const ctx = { db: db as unknown as PrismaClient, session: { user: { id: `citation-editor-${sequence++}`, role: options.role || "EDITOR_IN_CHIEF", email: "editor@example.org", name: "Editor" }, expires: "2099-01-01" } };
  return { caller: citationsRouter.createCaller(ctx), calls, manuscript };
}
function configured() {
  const oldUrl = process.env.CITATION_AI_SERVICE_URL; const oldToken = process.env.CITATION_AI_TOKEN;
  const previousMode = process.env.CITATION_AI_MODE;
  process.env.CITATION_AI_MODE = "live";
  process.env.CITATION_AI_SERVICE_URL = "http://127.0.0.1:8082";
  process.env.CITATION_AI_TOKEN = "fixture-token-only-not-a-live-secret";
  return () => {
    if (previousMode === undefined) delete process.env.CITATION_AI_MODE; else process.env.CITATION_AI_MODE = previousMode;
    if (oldUrl === undefined) delete process.env.CITATION_AI_SERVICE_URL; else process.env.CITATION_AI_SERVICE_URL = oldUrl;
    if (oldToken === undefined) delete process.env.CITATION_AI_TOKEN; else process.env.CITATION_AI_TOKEN = oldToken;
  };
}

test("synthetic schema-2 fixture preserves UTF-16 source spans, calibration and probability provenance", () => {
  const result = validateCitationResponse(valid(), fixture.payload.request_id, fixture.payload.evidence);
  assert.equal(result.model_id, citationModel.model_id);
  assert.ok(result.schema_version === "2" && result.explanation.citation_influential_spans.length >= 2);
});

test("background checks enqueue authenticated model work and retain the explanation option", async () => {
  const restore = configured();
  const fetch = mock.method(globalThis, "fetch", async (url: string | URL | Request, options?: RequestInit) => {
    assert.equal(new URL(String(url)).pathname, "/v2/citation/jobs");
    assert.equal(JSON.parse(String(options?.body)).explain, false);
    assert.ok(new Headers(options?.headers).get("Authorization")?.startsWith("Bearer "));
    return queuedReply(url, options);
  });
  try { assert.deepEqual(await context().caller.start({ ...input, explain: false }), { savedId: null, jobId: queuedId }); }
  finally { fetch.mock.restore(); restore(); }
});

test("background checks reuse saved assessments before contacting the model", async () => {
  const restore = configured(); const fetch = mock.method(globalThis, "fetch", async () => { throw new Error("Unexpected inference"); });
  try {
    assert.deepEqual(await context({ cached: true }).caller.start(input), { savedId: "existing-check", jobId: null });
    assert.equal(fetch.mock.calls.length, 0);
  } finally { fetch.mock.restore(); restore(); }
});

test("job polling rejects a result belonging to another request", async () => {
  const restore = configured(); const fetch = mock.method(globalThis, "fetch", queuedReply);
  try { await assert.rejects(context().caller.jobStatus({ ...input, jobId: queuedId }), { code: "BAD_GATEWAY" }); }
  finally { fetch.mock.restore(); restore(); }
});

test("authors cannot enqueue, poll, finish or extract editorial documents", async () => {
  for (const operation of [
    () => context({ role: "AUTHOR" }).caller.start(input),
    () => context({ role: "AUTHOR" }).caller.jobStatus({ ...input, jobId: queuedId }),
    () => context({ role: "AUTHOR" }).caller.finish({ ...input, jobId: queuedId }),
    () => context({ role: "AUTHOR" }).caller.extractManuscript(input),
  ]) await assert.rejects(operation(), { code: "FORBIDDEN" });
});

test("source explanations change the cache identity while pair inputs remain fixed", () => {
  assert.notEqual(citationRequestHash({ ...input, explain: false }, input.manuscriptKey), citationRequestHash({ ...input, explain: true }, input.manuscriptKey));
});

test("superseded explanation records count as one checked pair", async () => {
  const restore = configured();
  const row = { claimText: input.claim, sourceTitle: input.sourceTitle, sourceUrl: input.sourceUrl, evidenceText: fixture.payload.evidence, resultJson: JSON.stringify(fixture.response) };
  try {
    const result = await context({ stored: [{ ...row, id: "newer" }, { ...row, id: "older" }] }).caller.list({ submissionId: "paper" });
    assert.equal(result.checks.length, 1); assert.equal(result.checks[0].id, "newer");
    assert.equal(result.unreadableCount, 0); assert.equal(result.summary.checkedPairs, 1);
  } finally { restore(); }
});

test("completed background checks persist a verified result and source-document provenance", async () => {
  const restore = configured();
  const check = citationInput.parse({ ...input, explain: true, sourceDocumentSha256: "a".repeat(64) });
  const hash = citationRequestHash(check, check.manuscriptKey);
  const fetch = mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({
    job_id: queuedId, request_id: hash, artifact_id: citationModel.artifact_id, state: "complete", queue_position: 0,
    error: null, result: { ...valid(), request_id: hash },
  })));
  try {
    const { caller, calls } = context(); await caller.finish({ ...check, jobId: queuedId });
    const saved = calls.created as { resultJson: string; manuscriptKey: string };
    assert.equal(saved.manuscriptKey, input.manuscriptKey);
    assert.equal(JSON.parse(saved.resultJson).input_provenance.document_sha256, check.sourceDocumentSha256);
  } finally { fetch.mock.restore(); restore(); }
});

test("a manuscript revision during background completion prevents persistence", async () => {
  const restore = configured(); const check = citationInput.parse({ ...input, explain: true });
  const hash = citationRequestHash(check, check.manuscriptKey);
  const fetch = mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({
    job_id: queuedId, request_id: hash, artifact_id: citationModel.artifact_id, state: "complete", queue_position: 0,
    error: null, result: { ...valid(), request_id: hash },
  })));
  try {
    const { caller, calls } = context({ changed: true }); await assert.rejects(caller.finish({ ...check, jobId: queuedId }), { code: "CONFLICT" });
    assert.equal(calls.created, undefined);
  } finally { fetch.mock.restore(); restore(); }
});

test("PDF processing also checks the manuscript version after extraction", async () => {
  const restore = configured(); const fetch = mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({
    text: "A source passage with enough text for this explicit protocol fixture.", title: "Synthetic document", document_sha256: "a".repeat(64),
    page_count: 1, extracted_pages: 1, text_truncated: false, citation_contexts: [],
  })));
  try { await assert.rejects(context({ changed: true }).caller.extractPdf({ submissionId: input.submissionId, manuscriptKey: input.manuscriptKey, pdfBase64: "JVBERi0xLjQ=" }), { code: "CONFLICT" }); }
  finally { fetch.mock.restore(); restore(); }
});

test("listing mixed history keeps valid versions and reports corrupt records without inventing scores", async () => {
  const restore = configured();
  const old = historical.records[0];
  const stored = [
    { id: "earlier", resultJson: JSON.stringify(old.response), evidenceText: old.payload.evidence },
    { id: "current", resultJson: JSON.stringify(fixture.response), evidenceText: fixture.payload.evidence },
    { id: "corrupt", resultJson: "not json", evidenceText: fixture.payload.evidence },
  ];
  try {
    const result = await context({ stored }).caller.list({ submissionId: "paper" });
    assert.deepEqual(result.checks.map((r) => r.id), ["earlier", "current"]);
    assert.equal(result.unreadableCount, 1); assert.equal(result.summary.checkedPairs, 2);
    assert.equal(result.summary.citationEvaluatedPairs, 1); assert.equal(result.summary.historicalRelationOnly, 1);
    assert.equal(stored.length, 3);
  } finally { restore(); }
});
test("citation responses reject wrong source, model, probabilities or passage offsets", () => {
  const cases = [
    { ...valid(), model_id: "wrong-model" }, { ...valid(), source_sha256: "0".repeat(64) },
    { ...valid(), relation: { ...valid().relation, probabilities: { SUPPORT: 1, CONTRADICT: 1, NOINFO: 1 } } },
    { ...valid(), explanation: { ...valid().explanation, citation_influential_spans: [{ ...valid().explanation.citation_influential_spans[1], start_utf16: 0 }] } },
  ];
  for (const result of cases) assert.throws(() => validateCitationResponse(result, fixture.payload.request_id, fixture.payload.evidence));
});
test("an omitted or blank source link is valid and malformed URLs return validation issues", () => {
  assert.equal(citationInput.parse({ ...input, sourceUrl: "" }).sourceUrl, "");
  assert.equal(citationInput.parse({ ...input, sourceUrl: undefined }).sourceUrl, undefined);
  for (const sourceUrl of ["not a url", "https://", "javascript:alert(1)"]) {
    assert.equal(citationInput.safeParse({ ...input, sourceUrl }).success, false);
  }
});

test("missing evidence and executable source URLs fail input validation", () => {
  assert.equal(citationInput.safeParse({ ...input, evidence: "" }).success, false);
  assert.equal(citationInput.safeParse({ ...input, sourceUrl: "javascript:alert(1)" }).success, false);
});
test("citation summary counts only supplied checked pairs and has no paper-quality score", () => {
  const result = validateCitationResponse(valid(), fixture.payload.request_id, fixture.payload.evidence);
  const summary = summarizeCitationChecks([result], citationModel.confidence_threshold);
  assert.equal(summary.checkedPairs, 1); assert.equal(summary.suggestedSupport, 1);
  assert.equal("paperAccuracy" in summary, false);
});
test("authors cannot access editor citation checks", async () => {
  await assert.rejects(context({ role: "AUTHOR" }).caller.list({ submissionId: "paper" }), { code: "FORBIDDEN" });
});
test("coauthor editors and section editors outside the manuscript area are denied", async () => {
  const restore = configured();
  try {
  await assert.rejects(context({ coauthor: true }).caller.list({ submissionId: "paper" }), { code: "FORBIDDEN" });
  await assert.rejects(context({ role: "SECTION_EDITOR" }).caller.check(input), { code: "FORBIDDEN" });
  } finally { restore(); }
});
test("unconfigured checks do not query the optional unmigrated table", async () => {
  const restore = configured(); delete process.env.CITATION_AI_SERVICE_URL;
  try {
    const { caller, calls } = context(); const result = await caller.list({ submissionId: "paper" });
    assert.equal(result.enabled, false); assert.equal(calls.listWhere, undefined);
  } finally { restore(); }
});
test("saved checks are selected only for the current immutable manuscript key", async () => {
  const restore = configured();
  try {
    const { caller, calls, manuscript } = context(); await caller.list({ submissionId: "paper" });
    assert.deepEqual(calls.listWhere, { submissionId: "paper", manuscriptKey: manuscript.manuscriptUrl });
  } finally { restore(); }
});
test("duplicate inputs reuse an existing record without a model request", async () => {
  const restore = configured(); const fetch = mock.method(globalThis, "fetch", async () => { throw new Error("Must not call model"); });
  try {
    const result = await context({ cached: true }).caller.check(input);
    assert.deepEqual(result, { id: "existing-check", reused: true }); assert.equal(fetch.mock.calls.length, 0);
  } finally { fetch.mock.restore(); restore(); }
});
function modelReply(_url: string | URL | Request, options?: RequestInit) {
  const request = JSON.parse(String(options?.body)); return Promise.resolve(new Response(JSON.stringify({ ...valid(), request_id: request.request_id })));
}
test("successful checks persist verified model output bound to the manuscript snapshot", async () => {
  const restore = configured(); const fetch = mock.method(globalThis, "fetch", modelReply);
  try {
    const { caller, calls, manuscript } = context(); const result = await caller.check(input);
    assert.equal(result.reused, false);
    const data = calls.created as { manuscriptKey: string; resultJson: string; evidenceText: string };
    assert.equal(data.manuscriptKey, manuscript.manuscriptUrl); assert.equal(data.evidenceText, input.evidence);
    assert.equal(JSON.parse(data.resultJson).artifact_id, citationModel.artifact_id);
  } finally { fetch.mock.restore(); restore(); }
});
test("service failures never persist invented verdicts", async () => {
  const restore = configured(); const fetch = mock.method(globalThis, "fetch", async () => new Response("unavailable", { status: 503 }));
  try {
    const { caller, calls } = context(); await assert.rejects(caller.check(input), { code: "BAD_GATEWAY" });
    assert.equal(calls.created, undefined);
  } finally { fetch.mock.restore(); restore(); }
});
test("a revision arriving while the model runs prevents storing a stale current-version check", async () => {
  const restore = configured(); const fetch = mock.method(globalThis, "fetch", modelReply);
  try {
    const { caller, calls } = context({ changed: true }); await assert.rejects(caller.check(input), { code: "CONFLICT" });
    assert.equal(calls.created, undefined);
  } finally { fetch.mock.restore(); restore(); }
});
test("a claim from an already obsolete displayed manuscript is rejected before inference", async () => {
  const restore = configured(); const fetch = mock.method(globalThis, "fetch", modelReply);
  try {
    await assert.rejects(context().caller.check({ ...input, manuscriptKey: "obsolete-version.pdf" }), { code: "CONFLICT" });
    assert.equal(fetch.mock.calls.length, 0);
  } finally { fetch.mock.restore(); restore(); }
});
