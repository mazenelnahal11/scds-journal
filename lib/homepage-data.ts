import type { PrismaClient } from "@prisma/client";
import { publishedArticleFilter } from "./publication-filter";

/** Only fetch fields actually displayed; public data always respects publication status. */
export async function loadHomepageData(client: PrismaClient) {
  const [articles, issue, clusters] = await Promise.all([
    client.article.findMany({
      where: publishedArticleFilter,
      take: 4,
      orderBy: [{ viewCount: "desc" }, { publishedAt: "desc" }],
      include: { authors: { orderBy: { order: "asc" } }, cluster: true },
    }),
    client.issue.findFirst({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      select: { number: true, volume: { select: { number: true } } },
    }),
    client.researchCluster.findMany({
      include: {
        _count: { select: { articles: { where: publishedArticleFilter } } },
      },
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  return { articles, issue, clusters };
}
