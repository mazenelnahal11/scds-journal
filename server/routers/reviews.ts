import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure, editorProcedure } from "../trpc";
import { toJsonString } from "@/lib/sql-helpers";
import {
  assertEditorAccess,
  assertTransition,
  ACTIVE_REVIEW_STATUSES,
} from "@/lib/permissions";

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

  /** Submit a review */
  submitReview: protectedProcedure
    .input(
      z.object({
        reviewId: z.string(),
        decision: z.enum([
          "ACCEPT",
          "MINOR_REVISION",
          "MAJOR_REVISION",
          "REJECT",
        ]),
        commentsToAuthor: z.string().min(50),
        confidentialComments: z.string().optional(),
        scores: z.object({
          originality: z.number().int().min(1).max(5),
          technicalQuality: z.number().int().min(1).max(5),
          clarity: z.number().int().min(1).max(5),
          significance: z.number().int().min(1).max(5),
          references: z.number().int().min(1).max(5),
        }),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const review = await ctx.db.review.findUnique({
        where: { id: input.reviewId },
        include: { submission: true },
      });

      if (!review || review.reviewerId !== ctx.session.user.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Not authorized to submit this review",
        });
      }

      if (review.isComplete) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Review has already been submitted",
        });
      }
      if (
        review.invitationStatus !== "ACCEPTED" ||
        review.submission.deletedAt ||
        review.submission.submittedById === ctx.session.user.id
      )
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Accept the invitation before reviewing.",
        });
      assertTransition(review.submission.status, ACTIVE_REVIEW_STATUSES);
      const revision = await ctx.db.revision.findFirst({
        where: {
          submissionId: review.submissionId,
          manuscriptUrl: review.submission.manuscriptUrl || "",
        },
      });
      if (review.round !== (revision?.versionNumber || 0) + 1)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This assignment belongs to an earlier manuscript version.",
        });

      return ctx.db.$transaction(async (tx) => {
        const completed = await tx.review.update({
          where: {
            id: input.reviewId,
            isComplete: false,
            invitationStatus: "ACCEPTED",
          },
          data: {
            decision: input.decision,
            commentsToAuthor: input.commentsToAuthor,
            confidentialComments: input.confidentialComments,
            scores: toJsonString(input.scores),
            isComplete: true,
            completedAt: new Date(),
          },
        });

        // Create submission event
        await tx.submissionEvent.create({
          data: {
            submissionId: review.submissionId,
            eventType: "REVIEW_SUBMITTED",
            description: "Peer review submitted",
            actorId: ctx.session.user.id,
          },
        });

        return { id: completed.id, isComplete: completed.isComplete };
      });
    }),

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
      if (
        review.submission.deletedAt ||
        review.submission.submittedById === ctx.session.user.id
      )
        throw new TRPCError({ code: "FORBIDDEN" });
      assertTransition(review.submission.status, ACTIVE_REVIEW_STATUSES);

      const newStatus = input.accept ? "ACCEPTED" : "REJECTED";

      await ctx.db.$transaction(async (tx) => {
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
      });

      return { success: true, status: newStatus };
    }),
});
