import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, publicProcedure } from "../trpc";
import bcrypt from "bcryptjs";
import { emailDeliveryEnabled, emailVerificationRequired } from "@/lib/email-policy";
import {
  newAuthToken,
  hashAuthToken,
  tokenIdentifier,
  tokenEmail,
} from "@/lib/auth-tokens";
import { generateEmailHtml, sendEmail, escapeHtml } from "@/lib/email";
import {
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";
import {
  checkRateLimit,
  REGISTER_LIMIT,
  PASSWORD_RESET_LIMIT,
} from "@/lib/rate-limit";

/** Generate a cryptographically secure token */
const generateSecureToken = newAuthToken;

export const authRouter = createTRPCRouter({
  registrationPolicy: publicProcedure.query(() => ({ emailEnabled: emailDeliveryEnabled(), requiresEmailVerification: emailVerificationRequired() })),
  resendVerification: publicProcedure
    .input(forgotPasswordSchema)
    .mutation(async ({ ctx, input }) => {
      if (!emailVerificationRequired()) return { success: true };
      if (
        checkRateLimit("resend-verification", input.email, PASSWORD_RESET_LIMIT)
          .limited
      )
        return { success: true };
      const user = await ctx.db.user.findUnique({
        where: { email: input.email },
      });
      if (!user?.isActive || user.deletedAt || user.emailVerified)
        return { success: true };
      const token = newAuthToken();
      await ctx.db.$transaction(async (tx) => {
        await tx.verificationToken.create({
          data: {
            identifier: tokenIdentifier("verify-email", user.email),
            token: hashAuthToken(token),
            expires: new Date(Date.now() + 86400000),
          },
        });
        await sendEmail(
          {
            to: user.email,
            subject: "[SCDS Journal] Verify your email",
            html: generateEmailHtml({
              title: "Verify your email",
              body: "<p>Follow this link to activate your SCDS Journal account.</p>",
              ctaText: "Verify email",
              ctaUrl: `${process.env.NEXT_PUBLIC_APP_URL}/auth/verify-email?token=${token}`,
            }),
          },
          tx,
        );
      });
      return { success: true };
    }),
  /** Register a new user */
  register: publicProcedure
    .input(registerSchema)
    .mutation(async ({ ctx, input }) => {
      const rl = checkRateLimit("register", input.email, REGISTER_LIMIT);
      if (rl.limited) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many registration attempts. Please try again in ${Math.ceil(rl.retryAfterMs / 60000)} minutes.`,
        });
      }

      const existingUser = await ctx.db.user.findUnique({
        where: { email: input.email },
      });

      if (existingUser) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Email already registered",
        });
      }

      const passwordHash = await bcrypt.hash(input.password, 12);

      return ctx.db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            passwordHash,
            name: input.name,
            affiliation: input.affiliation,
            country: input.country,
          },
        });

        if (!emailVerificationRequired()) {
          return { success: true, userId: user.id, requiresEmailVerification: false };
        }

        // Generate cryptographically secure verification token
        const token = generateSecureToken();
        await tx.verificationToken.create({
          data: {
            identifier: tokenIdentifier("verify-email", user.email),
            token: hashAuthToken(token),
            expires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
          },
        });

        // Send verification email
        const verificationUrl = `${process.env.NEXT_PUBLIC_APP_URL}/auth/verify-email?token=${token}`;
        const emailHtml = generateEmailHtml({
          title: "Verify your Email",
          body: `<p>Welcome to SCDS Journal, ${escapeHtml(user.name)}. Please verify your email address to complete registration.</p>`,
          ctaText: "Verify Email",
          ctaUrl: verificationUrl,
        });

        await sendEmail(
          {
            to: user.email,
            subject: "[SCDS Journal] Verify your email",
            html: emailHtml,
          },
          tx,
        );

        return { success: true, userId: user.id, requiresEmailVerification: true };
      });
    }),

  /** Verify email using token */
  verifyEmail: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const dbToken = await ctx.db.verificationToken.findUnique({
        where: { token: hashAuthToken(input.token) },
      });

      if (!dbToken || !tokenEmail(dbToken.identifier, "verify-email")) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid or expired verification link.",
        });
      }

      if (dbToken.expires < new Date()) {
        // Clean up expired token
        await ctx.db.verificationToken.deleteMany({
          where: { token: hashAuthToken(input.token) },
        });
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "This verification link has expired. Please request a new one.",
        });
      }

      await ctx.db.$transaction(async (tx) => {
        const consumed = await tx.verificationToken.deleteMany({
          where: { token: dbToken.token, expires: { gt: new Date() } },
        });
        if (consumed.count !== 1)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid or expired verification link.",
          });
        await tx.user.update({
          where: { email: tokenEmail(dbToken.identifier, "verify-email")! },
          data: { emailVerified: new Date() },
        });
      });

      return { success: true };
    }),

  /** Request Password Reset */
  requestPasswordReset: publicProcedure
    .input(forgotPasswordSchema)
    .mutation(async ({ ctx, input }) => {
      if (!emailDeliveryEnabled()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "For a password reset, contact the journal administrator." });
      // Rate limit: 3 reset requests per hour per email
      const rl = checkRateLimit(
        "password-reset",
        input.email,
        PASSWORD_RESET_LIMIT,
      );
      if (rl.limited) {
        // Still return success to avoid leaking whether the email exists
        return { success: true };
      }

      const user = await ctx.db.user.findUnique({
        where: { email: input.email },
      });

      if (!user?.isActive || user.deletedAt) {
        // Zero-trust: don't reveal if account exists
        return { success: true };
      }

      await ctx.db.$transaction(async (tx) => {
        const token = generateSecureToken();

        await tx.verificationToken.create({
          data: {
            identifier: tokenIdentifier("reset-password", user.email),
            token: hashAuthToken(token),
            expires: new Date(Date.now() + 1 * 60 * 60 * 1000), // 1 hour (tighter window)
          },
        });

        const resetUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/auth/reset-password?token=${token}`;
        const emailHtml = generateEmailHtml({
          title: "Reset Your Password",
          body: `<p>Hello ${escapeHtml(user.name)},</p><p>We received a request to reset your SCDS Journal password. If you didn't make this request, you can safely ignore this email.</p><p>This link expires in 1 hour.</p>`,
          ctaText: "Reset Password",
          ctaUrl: resetUrl,
        });

        await sendEmail(
          {
            to: user.email,
            subject: "[SCDS Journal] Password Reset Instructions",
            html: emailHtml,
          },
          tx,
        );
      });
      return { success: true };
    }),

  /** Reset Password */
  resetPassword: publicProcedure
    .input(resetPasswordSchema)
    .mutation(async ({ ctx, input }) => {
      const dbToken = await ctx.db.verificationToken.findUnique({
        where: { token: hashAuthToken(input.token) },
      });

      if (
        !dbToken ||
        !tokenEmail(dbToken.identifier, "reset-password") ||
        dbToken.expires <= new Date()
      ) {
        if (dbToken) {
          // Clean up expired token
          if (dbToken.expires <= new Date())
            await ctx.db.verificationToken.deleteMany({
              where: { token: dbToken.token },
            });
        }
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Invalid or expired reset token. Please request a new password reset.",
        });
      }

      const user = await ctx.db.user.findUnique({
        where: { email: tokenEmail(dbToken.identifier, "reset-password")! },
      });

      if (!user?.isActive || user.deletedAt) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "User not found",
        });
      }

      const passwordHash = await bcrypt.hash(input.password, 12);

      await ctx.db.$transaction(async (tx) => {
        const consumed = await tx.verificationToken.deleteMany({
          where: { token: dbToken.token, expires: { gt: new Date() } },
        });
        if (consumed.count !== 1)
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Invalid or expired reset token.",
          });
        await tx.user.update({
          where: { id: user.id },
          data: { passwordHash },
        });
        await tx.verificationToken.deleteMany({
          where: { identifier: tokenIdentifier("reset-password", user.email) },
        });
      });

      return { success: true };
    }),
});
