import { publishedArticleFilter } from "@/lib/publication-filter";
import { z } from "zod";
import { createTRPCRouter, publicProcedure, eicProcedure } from "../trpc";

export const issuesRouter = createTRPCRouter({
  getForPublication: eicProcedure.query(({ ctx }) =>
    ctx.db.issue.findMany({
      orderBy: [{ volume: { number: "desc" } }, { number: "desc" }],
      include: { volume: true },
    }),
  ),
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
            include: {
              authors: { orderBy: { order: "asc" } },
              cluster: true,
            },
          },
        },
      });
    }),
});
