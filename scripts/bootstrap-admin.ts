import { PrismaClient, Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { passwordSchema } from "../lib/validations/auth";
const prisma = new PrismaClient();
async function main() {
  const email = z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .parse(process.env.INITIAL_ADMIN_EMAIL);
  const password = passwordSchema.parse(process.env.INITIAL_ADMIN_PASSWORD);
  const name = z.string().trim().min(2).parse(process.env.INITIAL_ADMIN_NAME);
  const hash = await bcrypt.hash(password, 12);
  await prisma.$transaction(
    async (tx) => {
      if (
        await tx.user.count({
          where: { role: "ADMIN", isActive: true, deletedAt: null },
        })
      )
        throw new Error("An active administrator already exists.");
      await tx.user.create({
        data: {
          email,
          passwordHash: hash,
          name,
          role: "ADMIN",
          emailVerified: new Date(),
          affiliation: "Badya University",
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  console.log(
    "Administrator created. Remove INITIAL_ADMIN_PASSWORD from the process environment.",
  );
}
main()
  .catch((error) => {
    console.error(
      error instanceof Error
        ? error.message
        : "Administrator initialization failed.",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
