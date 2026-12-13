import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { citationsRouter } from "../server/routers/citations";
import fixture from "./fixtures/citation-service.json";

test("SQL Server: citation checks persist, deduplicate and remain bound to a manuscript version", { skip: !process.env.TEST_DATABASE_URL, timeout: 60000 }, async () => {
  const url = process.env.TEST_DATABASE_URL!;
  assert.match(url, /^sqlserver:\/\//); assert.match(url, /;database=[^;]*_test(?:;|$)/i, "Use a disposable _test database.");
  const db = new PrismaClient({ datasources: { db: { url } } });
  const suffix = randomUUID(); const userIds: string[] = []; let submissionId: string | undefined;
  const previousUrl = process.env.CITATION_AI_SERVICE_URL; const previousToken = process.env.CITATION_AI_TOKEN;
  const previousMode = process.env.CITATION_AI_MODE;
  process.env.CITATION_AI_MODE = "live";
  process.env.CITATION_AI_SERVICE_URL = "http://127.0.0.1:8082";
  process.env.CITATION_AI_TOKEN = "sql-fixture-only-never-a-live-secret";
  const fetch = mock.method(globalThis, "fetch", async (_url: string | URL | Request, options?: RequestInit) => {
    const request = JSON.parse(String(options?.body));
    return new Response(JSON.stringify({ ...fixture.response, request_id: request.request_id }));
  });
  try {
    const author = await db.user.create({ data: { name: "Citation test author", email: `citation-author-${suffix}@example.invalid`, role: "AUTHOR" } }); userIds.push(author.id);
    const editor = await db.user.create({ data: { name: "Citation test editor", email: `citation-editor-${suffix}@example.invalid`, role: "EDITOR_IN_CHIEF" } }); userIds.push(editor.id);
    const paper = await db.submission.create({ data: { title: "Isolated citation-persistence integration fixture", abstract: "Synthetic fixture for a disposable test database.", submittedById: author.id, status: "SUBMITTED", manuscriptUrl: `submissions/${suffix}/versions/v1/manuscript.pdf` } }); submissionId = paper.id;
    const caller = citationsRouter.createCaller({ db, session: { user: { id: editor.id, role: "EDITOR_IN_CHIEF", name: editor.name, email: editor.email }, expires: "2099-01-01" } });
    const input = { submissionId: paper.id, manuscriptKey: paper.manuscriptUrl!, claim: fixture.payload.claim, evidence: fixture.payload.evidence, sourceTitle: "Synthetic SQL fixture source" };
    const first = await caller.check(input); const duplicate = await caller.check(input);
    assert.equal(first.id, duplicate.id); assert.equal(duplicate.reused, true);
    assert.equal(await db.citationCheck.count({ where: { submissionId } }), 1);
    const listed = await caller.list({ submissionId }); assert.equal(listed.checks.length, 1);
    assert.equal(listed.checks[0].result.schema_version, "2");
    assert.equal(listed.checks[0].result.artifact_id, fixture.response.artifact_id);
    await db.submission.update({ where: { id: paper.id }, data: { manuscriptUrl: `submissions/${suffix}/versions/v2/manuscript.pdf` } });
    assert.equal((await caller.list({ submissionId })).checks.length, 0);
    assert.equal(await db.citationCheck.count({ where: { submissionId } }), 1);
    await assert.rejects(caller.check(input), { code: "CONFLICT" });
  } finally {
    fetch.mock.restore();
    if (previousMode === undefined) delete process.env.CITATION_AI_MODE; else process.env.CITATION_AI_MODE = previousMode;
    if (previousUrl === undefined) delete process.env.CITATION_AI_SERVICE_URL; else process.env.CITATION_AI_SERVICE_URL = previousUrl;
    if (previousToken === undefined) delete process.env.CITATION_AI_TOKEN; else process.env.CITATION_AI_TOKEN = previousToken;
    if (submissionId) { await db.citationCheck.deleteMany({ where: { submissionId } }); await db.submission.delete({ where: { id: submissionId } }); }
    await db.user.deleteMany({ where: { id: { in: userIds } } }); await db.$disconnect();
  }
});
