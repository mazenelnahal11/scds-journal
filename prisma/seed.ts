import { PrismaClient } from "@prisma/client";
import { RESEARCH_CLUSTERS } from "../lib/journal";

const prisma = new PrismaClient();
async function main() {
  for (let sortOrder = 0; sortOrder < RESEARCH_CLUSTERS.length; sortOrder++) {
    const cluster = RESEARCH_CLUSTERS[sortOrder];
    await prisma.researchCluster.upsert({
      where: { slug: cluster.slug },
      update: {},
      create: { ...cluster, sortOrder },
    });
  }
  console.log(
    "Research areas initialized. Existing records preserved; no users or publications created.",
  );
}
main()
  .catch(() => {
    console.error(
      "Research area initialization failed. Check database connectivity and migrations.",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
