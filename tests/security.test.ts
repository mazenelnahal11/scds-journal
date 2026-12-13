import assert from "node:assert/strict";
import { test, mock } from "node:test";
import type { PrismaClient } from "@prisma/client";
import { submissionsRouter } from "../server/routers/submissions";
import { reviewsRouter } from "../server/routers/reviews";
import { authRouter } from "../server/routers/auth";
import { editorialRouter } from "../server/routers/editorial";
import { usersRouter } from "../server/routers/users";
import { submissionAccess, assertTransition } from "../lib/permissions";
import { canDownloadPrivateFile, validFileKey } from "../lib/downloads";
import { hashAuthToken, tokenEmail, tokenIdentifier } from "../lib/auth-tokens";
import { s3Client } from "../lib/storage";
import { checkRateLimit } from "../lib/rate-limit";

const manuscript = {
  id: "paper",
  submittedById: "author",
  clusterId: "ai",
  deletedAt: null,
  status: "REVISION_REQUESTED",
  manuscriptUrl: "submissions/paper/manuscript/manuscript.pdf",
  coverLetterUrl: "submissions/paper/letter.pdf",
  authors: [{ name: "Secret Author", email: "author@example.com" }],
  submittedBy: {
    id: "author",
    name: "Secret Author",
    email: "author@example.com",
  },
  assignedEditorId: "editor",
  supplementaryUrls: "[]",
  reviews: [
    {
      id: "private-review",
      reviewerId: "reviewer",
      invitationToken: "secret-token",
      confidentialComments: "Editors only",
      isComplete: true,
      reviewer: { id: "reviewer", name: "Secret Reviewer" },
    },
  ],
  revisions: [
    {
      id: "revision",
      submissionId: "paper",
      versionNumber: 1,
      manuscriptUrl: "submissions/paper/versions/revision/manuscript.pdf",
      responseLetterUrl: "private-response",
    },
  ],
  timeline: [
    {
      eventType: "REVIEWER_ASSIGNED",
      actorId: "reviewer",
      metadata: "secret",
      description: "Secret Reviewer",
    },
    { eventType: "SUBMITTED", actorId: "author", metadata: null },
  ],
};

function fixture(
  options: {
    paper?: object;
    accepted?: boolean;
    area?: boolean;
    token?: object;
    user?: object;
  } = {},
) {
  const calls: string[] = [];
  const paper = { ...manuscript, ...options.paper };
  const fake = {
    submission: {
      findUnique: async () => paper,
      findFirst: async () => paper,
      update: async () => {
        calls.push("submission.update");
        return paper;
      },
    },
    submissionEvent: {
      create: async () => {
        calls.push("event.create");
        return {};
      },
    },
    sectionEditorArea: {
      findFirst: async () => (options.area ? { clusterId: "ai" } : null),
    },
    submissionAuthor: { count: async () => 0 },
    review: {
      findFirst: async (args: { where: { reviewerId: string } }) =>
        options.accepted && args.where.reviewerId === "reviewer"
          ? { id: "assignment" }
          : null,
      findUnique: async () => ({
        id: "review",
        reviewerId: "reviewer",
        submissionId: "paper",
        isComplete: false,
        invitationStatus: options.accepted ? "ACCEPTED" : "PENDING",
        submission: paper,
      }),
      update: async () => {
        calls.push("review.update");
        return { id: "review", isComplete: true };
      },
    },
    revision: {
      findFirst: async () => paper.revisions[0],
      create: async () => {
        calls.push("revision.create");
        return paper.revisions[0];
      },
    },
    verificationToken: {
      findUnique: async () => options.token ?? null,
      deleteMany: async () => ({ count: 1 }),
    },
    user: {
      findUnique: async () =>
        options.user ?? { id: "target", role: "AUTHOR", isActive: true },
      update: async () => {
        calls.push("user.update");
        return {};
      },
      count: async () => 0,
    },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(fake),
  };
  return { db: fake as unknown as PrismaClient, calls };
}
function context(
  db: PrismaClient,
  id = "author",
  role:
    | "AUTHOR"
    | "REVIEWER"
    | "SECTION_EDITOR"
    | "EDITOR_IN_CHIEF"
    | "ADMIN" = "AUTHOR",
) {
  return {
    db,
    session: {
      user: { id, role, name: id, email: `${id}@example.com` },
      expires: "2099-01-01",
    },
  };
}

test("an unrelated author cannot read another manuscript", async () => {
  const { db } = fixture();
  await assert.rejects(
    submissionsRouter
      .createCaller(context(db, "stranger"))
      .getById({ id: "paper" }),
    { code: "FORBIDDEN" },
  );
});
test("authors receive no reviewer identity, token, private comments, or identifying timeline", async () => {
  const { db } = fixture();
  const result = await submissionsRouter
    .createCaller(context(db))
    .getById({ id: "paper" });
  const serialized = JSON.stringify(result);
  for (const secret of [
    "secret-token",
    "Secret Reviewer",
    "private-review",
    "Editors only",
    '"reviewerId":"reviewer"',
  ])
    assert.equal(serialized.includes(secret), false);
  assert.equal(result.reviews[0].reviewer.name, "Peer Reviewer");
});
test("accepted reviewers see anonymized manuscript data", async () => {
  const { db } = fixture({ accepted: true });
  const result = await submissionsRouter
    .createCaller(context(db, "reviewer", "REVIEWER"))
    .getById({ id: "paper" });
  assert.deepEqual(result.authors, []);
  assert.deepEqual(result.timeline, []);
  assert.equal(JSON.stringify(result).includes("Secret Author"), false);
  assert.equal(result.revisions[0].responseLetterUrl, null);
});
test("pending invitations do not grant manuscript access", async () => {
  const { db } = fixture();
  assert.equal(
    await submissionAccess(
      db,
      { id: "reviewer", role: "REVIEWER" },
      manuscript,
    ),
    null,
  );
});
test("section editors can access only assigned areas", async () => {
  const denied = fixture();
  assert.equal(
    await submissionAccess(
      denied.db,
      { id: "editor", role: "SECTION_EDITOR" },
      manuscript,
    ),
    null,
  );
  const allowed = fixture({ area: true });
  assert.equal(
    await submissionAccess(
      allowed.db,
      { id: "editor", role: "SECTION_EDITOR" },
      manuscript,
    ),
    "editor",
  );
});
test("deleted manuscripts are inaccessible even to administrators", async () => {
  const { db } = fixture();
  assert.equal(
    await submissionAccess(
      db,
      { id: "admin", role: "ADMIN" },
      { ...manuscript, deletedAt: new Date() },
    ),
    null,
  );
});
test("private downloads respect ownership and blind review", async () => {
  const { db } = fixture({ accepted: true });
  assert.equal(
    await canDownloadPrivateFile(
      db,
      { id: "reviewer", role: "REVIEWER" },
      manuscript.manuscriptUrl,
    ),
    true,
  );
  assert.equal(
    await canDownloadPrivateFile(
      db,
      { id: "reviewer", role: "REVIEWER" },
      manuscript.coverLetterUrl,
    ),
    false,
  );
  assert.equal(
    await canDownloadPrivateFile(
      db,
      { id: "stranger", role: "AUTHOR" },
      manuscript.manuscriptUrl,
    ),
    false,
  );
});
test("file keys reject traversal and arbitrary URLs", () => {
  for (const key of [
    "",
    "../paper.pdf",
    "/paper.pdf",
    "folder\\paper.pdf",
    "https://example.com/file.pdf",
  ])
    assert.equal(validFileKey(key), false);
  assert.equal(validFileKey(manuscript.manuscriptUrl), true);
});
test("email and password tokens are purpose-bound", () => {
  const identifier = tokenIdentifier("verify-email", " AUTHOR@EXAMPLE.COM ");
  assert.equal(tokenEmail(identifier, "verify-email"), "author@example.com");
  assert.equal(tokenEmail(identifier, "reset-password"), null);
  assert.equal(hashAuthToken("secret").length, 64);
  assert.notEqual(hashAuthToken("secret"), "secret");
});
test("reset endpoint rejects an email verification token", async () => {
  const { db, calls } = fixture({
    token: {
      token: hashAuthToken("secret"),
      identifier: tokenIdentifier("verify-email", "author@example.com"),
      expires: new Date(Date.now() + 60000),
    },
  });
  await assert.rejects(
    authRouter
      .createCaller(context(db))
      .resetPassword({ token: "secret", password: "StrongPass123!" }),
    { code: "BAD_REQUEST" },
  );
  assert.deepEqual(calls, []);
});
test("verification endpoint rejects a password reset token", async () => {
  const { db, calls } = fixture({
    token: {
      token: hashAuthToken("secret"),
      identifier: tokenIdentifier("reset-password", "author@example.com"),
      expires: new Date(Date.now() + 60000),
    },
  });
  await assert.rejects(
    authRouter.createCaller(context(db)).verifyEmail({ token: "secret" }),
    { code: "BAD_REQUEST" },
  );
  assert.deepEqual(calls, []);
});
test("submission requires a confirmed manuscript", async () => {
  const { db, calls } = fixture({
    paper: { status: "DRAFT", manuscriptUrl: null },
  });
  await assert.rejects(
    submissionsRouter
      .createCaller(context(db))
      .submit({ submissionId: "paper" }),
    { code: "BAD_REQUEST" },
  );
  assert.deepEqual(calls, []);
});
test("preparing a revision does not advance the manuscript status", async () => {
  const { db, calls } = fixture();
  await submissionsRouter
    .createCaller(context(db))
    .submitRevision({ submissionId: "paper" });
  assert.deepEqual(calls, ["revision.create"]);
});
test("failed revision upload never changes status or creates a submission event", async () => {
  const { db, calls } = fixture();
  const storageMock = mock.method(s3Client, "send", async () => {
    throw new Error("Storage offline");
  });
  try {
    await assert.rejects(
      submissionsRouter
        .createCaller(context(db))
        .confirmRevisionUpload({
          submissionId: "paper",
          revisionId: "revision",
        }),
      /Storage offline/,
    );
  } finally {
    storageMock.mock.restore();
  }
  assert.deepEqual(calls, []);
});
test("review requires an accepted invitation", async () => {
  const { db, calls } = fixture({ paper: { status: "IN_REVIEW" } });
  await assert.rejects(
    reviewsRouter
      .createCaller(context(db, "reviewer", "REVIEWER"))
      .submitReview({
        reviewId: "review",
        decision: "ACCEPT",
        commentsToAuthor:
          "Useful and constructive feedback for the authors of this manuscript.",
        scores: {
          originality: 3,
          technicalQuality: 3,
          clarity: 3,
          significance: 3,
          references: 3,
        },
      }),
    { code: "FORBIDDEN" },
  );
  assert.deepEqual(calls, []);
});
test("section editors cannot make final acceptance decisions", async () => {
  const { db, calls } = fixture({ area: true, paper: { status: "IN_REVIEW" } });
  await assert.rejects(
    editorialRouter
      .createCaller(context(db, "editor", "SECTION_EDITOR"))
      .sendDecision({
        submissionId: "paper",
        decision: "ACCEPT",
        decisionLetter:
          "The manuscript has been accepted after a rigorous peer review process.",
      }),
    { code: "FORBIDDEN" },
  );
  assert.deepEqual(calls, []);
});
test("deactivation preserves records and cannot remove the last administrator", async () => {
  const allowed = fixture();
  await usersRouter
    .createCaller(context(allowed.db, "admin", "ADMIN"))
    .deleteUser({ userId: "target" });
  assert.deepEqual(allowed.calls, ["user.update"]);
  const denied = fixture({
    user: { id: "target", role: "ADMIN", isActive: true },
  });
  await assert.rejects(
    usersRouter
      .createCaller(context(denied.db, "admin", "ADMIN"))
      .deleteUser({ userId: "target" }),
    { code: "BAD_REQUEST" },
  );
});
test("terminal workflow states reject review actions", () => {
  for (const status of ["PUBLISHED", "REJECTED", "WITHDRAWN", "DRAFT"])
    assert.throws(() => assertTransition(status, ["IN_REVIEW"]));
});
test("draft upload renewal rejects other authors and submitted papers", async () => {
  const draft = fixture({ paper: { status: "DRAFT" } });
  await assert.rejects(
    submissionsRouter
      .createCaller(context(draft.db, "stranger"))
      .getDraftUpload({ submissionId: "paper" }),
    { code: "FORBIDDEN" },
  );
  const submitted = fixture({ paper: { status: "SUBMITTED" } });
  await assert.rejects(
    submissionsRouter
      .createCaller(context(submitted.db))
      .getDraftUpload({ submissionId: "paper" }),
    { code: "BAD_REQUEST" },
  );
});
test("draft edits preserve the submission and reject post-submission changes", async () => {
  const input = {
    submissionId: "paper",
    title: "A revised manuscript title",
    abstract:
      "An abstract sufficiently long to satisfy the minimum validation length for this manuscript submission.".repeat(
        2,
      ),
    keywords: ["testing", "journal", "draft"],
    articleType: "RESEARCH_ARTICLE" as const,
    clusterId: "ai",
    authors: [
      {
        name: "Test Author",
        email: "author@example.com",
        isCorresponding: true,
        order: 1,
      },
    ],
  };
  const draft = fixture({ paper: { status: "DRAFT" } });
  const saved = await submissionsRouter
    .createCaller(context(draft.db))
    .updateDraft(input);
  assert.equal(saved.submissionId, "paper");
  assert.deepEqual(draft.calls, ["submission.update"]);
  const submitted = fixture({ paper: { status: "SUBMITTED" } });
  await assert.rejects(
    submissionsRouter.createCaller(context(submitted.db)).updateDraft(input),
    { code: "BAD_REQUEST" },
  );
});
test("acceptance cannot bypass the minimum peer-review requirement", async () => {
  const { db, calls } = fixture({ paper: { status: "IN_REVIEW" } });
  const limited = {
    ...db,
    review: {
      ...db.review,
      findMany: async () => [
        { reviewerId: "one-person" },
        { reviewerId: "one-person" },
      ],
    },
  } as unknown as PrismaClient;
  await assert.rejects(
    editorialRouter
      .createCaller(context(limited, "eic", "EDITOR_IN_CHIEF"))
      .sendDecision({
        submissionId: "paper",
        decision: "ACCEPT",
        decisionLetter:
          "The manuscript is accepted after completing the editorial review process.",
      }),
    { code: "BAD_REQUEST" },
  );
  assert.deepEqual(calls, []);
});
test("rate limiter allows retry after its actual configured window", () => {
  let now = 1000;
  const timer = mock.method(Date, "now", () => now);
  try {
    const config = { maxRequests: 1, windowMs: 3600000 };
    assert.equal(checkRateLimit("test", "person", config).limited, false);
    now += 600001;
    assert.equal(checkRateLimit("test", "person", config).limited, true);
    now += 3600000;
    assert.equal(checkRateLimit("test", "person", config).limited, false);
  } finally {
    timer.mock.restore();
  }
});
