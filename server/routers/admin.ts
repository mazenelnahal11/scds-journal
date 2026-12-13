import { createTRPCRouter, eicProcedure } from "../trpc";
import { emailDeliveryEnabled } from "@/lib/email-policy";

export const adminRouter = createTRPCRouter({
  getDashboardMetrics: eicProcedure.query(async ({ ctx }) => {
    // 1. Submissions by Status
    const submissionsGrouped = await ctx.db.submission.groupBy({
      by: ['status'],
      _count: {
        _all: true,
      },
    });

    const submissionMetrics = submissionsGrouped.reduce((acc, curr) => {
      acc[curr.status] = curr._count._all;
      return acc;
    }, {} as Record<string, number>);

    // 2. Users by Role
    const usersGrouped = await ctx.db.user.groupBy({
      by: ['role'],
      _count: {
        _all: true,
      },
    });

    const userMetrics = usersGrouped.reduce((acc, curr) => {
      acc[curr.role] = curr._count._all;
      return acc;
    }, {} as Record<string, number>);

    // Total active users
    const totalUsers = await ctx.db.user.count({
      where: { isActive: true },
    });

    // 3. Article Engagements
    const articleMetrics = await ctx.db.article.aggregate({
      _sum: {
        viewCount: true,
        downloadCount: true,
        citationCount: true,
      },
      _count: {
        _all: true,
      }
    });

    // 4. Average Review Turnaround (Days)
    const completedReviews = await ctx.db.review.findMany({
      where: {
        isComplete: true,
        completedAt: { not: null },
      },
      select: {
        createdAt: true,
        completedAt: true,
      },
    });

    let avgReviewDays = 0;
    if (completedReviews.length > 0) {
      const msDiffs = completedReviews.map((r) => r.completedAt!.getTime() - r.createdAt.getTime());
      const avgMs = msDiffs.reduce((a, b) => a + b, 0) / msDiffs.length;
      avgReviewDays = Math.round(avgMs / (1000 * 60 * 60 * 24));
    }

    return {
      emailQueue: {
        enabled: emailDeliveryEnabled(),
        pending: await ctx.db.emailDelivery.count({ where: { sentAt: null, failedAt: null } }),
        failed: await ctx.db.emailDelivery.count({ where: { failedAt: { not: null } } }),
      },
      submissions: {
        total: await ctx.db.submission.count(),
        byStatus: submissionMetrics,
      },
      users: {
        totalActive: totalUsers,
        byRole: userMetrics,
      },
      articles: {
        total: articleMetrics._count._all,
        totalViews: articleMetrics._sum.viewCount || 0,
        totalDownloads: articleMetrics._sum.downloadCount || 0,
      },
      reviews: {
        averageTurnaroundDays: avgReviewDays,
      }
    };
  }),
});
