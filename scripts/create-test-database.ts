import { PrismaClient } from "@prisma/client";
const url = process.env.TEST_MASTER_DATABASE_URL;
if (
  !url ||
  !/^sqlserver:\/\/(localhost|127\.0\.0\.1):/i.test(url) ||
  !/;database=master(?:;|$)/i.test(url)
)
  throw new Error("Use a local CI SQL Server master connection only.");
const db = new PrismaClient({ datasources: { db: { url } } });
async function main() {
  for (let attempt = 0; attempt < 30; attempt++) {
    try {
      await db.$queryRaw`SELECT 1`;
      break;
    } catch {
      if (attempt === 29)
        throw new Error("CI SQL Server did not become ready.");
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
  await db.$executeRawUnsafe(
    "IF DB_ID('scds_journal_test') IS NULL CREATE DATABASE [scds_journal_test]",
  );
}
main()
  .catch(() => {
    console.error("Test database initialization failed.");
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
