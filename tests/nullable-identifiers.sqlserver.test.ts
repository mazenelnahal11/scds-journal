import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

test("SQL Server: optional unique identifiers allow multiple NULLs and reject repeated values", {
  skip: !process.env.TEST_DATABASE_URL,
  timeout: 60000,
}, async () => {
  const url = process.env.TEST_DATABASE_URL!;
  assert.match(url, /^sqlserver:\/\//);
  assert.match(url, /;database=[^;]*_test(?:;|$)/i);
  const db = new PrismaClient({ datasources: { db: { url } } });
  const run = randomUUID();
  const userIds: string[] = [];
  const submissionIds: string[] = [];
  try {
    for (let i = 0; i < 2; i++) {
      const user = await db.user.create({ data: {
        name: "Optional identifier fixture", email: `nullable-${run}-${i}@example.invalid`,
      } });
      userIds.push(user.id);
    }
    await db.user.update({ where: { id: userIds[0] }, data: { orcidId: `fixture-${run}` } });
    await assert.rejects(db.user.update({ where: { id: userIds[1] }, data: { orcidId: `fixture-${run}` } }), { code: "P2002" });
    const articleIds: string[] = [];
    const reviewIds: string[] = [];
    for (let i = 0; i < 2; i++) {
      const submission = await db.submission.create({ data: {
        title: `Nullable identifier fixture ${i}`, abstract: "Synthetic database regression fixture.",
        submittedById: userIds[0],
      } });
      submissionIds.push(submission.id);
      const article = await db.article.create({ data: {
        submissionId: submission.id, title: submission.title, abstract: submission.abstract,
        articleType: "RESEARCH_ARTICLE", pdfUrl: `submissions/${submission.id}/manuscript.pdf`,
      } });
      articleIds.push(article.id);
      const review = await db.review.create({ data: { submissionId: submission.id, reviewerId: userIds[1] } });
      reviewIds.push(review.id);
    }
    await db.article.update({ where: { id: articleIds[0] }, data: { doi: `10.5555/nullable.${run}` } });
    await assert.rejects(db.article.update({ where: { id: articleIds[1] }, data: { doi: `10.5555/nullable.${run}` } }), { code: "P2002" });
    await db.review.update({ where: { id: reviewIds[0] }, data: { invitationToken: `fixture-${run}` } });
    await assert.rejects(db.review.update({ where: { id: reviewIds[1] }, data: { invitationToken: `fixture-${run}` } }), { code: "P2002" });
  } finally {
    await db.review.deleteMany({ where: { submissionId: { in: submissionIds } } });
    await db.article.deleteMany({ where: { submissionId: { in: submissionIds } } });
    await db.submission.deleteMany({ where: { id: { in: submissionIds } } });
    await db.user.deleteMany({ where: { id: { in: userIds } } });
    await db.$disconnect();
  }
});
