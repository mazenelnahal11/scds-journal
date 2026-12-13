import { cache } from "react";
import { db } from "./db";
import { publishedArticleFilter } from "./publication-filter";
export const getPublicArticle = cache(async (identifier: string) => {
  try {
    const article = await db.article.findFirst({
      where: {
        ...publishedArticleFilter,
        OR: [{ doi: identifier }, { id: identifier }],
      },
      include: {
        authors: { orderBy: { order: "asc" } },
        cluster: true,
        issue: { include: { volume: true } },
      },
    });
    return { article, unavailable: false };
  } catch {
    return { article: null, unavailable: true };
  }
});
