import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "../trpc";
import { compareSearchAlgorithms, RESEARCH_GRAPH_NODES } from "@/lib/ai-engine/search";
import { solveReviewerAssignmentCsp, type CspReviewer, type CspSubmission } from "@/lib/ai-engine/csp";
import { planEditorialWorkflow, runKbForwardChaining } from "@/lib/ai-engine/planning-kb";
import { classifyResearchCluster } from "@/lib/ai-engine/ml";
import { citationServiceHealth } from "@/lib/citation-ai";

const VALID_CLUSTER_IDS = new Set(RESEARCH_GRAPH_NODES.map((n) => n.id));

export const aiLabRouter = createTRPCRouter({
  getLabData: protectedProcedure.query(async ({ ctx }) => {
    const isEditorial = ["SECTION_EDITOR", "EDITOR_IN_CHIEF", "ADMIN"].includes(ctx.session.user.role);
    const [submissions, reviewersCount, aiHealth] = await Promise.all([
      ctx.db.submission.findMany({
        where: isEditorial ? { deletedAt: null } : { submittedById: ctx.session.user.id, deletedAt: null },
        select: {
          id: true,
          title: true,
          status: true,
          cluster: { select: { slug: true, name: true } },
          _count: { select: { reviews: true, citationChecks: true } },
        },
        orderBy: { updatedAt: "desc" },
        take: 25,
      }),
      ctx.db.user.count({
        where: { isActive: true, deletedAt: null, role: { in: ["REVIEWER", "SECTION_EDITOR", "EDITOR_IN_CHIEF"] } },
      }),
      citationServiceHealth(),
    ]);

    return {
      nodes: RESEARCH_GRAPH_NODES,
      submissions,
      reviewersCount,
      aiHealth,
      isEditorial,
    };
  }),

  runSearch: protectedProcedure
    .input(z.object({ startId: z.string().min(1), goalId: z.string().min(1) }))
    .query(({ input }) => {
      if (!VALID_CLUSTER_IDS.has(input.startId) || !VALID_CLUSTER_IDS.has(input.goalId)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Select valid SCDS research clusters." });
      }
      return compareSearchAlgorithms(input.startId, input.goalId);
    }),

  solveReviewerCsp: protectedProcedure
    .input(z.object({ maxLoad: z.number().int().min(1).max(10).default(3) }).optional())
    .query(async ({ ctx, input }) => {
      const maxLoad = input?.maxLoad ?? 3;
      const [pending, reviewerUsers] = await Promise.all([
        ctx.db.submission.findMany({
          where: { deletedAt: null, status: { in: ["SUBMITTED", "DESK_REVIEW", "IN_REVIEW"] } },
          include: {
            cluster: { select: { slug: true } },
            authors: { select: { email: true } },
            reviews: { select: { reviewerId: true } },
          },
          orderBy: { createdAt: "asc" },
          take: 10,
        }),
        ctx.db.user.findMany({
          where: { deletedAt: null, isActive: true, role: { in: ["REVIEWER", "SECTION_EDITOR", "EDITOR_IN_CHIEF"] } },
          include: {
            reviews: { where: { isComplete: false }, select: { id: true } },
          },
        }),
      ]);

      const cspSubmissions: CspSubmission[] = pending.map((s) => ({
        id: s.id,
        title: s.title,
        clusterSlug: s.cluster?.slug ?? null,
        authorEmails: s.authors.map((a) => a.email),
        existingReviewerIds: s.reviews.map((r) => r.reviewerId),
        requiredReviewers: 2,
      }));

      const cspReviewers: CspReviewer[] = reviewerUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        isActive: u.isActive,
        currentLoad: u.reviews.length,
        maxLoad,
      }));

      return {
        pendingCount: cspSubmissions.length,
        reviewerPoolCount: cspReviewers.length,
        maxLoad,
        solution: solveReviewerAssignmentCsp(cspSubmissions, cspReviewers),
      };
    }),

  evaluateSubmission: protectedProcedure
    .input(z.object({ submissionId: z.string().min(1) }))
    .query(async ({ ctx, input }) => {
      const submission = await ctx.db.submission.findUnique({
        where: { id: input.submissionId },
        include: {
          authors: { select: { email: true } },
          reviews: {
            select: {
              isComplete: true,
              reviewer: { select: { email: true } },
            },
          },
          citationChecks: {
            select: { resultJson: true },
            orderBy: { createdAt: "desc" },
            take: 20,
          },
        },
      });
      if (!submission || submission.deletedAt) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Submission not found." });
      }
      const isEditorial = ["SECTION_EDITOR", "EDITOR_IN_CHIEF", "ADMIN"].includes(ctx.session.user.role);
      if (!isEditorial && submission.submittedById !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const authorEmails = new Set(submission.authors.map((a) => a.email.toLowerCase()));
      const hasConflictOfInterest = submission.reviews.some((r) =>
        authorEmails.has(r.reviewer.email.toLowerCase()),
      );

      let hasCitationContradiction = false;
      let hasLowCitationConfidence = false;
      for (const check of submission.citationChecks) {
        try {
          const parsed = JSON.parse(check.resultJson) as { flags?: string[] };
          const flags = parsed.flags ?? [];
          if (flags.includes("POSSIBLE_CONTRADICTION") || flags.includes("POSSIBLE_CITATION_MISREPRESENTATION")) {
            hasCitationContradiction = true;
          }
          if (flags.includes("LOW_CITATION_CONFIDENCE") || flags.includes("LOW_RELATION_CONFIDENCE")) {
            hasLowCitationConfidence = true;
          }
        } catch {}
      }

      const factsInput = {
        status: submission.status,
        hasManuscriptPdf: Boolean(submission.manuscriptUrl),
        hasMetadata: submission.title.trim().length > 0 && submission.abstract.trim().length > 0,
        completedReviewsCount: submission.reviews.filter((r) => r.isComplete).length,
        hasConflictOfInterest,
        hasCitationContradiction,
        hasLowCitationConfidence,
        isEditorInChief: ["EDITOR_IN_CHIEF", "ADMIN"].includes(ctx.session.user.role),
      };

      return {
        submissionTitle: submission.title,
        status: submission.status,
        kb: runKbForwardChaining(factsInput),
        plan: planEditorialWorkflow(factsInput),
      };
    }),

  classifyCluster: protectedProcedure
    .input(z.object({ title: z.string().min(3).max(500), abstract: z.string().min(10).max(5000) }))
    .mutation(async ({ ctx, input }) => {
      const published = await ctx.db.article.findMany({
        where: { clusterId: { not: null } },
        select: { title: true, abstract: true, cluster: { select: { slug: true } } },
        take: 40,
      });
      const extraDocs = published
        .filter((a): a is typeof a & { cluster: { slug: string } } => Boolean(a.cluster?.slug))
        .map((a) => ({ clusterSlug: a.cluster.slug, text: `${a.title} ${a.abstract}` }));

      return classifyResearchCluster(input.title, input.abstract, extraDocs);
    }),
});
