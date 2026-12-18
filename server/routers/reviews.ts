import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure, editorProcedure } from "../trpc";
import { toJsonString } from "@/lib/sql-helpers";
import { escapeHtml, generateEmailHtml, sendEmail } from "@/lib/email";
import { Prisma, type PrismaClient } from "@prisma/client";
import {
  assertEditorAccess,
  assertTransition,
  ACTIVE_REVIEW_STATUSES,
} from "@/lib/permissions";

const reviewId = z.object({ reviewId: z.string() });
const reviewForm = reviewId.extend({
  decision: z.enum(["ACCEPT", "MINOR_REVISION", "MAJOR_REVISION", "REJECT"]),
  commentsToAuthor: z.string().trim().max(12000),
  confidentialComments: z.string().trim().max(12000).optional(),
  scores: z.object({
    originality: z.number().int().min(1).max(5),
    technicalQuality: z.number().int().min(1).max(5),
    clarity: z.number().int().min(1).max(5),
    significance: z.number().int().min(1).max(5),
    references: z.number().int().min(1).max(5),
  }),
});

async function requireCurrentRound(
  db: Pick<PrismaClient, "revision">,
  review: { round: number; submissionId: string; submission: { manuscriptUrl: string | null; status: string; deletedAt: Date | null; submittedById: string } },
  reviewerId: string,
) {
  if (review.submission.deletedAt || review.submission.submittedById === reviewerId) {
    throw new TRPCError({ code: "FORBIDDEN" });
  }
  assertTransition(review.submission.status, ACTIVE_REVIEW_STATUSES);
  const revision = await db.revision.findFirst({
    where: { submissionId: review.submissionId, manuscriptUrl: review.submission.manuscriptUrl || "" },
  });
  if (review.round !== (revision?.versionNumber || 0) + 1) {
    throw new TRPCError({ code: "CONFLICT", message: "This assignment belongs to an earlier manuscript version." });
  }
}

export const reviewsRouter = createTRPCRouter({
  getPendingInvitations: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.review.findMany({
      where: { reviewerId: ctx.session.user.id, invitationStatus: "PENDING", submission: { deletedAt: null, status: { in: ACTIVE_REVIEW_STATUSES } } },
      orderBy: { createdAt: "desc" },
      select: { id: true, invitationToken: true, dueDate: true, submission: { select: { title: true, abstract: true } } },
    });
  }),
  /** Get reviews assigned to current user */
  getAssigned: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.review.findMany({
      where: {
        reviewerId: ctx.session.user.id,
        invitationStatus: "ACCEPTED",
      },
      orderBy: { createdAt: "desc" },
      include: {
        submission: {
          select: {
            id: true,
            title: true,
            abstract: true,
            articleType: true,
            cluster: true,
            manuscriptUrl: true,
            status: true,
          },
        },
      },
    });
  }),

  saveDraft: protectedProcedure.input(reviewForm).mutation(({ ctx, input }) =>
    writeReview(ctx.db, ctx.session.user.id, input, false),
  ),
  submitReview: protectedProcedure
    .input(reviewForm.extend({ commentsToAuthor: reviewForm.shape.commentsToAuthor.min(50) }))
    .mutation(({ ctx, input }) => writeReview(ctx.db, ctx.session.user.id, input, true)),

  /** Get reviews for a specific submission (editor only) */
  getBySubmission: editorProcedure
    .input(z.object({ submissionId: z.string() }))
    .query(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
      });
      if (!submission) throw new TRPCError({ code: "NOT_FOUND" });
      await assertEditorAccess(ctx.db, ctx.session.user, submission);
      return ctx.db.review.findMany({
        where: { submissionId: input.submissionId },
        include: {
          reviewer: {
            select: { id: true, name: true, email: true, affiliation: true },
          },
        },
      });
    }),

  /** Respond to review invitation */
  respondToInvitation: protectedProcedure
    .input(z.object({ token: z.string(), accept: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const review = await ctx.db.review.findUnique({
        where: { invitationToken: input.token },
        include: { submission: true },
      });

      if (!review) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Invitation not found or invalid token.",
        });
      }

      if (review.reviewerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You are not authorized to respond to this invitation.",
        });
      }

      if (review.invitationStatus !== "PENDING") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `This invitation has already been ${review.invitationStatus.toLowerCase()}.`,
        });
      }
      const newStatus = input.accept ? "ACCEPTED" : "REJECTED";

      await ctx.db.$transaction(async (tx) => {
        const current = await tx.review.findUniqueOrThrow({ where: { id: review.id }, include: { submission: true } });
        await requireCurrentRound(tx, current, ctx.session.user.id);
        await tx.review.update({
          where: { id: review.id, invitationStatus: "PENDING" },
          data: { invitationStatus: newStatus },
        });

        await tx.submissionEvent.create({
          data: {
            submissionId: review.submissionId,
            eventType: `REVIEWER_${newStatus}`,
            description: `Reviewer ${input.accept ? "accepted" : "declined"} the review invitation`,
            actorId: ctx.session.user.id,
          },
        });
        if (input.accept)
          await tx.submission.update({
            where: {
              id: review.submissionId,
              status: { in: ACTIVE_REVIEW_STATUSES },
            },
            data: { status: "IN_REVIEW" },
          });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      return { success: true, status: newStatus };
    }),
});

async function writeReview(db: PrismaClient, reviewerId: string, input: z.infer<typeof reviewForm>, complete: boolean) {
  return db.$transaction(async (tx) => {
    const review = await tx.review.findUnique({
      where: { id: input.reviewId, reviewerId, invitationStatus: "ACCEPTED" },
      include: { submission: true },
    });
    if (!review || review.reviewerId !== reviewerId || review.invitationStatus !== "ACCEPTED") {
      throw new TRPCError({ code: "FORBIDDEN", message: "An accepted invitation is required." });
    }
    if (review.isComplete) throw new TRPCError({ code: "BAD_REQUEST", message: "This review was already submitted." });
    await requireCurrentRound(tx, review, reviewerId);
    const saved = await tx.review.update({
      where: { id: review.id, isComplete: false, invitationStatus: "ACCEPTED" },
      data: {
        decision: input.decision,
        commentsToAuthor: input.commentsToAuthor,
        confidentialComments: input.confidentialComments,
        scores: toJsonString(input.scores),
        isComplete: complete,
        completedAt: complete ? new Date() : null,
      },
      select: { id: true, isComplete: true },
    });
    if (!complete) return saved;

    await tx.submissionEvent.create({ data: {
      submissionId: review.submissionId,
      eventType: "REVIEW_SUBMITTED",
      description: "Peer review submitted",
      actorId: reviewerId,
    } });
    const editor = review.submission.assignedEditorId
      ? await tx.user.findFirst({
          where: {
            id: review.submission.assignedEditorId,
            isActive: true, deletedAt: null,
            role: { in: ["SECTION_EDITOR", "EDITOR_IN_CHIEF", "ADMIN"] },
          },
          select: { email: true },
        })
      : null;
    if (editor) {
      await sendEmail({
        to: editor.email,
        subject: "[SCDS Journal] Peer Review Submitted",
        html: generateEmailHtml({
          title: "Peer Review Submitted",
          body: `<p>A peer review is ready for <strong>${escapeHtml(review.submission.title)}</strong>.</p>`,
          ctaText: "Read Review",
          ctaUrl: `${process.env.NEXT_PUBLIC_APP_URL}/dashboard/editorial/${review.submissionId}`,
        }),
      }, tx);
    }
    return saved;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
