import { initTRPC, TRPCError } from "@trpc/server";
import { type FetchCreateContextFnOptions } from "@trpc/server/adapters/fetch";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { ZodError } from "zod";
import type { UserRole } from "@prisma/client";
import superjson from "superjson";

/**
 * Create tRPC context for each request.
 * Includes the database client and current session.
 */
export const createTRPCContext = async (opts?: FetchCreateContextFnOptions) => {
  const session = await auth();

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
      data: {
        ...shape.data,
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
  if (ROLE_HIERARCHY[role] < ROLE_HIERARCHY.SECTION_EDITOR) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Editor access required" });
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
  if (ROLE_HIERARCHY[role] < ROLE_HIERARCHY.EDITOR_IN_CHIEF) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Editor-in-Chief access required" });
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
    throw new TRPCError({ code: "FORBIDDEN", message: "Admin access required" });
  }
  return next({
    ctx: {
      ...ctx,
      session: { ...ctx.session, user: ctx.session.user },
    },
  });
});
