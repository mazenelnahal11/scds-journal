import { z } from "zod";
import { createTRPCRouter, editorProcedure, eicProcedure } from "../trpc";
import { sendEmail, generateEmailHtml } from "@/lib/email";

export const editorialRouter = createTRPCRouter({
  /** Get editorial queue (submissions by status) */
  getQueue: editorProcedure
    .input(
      z.object({
        status: z.string().optional(),
        clusterId: z.string().optional(),
      })
    )
    .query(async ({ ctx, input }) => {
      const where: any = { deletedAt: null };
      if (input.status) where.status = input.status;
      if (input.clusterId) where.clusterId = input.clusterId;

      return ctx.db.submission.findMany({
        where,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          status: true,
          articleType: true,
          submittedAt: true,
          createdAt: true,
          cluster: { select: { id: true, name: true, slug: true } },
          submittedBy: { select: { name: true, email: true } },
          authors: { 
            where: { isCorresponding: true },
            select: { name: true, email: true }
          },
          _count: { select: { reviews: true } },
        },
      });
    }),

  /** Assign a reviewer to a submission */
  assignReviewer: editorProcedure
    .input(
      z.object({
        submissionId: z.string(),
        reviewerId: z.string(),
        dueDate: z.date().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const token = crypto.randomUUID();

      const review = await ctx.db.review.create({
        data: {
          submissionId: input.submissionId,
          reviewerId: input.reviewerId,
          dueDate: input.dueDate || new Date(Date.now() + 21 * 24 * 60 * 60 * 1000), // 21 days
          invitationToken: token,
          invitationStatus: "PENDING",
        },
      });

      // Create submission event
      await ctx.db.submissionEvent.create({
        data: {
          submissionId: input.submissionId,
          eventType: "REVIEWER_ASSIGNED",
          description: "Reviewer invited to review",
          actorId: ctx.session.user.id,
        },
      });

      return review;
    }),

  /** Send editorial decision */
  sendDecision: editorProcedure
    .input(
      z.object({
        submissionId: z.string(),
        decision: z.enum(["ACCEPT", "MINOR_REVISION", "MAJOR_REVISION", "REJECT"]),
        decisionLetter: z.string().min(50),
        includeReviewerComments: z.boolean().default(true),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const statusMap: Record<string, string> = {
        ACCEPT: "ACCEPTED",
        MINOR_REVISION: "REVISION_REQUESTED",
        MAJOR_REVISION: "REVISION_REQUESTED",
        REJECT: "REJECTED",
      };

      const submission = await ctx.db.submission.update({
        where: { id: input.submissionId },
        data: {
          status: statusMap[input.decision] as any,
          finalDecisionAt: new Date(),
        },
        include: {
          authors: true,
          submittedBy: true,
        },
      });

      // Create submission event
      await ctx.db.submissionEvent.create({
        data: {
          submissionId: input.submissionId,
          eventType: `DECISION_${input.decision}`,
          description: input.decisionLetter,
          actorId: ctx.session.user.id,
          metadata: { decision: input.decision },
        },
      });

      // Send email to all authors
      const authorEmails = submission.authors.map((a) => a.email);
      const emailHtml = generateEmailHtml({
        title: `Decision: ${input.decision.replace(/_/g, " ")}`,
        body: `<p>Dear Authors,</p><p>${input.decisionLetter}</p>`,
        ctaText: "View Submission",
        ctaUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/submissions/${input.submissionId}`,
      });

      await sendEmail({
        to: authorEmails,
        subject: `[SCDS Journal] Decision on "${submission.title}"`,
        html: emailHtml,
      });

      return submission;
    }),

  /** Publish an accepted article */
  publishArticle: eicProcedure
    .input(
      z.object({
        submissionId: z.string(),
        doi: z.string().optional(),
        issueId: z.string().optional(),
        pdfUrl: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        include: { authors: { orderBy: { order: "asc" } }, cluster: true },
      });

      if (!submission || submission.status !== "ACCEPTED") {
        throw new Error("Submission must be in ACCEPTED status to publish");
      }

      // Create article
      const article = await ctx.db.article.create({
        data: {
          submissionId: submission.id,
          title: submission.title,
          abstract: submission.abstract,
          keywords: submission.keywords,
          articleType: submission.articleType,
          doi: input.doi,
          pdfUrl: input.pdfUrl,
          clusterId: submission.clusterId,
          issueId: input.issueId,
          authors: {
            create: submission.authors.map((a) => ({
              name: a.name,
              email: a.email,
              affiliation: a.affiliation,
              isCorresponding: a.isCorresponding,
              order: a.order,
            })),
          },
        },
      });

      // Update submission status
      await ctx.db.submission.update({
        where: { id: submission.id },
        data: { status: "PUBLISHED" },
      });

      return article;
    }),
});
