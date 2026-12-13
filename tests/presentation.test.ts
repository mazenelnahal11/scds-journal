import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { spawnSync } from "node:child_process";
import type { PrismaClient } from "@prisma/client";
import { citationMode } from "../lib/citation-mode";
import {
  citationServiceConfigured,
  citationServiceHealth,
  enqueueCitation,
} from "../lib/citation-ai";
import { citationsRouter } from "../server/routers/citations";
import { loadHomepageData } from "../lib/homepage-data";

test("citation auditing defaults to the research concept; live mode requires explicit selection", () => {
  for (const mode of [undefined, "concept", "", "LIVE", "unrecognized"])
    assert.equal(citationMode({ CITATION_AI_MODE: mode }), "concept");
  assert.equal(citationMode({ CITATION_AI_MODE: "live" }), "live");
});

test("concept mode starts even when an earlier model manifest path is unavailable", () => {
  const result = spawnSync(process.execPath, ["--import", "tsx", "-e", "require('./lib/citation-ai.ts')"], {
    cwd: process.cwd(), encoding: "utf8",
    env: { ...process.env, CITATION_AI_MODE: "concept", CITATION_AI_MANIFEST_PATH: "artifacts/readiness/intentionally-missing-model.json" },
  });
  assert.equal(result.status, 0, result.stderr);
});

test("concept mode blocks inference and PDF endpoints before touching manuscripts or the network", async () => {
  const previous = process.env.CITATION_AI_MODE;
  process.env.CITATION_AI_MODE = "concept";
  const fetch = mock.method(globalThis, "fetch", async () => {
    throw new Error("Unexpected network call");
  });
  try {
    assert.equal(citationServiceConfigured(), false);
    assert.deepEqual(await citationServiceHealth(), {
      ready: false,
      state: "concept",
    });
    const caller = citationsRouter.createCaller({
      db: {} as PrismaClient,
      session: {
        user: {
          id: "concept-editor",
          name: "Editor",
          email: "editor@example.invalid",
          role: "EDITOR_IN_CHIEF",
        },
        expires: "2099-01-01",
      },
    });
    const input = {
      submissionId: "paper",
      manuscriptKey: "submissions/paper/manuscript.pdf",
      claim: "A sufficiently detailed citation claim.",
      evidence:
        "A sufficiently detailed source passage provided for a concept mode protection test.",
      sourceTitle: "Test source",
      sourceUrl: "",
      explain: false,
    };
    for (const operation of [
      () => caller.start(input),
      () => caller.check(input),
      () => caller.jobStatus({ ...input, jobId: "a".repeat(64) }),
      () => caller.finish({ ...input, jobId: "a".repeat(64) }),
      () => caller.extractPdf({ ...input, pdfBase64: "a".repeat(12) }),
      () => caller.extractManuscript(input),
      () => caller.retrievePassages({ ...input, text: input.evidence }),
    ])
      await assert.rejects(operation(), { code: "PRECONDITION_FAILED" });
    await assert.rejects(enqueueCitation(input, "request"));
    assert.equal(fetch.mock.calls.length, 0);
  } finally {
    fetch.mock.restore();
    if (previous === undefined) delete process.env.CITATION_AI_MODE;
    else process.env.CITATION_AI_MODE = previous;
  }
});

test("homepage queries load in parallel, bound articles, filter unpublished work, and avoid issue-article overfetch", async () => {
  const requests: Record<string, unknown> = {};
  let begun = 0;
  const start = async (name: string, args: unknown, value: unknown) => {
    requests[name] = args;
    begun++;
    await Promise.resolve();
    assert.equal(begun, 3);
    return value;
  };
  const client = {
    article: { findMany: (args: unknown) => start("articles", args, []) },
    issue: { findFirst: (args: unknown) => start("issue", args, null) },
    researchCluster: {
      findMany: (args: unknown) => start("clusters", args, []),
    },
  } as unknown as PrismaClient;
  assert.deepEqual(await loadHomepageData(client), {
    articles: [],
    issue: null,
    clusters: [],
  });
  assert.equal((requests.articles as { take: number }).take, 4);
  assert.match(JSON.stringify(requests.articles), /PUBLISHED/);
  assert.match(JSON.stringify(requests.clusters), /PUBLISHED/);
  assert.ok(!JSON.stringify(requests.issue).includes('"articles"'));
});
