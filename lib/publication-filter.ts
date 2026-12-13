import type { Prisma } from "@prisma/client";
export const publishedArticleFilter: Prisma.ArticleWhereInput = {
  submission: { status: "PUBLISHED", deletedAt: null },
};
