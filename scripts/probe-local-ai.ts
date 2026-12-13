import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@prisma/client";
loadEnvConfig(process.cwd());
const keys = ["DATABASE_URL", "AUTH_SECRET", "NEXTAUTH_SECRET", "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_S3_BUCKET_NAME", "MINIO_ENDPOINT"];
console.log(JSON.stringify({ configured: Object.fromEntries(keys.map((key) => [key, !!process.env[key]])) }));
const db = new PrismaClient();
let timer: ReturnType<typeof setTimeout>;
Promise.race([
  db.$queryRaw`SELECT 1 AS ready`.then(() => ({ databaseReady: true })),
  new Promise((resolve) => { timer = setTimeout(() => resolve({ databaseReady: false, reason: "connection_timeout" }), 12000); }),
]).then((result) => console.log(JSON.stringify(result))).catch(() => console.log(JSON.stringify({ databaseReady: false, reason: "connection_failed" }))).finally(async () => { clearTimeout(timer); await db.$disconnect(); });
