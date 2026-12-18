import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { fixturePdf } from "./fixtures/pdf";
import path from "node:path";
import { db } from "../lib/db";
import { localStorageHandler } from "../lib/local-storage";
import { submissionsRouter } from "../server/routers/submissions";
import { editorialRouter } from "../server/routers/editorial";
import { reviewsRouter } from "../server/routers/reviews";
import { articlesRouter } from "../server/routers/articles";
import { issuesRouter } from "../server/routers/issues";
import type { UserRole } from "../server/trpc";

test("Local database and storage: upload, blind peer review, publication and duplicate protection", { skip: process.env.JOURNAL_LOCAL_MODE !== "true", timeout: 120000 }, async () => {
  const run = randomUUID(); const users = []; let submissionId: string | undefined;
  let issueId: string | undefined;
  let volumeId: string | undefined;
  function ctx(user: { id: string; email: string; name: string; role: string }) {
    return { db, session: { user: { ...user, role: user.role as UserRole }, expires: "2099-01-01" } };
  }
  try {
    for (const role of ["AUTHOR", "REVIEWER", "REVIEWER", "EDITOR_IN_CHIEF"]) {
      users.push(await db.user.create({ data: { email: `local-${role.toLowerCase()}-${users.length}-${run}@example.invalid`, name: `Local ${role} fixture`, role, emailVerified: new Date() } }));
    }
    const [author, reviewerA, reviewerB, editor] = users;
    const cluster = await db.researchCluster.upsert({ where: { slug: "artificial-intelligence" }, update: {}, create: { slug: "artificial-intelligence", name: "Isolated test research area" } });
    const authorAPI = submissionsRouter.createCaller(ctx(author));
    const draft = await authorAPI.create({ title: "Isolated local journal workflow integration fixture", abstract: "This explicitly synthetic integration fixture exercises submission, two independent reviews, editorial acceptance and publication on the isolated local journal database.", keywords: ["integration", "workflow", "testing"], articleType: "RESEARCH_ARTICLE", clusterId: cluster.id,
      authors: [{ name: author.name, email: author.email, isCorresponding: true, order: 1 }] });
    submissionId = draft.submissionId;
    const bytes = fixturePdf();
    const upload = await localStorageHandler(new Request(draft.uploadUrl, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: new Uint8Array(bytes) }));
    assert.equal(upload.status, 200);
    await authorAPI.confirmUpload({ submissionId }); await authorAPI.submit({ submissionId });
    const editorial = editorialRouter.createCaller(ctx(editor));
    assert.deepEqual(await editorial.deskReview({ submissionId, pass: true }), { status: "IN_REVIEW" });
    for (const reviewer of [reviewerA, reviewerB]) {
      const invitation = await editorial.assignReviewer({ submissionId, reviewerId: reviewer.id });
      const reviewerAPI = reviewsRouter.createCaller(ctx(reviewer));
      await reviewerAPI.respondToInvitation({ token: invitation.invitationToken!, accept: true });
      const blinded = await submissionsRouter.createCaller(ctx(reviewer)).getById({ id: submissionId });
      assert.deepEqual(blinded.authors, []); assert.equal(blinded.submittedBy.name, "Anonymous Author");
      const assessment = { reviewId: invitation.id, decision: "ACCEPT" as const, commentsToAuthor: "This is a clearly identified local integration test review with sufficient explanatory text.", scores: { originality: 4, technicalQuality: 4, clarity: 4, significance: 4, references: 4 } };
      assert.equal((await reviewerAPI.saveDraft(assessment)).isComplete, false);
      assert.equal((await reviewerAPI.getAssigned()).find(({ id }) => id === invitation.id)?.commentsToAuthor, assessment.commentsToAuthor);
      await reviewerAPI.submitReview(assessment);
      await assert.rejects(reviewerAPI.saveDraft(assessment), { code: "BAD_REQUEST" });
    }
    await editorial.sendDecision({ submissionId, decision: "ACCEPT", decisionLetter: "This synthetic local fixture has completed two independent test reviews and is accepted for integration testing." });
    const paper = await db.submission.findUniqueOrThrow({ where: { id: submissionId } });
    const doi = `10.5555/local.integration.${run}`;
    await assert.rejects(editorial.publishArticle({ submissionId, doi: "invalid-doi", pdfUrl: paper.manuscriptUrl! }));
    const published = await editorial.publishArticle({ submissionId, pdfUrl: paper.manuscriptUrl! });
    assert.equal(published.doi, null);
    assert.ok(await articlesRouter.createCaller(ctx(author)).getBySlug({ doi: published.id }));
    assert.equal((await db.submission.findUniqueOrThrow({ where: { id: submissionId } })).status, "PUBLISHED");
    await assert.rejects(editorial.publishArticle({ submissionId, doi, pdfUrl: paper.manuscriptUrl! }));
    assert.equal(await db.article.count({ where: { submissionId } }), 1);

    const issueManagement = issuesRouter.createCaller(ctx(editor));
    const publicIssues = issuesRouter.createCaller({ db, session: null });
    const volume = await db.volume.create({ data: { number: 9999, year: 2099 } });
    volumeId = volume.id;
    const issue = await issueManagement.create({ volumeNumber: volume.number, year: volume.year, number: 1, title: `Synthetic issue ${run}` });
    issueId = issue.id;
    assert.equal(await publicIssues.getById({ id: issueId }), null);
    await assert.rejects(issueManagement.publish({ id: issueId }), { code: "BAD_REQUEST" });
    await issueManagement.assignOnlineFirst({ id: issueId, articleId: published.id });
    await assert.rejects(issueManagement.assignOnlineFirst({ id: issueId, articleId: published.id }), { code: "CONFLICT" });
    await assert.rejects(issueManagement.reorder({ id: issueId, articleIds: ["other-article"] }), { code: "CONFLICT" });
    await issueManagement.reorder({ id: issueId, articleIds: [published.id] });
    await issueManagement.publish({ id: issueId });
    assert.deepEqual((await publicIssues.getById({ id: issueId }))?.articles.map(({ id }) => id), [published.id]);
  } finally {
    if (submissionId) {
      await db.$transaction(async (tx) => {
        await tx.articleAuthor.deleteMany({ where: { article: { submissionId } } });
        await tx.citation.deleteMany({ where: { article: { submissionId } } });
        await tx.article.deleteMany({ where: { submissionId } });
        await tx.submissionEvent.deleteMany({ where: { submissionId } });
        await tx.review.deleteMany({ where: { submissionId } }); await tx.revision.deleteMany({ where: { submissionId } });
        await tx.submissionAuthor.deleteMany({ where: { submissionId } }); await tx.submission.deleteMany({ where: { id: submissionId } });
      });
      const base = path.resolve(process.cwd(), ".local-data/storage/submissions");
      const own = path.resolve(base, submissionId);
      assert.equal(path.dirname(own), base); assert.equal(path.basename(own), submissionId);
      await rm(own, { recursive: true, force: true });
    }
    if (issueId) await db.issue.delete({ where: { id: issueId } });
    if (volumeId) await db.volume.delete({ where: { id: volumeId } });
    await db.user.deleteMany({ where: { id: { in: users.map((u) => u.id) } } });
    await db.$disconnect();
  }
});
