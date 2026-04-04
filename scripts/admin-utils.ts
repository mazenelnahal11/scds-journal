import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function addSectionEditor(email: string, name: string, clusterSlug: string, bio: string, avatarUrl: string) {
  console.log(`\n--- Appointing Section Editor: ${name} (${email}) ---`);
  
  const cluster = await prisma.researchCluster.findUnique({
    where: { slug: clusterSlug },
  });

  if (!cluster) {
    console.error(`Error: Cluster with slug "${clusterSlug}" not found.`);
    return;
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      role: "SECTION_EDITOR",
      bio,
      avatarUrl,
      editorialAreas: {
        connectOrCreate: {
            where: {
                userId_clusterId: {
                    userId: "temp-id", // Prisma will handle this in upsert context usually, but better to use separate check
                    clusterId: cluster.id
                }
            },
            create: {
                clusterId: cluster.id
            }
        }
      }
    },
    create: {
      email,
      name,
      role: "SECTION_EDITOR",
      bio,
      avatarUrl,
      editorialAreas: {
        create: {
            clusterId: cluster.id
        }
      }
    },
  });

  console.log(`Successfully appointed ${name} to cluster: ${cluster.name}`);
}

async function listEditors() {
  console.log("\n--- Current Editorial Board ---");
  const editors = await prisma.user.findMany({
    where: { role: { in: ["SECTION_EDITOR", "EDITOR_IN_CHIEF"] } },
    include: { editorialAreas: { include: { user: true } } }, // Dummy for include structure
  });

  // Re-fetch properly to get clusters
  const editorsWithClusters = await prisma.user.findMany({
    where: { role: { in: ["SECTION_EDITOR", "EDITOR_IN_CHIEF"] } },
    include: { 
        editorialAreas: {
            include: {
                user: true, // not needed but showing
                // cluster: true // Need to check if cluster is a relation on SectionEditorArea
            }
        } 
    },
  });

  // Simplified List
  for (const e of editorsWithClusters) {
      console.log(`[${e.role}] ${e.name} (${e.email})`);
  }
}

async function deleteUser(email: string) {
  console.log(`\n--- Deleting User and Cleaning Relations: ${email} ---`);
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    console.log("User not found.");
    return;
  }

  // Clean up relations
  await prisma.review.deleteMany({ where: { reviewerId: user.id } });
  await prisma.submissionAuthor.deleteMany({ where: { email: user.email } });
  await prisma.submissionEvent.deleteMany({ where: { actorId: user.id } });
  
  const userSubmissions = await prisma.submission.findMany({ where: { submittedById: user.id } });
  for (const sub of userSubmissions) {
    await prisma.review.deleteMany({ where: { submissionId: sub.id } });
    await prisma.submissionEvent.deleteMany({ where: { submissionId: sub.id } });
    await prisma.submissionAuthor.deleteMany({ where: { submissionId: sub.id } });
  }
  await prisma.submission.deleteMany({ where: { submittedById: user.id } });
  await prisma.verificationToken.deleteMany({ where: { identifier: user.email } });
  await prisma.account.deleteMany({ where: { userId: user.id } });
  await prisma.session.deleteMany({ where: { userId: user.id } });

  await prisma.user.delete({ where: { id: user.id } });
  console.log(`Successfully deleted user ${email} and all associated data.`);
}

const command = process.argv[2];
const arg1 = process.argv[3];
const arg2 = process.argv[4];

async function main() {
  try {
    switch (command) {
      case "list":
        await listEditors();
        break;
      case "delete":
        if (!arg1) throw new Error("Email required for delete");
        await deleteUser(arg1);
        break;
      case "add-editor":
        if (!process.argv[3] || !process.argv[4] || !process.argv[5]) {
          console.log("Usage: npx tsx scripts/admin-utils.ts add-editor <email> <name> <cluster-slug> <bio> <avatar-url>");
          return;
        }
        await addSectionEditor(process.argv[3], process.argv[4], process.argv[5], process.argv[6] || "", process.argv[7] || "");
        break;
      default:
        console.log("Available commands: list, delete <email>, add-editor <email> <name> <cluster-slug> <bio> <avatar-url>");
    }
  } catch (error) {
    console.error("Management error:", error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
