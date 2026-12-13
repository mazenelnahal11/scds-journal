import { PrismaClient } from "@prisma/client";
import { PrismaClient as LocalPrismaClient } from "../generated/prisma-local";
import { localMode } from "./local-mode";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma ??
  (localMode() ? new LocalPrismaClient({ log: ["error"] }) as unknown as PrismaClient : new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  }));

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export default db;
