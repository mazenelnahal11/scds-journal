import assert from "node:assert/strict";
import { test, mock } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaClient, type User } from "@prisma/client";
import { submissionsRouter } from "../server/routers/submissions";
import { editorialRouter } from "../server/routers/editorial";
import { reviewsRouter } from "../server/routers/reviews";
import { articlesRouter } from "../server/routers/articles";
import { s3Client } from "../lib/storage";
import type { UserRole } from "../server/trpc";

test(
  "SQL Server: submission, blind review, acceptance, publication, and duplicate protection",
  { skip: !process.env.TEST_DATABASE_URL, timeout: 60000 },
  async () => {
    const url = process.env.TEST_DATABASE_URL!;
    assert.match(url, /^sqlserver:\/\//);
    assert.match(
      url,
      /;database=[^;]*_test(?:;|$)/i,
      "Use a dedicated database whose name ends in _test.",
    );
    // These SMTP values only validate queued messages. This test never runs the delivery worker.
    process.env.SMTP_AUTH_MODE = "password";
    process.env.SMTP_HOST = "smtp.example.invalid";
    process.env.SMTP_PORT = "587";
    process.env.SMTP_USER = "integration@example.invalid";
    process.env.SMTP_PASSWORD = "isolated-test-only";
    process.env.EMAIL_FROM = "SCDS <integration@badyauni.edu.eg>";
    process.env.EMAIL_OUTBOX_KEY = "isolated-sql-integration-key-never-deploy";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    const db = new PrismaClient({ datasources: { db: { url } } });
    const run = randomUUID();
    const ids: string[] = [];
    let submissionId: string | undefined;
    const storage = mock.method(s3Client, "send", async (command: object) =>
      command.constructor.name === "HeadObjectCommand"
        ? { ContentLength: 512, ContentType: "application/pdf" }
        : { Body: { transformToString: async () => "%PDF-" } },
    );
    function ctx(user: {
      id: string;
      email: string;
      name: string;
      role: string;
    }) {
      return {
        db,
        session: {
          user: { ...user, role: user.role as UserRole },
          expires: "2099-01-01",
        },
      };
    }
    try {
      const users: User[] = [];
      for (const role of [
        "AUTHOR",
        "REVIEWER",
        "REVIEWER",
        "EDITOR_IN_CHIEF",
      ]) {
        const user = await db.user.create({
          data: {
            name: `${role} integration`,
            email: `${role.toLowerCase()}-${users.length}-${run}@example.invalid`,
            role,
            emailVerified: new Date(),
          },
        });
        users.push(user);
        ids.push(user.id);
      }
      const [author, reviewerA, reviewerB, editor] = users;
      const cluster = await db.researchCluster.upsert({
        where: { slug: "integration-test" },
        create: { name: "Integration Test", slug: "integration-test" },
        update: {},
      });
      const authorAPI = submissionsRouter.createCaller(ctx(author));
      const draft = await authorAPI.create({
        title: "A manuscript for an isolated integration test",
        abstract:
          "A rigorous integration test of the journal submission, review, and publication workflow. ".repeat(
            3,
          ),
        keywords: ["testing", "workflow", "journal"],
        articleType: "RESEARCH_ARTICLE",
        clusterId: cluster.id,
        authors: [
          {
            name: author.name,
            email: author.email,
            isCorresponding: true,
            order: 1,
          },
        ],
      });
      submissionId = draft.submissionId;
      await authorAPI.confirmUpload({ submissionId });
      await authorAPI.submit({ submissionId });
      const editorial = editorialRouter.createCaller(ctx(editor));
      for (const reviewer of [reviewerA, reviewerB]) {
        const invitation = await editorial.assignReviewer({
          submissionId,
          reviewerId: reviewer.id,
        });
        const reviewerAPI = reviewsRouter.createCaller(ctx(reviewer));
        await reviewerAPI.respondToInvitation({
          token: invitation.invitationToken!,
          accept: true,
        });
        const blinded = await submissionsRouter
          .createCaller(ctx(reviewer))
          .getById({ id: submissionId });
        assert.deepEqual(blinded.authors, []);
        assert.equal(blinded.submittedBy.name, "Anonymous Author");
        await reviewerAPI.submitReview({
          reviewId: invitation.id,
          decision: "ACCEPT",
          commentsToAuthor:
            "This manuscript provides a clear and well-supported contribution to the field.",
          scores: {
            originality: 4,
            technicalQuality: 4,
            clarity: 4,
            significance: 4,
            references: 4,
          },
        });
      }
      await editorial.sendDecision({
        submissionId,
        decision: "ACCEPT",
        decisionLetter:
          "Your manuscript has been accepted following completion of two independent reviews.",
      });
      const paper = await db.submission.findUniqueOrThrow({
        where: { id: submissionId },
      });
      const doi = `10.5555/scds.integration.${run}`;
      await editorial.publishArticle({
        submissionId,
        doi,
        pdfUrl: paper.manuscriptUrl!,
      });
      assert.ok(
        await articlesRouter.createCaller(ctx(author)).getBySlug({ doi }),
      );
      assert.equal(
        (await db.submission.findUniqueOrThrow({ where: { id: submissionId } }))
          .status,
        "PUBLISHED",
      );
      await assert.rejects(
        editorial.publishArticle({
          submissionId,
          doi,
          pdfUrl: paper.manuscriptUrl!,
        }),
      );
      assert.equal(await db.article.count({ where: { submissionId } }), 1);
    } finally {
      storage.mock.restore();
      if (submissionId)
        await db.$transaction(async (tx) => {
          await tx.articleAuthor.deleteMany({
            where: { article: { submissionId } },
          });
          await tx.citation.deleteMany({
            where: { article: { submissionId } },
          });
          await tx.article.deleteMany({ where: { submissionId } });
          await tx.submissionEvent.deleteMany({ where: { submissionId } });
          await tx.review.deleteMany({ where: { submissionId } });
          await tx.revision.deleteMany({ where: { submissionId } });
          await tx.submissionAuthor.deleteMany({ where: { submissionId } });
          await tx.submission.deleteMany({ where: { id: submissionId } });
        });
      await db.user.deleteMany({ where: { id: { in: ids } } });
      await db.$disconnect();
    }
  },
);
