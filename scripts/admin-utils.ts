import { PrismaClient, Prisma } from "@prisma/client";
import { z } from "zod";

const prisma = new PrismaClient();
async function main() {
  const command = process.argv[2];
  if (command === "list") {
    const editors = await prisma.user.findMany({
      where: {
        role: { in: ["SECTION_EDITOR", "EDITOR_IN_CHIEF"] },
        isActive: true,
        deletedAt: null,
      },
      select: { role: true, name: true, email: true },
    });
    for (const editor of editors)
      console.log(`[${editor.role}] ${editor.name} (${editor.email})`);
    return;
  }
  if (command === "delete")
    throw new Error(
      "Permanent deletion is disabled. Use deactivate to preserve journal records.",
    );
  if (command !== "deactivate" && command !== "add-editor")
    throw new Error(
      "Commands: list | deactivate <email> | add-editor <email> <name> <cluster-slug> [bio] [avatar-url]",
    );
  const email = z.string().trim().toLowerCase().email().parse(process.argv[3]);
  await prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { email } });
      if (command === "deactivate") {
        if (
          user.role === "ADMIN" &&
          user.isActive &&
          (await tx.user.count({
            where: { role: "ADMIN", isActive: true, deletedAt: null },
          })) <= 1
        )
          throw new Error("Cannot deactivate the last active administrator.");
        await tx.user.update({
          where: { id: user.id },
          data: { isActive: false },
        });
        return;
      }
      if (!user.emailVerified || !user.isActive || user.deletedAt)
        throw new Error(
          "The editor must first register, verify their email, and have an active account.",
        );
      if (["ADMIN", "EDITOR_IN_CHIEF"].includes(user.role))
        throw new Error(
          "Use the administration interface to change senior roles.",
        );
      const name = z.string().trim().min(2).parse(process.argv[4]);
      const slug = z.string().min(1).parse(process.argv[5]);
      const cluster = await tx.researchCluster.findUniqueOrThrow({
        where: { slug },
      });
      await tx.user.update({
        where: { id: user.id },
        data: {
          name,
          role: "SECTION_EDITOR",
          ...(process.argv[6] ? { bio: process.argv[6] } : {}),
          ...(process.argv[7] ? { avatarUrl: process.argv[7] } : {}),
        },
      });
      await tx.sectionEditorArea.upsert({
        where: { userId_clusterId: { userId: user.id, clusterId: cluster.id } },
        update: {},
        create: { userId: user.id, clusterId: cluster.id },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  console.log(
    "Journal account updated; manuscript and review records preserved.",
  );
}
main()
  .catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Account management failed.",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
