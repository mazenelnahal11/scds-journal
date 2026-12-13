import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import { CredentialsSignin } from "next-auth";

class CustomAuthError extends CredentialsSignin {
  code: string;
  constructor(code: string) {
    super();
    this.code = code;
  }
}
import bcrypt from "bcryptjs";
import { emailVerificationRequired } from "./email-policy";
import { db } from "@/lib/db";
import { checkRateLimit, LOGIN_LIMIT } from "@/lib/rate-limit";
import type { Adapter } from "next-auth/adapters";
import { createHash } from "node:crypto";
type UserRole = "VISITOR" | "AUTHOR" | "REVIEWER" | "SECTION_EDITOR" | "EDITOR_IN_CHIEF" | "ADMIN";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
      image?: string | null;
    };
  }

  interface User {
    role: UserRole;
  }
}

export const {
  handlers,
  auth,
  signIn,
  signOut,
} = NextAuth({
  trustHost: true,
  adapter: PrismaAdapter(db) as Adapter,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/auth/login",
    newUser: "/auth/register",
    error: "/auth/error",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = String(credentials.email).trim().toLowerCase();
        const password = credentials.password as string;

        // Rate limit: 5 login attempts per 15 minutes per email
        const rl = checkRateLimit("login", email, LOGIN_LIMIT);
        if (rl.limited) {
          throw new CustomAuthError("RATE_LIMITED");
        }

        const user = await db.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash) {
          return null;
        }

        if (emailVerificationRequired() && !user.emailVerified) {
          throw new CustomAuthError("EMAIL_NOT_VERIFIED");
        }

        if (!user.isActive || user.deletedAt) {
          throw new CustomAuthError("ACCOUNT_DEACTIVATED");
        }

        const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

        if (!isPasswordValid) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role as UserRole,
          image: user.avatarUrl,
        };
      },
    }),
    // Google OAuth — uncomment when credentials are available
    // GoogleProvider({
    //   clientId: process.env.GOOGLE_CLIENT_ID!,
    //   clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    // }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role as UserRole;
      }
      if (token.id) {
        const current = await db.user.findUnique({ where: { id: String(token.id) } });
        if (!current?.isActive || current.deletedAt) return null;
        const version = createHash("sha256").update(current.passwordHash ?? "").digest("hex");
        if (!user && token.passwordVersion !== version) return null;
        token.passwordVersion = version;
        token.role = current.role as UserRole;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        session.user.role = token.role as UserRole;
      }
      return session;
    },
  },
});
