import { Prisma } from "@prisma/client";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  createTRPCRouter,
  protectedProcedure,
  editorProcedure,
  eicProcedure,
} from "../trpc";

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
      }),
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
  getAllReviewers: editorProcedure.query(async ({ ctx }) => {
    return ctx.db.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        role: {
          in: ["REVIEWER", "SECTION_EDITOR", "EDITOR_IN_CHIEF", "ADMIN"],
        },
      },
      select: { id: true, name: true, email: true, affiliation: true },
      orderBy: { name: "asc" },
    });
  }),

  /** ADMIN/EIC: Get all users */
  getAllUsers: eicProcedure.query(async ({ ctx }) => {
    return ctx.db.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        affiliation: true,
        isActive: true,
        createdAt: true,
        _count: { select: { submissions: true, reviews: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  }),

  /** ADMIN/EIC: Update a user's role */
  updateUserRole: eicProcedure
    .input(
      z.object({
        userId: z.string(),
        newRole: z.enum([
          "VISITOR",
          "AUTHOR",
          "REVIEWER",
          "SECTION_EDITOR",
          "EDITOR_IN_CHIEF",
          "ADMIN",
        ]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return ctx.db.$transaction(
        async (tx) => {
          const currentUserRole = ctx.session.user.role;

          // Prevent non-admins from granting ADMIN role
          if (input.newRole === "ADMIN" && currentUserRole !== "ADMIN") {
            throw new TRPCError({
              code: "FORBIDDEN",
              message:
                "Only System Administrators can grant the ADMIN privilege.",
            });
          }

          // Prevent non-admins from demoting an ADMIN
          const target = await tx.user.findUnique({
            where: { id: input.userId },
          });
          if (target?.role === "ADMIN" && currentUserRole !== "ADMIN") {
            throw new TRPCError({
              code: "FORBIDDEN",
              message:
                "You cannot modify the privileges of a System Administrator.",
            });
          }

          // security: prevent removing the very last admin
          if (input.newRole !== "ADMIN") {
            const adminCount = await tx.user.count({
              where: { role: "ADMIN", isActive: true, deletedAt: null },
            });

            if (target?.role === "ADMIN" && adminCount <= 1) {
              throw new TRPCError({
                code: "BAD_REQUEST",
                message: "Cannot demote the last remaining administrator.",
              });
            }

            // prevent self-demotion
            if (input.userId === ctx.session.user.id) {
              throw new TRPCError({
                code: "FORBIDDEN",
                message:
                  "Administrators cannot demote themselves. Ask another admin to change your role.",
              });
            }
          }

          return tx.user.update({
            where: { id: input.userId },
            data: { role: input.newRole },
            select: { id: true, role: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    }),

  /** ADMIN/EIC: Deactivate an account while preserving scholarly records */
  deleteUser: eicProcedure
    .input(z.object({ userId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.$transaction(
        async (tx) => {
          const target = await tx.user.findUnique({
            where: { id: input.userId },
          });
          if (!target) {
            throw new TRPCError({
              code: "NOT_FOUND",
              message: "User not found.",
            });
          }

          // Prevent deleting self or admins
          if (input.userId === ctx.session.user.id) {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "You cannot delete your own account.",
            });
          }
          if (target.role === "ADMIN" && ctx.session.user.role !== "ADMIN") {
            throw new TRPCError({
              code: "FORBIDDEN",
              message: "Only System Admins can delete other Admins.",
            });
          }

          if (target.role === "ADMIN") {
            const remaining = await tx.user.count({
              where: { role: "ADMIN", isActive: true, id: { not: target.id } },
            });
            if (!remaining)
              throw new TRPCError({
                code: "BAD_REQUEST",
                message: "Cannot deactivate the last administrator.",
              });
          }
          await tx.user.update({
            where: { id: target.id },
            data: { isActive: false },
          });
          return { success: true };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    }),
});
