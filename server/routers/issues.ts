import { publishedArticleFilter } from "@/lib/publication-filter";
import { refreshPublicJournal } from "@/lib/public-cache";
import { Prisma } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createTRPCRouter, publicProcedure, eicProcedure } from "../trpc";

const issueId = z.object({ id: z.string().min(1) });
import { issueArticleOrder } from "@/lib/publication-filter";
const issueOrder = [{ volume: { number: "desc" } }, { number: "desc" }] satisfies Prisma.IssueOrderByWithRelationInput[];
const serializable = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable };

export const issuesRouter = createTRPCRouter({
  getForPublication: eicProcedure.query(({ ctx }) =>
    ctx.db.issue.findMany({
      orderBy: issueOrder,
      include: { volume: true },
    }),
  ),
  getContents: eicProcedure.input(issueId).query(async ({ ctx, input }) => {
    return ctx.db.article.findMany({
      where: { ...publishedArticleFilter, issueId: input.id },
      select: { id: true, title: true },
      orderBy: issueArticleOrder,
    });
  }),
  getOnlineFirst: eicProcedure.query(({ ctx }) =>
    ctx.db.article.findMany({
      where: { ...publishedArticleFilter, issueId: null },
      select: { id: true, title: true },
      orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
    }),
  ),
  create: eicProcedure
    .input(z.object({
      volumeNumber: z.number().int().positive().max(9999),
      year: z.number().int().min(1900).max(2199),
      number: z.number().int().positive().max(9999),
      title: z.string().trim().max(200).optional(),
      description: z.string().trim().max(5000).optional(),
      deadline: z.date().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await ctx.db.$transaction(async (tx) => {
          const volume = await tx.volume.upsert({
            where: { number: input.volumeNumber },
            create: { number: input.volumeNumber, year: input.year },
            update: {},
          });
          if (volume.year !== input.year) {
            throw new TRPCError({ code: "CONFLICT", message: `Volume ${volume.number} is already assigned to ${volume.year}.` });
          }
          return tx.issue.create({
            data: {
              volumeId: volume.id, number: input.number, title: input.title || null,
              description: input.description || null, deadline: input.deadline, status: "OPEN",
            },
          });
        }, serializable);
      } catch (error) {
        if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
          throw new TRPCError({ code: "CONFLICT", message: "That volume and issue number already exist." });
        }
        throw error;
      }
    }),
  assignOnlineFirst: eicProcedure.input(issueId.extend({ articleId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.$transaction(async (tx) => {
        const issue = await tx.issue.findUnique({ where: { id: input.id }, select: { id: true } });
        if (!issue) throw new TRPCError({ code: "NOT_FOUND", message: "Issue not found." });
        const last = await tx.article.aggregate({ where: { issueId: issue.id }, _max: { issuePosition: true } });
        const result = await tx.article.updateMany({
          where: { id: input.articleId, issueId: null, ...publishedArticleFilter },
          data: { issueId: issue.id, issuePosition: (last._max.issuePosition ?? 0) + 1 },
        });
        if (!result.count) throw new TRPCError({ code: "CONFLICT", message: "This article has already been assigned or is unavailable." });
      }, serializable);
      refreshPublicJournal();
    }),
  reorder: eicProcedure.input(issueId.extend({ articleIds: z.array(z.string().min(1)).min(1) }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.$transaction(async (tx) => {
        const members = await tx.article.findMany({
          where: { ...publishedArticleFilter, issueId: input.id },
          select: { id: true },
        });
        const ids = new Set(input.articleIds);
        if (input.articleIds.length !== members.length || ids.size !== members.length || members.some((article) => !ids.has(article.id))) {
          throw new TRPCError({ code: "CONFLICT", message: "The issue contents changed. Refresh and try again." });
        }
        for (const [index, articleId] of input.articleIds.entries()) {
          await tx.article.update({ where: { id: articleId, issueId: input.id }, data: { issuePosition: index + 1 } });
        }
      }, serializable);
      refreshPublicJournal();
    }),
  publish: eicProcedure.input(issueId).mutation(async ({ ctx, input }) => {
    await ctx.db.$transaction(async (tx) => {
      const issue = await tx.issue.findUnique({ where: { id: input.id } });
      if (!issue) throw new TRPCError({ code: "NOT_FOUND", message: "Issue not found." });
      if (issue.status === "PUBLISHED") return;
      const articles = await tx.article.count({ where: { ...publishedArticleFilter, issueId: issue.id } });
      if (!articles) throw new TRPCError({ code: "BAD_REQUEST", message: "Assign at least one published article first." });
      await tx.issue.update({ where: { id: issue.id }, data: { status: "PUBLISHED", publishedAt: new Date() } });
    }, serializable);
    refreshPublicJournal();
  }),
  /** Get all issues with volumes */
  getAll: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.issue.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ volume: { number: "desc" } }, { number: "desc" }],
      include: {
        volume: true,
        _count: { select: { articles: { where: publishedArticleFilter } } },
      },
    });
  }),

  /** Get the current (latest published) issue */
  getCurrent: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.issue.findFirst({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      include: {
        volume: true,
        articles: {
          where: publishedArticleFilter,
          orderBy: issueArticleOrder,
          include: {
            authors: { orderBy: { order: "asc" } },
            cluster: true,
          },
        },
      },
    });
  }),

  /** Get a specific issue by ID */
  getById: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.issue.findUnique({
        where: { id: input.id, status: "PUBLISHED" },
        include: {
          volume: true,
          articles: {
            where: publishedArticleFilter,
            orderBy: issueArticleOrder,
            include: {
              authors: { orderBy: { order: "asc" } },
              cluster: true,
            },
          },
        },
      });
    }),
});
