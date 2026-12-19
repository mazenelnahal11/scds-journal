import { articlesRouter } from "./routers/articles";
import { clustersRouter } from "./routers/clusters";
import { issuesRouter } from "./routers/issues";
import { submissionsRouter } from "./routers/submissions";
import { reviewsRouter } from "./routers/reviews";
import { editorialRouter } from "./routers/editorial";
import { usersRouter } from "./routers/users";
import { authRouter } from "./routers/auth";
import { adminRouter } from "./routers/admin";
import { createTRPCRouter } from "./trpc";
import { citationsRouter } from "./routers/citations";
import { aiLabRouter } from "./routers/aiLab";

/**
 * Main application router
 */
export const appRouter = createTRPCRouter({
  articles: articlesRouter,
  clusters: clustersRouter,
  issues: issuesRouter,
  submissions: submissionsRouter,
  reviews: reviewsRouter,
  editorial: editorialRouter,
  users: usersRouter,
  auth: authRouter,
  admin: adminRouter,
  citations: citationsRouter,
  aiLab: aiLabRouter,
});

export type AppRouter = typeof appRouter;
