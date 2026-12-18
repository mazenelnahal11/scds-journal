import { refreshPublicJournal } from "@/lib/public-cache";
import { z } from "zod";
import { createTRPCRouter, editorProcedure, eicProcedure } from "../trpc";
import { sendEmail, generateEmailHtml, escapeHtml } from "@/lib/email";
import { toJsonString } from "@/lib/sql-helpers";
import { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import {
  assertEditorAccess,
  assertTransition,
  ACTIVE_REVIEW_STATUSES,
} from "@/lib/permissions";
import { verifyManuscript } from "@/lib/storage";

const deskStatuses = ["SUBMITTED", "DESK_REVIEW"];

export const editorialRouter = createTRPCRouter({
  /** Get editorial queue (submissions by status) */
  getQueue: editorProcedure
    .input(
      z.object({
        status: z.string().optional(),
        clusterId: z.string().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const where: Prisma.SubmissionWhereInput = {
        deletedAt: null,
        submittedById: { not: ctx.session.user.id },
        status: { notIn: ["DRAFT", "WITHDRAWN"] },
      };
      if (ctx.session.user.email) where.authors = { none: { email: ctx.session.user.email } };
      if (ctx.session.user.role === "SECTION_EDITOR") {
        const areas = await ctx.db.sectionEditorArea.findMany({
          where: { userId: ctx.session.user.id },
        });
        where.clusterId = { in: areas.map((a) => a.clusterId) };
      }
      const filters: Prisma.SubmissionWhereInput[] = [];
      if (input.status) filters.push({ status: input.status });
      if (input.clusterId) filters.push({ clusterId: input.clusterId });
      where.AND = filters;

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
          updatedAt: true,
          cluster: { select: { id: true, name: true, slug: true } },
          submittedBy: { select: { name: true, email: true } },
          authors: {
            where: { isCorresponding: true },
            select: { name: true, email: true },
          },
          _count: { select: { reviews: true } },
        },
      });
    }),

  deskReview: editorProcedure.input(z.object({
    submissionId: z.string(),
    pass: z.boolean(),
    note: z.string().trim().max(10000).default(""),
  })).mutation(async ({ ctx, input }) => {
    if (!input.pass && ctx.session.user.role === "SECTION_EDITOR") {
      throw new TRPCError({ code: "FORBIDDEN", message: "Desk rejection requires the Editor-in-Chief." });
    }
    if (!input.pass && input.note.length < 50) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Explain the desk rejection in at least 50 characters." });
    }
    return ctx.db.$transaction(async (tx) => {
      const manuscript = await tx.submission.findUnique({ where: { id: input.submissionId } });
      if (!manuscript) throw new TRPCError({ code: "NOT_FOUND" });
      await assertEditorAccess(tx, ctx.session.user, manuscript);
      assertTransition(manuscript.status, deskStatuses);
      const now = new Date();
      const updated = await tx.submission.update({
        where: { id: manuscript.id, status: manuscript.status, deskReviewedAt: null, deletedAt: null },
        data: {
          deskReviewedAt: now,
          assignedEditorId: ctx.session.user.id,
          status: input.pass ? "IN_REVIEW" : "REJECTED",
          finalDecisionAt: input.pass ? null : now,
        },
        include: { authors: true, submittedBy: { select: { email: true } } },
      });
      if (!input.pass) {
        await tx.review.updateMany({
          where: { submissionId: updated.id, isComplete: false, invitationStatus: { in: ["PENDING", "ACCEPTED"] } },
          data: { invitationStatus: "CANCELLED" },
        });
      }
      const title = input.pass ? "Manuscript Passed Desk Review" : "Desk Review Decision";
      const description = input.note || "The manuscript passed desk review and will proceed to peer review.";
      await tx.submissionEvent.create({ data: {
        submissionId: updated.id,
        eventType: input.pass ? "DESK_REVIEW_PASSED" : "DESK_REVIEW_REJECTED",
        description,
        actorId: ctx.session.user.id,
      } });
      await sendEmail({
        to: [...new Set([updated.submittedBy.email, ...updated.authors.map((author) => author.email)])],
        subject: `[SCDS Journal] ${title}`,
        html: generateEmailHtml({
          title,
          body: `<p><strong>${escapeHtml(updated.title)}</strong></p><p>${escapeHtml(description).replaceAll("\n", "<br>")}</p>`,
          ctaText: "View Manuscript",
          ctaUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/submissions/${updated.id}`,
        }),
      }, tx);
      return { status: updated.status };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }),

  /** Assign a reviewer to a submission */
  assignReviewer: editorProcedure
    .input(
      z.object({
        submissionId: z.string(),
        reviewerId: z.string(),
        dueDate: z.date().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const token = crypto.randomUUID();
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        include: { authors: true, revisions: true },
      });
      if (!submission) throw new TRPCError({ code: "NOT_FOUND" });
      await assertEditorAccess(ctx.db, ctx.session.user, submission);
      assertTransition(submission.status, ACTIVE_REVIEW_STATUSES);
      const reviewer = await ctx.db.user.findUnique({
        where: { id: input.reviewerId },
      });
      if (
        !reviewer?.isActive ||
        reviewer.deletedAt ||
        !["REVIEWER", "SECTION_EDITOR", "EDITOR_IN_CHIEF", "ADMIN"].includes(
          reviewer.role,
        ) ||
        reviewer.id === submission.submittedById ||
        submission.authors.some(
          (a) => a.email.toLowerCase() === reviewer.email.toLowerCase(),
        )
      )
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Choose an active reviewer without an authorship conflict.",
        });
      if (input.dueDate && input.dueDate <= new Date())
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The review deadline must be in the future.",
        });
      const round =
        (submission.revisions.find(
          (revision) => revision.manuscriptUrl === submission.manuscriptUrl,
        )?.versionNumber || 0) + 1;
      const review = await ctx.db.$transaction(
        async (tx) => {
          const current = await tx.submission.findUniqueOrThrow({ where: { id: submission.id } });
          assertTransition(current.status, ACTIVE_REVIEW_STATUSES);
          if (current.deletedAt || current.manuscriptUrl !== submission.manuscriptUrl) {
            throw new TRPCError({ code: "CONFLICT", message: "The manuscript changed. Refresh and try again." });
          }
          const existing = await tx.review.findFirst({
            where: {
              submissionId: input.submissionId,
              reviewerId: input.reviewerId,
              round,
              invitationStatus: { in: ["PENDING", "ACCEPTED"] },
            },
          });
          if (existing)
            throw new TRPCError({
              code: "CONFLICT",
              message: "This reviewer already has an active invitation.",
            });
          const created = await tx.review.create({
            data: {
              submissionId: input.submissionId,
              reviewerId: input.reviewerId,
              dueDate:
                input.dueDate ||
                new Date(Date.now() + 21 * 24 * 60 * 60 * 1000), // 21 days
              invitationToken: token,
              invitationStatus: "PENDING",
              round,
            },
            include: {
              reviewer: { select: { name: true, email: true } },
              submission: { select: { title: true } },
            },
          });
          await tx.submission.updateMany({
            where: { id: submission.id, assignedEditorId: null },
            data: { assignedEditorId: ctx.session.user.id },
          });
          await tx.submissionEvent.create({
            data: {
              submissionId: input.submissionId,
              eventType: "REVIEWER_ASSIGNED",
              description: "Reviewer invited to review",
              actorId: ctx.session.user.id,
            },
          });
          // Generate and send email
          const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/dashboard/reviews/invite?token=${token}`;
          const emailHtml = generateEmailHtml({
            title: "Peer Review Invitation",
            body: `<p>Dear ${escapeHtml(created.reviewer.name)},</p><p>You have been invited to review the manuscript titled <strong>"${escapeHtml(created.submission.title)}"</strong>.</p><p>Please click the button below to accept or decline this invitation.</p>`,
            ctaText: "Respond to Invitation",
            ctaUrl: inviteUrl,
          });

          await sendEmail(
            {
              to: created.reviewer.email,
              subject: `[SCDS Journal] Review Invitation: "${escapeHtml(created.submission.title)}"`,
              html: emailHtml,
            },
            tx,
          );

          return created;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      return review;
    }),

  /** Send editorial decision */
  sendDecision: editorProcedure
    .input(
      z.object({
        submissionId: z.string(),
        decision: z.enum([
          "ACCEPT",
          "MINOR_REVISION",
          "MAJOR_REVISION",
          "REJECT",
        ]),
        decisionLetter: z.string().trim().min(50).max(10000),
        includeReviewerComments: z.boolean().default(true),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
      });
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });
      await assertEditorAccess(ctx.db, ctx.session.user, existing);
      assertTransition(existing.status, ACTIVE_REVIEW_STATUSES);
      if (
        ["ACCEPT", "REJECT"].includes(input.decision) &&
        ctx.session.user.role === "SECTION_EDITOR"
      )
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Final decisions require the Editor-in-Chief.",
        });
      const revision = await ctx.db.revision.findFirst({
        where: {
          submissionId: existing.id,
          manuscriptUrl: existing.manuscriptUrl || "",
        },
      });
      const round = (revision?.versionNumber || 0) + 1;
      if (input.decision === "ACCEPT") {
        const completedReviews = await ctx.db.review.findMany({
          where: {
            submissionId: existing.id,
            round,
            isComplete: true,
            invitationStatus: "ACCEPTED",
          },
          select: { reviewerId: true },
        });
        if (
          new Set(completedReviews.map((review) => review.reviewerId)).size < 2
        )
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Acceptance requires two independent completed reviews of the current manuscript.",
          });
      }
      const statusMap: Record<string, string> = {
        ACCEPT: "ACCEPTED",
        MINOR_REVISION: "REVISION_REQUESTED",
        MAJOR_REVISION: "REVISION_REQUESTED",
        REJECT: "REJECTED",
      };

      const submission = await ctx.db.$transaction(async (tx) => {
        const updated = await tx.submission.update({
          where: {
            id: input.submissionId,
            status: existing.status,
            manuscriptUrl: existing.manuscriptUrl,
            deletedAt: null,
          },
          data: {
            status: statusMap[input.decision],
            finalDecisionAt: ["ACCEPT", "REJECT"].includes(input.decision)
              ? new Date()
              : null,
          },
          include: {
            authors: true,
            submittedBy: true,
          },
        });

        await tx.review.updateMany({
          where: { submissionId: updated.id, isComplete: false, invitationStatus: { in: ["PENDING", "ACCEPTED"] } },
          data: { invitationStatus: "CANCELLED" },
        });

        // Create submission event
        await tx.submissionEvent.create({
          data: {
            submissionId: input.submissionId,
            eventType: `DECISION_${input.decision}`,
            description: input.decisionLetter,
            actorId: ctx.session.user.id,
            metadata: toJsonString({ decision: input.decision }),
          },
        });
        // Send email to all authors
        const authorEmails = [...new Set([updated.submittedBy.email, ...updated.authors.map((a) => a.email)])];
        const reviewsForAuthors = input.includeReviewerComments
          ? await tx.review.findMany({
              where: { submissionId: updated.id, round, isComplete: true },
              select: { commentsToAuthor: true },
            })
          : [];
        const reviewerComments = reviewsForAuthors
          .map(
            (review, index) =>
              `<h3>Reviewer ${index + 1}</h3><p>${escapeHtml(review.commentsToAuthor || "").replaceAll("\n", "<br>")}</p>`,
          )
          .join("");
        const emailHtml = generateEmailHtml({
          title: `Decision: ${input.decision.replace(/_/g, " ")}`,
          body: `<p>Dear Authors,</p><p>${escapeHtml(input.decisionLetter).replaceAll("\n", "<br>")}</p>${reviewerComments}`,
          ctaText: "View Submission",
          ctaUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/submissions/${input.submissionId}`,
        });

        await sendEmail(
          {
            to: authorEmails,
            subject: `[SCDS Journal] Decision on "${updated.title}"`,
            html: emailHtml,
          },
          tx,
        );

        return updated;
      });

      return submission;
    }),

  /** Publish an accepted article */
  publishArticle: eicProcedure
    .input(
      z.object({
        submissionId: z.string(),
        doi: z.string().trim().optional(),
        issueId: z.string().optional(),
        pdfUrl: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        include: { authors: { orderBy: { order: "asc" } }, submittedBy: { select: { email: true } } },
      });

      if (!submission || submission.status !== "ACCEPTED") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only accepted manuscripts can be published." });
      }
      await assertEditorAccess(ctx.db, ctx.session.user, submission);
      if (input.doi && !/^10\.\d{4,9}\/\S+$/i.test(input.doi))
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Enter a valid registered DOI before publication.",
        });
      if (
        !input.pdfUrl ||
        /^(?!https:)[a-z]+:/i.test(input.pdfUrl) ||
        input.pdfUrl.includes("..")
      )
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Provide a valid PDF storage key or HTTPS URL.",
        });
      if (!/^https:\/\//i.test(input.pdfUrl)) {
        if (!input.pdfUrl.startsWith(`submissions/${submission.id}/`))
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "The publication PDF must belong to this manuscript.",
          });
        await verifyManuscript(input.pdfUrl);
      }

      const published = await ctx.db.$transaction(async (tx) => {
        let issuePosition = 0;
        if (input.issueId) {
          const issue = await tx.issue.findUnique({ where: { id: input.issueId }, select: { id: true } });
          if (!issue) throw new TRPCError({ code: "BAD_REQUEST", message: "Select an existing issue." });
          const order = await tx.article.aggregate({ where: { issueId: issue.id }, _max: { issuePosition: true } });
          issuePosition = (order._max.issuePosition ?? 0) + 1;
        }

        // Create article
        const article = await tx.article.create({
          data: {
            submissionId: submission.id,
            title: submission.title,
            abstract: submission.abstract,
            keywords: submission.keywords,
            articleType: submission.articleType,
            doi: input.doi || undefined,
            pdfUrl: input.pdfUrl,
            clusterId: submission.clusterId,
            issueId: input.issueId,
            issuePosition,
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
        await tx.submission.update({
          where: { id: submission.id, status: "ACCEPTED", deletedAt: null },
          data: { status: "PUBLISHED" },
        });
        await tx.submissionEvent.create({
          data: {
            submissionId: submission.id,
            eventType: "PUBLISHED",
            description: "Article published",
            actorId: ctx.session.user.id,
          },
        });

        await sendEmail({
          to: [...new Set([submission.submittedBy.email, ...submission.authors.map((author) => author.email)])],
          subject: "[SCDS Journal] Article Published",
          html: generateEmailHtml({
            title: "Article Published",
            body: `<p><strong>${escapeHtml(article.title)}</strong> is now available on SCDS Journal.</p>`,
            ctaText: "Read Article",
            ctaUrl: `${process.env.NEXT_PUBLIC_APP_URL}/article/${encodeURIComponent(article.doi || article.id)}`,
          }),
        }, tx);

        return article;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      refreshPublicJournal();
      return published;
    }),
});
