import type { Prisma } from "@prisma/client";
export const publishedArticleFilter: Prisma.ArticleWhereInput = {
  submission: { status: "PUBLISHED", deletedAt: null },
};

export const issueArticleOrder = [
  { issuePosition: "asc" },
  { viewCount: "desc" },
  { publishedAt: "asc" },
  { id: "asc" },
] satisfies Prisma.ArticleOrderByWithRelationInput[];
