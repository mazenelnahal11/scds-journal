import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure, publicProcedure } from "../trpc";
import { ArticleType} from "@prisma/client";
import { getUploadUrl, getManuscriptKey } from "@/lib/storage";

export const submissionsRouter = createTRPCRouter({
  /** Create a new submission (returns presigned upload URL) */
  create: protectedProcedure
    .input(
      z.object({
        title: z.string().min(10).max(500),
        abstract: z.string().min(100).max(3000),
        keywords: z.array(z.string()).min(3).max(10),
        articleType: z.nativeEnum(ArticleType),
        clusterId: z.string(),
        authors: z
          .array(
            z.object({
              name: z.string(),
              email: z.string().email(),
              affiliation: z.string().optional(),
              isCorresponding: z.boolean(),
              order: z.number().int(),
            })
          )
          .min(1),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.create({
        data: {
          title: input.title,
          abstract: input.abstract,
          keywords: input.keywords,
          articleType: input.articleType,
          clusterId: input.clusterId,
          submittedById: ctx.session.user.id,
          status: "DRAFT",
          authors: {
            create: input.authors.map((author) => ({
              name: author.name,
              email: author.email,
              affiliation: author.affiliation,
              isCorresponding: author.isCorresponding,
              order: author.order,
            })),
          },
        },
      });

      const uploadUrl = await getUploadUrl(
        getManuscriptKey(submission.id, "manuscript.pdf")
      );

      return { submissionId: submission.id, uploadUrl };
    }),

  /** Confirm manuscript upload */
  confirmUpload: protectedProcedure
    .input(
      z.object({
        submissionId: z.string(),
        filename: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        select: { submittedById: true },
      });

      if (!submission || submission.submittedById !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not authorized to modify this submission" });
      }

      const key = getManuscriptKey(input.submissionId, input.filename || "manuscript.pdf");
      await ctx.db.submission.update({
        where: { id: input.submissionId },
        data: { manuscriptUrl: key },
      });
      return { success: true };
    }),

  /** Submit the manuscript (transition from DRAFT to SUBMITTED) */
  submit: protectedProcedure
    .input(z.object({ submissionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        select: { submittedById: true, status: true },
      });

      if (!existing || existing.submittedById !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not authorized to submit this manuscript" });
      }

      if (existing.status !== "DRAFT") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Only drafts can be submitted" });
      }

      const submission = await ctx.db.submission.update({
        where: { id: input.submissionId },
        data: {
          status: "SUBMITTED",
          submittedAt: new Date(),
        },
      });

      // Create submission event
      await ctx.db.submissionEvent.create({
        data: {
          submissionId: submission.id,
          eventType: "SUBMITTED",
          description: "Manuscript submitted for review",
          actorId: ctx.session.user.id,
        },
      });

      return submission;
    }),

  /** Get current user's submissions */
  getMySubmissions: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.submission.findMany({
      where: {
        submittedById: ctx.session.user.id,
        deletedAt: null,
      },
      orderBy: { createdAt: "desc" },
      include: {
        cluster: true,
        authors: { orderBy: { order: "asc" } },
        _count: { select: { reviews: true } },
      },
    });
  }),

  /** Get a single submission by ID */
  getById: protectedProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.id },
        include: {
          cluster: true,
          submittedBy: { select: { id: true, name: true, email: true } },
          authors: { orderBy: { order: "asc" } },
          reviews: {
            include: {
              reviewer: { select: { id: true, name: true } },
            },
          },
          revisions: { orderBy: { versionNumber: "desc" } },
          timeline: { orderBy: { createdAt: "desc" } },
        },
      });

      if (!submission) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      // SECURITY: Blind review check
      // redact reviewers if the requestor is the author and paper is still in review/process
      const isAuthor = submission.submittedById === ctx.session.user.id;
      const isAdminOrEditor = ["ADMIN", "SECTION_EDITOR", "EDITOR_IN_CHIEF"].includes(ctx.session.user.role);

      if (isAuthor && !isAdminOrEditor) {
        return {
          ...submission,
          reviews: submission.reviews.map(r => ({
            ...r,
            reviewer: { id: "redacted", name: "Peer Reviewer" },
            confidentialComments: null, // Hide internal editor notes from authors
          })),
        };
      }

      return submission;
    }),

  /** Withdraw a submission */
  withdraw: protectedProcedure
    .input(z.object({ submissionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
      });

      if (!submission || submission.submittedById !== ctx.session.user.id) {
        throw new Error("Submission not found or not authorized");
      }

      if (!["DRAFT", "SUBMITTED", "IN_REVIEW"].includes(submission.status)) {
        throw new Error("Cannot withdraw at current status");
      }

      return ctx.db.submission.update({
        where: { id: input.submissionId },
        data: {
          status: "WITHDRAWN",
        },
      });
    }),
});
