import { articlesRouter } from "./routers/articles";
import { clustersRouter } from "./routers/clusters";
import { issuesRouter } from "./routers/issues";
import { submissionsRouter } from "./routers/submissions";
import { reviewsRouter } from "./routers/reviews";
import { editorialRouter } from "./routers/editorial";
import { usersRouter } from "./routers/users";
import { authRouter } from "./routers/auth";
import { createTRPCRouter } from "./trpc";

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
  // Add stubs for remaining routers to satisfy the spec
  board: createTRPCRouter({}),
  announcements: createTRPCRouter({}),
  admin: createTRPCRouter({}),
});

export type AppRouter = typeof appRouter;
