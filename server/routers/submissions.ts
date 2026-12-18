import { Prisma } from "@prisma/client";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import {
  getUploadUrl,
  getManuscriptKey,
  verifyManuscript,
  commitManuscript,
} from "@/lib/storage";
import { submissionAccess, assertTransition } from "@/lib/permissions";
import { toJsonArray, toJsonString } from "@/lib/sql-helpers";

const ARTICLE_TYPES = [
  "RESEARCH_ARTICLE",
  "REVIEW_ARTICLE",
  "SHORT_COMMUNICATION",
  "CASE_STUDY",
  "TECHNICAL_NOTE",
  "EDITORIAL",
] as const;

const submissionInput = z.object({
  title: z.string().min(10).max(500),
  abstract: z.string().min(100).max(3000),
  keywords: z.array(z.string()).min(3).max(10),
  articleType: z.enum(ARTICLE_TYPES),
  clusterId: z.string().min(1),
  authors: z
    .array(
      z.object({
        name: z.string().trim().min(2),
        email: z.string().trim().toLowerCase().email(),
        affiliation: z.string().optional(),
        isCorresponding: z.boolean(),
        order: z.number().int().min(1),
      }),
    )
    .min(1)
    .refine(
      (authors) =>
        authors.filter((author) => author.isCorresponding).length === 1,
      "Select exactly one corresponding author.",
    )
    .refine(
      (authors) =>
        new Set(authors.map((author) => author.email)).size === authors.length,
      "Each author must have a distinct email address.",
    ),
});

export const submissionsRouter = createTRPCRouter({
  updateDraft: protectedProcedure
    .input(submissionInput.extend({ submissionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.$transaction(async (tx) => {
        const draft = await tx.submission.findUnique({
          where: { id: input.submissionId },
        });
        if (
          !draft ||
          draft.deletedAt ||
          draft.submittedById !== ctx.session.user.id
        )
          throw new TRPCError({ code: "FORBIDDEN" });
        assertTransition(draft.status, ["DRAFT"]);
        await tx.submission.update({
          where: { id: draft.id, status: "DRAFT", deletedAt: null },
          data: {
            title: input.title,
            abstract: input.abstract,
            keywords: toJsonArray(input.keywords),
            articleType: input.articleType,
            clusterId: input.clusterId,
            authors: {
              deleteMany: {},
              create: input.authors.map((author) => ({ ...author })),
            },
          },
        });
        return {
          submissionId: draft.id,
          uploadUrl: await getUploadUrl(
            getManuscriptKey(draft.id, "manuscript.pdf"),
          ),
        };
      });
    }),

  getDraftUpload: protectedProcedure
    .input(z.object({ submissionId: z.string() }))
    .query(async ({ ctx, input }) => {
      const draft = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
      });
      if (
        !draft ||
        draft.deletedAt ||
        draft.submittedById !== ctx.session.user.id
      )
        throw new TRPCError({ code: "FORBIDDEN" });
      assertTransition(draft.status, ["DRAFT"]);
      return {
        uploadUrl: await getUploadUrl(
          getManuscriptKey(draft.id, "manuscript.pdf"),
        ),
      };
    }),
  /** Create a new submission (returns presigned upload URL) */
  create: protectedProcedure
    .input(submissionInput)
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.create({
        data: {
          title: input.title,
          abstract: input.abstract,
          keywords: toJsonArray(input.keywords),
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
        getManuscriptKey(submission.id, "manuscript.pdf"),
      );

      return { submissionId: submission.id, uploadUrl };
    }),

  /** Confirm manuscript upload */
  confirmUpload: protectedProcedure
    .input(
      z.object({
        submissionId: z.string(),
        filename: z.string().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        select: { submittedById: true, status: true, deletedAt: true },
      });

      if (
        !submission ||
        submission.deletedAt ||
        submission.submittedById !== ctx.session.user.id
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Not authorized to modify this submission",
        });
      }

      assertTransition(submission.status, ["DRAFT"]);
      const key = getManuscriptKey(input.submissionId, "manuscript.pdf");
      await verifyManuscript(key);
      const committed = await commitManuscript(key, input.submissionId);
      await ctx.db.submission.update({
        where: { id: input.submissionId, status: "DRAFT", deletedAt: null },
        data: { manuscriptUrl: committed },
      });
      return { success: true };
    }),

  /** Submit the manuscript (transition from DRAFT to SUBMITTED) */
  submit: protectedProcedure
    .input(z.object({ submissionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const existing = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        select: {
          submittedById: true,
          status: true,
          manuscriptUrl: true,
          deletedAt: true,
        },
      });

      if (
        !existing ||
        existing.deletedAt ||
        existing.submittedById !== ctx.session.user.id
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Not authorized to submit this manuscript",
        });
      }

      if (existing.status !== "DRAFT") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only drafts can be submitted",
        });
      }
      if (!existing.manuscriptUrl)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Upload and confirm your manuscript first.",
        });
      await verifyManuscript(existing.manuscriptUrl);

      return ctx.db.$transaction(async (tx) => {
        const submission = await tx.submission.update({
          where: { id: input.submissionId, status: "DRAFT" },
          data: {
            status: "SUBMITTED",
            submittedAt: new Date(),
          },
        });

        // Create submission event
        await tx.submissionEvent.create({
          data: {
            submissionId: submission.id,
            eventType: "SUBMITTED",
            description: "Manuscript submitted for review",
            actorId: ctx.session.user.id,
          },
        });

        return submission;
      });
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

      if (!submission || submission.deletedAt) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const access = await submissionAccess(
        ctx.db,
        ctx.session.user,
        submission,
      );
      if (!access)
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You cannot access this manuscript.",
        });
      if (access === "author") {
        return {
          ...submission,
          reviews: submission.reviews
            .filter((r) => r.isComplete)
            .map((r, index) => ({
              ...r,
              id: `review-${index + 1}`,
              reviewerId: "redacted",
              invitationToken: null,
              reviewer: { id: "redacted", name: "Peer Reviewer" },
              confidentialComments: null,
            })),
          timeline: submission.timeline
            .filter(
              (e) =>
                !e.eventType.startsWith("REVIEWER_") &&
                e.eventType !== "REVIEW_SUBMITTED",
            )
            .map((e) => ({ ...e, actorId: null, metadata: null })),
        };
      }
      if (access === "reviewer")
        return {
          ...submission,
          authors: [],
          submittedById: "redacted",
          assignedEditorId: null,
          submittedBy: { id: "redacted", name: "Anonymous Author", email: "" },
          coverLetterUrl: null,
          supplementaryUrls: "[]",
          timeline: [],
          revisions: submission.revisions
            .filter(
              (r) =>
                r.manuscriptUrl === submission.manuscriptUrl ||
                r.manuscriptUrl.includes("/versions/"),
            )
            .map((r) => ({ ...r, responseLetterUrl: null })),
          reviews: submission.reviews
            .filter((r) => r.reviewerId === ctx.session.user.id)
            .map((r) => ({ ...r, invitationToken: null })),
        };
      return submission;
    }),

  /** Withdraw a submission */
  withdraw: protectedProcedure
    .input(z.object({ submissionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
      });

      if (
        !submission ||
        submission.deletedAt ||
        submission.submittedById !== ctx.session.user.id
      ) {
        throw new Error("Submission not found or not authorized");
      }

      if (!["DRAFT", "SUBMITTED", "IN_REVIEW"].includes(submission.status)) {
        throw new Error("Cannot withdraw at current status");
      }

      return ctx.db.submission.update({
        where: {
          id: input.submissionId,
          status: submission.status,
          deletedAt: null,
        },
        data: {
          status: "WITHDRAWN",
        },
      });
    }),

  /** Submit a revised manuscript */
  submitRevision: protectedProcedure
    .input(
      z.object({
        submissionId: z.string(),
        responseLetterUrl: z.string().optional(),
        includeResponseLetter: z.boolean().default(false),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.$transaction(
        async (tx) => {
          const submission = await tx.submission.findUnique({
            where: { id: input.submissionId },
            include: {
              revisions: { orderBy: { versionNumber: "desc" }, take: 1 },
            },
          });

          if (
            !submission ||
            submission.deletedAt ||
            submission.submittedById !== ctx.session.user.id
          ) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Not authorized",
            });
          }

          if (submission.status !== "REVISION_REQUESTED") {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message:
                "Revisions can only be submitted when a revision has been requested.",
            });
          }
          if (
            input.responseLetterUrl &&
            !input.responseLetterUrl.startsWith(`submissions/${submission.id}/`)
          )
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "The response letter must belong to this submission.",
            });

          const nextVersion = (submission.revisions[0]?.versionNumber || 0) + 1;
          const uploadPrefix = `submissions/${submission.id}/revision-v${nextVersion}-${crypto.randomUUID()}`;
          const manuscriptKey = `${uploadPrefix}/manuscript.pdf`;
          const responseLetterKey = input.includeResponseLetter ? `${uploadPrefix}/response-letter.pdf` : input.responseLetterUrl;

          const [uploadUrl, responseLetterUploadUrl] = await Promise.all([
            getUploadUrl(manuscriptKey),
            input.includeResponseLetter ? getUploadUrl(responseLetterKey!) : undefined,
          ]);

          // Create revision record
          const revision = await tx.revision.create({
            data: {
              submissionId: submission.id,
              versionNumber: nextVersion,
              manuscriptUrl: manuscriptKey,
              responseLetterUrl: responseLetterKey,
            },
          });

          return {
            revisionId: revision.id,
            uploadUrl,
            responseLetterUploadUrl,
            versionNumber: nextVersion,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    }),

  /** Confirm a revision upload (after file is uploaded to S3) */
  confirmRevisionUpload: protectedProcedure
    .input(z.object({ submissionId: z.string(), revisionId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        select: { submittedById: true },
      });

      if (!submission || submission.submittedById !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Not authorized" });
      }

      const revision = await ctx.db.revision.findFirst({
        where: { id: input.revisionId, submissionId: input.submissionId },
      });
      if (!revision)
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Revision not found.",
        });
      await verifyManuscript(revision.manuscriptUrl);
      if (revision.responseLetterUrl) await verifyManuscript(revision.responseLetterUrl);
      const committed = await commitManuscript(
        revision.manuscriptUrl,
        input.submissionId,
      );
      const committedLetter = revision.responseLetterUrl
        ? await commitManuscript(revision.responseLetterUrl, input.submissionId)
        : null;
      await ctx.db.$transaction(async (tx) => {
        await tx.submission.update({
          where: {
            id: input.submissionId,
            status: "REVISION_REQUESTED",
            deletedAt: null,
          },
          data: { status: "IN_REVIEW", manuscriptUrl: committed },
        });
        await tx.revision.update({
          where: { id: revision.id },
          data: { manuscriptUrl: committed, responseLetterUrl: committedLetter },
        });
        await tx.submissionEvent.create({
          data: {
            submissionId: input.submissionId,
            eventType: "REVISION_SUBMITTED",
            description: `Revision v${revision.versionNumber} submitted by author`,
            actorId: ctx.session.user.id,
            metadata: toJsonString({ versionNumber: revision.versionNumber }),
          },
        });
      });
      return { success: true };
    }),
});
