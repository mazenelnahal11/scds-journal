import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, publicProcedure, protectedProcedure, adminProcedure } from "../trpc";

export const usersRouter = createTRPCRouter({
  /** Get current user's profile */
  getProfile: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.user.findUnique({
      where: { id: ctx.session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        avatarUrl: true,
        role: true,
        bio: true,
        affiliation: true,
        country: true,
        orcidId: true,
        createdAt: true,
        _count: { select: { submissions: true, reviews: true } },
      },
    });
  }),

  /** Update current user's profile */
  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().min(2),
        bio: z.string().optional(),
        affiliation: z.string().optional(),
        country: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.user.update({
        where: { id: ctx.session.user.id },
        data: {
          name: input.name,
          bio: input.bio,
          affiliation: input.affiliation,
          country: input.country,
        },
      });
    }),

  /** Link ORCID to current user account */
  linkOrcid: protectedProcedure
    .input(z.object({ orcidId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.user.update({
        where: { id: ctx.session.user.id },
        data: { orcidId: input.orcidId },
      });
    }),

  /** Get all available reviewers (for editors) */
  getAllReviewers: protectedProcedure.query(async ({ ctx }) => {
    return ctx.db.user.findMany({
      where: { role: { in: ["REVIEWER", "SECTION_EDITOR", "EDITOR_IN_CHIEF", "ADMIN"] } },
      select: { id: true, name: true, email: true, affiliation: true },
      orderBy: { name: "asc" },
    });
  }),

  /** ADMIN: Get all users */
  getAllUsers: adminProcedure.query(async ({ ctx }) => {
    return ctx.db.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        affiliation: true,
        createdAt: true,
        _count: { select: { submissions: true, reviews: true } }
      },
      orderBy: { createdAt: "desc" },
    });
  }),

  /** ADMIN: Update a user's role */
  updateUserRole: adminProcedure
    .input(z.object({ userId: z.string(), newRole: z.enum(["VISITOR", "AUTHOR", "REVIEWER", "SECTION_EDITOR", "EDITOR_IN_CHIEF", "ADMIN"]) }))
    .mutation(async ({ ctx, input }) => {
      // security: prevent removing the very last admin
      if (input.newRole !== "ADMIN") {
        const adminCount = await ctx.db.user.count({ where: { role: "ADMIN" } });
        const target = await ctx.db.user.findUnique({ where: { id: input.userId } });
        
        if (target?.role === "ADMIN" && adminCount <= 1) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot demote the last remaining administrator." });
        }

        // prevent self-demotion
        if (input.userId === ctx.session.user.id) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Administrators cannot demote themselves. Ask another admin to change your role." });
        }
      }

      return ctx.db.user.update({
        where: { id: input.userId },
        data: { role: input.newRole },
        select: { id: true, role: true }
      });
    }),
});
