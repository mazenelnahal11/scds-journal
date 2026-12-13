import { publishedArticleFilter } from "@/lib/publication-filter";
import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "../trpc";

export const clustersRouter = createTRPCRouter({
  /** Get all research clusters */
  getAll: publicProcedure.query(async ({ ctx }) => {
    return ctx.db.researchCluster.findMany({
      orderBy: { sortOrder: "asc" },
      include: {
        _count: { select: { articles: { where: publishedArticleFilter } } },
      },
    });
  }),

  /** Get a single cluster by slug */
  getBySlug: publicProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      return ctx.db.researchCluster.findUnique({
        where: { slug: input.slug },
        include: {
          _count: { select: { articles: { where: publishedArticleFilter } } },
        },
      });
    }),
});
