import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure, editorProcedure } from "../trpc";

export const reviewsRouter = createTRPCRouter({
  /** Get reviews assigned to current user */
  getAssigned: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.review.findMany({
      where: { reviewerId: ctx.session.user.id },
      orderBy: { createdAt: "desc" },
      include: {
        submission: {
          select: {
            id: true,
            title: true,
            abstract: true,
            articleType: true,
            cluster: true,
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
        decision: z.enum(["ACCEPT", "MINOR_REVISION", "MAJOR_REVISION", "REJECT"]),
        commentsToAuthor: z.string().min(50),
        confidentialComments: z.string().optional(),
        scores: z.object({
          originality: z.number().int().min(1).max(5),
          technicalQuality: z.number().int().min(1).max(5),
          clarity: z.number().int().min(1).max(5),
          significance: z.number().int().min(1).max(5),
          references: z.number().int().min(1).max(5),
        }),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const review = await ctx.db.review.findUnique({
        where: { id: input.reviewId },
        select: { reviewerId: true, isComplete: true, submissionId: true },
      });

      if (!review || review.reviewerId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not authorized to submit this review" });
      }

      if (review.isComplete) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Review has already been submitted" });
      }

      await ctx.db.review.update({
        where: { id: input.reviewId },
        data: {
          decision: input.decision,
          commentsToAuthor: input.commentsToAuthor,
          confidentialComments: input.confidentialComments,
          scores: input.scores,
          isComplete: true,
          completedAt: new Date(),
        },
      });

      // Create submission event
      await ctx.db.submissionEvent.create({
        data: {
          submissionId: review.submissionId,
          eventType: "REVIEW_SUBMITTED",
          description: "Peer review submitted",
          actorId: ctx.session.user.id,
        },
      });

      return review;
    }),

  /** Get reviews for a specific submission (editor only) */
  getBySubmission: editorProcedure
    .input(z.object({ submissionId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.review.findMany({
        where: { submissionId: input.submissionId },
        include: {
          reviewer: {
            select: { id: true, name: true, email: true, affiliation: true },
          },
        },
      });
    }),
});
