import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "../trpc";
import bcrypt from "bcryptjs";
import { generateEmailHtml, sendEmail } from "@/lib/email";

export const authRouter = createTRPCRouter({
  /** Register a new user */
  register: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        password: z.string().min(8),
        name: z.string().min(2),
        affiliation: z.string().optional(),
        country: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const existingUser = await ctx.db.user.findUnique({
        where: { email: input.email },
      });

      if (existingUser) {
        throw new Error("Email already registered");
      }

      const passwordHash = await bcrypt.hash(input.password, 12);

      const user = await ctx.db.user.create({
        data: {
          email: input.email,
          passwordHash,
          name: input.name,
          affiliation: input.affiliation,
          country: input.country,
        },
      });

      // Generate verification token
      const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
      await ctx.db.verificationToken.create({
        data: {
          identifier: user.email,
          token,
          expires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
        },
      });

      // Send verification email
      const verificationUrl = `${process.env.NEXT_PUBLIC_APP_URL}/auth/verify-email?token=${token}`;
      const emailHtml = generateEmailHtml({
        title: "Verify your Email",
        body: `<p>Welcome to SCDS Journal, ${user.name}. Please verify your email address to complete registration.</p>`,
        ctaText: "Verify Email",
        ctaUrl: verificationUrl,
      });

      await sendEmail({
        to: user.email,
        subject: "[SCDS Journal] Verify your email",
        html: emailHtml,
      });

      return { success: true, userId: user.id };
    }),

  /** Verify email using token */
  verifyEmail: publicProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const dbToken = await ctx.db.verificationToken.findUnique({
        where: { token: input.token },
      });

      if (!dbToken) {
        throw new Error("Invalid or expired token");
      }

      if (dbToken.expires < new Date()) {
        throw new Error("Token expired");
      }

      await ctx.db.user.update({
        where: { email: dbToken.identifier },
        data: { emailVerified: new Date() },
      });

      await ctx.db.verificationToken.delete({
        where: { token: input.token },
      });

      return { success: true };
    }),
});
