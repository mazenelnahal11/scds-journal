import { initTRPC, TRPCError } from "@trpc/server";
import { type FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ZodError } from "zod";
import superjson from "superjson";

export type UserRole =
  | "VISITOR"
  | "AUTHOR"
  | "REVIEWER"
  | "SECTION_EDITOR"
  | "EDITOR_IN_CHIEF"
  | "ADMIN";

/**
 * Create tRPC context for each request.
 * Includes the database client and current session.
 */
export const createTRPCContext = async (opts?: FetchCreateContextFnOptions) => {
  void opts;
  let session = await auth();

  // Enforce real-time role checking to ensure demoted users instantly lose access
  // without needing to log out and log back in.
  if (session?.user) {
    const dbUser = await db.user.findUnique({
      where: { id: session.user.id },
      select: { role: true, isActive: true, deletedAt: true },
    });

    if (dbUser?.isActive && !dbUser.deletedAt) {
      session.user.role = dbUser.role as UserRole;
    } else session = null;
  }

  return {
    db,
    session,
  };
};

type Context = Awaited<ReturnType<typeof createTRPCContext>>;

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      message:
        error.code === "INTERNAL_SERVER_ERROR"
          ? "The service is temporarily unavailable. Please try again."
          : shape.message,
      data: {
        ...shape.data,
        stack:
          process.env.NODE_ENV === "production" ? undefined : shape.data.stack,
        zodError:
          error.cause instanceof ZodError ? error.cause.flatten() : null,
      },
    };
  },
});

export const createTRPCRouter = t.router;
export const createCallerFactory = t.createCallerFactory;

/**
 * Public procedure — no authentication required.
 */
export const publicProcedure = t.procedure;

/**
 * Protected procedure — requires any authenticated session.
 */
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  if (
    ctx.session.user.role === "VISITOR" ||
    !(ctx.session.user.role in ROLE_HIERARCHY)
  )
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "An active journal role is required.",
    });
  return next({
    ctx: {
      ...ctx,
      session: { ...ctx.session, user: ctx.session.user },
    },
  });
});

/** Role hierarchy for authorization checks */
const ROLE_HIERARCHY: Record<UserRole, number> = {
  VISITOR: 0,
  AUTHOR: 1,
  REVIEWER: 2,
  SECTION_EDITOR: 3,
  EDITOR_IN_CHIEF: 4,
  ADMIN: 5,
};

/**
 * Editor procedure — requires SECTION_EDITOR or EDITOR_IN_CHIEF.
 */
export const editorProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  const role = ctx.session.user.role as UserRole;
  if (
    !(role in ROLE_HIERARCHY) ||
    ROLE_HIERARCHY[role] < ROLE_HIERARCHY.SECTION_EDITOR
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Editor access required",
    });
  }
  return next({
    ctx: {
      ...ctx,
      session: { ...ctx.session, user: ctx.session.user },
    },
  });
});

/**
 * EIC procedure — requires EDITOR_IN_CHIEF only.
 */
export const eicProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  const role = ctx.session.user.role as UserRole;
  if (
    !(role in ROLE_HIERARCHY) ||
    ROLE_HIERARCHY[role] < ROLE_HIERARCHY.EDITOR_IN_CHIEF
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Editor-in-Chief access required",
    });
  }
  return next({
    ctx: {
      ...ctx,
      session: { ...ctx.session, user: ctx.session.user },
    },
  });
});

/**
 * Admin procedure — requires ADMIN role.
 */
export const adminProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  const role = ctx.session.user.role as UserRole;
  if (role !== "ADMIN") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Admin access required",
    });
  }
  return next({
    ctx: {
      ...ctx,
      session: { ...ctx.session, user: ctx.session.user },
    },
  });
});
