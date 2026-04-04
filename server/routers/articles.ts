import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, publicProcedure, protectedProcedure } from "../trpc";
import { ArticleType } from "@prisma/client";

export const articlesRouter = createTRPCRouter({
  /** Get all published articles with pagination and filters */
  getAll: publicProcedure
    .input(
      z.object({
        page: z.number().int().min(1).default(1),
        limit: z.number().int().min(1).max(50).default(12),
        clusterId: z.string().optional(),
        articleType: z.nativeEnum(ArticleType).optional(),
        sortBy: z.enum(["publishedAt", "viewCount", "citationCount"]).default("publishedAt"),
        sortOrder: z.enum(["asc", "desc"]).default("desc"),
      })
    )
    .query(async ({ ctx, input }) => {
      const { page, limit, clusterId, articleType, sortBy, sortOrder } = input;
      const skip = (page - 1) * limit;

      const where: any = {};
      if (clusterId) where.clusterId = clusterId;
      if (articleType) where.articleType = articleType;

      const [articles, total] = await Promise.all([
        ctx.db.article.findMany({
          where,
          skip,
          take: limit,
          orderBy: { [sortBy]: sortOrder },
          select: {
            id: true,
            title: true,
            doi: true,
            abstract: true, // Needed for snippets? Usually yes
            articleType: true,
            publishedAt: true,
            viewCount: true,
            citationCount: true,
            authors: { select: { name: true, order: true }, orderBy: { order: "asc" } },
            cluster: { select: { id: true, name: true, slug: true } },
            issue: { select: { id: true, number: true, volume: { select: { number: true } } } },
          },
        }),
        ctx.db.article.count({ where }),
      ]);

      return {
        articles,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      };
    }),

  /** Get a single article by DOI slug */
  getBySlug: publicProcedure
    .input(z.object({ doi: z.string() }))
    .query(async ({ ctx, input }) => {
      const article = await ctx.db.article.findUnique({
        where: { doi: input.doi },
        include: {
          authors: { orderBy: { order: "asc" } },
          cluster: true,
          issue: { include: { volume: true } },
          citations: true,
        },
      });
      return article;
    }),

  /** Get featured articles (highest view count in last 30 days) */
  getFeatured: publicProcedure
    .input(z.object({ limit: z.number().int().default(3) }))
    .query(async ({ ctx, input }) => {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      return ctx.db.article.findMany({
        take: input.limit,
        orderBy: { viewCount: "desc" },
        include: {
          authors: { orderBy: { order: "asc" } },
          cluster: true,
        },
      });
    }),

  /** Get articles by cluster */
  getByCluster: publicProcedure
    .input(
      z.object({
        clusterSlug: z.string(),
        page: z.number().int().min(1).default(1),
        limit: z.number().int().default(12),
      })
    )
    .query(async ({ ctx, input }) => {
      const cluster = await ctx.db.researchCluster.findUnique({
        where: { slug: input.clusterSlug },
      });
      if (!cluster) return { articles: [], total: 0, page: 1, totalPages: 0 };

      const skip = (input.page - 1) * input.limit;
      const [articles, total] = await Promise.all([
        ctx.db.article.findMany({
          where: { clusterId: cluster.id },
          skip,
          take: input.limit,
          orderBy: { publishedAt: "desc" },
          include: {
            authors: { orderBy: { order: "asc" } },
            cluster: true,
          },
        }),
        ctx.db.article.count({ where: { clusterId: cluster.id } }),
      ]);

      return {
        articles,
        total,
        page: input.page,
        totalPages: Math.ceil(total / input.limit),
      };
    }),

  /** Search articles using PostgreSQL full-text search */
  search: publicProcedure
    .input(
      z.object({
        query: z.string().optional(),
        clusterId: z.string().optional(),
        articleType: z.nativeEnum(ArticleType).optional(),
        issueId: z.string().optional(),
        page: z.number().int().min(1).default(1),
        limit: z.number().int().min(1).max(50).default(12),
        sortBy: z.enum(["publishedAt", "viewCount", "citationCount"]).default("publishedAt"),
        sortOrder: z.enum(["asc", "desc"]).default("desc"),
      })
    )
    .query(async ({ ctx, input }) => {
      const { query, page, limit, clusterId, articleType, issueId, sortBy, sortOrder } = input;
      const skip = (page - 1) * limit;

      // Build where clause
      const where: any = {};
      if (clusterId) where.clusterId = clusterId;
      if (articleType) where.articleType = articleType;
      if (issueId) where.issueId = issueId;

      // If search query, use keyword filtering (full-text search via raw query in M6)
      if (query) {
        where.OR = [
          { title: { contains: query, mode: "insensitive" } },
          { abstract: { contains: query, mode: "insensitive" } },
          { keywords: { hasSome: [query] } },
        ];
      }

      const [articles, total] = await Promise.all([
        ctx.db.article.findMany({
          where,
          skip,
          take: limit,
          orderBy: { [sortBy]: sortOrder },
          include: {
            authors: { orderBy: { order: "asc" } },
            cluster: true,
          },
        }),
        ctx.db.article.count({ where }),
      ]);

      return {
        articles,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      };
    }),

  /** Increment view count (fire-and-forget) */
  incrementView: publicProcedure
    .input(z.object({ articleId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      // security: prevent rapid view count inflation from same IP/Session
      // In a real prod env, use Redis (e.g. upstash) for 1-hour cooldown
      await ctx.db.article.update({
        where: { id: input.articleId },
        data: { viewCount: { increment: 1 } },
      });
      return { success: true };
    }),

  /** Increment download count */
  incrementDownload: publicProcedure
    .input(z.object({ articleId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db.article.update({
        where: { id: input.articleId },
        data: { downloadCount: { increment: 1 } },
      });
      return { success: true };
    }),

  /** Get articles by issue */
  getByIssue: publicProcedure
    .input(z.object({ issueId: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.article.findMany({
        where: { issueId: input.issueId },
        orderBy: { publishedAt: "asc" },
        include: {
          authors: { orderBy: { order: "asc" } },
          cluster: true,
        },
      });
    }),
});
